import React, { useRef, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, ActivityIndicator, Platform,
} from 'react-native';
import MapView, { Marker, MapPressEvent, MarkerDragStartEndEvent } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { ActivityLocation } from '../types';
import {
  Coordinate, DEFAULT_MAP_CENTER, geocodeAddress, getCurrentCoordinate, getLocationPermission,
  openAppSettings, regionAround, requestLocationPermission, reverseGeocode,
} from '../services/location';
import { Text, TextInput } from './Typography';

interface Props {
  value: ActivityLocation | null;
  onChange: (location: ActivityLocation | null) => void;
}

type Notice = { text: string; settings?: boolean } | null;

/**
 * Lets a host pin where an activity happens: search a place or address, use
 * their current spot, or drop a pin and drag it. The text they type is the
 * label everyone sees; the pin is what goes on the map.
 */
export default function LocationPicker({ value, onChange }: Props) {
  const { colors, isDark } = useTheme();
  const [query, setQuery] = useState(value?.name ?? '');
  const [busy, setBusy] = useState<'search' | 'here' | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const mapRef = useRef<MapView>(null);
  // Ignore address lookups that finish after the pin has moved again.
  const lookupId = useRef(0);

  const s = makeStyles(colors);
  const label = (fallback: string | null) => query.trim() || fallback || 'Pinned location';

  const showOnMap = (c: Coordinate) => mapRef.current?.animateToRegion(regionAround(c), 350);

  const lookUpAddress = async (c: Coordinate, base: ActivityLocation) => {
    const id = ++lookupId.current;
    const place = await reverseGeocode(c);
    if (id === lookupId.current) onChange({ ...base, address: place.address });
  };

  const search = async () => {
    const q = query.trim();
    if (!q) return setNotice({ text: 'Type a place or address first.' });
    setBusy('search');
    setNotice(null);
    try {
      // Android's built-in geocoder needs location access. Ask once; a "no"
      // still works because search falls back to OpenStreetMap.
      if (Platform.OS === 'android' && (await getLocationPermission()) === 'undetermined') {
        await requestLocationPermission();
      }
      const hit = await geocodeAddress(q, value ?? DEFAULT_MAP_CENTER);
      if (!hit) {
        setNotice({ text: "Couldn't find that place. Add the street or city, or drop a pin and drag it there." });
        return;
      }
      lookupId.current++;
      onChange({ name: q, address: hit.address, latitude: hit.latitude, longitude: hit.longitude });
      showOnMap(hit);
    } finally {
      setBusy(null);
    }
  };

  const useMyLocation = async () => {
    setBusy('here');
    setNotice(null);
    try {
      let perm = await getLocationPermission();
      if (perm !== 'granted') perm = await requestLocationPermission();
      if (perm !== 'granted') {
        setNotice(perm === 'blocked'
          ? { text: 'Location access is off for Pods. You can turn it on in Settings, or search for the place instead.', settings: true }
          : { text: 'No problem — search for the place or drop a pin instead.' });
        return;
      }
      const here = await getCurrentCoordinate();
      const place = await reverseGeocode(here);
      const name = label(place.name);
      setQuery(name);
      lookupId.current++;
      onChange({ name, address: place.address, ...here });
      showOnMap(here);
    } catch {
      setNotice({ text: "Couldn't get your location right now. Try searching instead." });
    } finally {
      setBusy(null);
    }
  };

  const dropPin = () => {
    setNotice(null);
    const next: ActivityLocation = { name: label(null), address: null, ...DEFAULT_MAP_CENTER };
    onChange(next);
    lookUpAddress(DEFAULT_MAP_CENTER, next);
  };

  const movePin = (c: Coordinate) => {
    if (!value) return;
    const next: ActivityLocation = { ...value, ...c, address: null };
    onChange(next);
    lookUpAddress(c, next);
  };

  const clear = () => {
    lookupId.current++;
    setNotice(null);
    onChange(null);
  };

  const onChangeText = (text: string) => {
    setQuery(text);
    if (value) onChange({ ...value, name: text });
  };

  return (
    <View>
      <View style={s.searchRow}>
        <Ionicons name="location-outline" size={18} color={colors.subtext} style={s.searchIcon} />
        <TextInput
          style={s.searchInput}
          placeholder="e.g. Mugar Library or 771 Commonwealth Ave"
          placeholderTextColor={colors.subtext}
          value={query}
          onChangeText={onChangeText}
          onSubmitEditing={search}
          returnKeyType="search"
          maxLength={120}
          accessibilityLabel="Activity location"
        />
        <TouchableOpacity accessibilityRole="button" style={s.searchBtn} onPress={search} disabled={busy !== null} accessibilityLabel="Find on map">
          {busy === 'search' ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="search" size={18} color={colors.primary} />}
        </TouchableOpacity>
      </View>

      <View style={s.optionsRow}>
        <TouchableOpacity style={s.optionBtn} onPress={useMyLocation} disabled={busy !== null}>
          {busy === 'here' ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="navigate-outline" size={15} color={colors.primary} />}
          <Text style={s.optionText}>Use my location</Text>
        </TouchableOpacity>
        {!value && (
          <TouchableOpacity style={s.optionBtn} onPress={dropPin} disabled={busy !== null}>
            <Ionicons name="pin-outline" size={15} color={colors.primary} />
            <Text style={s.optionText}>Drop a pin</Text>
          </TouchableOpacity>
        )}
      </View>

      {notice && (
        <Text style={s.notice}>
          {notice.text}
          {notice.settings && <Text style={s.link} onPress={openAppSettings}>  Open Settings</Text>}
        </Text>
      )}

      {value && (
        <View style={s.preview}>
          <MapView
            ref={mapRef}
            style={s.map}
            initialRegion={regionAround(value)}
            onPress={(e: MapPressEvent) => movePin(e.nativeEvent.coordinate)}
            userInterfaceStyle={isDark ? 'dark' : 'light'}
            rotateEnabled={false}
            pitchEnabled={false}
            toolbarEnabled={false}
          >
            <Marker
              coordinate={{ latitude: value.latitude, longitude: value.longitude }}
              draggable
              onDragEnd={(e: MarkerDragStartEndEvent) => movePin(e.nativeEvent.coordinate)}
              pinColor={colors.primary}
            />
          </MapView>
          <View style={s.previewFooter}>
            <View style={{ flex: 1 }}>
              <Text style={s.previewAddress} numberOfLines={2}>{value.address ?? 'Finding address…'}</Text>
              <Text style={s.previewHint}>Drag the pin or tap the map to fine-tune.</Text>
            </View>
            <TouchableOpacity accessibilityRole="button" onPress={clear} accessibilityLabel="Remove location" style={s.removeBtn}>
              <Text style={s.removeText}>Remove</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.inputBackground, borderRadius: 12, borderWidth: 1.5, borderColor: c.inputBorder, paddingLeft: 12 },
  searchIcon: { marginRight: 6 },
  searchInput: { flex: 1, paddingVertical: 13, fontSize: 16, color: c.text },
  searchBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  optionsRow: { flexDirection: 'row', gap: 16, marginTop: 10 },
  optionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, minHeight: 44 },
  optionText: { fontSize: 14, fontWeight: '600', color: c.primary },
  notice: { fontSize: 13, color: c.subtext, marginTop: 8, lineHeight: 18 },
  link: { color: c.primary, fontWeight: '600' },
  preview: { marginTop: 12, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: c.border, backgroundColor: c.card },
  map: { height: 180, width: '100%' },
  previewFooter: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12 },
  previewAddress: { fontSize: 13, fontWeight: '600', color: c.text },
  previewHint: { fontSize: 12, color: c.subtext, marginTop: 2 },
  removeBtn: { paddingVertical: 6, paddingHorizontal: 4 },
  removeText: { fontSize: 13, fontWeight: '600', color: c.danger },
});
