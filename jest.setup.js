/* global jest */
// src/services/supabase.ts refuses to load without these. Tests never reach a
// real project (services are mocked), so placeholder values are enough.
process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'https://test.supabase.co';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= 'sb_publishable_test';

// react-native-maps needs native code that doesn't exist under Jest; render
// plain Views so screens with a map can still be tested.
jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MapView = React.forwardRef(function MockMapView(props, ref) {
    React.useImperativeHandle(ref, () => ({ animateToRegion: () => {}, fitToCoordinates: () => {} }));
    return React.createElement(View, { testID: 'map-view', ...props });
  });
  const Marker = (props) => React.createElement(View, { testID: 'map-marker', ...props });
  return { __esModule: true, default: MapView, Marker };
});
