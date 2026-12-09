import { Linking, Platform } from 'react-native';
import * as Location from 'expo-location';
import type { Region } from 'react-native-maps';

// Location helpers for the activity map.
//
// Privacy: a viewer's own position is only ever used on the device (to draw
// the blue dot and work out the distance). Only the host's chosen pin is
// saved with the activity.

export type Coordinate = { latitude: number; longitude: number };

/** BU's Commonwealth Ave campus — where the map starts when we know nothing better. */
export const DEFAULT_MAP_CENTER: Coordinate = { latitude: 42.3505, longitude: -71.1054 };

/**
 * granted       — we can read the device location.
 * undetermined  — never asked; asking shows the system prompt.
 * denied        — said no, but the system will let us ask again (Android).
 * blocked       — said no and the system won't prompt again; only Settings can change it.
 */
export type LocationPermission = 'granted' | 'undetermined' | 'denied' | 'blocked';

function toPermission(r: Location.LocationPermissionResponse): LocationPermission {
  if (r.granted) return 'granted';
  if (r.status === Location.PermissionStatus.UNDETERMINED) return 'undetermined';
  return r.canAskAgain ? 'denied' : 'blocked';
}

export async function getLocationPermission(): Promise<LocationPermission> {
  return toPermission(await Location.getForegroundPermissionsAsync());
}

/** Shows the system prompt if allowed; otherwise just reports the current state. */
export async function requestLocationPermission(): Promise<LocationPermission> {
  return toPermission(await Location.requestForegroundPermissionsAsync());
}

export function openAppSettings(): Promise<void> {
  return Linking.openSettings();
}

/** Current device position. Assumes permission is already granted. */
export async function getCurrentCoordinate(): Promise<Coordinate> {
  // A recent cached fix is instant; otherwise ask for a fresh one.
  const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000, requiredAccuracy: 200 });
  const pos = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
}

// ---------------------------------------------------------------------------
// Geocoding (address ↔ coordinates)
//
// First choice is the phone's own geocoder (Apple / Google, free, no API key).
// iOS allows it without location permission; Android only with it. When the
// phone's geocoder can't be used or finds nothing nearby, fall back to
// OpenStreetMap's Nominatim, which is free for light use (≤ 1 request/second,
// identifying User-Agent — fine for hosts searching one place at a time).
// ---------------------------------------------------------------------------

export type PlaceDetails = { name: string | null; address: string | null };
export type GeocodeResult = Coordinate & { address: string | null };

/** Results farther than this from where the user is searching are probably the wrong place. */
const NEARBY_KM = 80;

async function canUseDeviceGeocoder(): Promise<boolean> {
  if (Platform.OS === 'ios') return true;
  if (Platform.OS === 'android') return (await getLocationPermission()) === 'granted';
  return false;
}

export async function geocodeAddress(query: string, near: Coordinate = DEFAULT_MAP_CENTER): Promise<GeocodeResult | null> {
  const q = query.trim();
  if (!q) return null;

  let deviceHit: Coordinate | null = null;
  if (await canUseDeviceGeocoder()) {
    try {
      const [hit] = await Location.geocodeAsync(q);
      if (hit) deviceHit = { latitude: hit.latitude, longitude: hit.longitude };
    } catch {
      // fall through to OpenStreetMap
    }
  }
  if (deviceHit && distanceKm(deviceHit, near) <= NEARBY_KM) {
    return { ...deviceHit, address: (await reverseGeocode(deviceHit)).address };
  }

  // Place names like "Mugar Library" often do better in OpenStreetMap, which
  // we can bias toward where the user is searching.
  const osmHit = await nominatimSearch(q, near);
  if (osmHit) return osmHit;
  if (deviceHit) return { ...deviceHit, address: (await reverseGeocode(deviceHit)).address };
  return null;
}

export async function reverseGeocode(c: Coordinate): Promise<PlaceDetails> {
  if (await canUseDeviceGeocoder()) {
    try {
      const [a] = await Location.reverseGeocodeAsync(c);
      if (a) return { name: placeName(a), address: formatAddress(a) };
    } catch {
      // fall through
    }
  }
  return nominatimReverse(c);
}

function formatAddress(a: Location.LocationGeocodedAddress): string | null {
  if (a.formattedAddress) return a.formattedAddress;
  const street = [a.streetNumber, a.street].filter(Boolean).join(' ');
  const regionLine = [a.region, a.postalCode].filter(Boolean).join(' ');
  return [street, a.city, regionLine].filter(Boolean).join(', ') || null;
}

/** A short label for a reverse-geocoded spot ("Mugar Memorial Library", or the street). */
function placeName(a: Location.LocationGeocodedAddress): string | null {
  const street = [a.streetNumber, a.street].filter(Boolean).join(' ');
  // iOS repeats the street address in `name` when there's no named place.
  if (a.name && a.name !== street && a.name !== a.streetNumber) return a.name;
  return street || a.name || null;
}

const OSM_BASE = 'https://nominatim.openstreetmap.org';
const OSM_HEADERS = { 'User-Agent': 'PodsApp/1.0 (campus activities app)', Accept: 'application/json' };

type OsmAddress = {
  house_number?: string; road?: string; city?: string; town?: string; village?: string;
  state?: string; postcode?: string;
};
type OsmPlace = { lat: string; lon: string; name?: string; address?: OsmAddress };

function formatOsmAddress(a?: OsmAddress): string | null {
  if (!a) return null;
  const street = [a.house_number, a.road].filter(Boolean).join(' ');
  const regionLine = [a.state, a.postcode].filter(Boolean).join(' ');
  return [street, a.city ?? a.town ?? a.village, regionLine].filter(Boolean).join(', ') || null;
}

function query(params: Record<string, string>): string {
  return Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
}

async function osmFetch<T>(path: string, params: Record<string, string>): Promise<T | null> {
  try {
    const res = await fetch(`${OSM_BASE}/${path}?${query({ format: 'jsonv2', addressdetails: '1', ...params })}`, {
      headers: OSM_HEADERS,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function nominatimSearch(q: string, near: Coordinate): Promise<GeocodeResult | null> {
  const d = 0.3; // ~30 km box to prefer results near the user
  const viewbox = [near.longitude - d, near.latitude + d, near.longitude + d, near.latitude - d].join(',');
  const results = await osmFetch<OsmPlace[]>('search', { q, limit: '1', viewbox });
  const hit = results?.[0];
  if (!hit) return null;
  return { latitude: Number(hit.lat), longitude: Number(hit.lon), address: formatOsmAddress(hit.address) };
}

async function nominatimReverse(c: Coordinate): Promise<PlaceDetails> {
  const hit = await osmFetch<OsmPlace>('reverse', { lat: String(c.latitude), lon: String(c.longitude), zoom: '18' });
  if (!hit) return { name: null, address: null };
  const address = formatOsmAddress(hit.address);
  const street = [hit.address?.house_number, hit.address?.road].filter(Boolean).join(' ');
  return { name: hit.name || street || null, address };
}

// ---------------------------------------------------------------------------
// Map math and directions
// ---------------------------------------------------------------------------

export function distanceKm(a: Coordinate, b: Coordinate): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** "0.4 mi away", "12 mi away" — miles, since the pilot is in the US. */
export function formatDistance(a: Coordinate, b: Coordinate): string {
  const miles = distanceKm(a, b) * 0.621371;
  if (miles < 0.1) return 'Less than 0.1 mi away';
  if (miles < 10) return `${miles.toFixed(1)} mi away`;
  return `${Math.round(miles).toLocaleString()} mi away`;
}

/** A street-level view centered on one point. */
export function regionAround(c: Coordinate, delta = 0.006): Region {
  return { latitude: c.latitude, longitude: c.longitude, latitudeDelta: delta, longitudeDelta: delta };
}

/** Opens Apple Maps (iOS) or Google Maps (Android) with directions to the spot. */
export function openDirections(dest: Coordinate, label: string): Promise<void> {
  const ll = `${dest.latitude},${dest.longitude}`;
  const url = Platform.OS === 'ios'
    ? `https://maps.apple.com/?daddr=${ll}&q=${encodeURIComponent(label)}`
    : `https://www.google.com/maps/dir/?api=1&destination=${ll}`;
  return Linking.openURL(url);
}
