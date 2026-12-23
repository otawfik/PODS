import React, { useRef, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { ActivityLocation } from '../types';
import {
  Coordinate, LocationPermission, formatDistance, getCurrentCoordinate, getLocationPermission,
  openAppSettings, openDirections, regionAround, requestLocationPermission,
} from '../services/location';
import { Text } from './Typography';

interface Props {
  location: ActivityLocation;
  accentColor: string;
}

/**
 * The "Location" section of Activity Detail. The map stays hidden until the
 * viewer taps "Show activity location". Showing their own position is a
 * separate, opt-in step: if they decline the permission, the map still shows
 * the activity pin.
 */
export default function ActivityMap({ location, accentColor }: Props) {
  const { colors, isDark } = useTheme();
  const [mapVisible, setMapVisible] = useState(false);
  const [showMe, setShowMe] = useState(false);
  const [me, setMe] = useState<Coordinate | null>(null);
  const [permission, setPermission] = useState<LocationPermission | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mapRef = useRef<MapView>(null);

  const s = makeStyles(colors);
  const pin: Coordinate = { latitude: location.latitude, longitude: location.longitude };
  const title = location.name || location.address || 'Activity location';

  const toggleMap = () => {
    setMapVisible((v) => !v);
    setShowMe(false);
    setError(null);
  };

  const toggleMyLocation = async () => {
    if (showMe) {
      setShowMe(false);
      mapRef.current?.animateToRegion(regionAround(pin), 350);
      return;
    }
    setLocating(true);
    setError(null);
    try {
      let perm = await getLocationPermission();
      if (perm !== 'granted') perm = await requestLocationPermission();
      setPermission(perm);
      if (perm !== 'granted') return;
      const here = await getCurrentCoordinate();
      setMe(here);
      setShowMe(true);
      mapRef.current?.fitToCoordinates([here, pin], {
        edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
        animated: true,
      });
    } catch {
      setError("Couldn't get your location right now.");
    } finally {
      setLocating(false);
    }
  };

  const declined = permission === 'denied' || permission === 'blocked';

  return (
    <View>
      <View style={s.placeRow}>
        <View style={[s.pinBadge, { backgroundColor: accentColor }]}>
          <Ionicons name="location" size={18} color={colors.white} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.placeName}>{title}</Text>
          {location.address && location.address !== title && (
            <Text style={s.placeAddress}>{location.address}</Text>
          )}
        </View>
      </View>

      <TouchableOpacity
        style={[s.toggleBtn, mapVisible && s.toggleBtnActive]}
        onPress={toggleMap}
        accessibilityRole="button"
        accessibilityState={{ expanded: mapVisible }}
      >
        <Ionicons name={mapVisible ? 'chevron-up' : 'map-outline'} size={18} color={colors.primary} />
        <Text style={s.toggleText}>{mapVisible ? 'Hide map' : 'Show activity location'}</Text>
      </TouchableOpacity>

      {mapVisible && (
        <View style={s.mapCard}>
          <MapView
            ref={mapRef}
            style={s.map}
            initialRegion={regionAround(pin)}
            showsUserLocation={showMe}
            showsMyLocationButton={false}
            userInterfaceStyle={isDark ? 'dark' : 'light'}
            rotateEnabled={false}
            pitchEnabled={false}
            toolbarEnabled={false}
          >
            <Marker coordinate={pin} title={title} description={location.address ?? undefined} pinColor={accentColor} />
          </MapView>

          <View style={s.mapActions}>
            <TouchableOpacity style={s.mapAction} onPress={toggleMyLocation} disabled={locating}>
              {locating
                ? <ActivityIndicator size="small" color={colors.primary} />
                : <Ionicons name={showMe ? 'eye-off-outline' : 'navigate-outline'} size={16} color={colors.primary} />}
              <Text style={s.mapActionText}>{showMe ? 'Hide my location' : 'Show my location'}</Text>
            </TouchableOpacity>
            <View style={s.divider} />
            <TouchableOpacity style={s.mapAction} onPress={() => openDirections(pin, title)}>
              <Ionicons name="car-outline" size={16} color={colors.primary} />
              <Text style={s.mapActionText}>Directions</Text>
            </TouchableOpacity>
          </View>

          {showMe && me && <Text style={s.status}>{formatDistance(me, pin)}</Text>}
          {!showMe && declined && (
            <Text style={s.status}>
              Location access declined — the map still shows where the activity is.
              {permission === 'blocked' && <Text style={s.link} onPress={openAppSettings}>  Open Settings</Text>}
            </Text>
          )}
          {error && <Text style={s.status}>{error}</Text>}
        </View>
      )}
    </View>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  pinBadge: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  placeName: { fontSize: 15, fontWeight: '600', color: c.text },
  placeAddress: { fontSize: 13, color: c.subtext, marginTop: 2 },
  toggleBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 12, backgroundColor: c.primaryGlow, minHeight: 44 },
  toggleBtnActive: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  toggleText: { fontSize: 15, fontWeight: '600', color: c.primary },
  mapCard: { borderWidth: 1, borderTopWidth: 0, borderColor: c.border, borderBottomLeftRadius: 12, borderBottomRightRadius: 12, overflow: 'hidden', backgroundColor: c.card },
  map: { height: 200, width: '100%' },
  mapActions: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: c.border },
  mapAction: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, minHeight: 44 },
  mapActionText: { fontSize: 14, fontWeight: '600', color: c.primary },
  divider: { width: 1, alignSelf: 'stretch', backgroundColor: c.border },
  status: { fontSize: 13, color: c.subtext, textAlign: 'center', paddingHorizontal: 12, paddingBottom: 12, lineHeight: 18 },
  link: { color: c.primary, fontWeight: '600' },
});
