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

// Reanimated 4 needs its native UI runtime, which doesn't exist under Jest, and
// its bundled mock crashes under jest-expo's native resolver. Components only
// use createAnimatedComponent + CSS transitions, so pass styles through as-is.
// Covers only: default/Animated.{createAnimatedComponent, View, Text},
// cubicBezier, and shared values with withTiming, which jumps straight to the
// end. Tests see where things land, not how they move, and animated styles
// only update when React renders. Before using any other Reanimated API
// (entering/exiting, useReducedMotion, ...), extend this mock.
jest.mock('react-native-reanimated', () => {
  const { View, Text } = require('react-native');
  const { useRef } = require('react');
  const shared = (initial) => {
    let value = initial;
    return {
      get: () => value,
      set: (next) => {
        value = typeof next === 'function' ? next(value) : next;
      },
    };
  };
  const useSharedValue = (initial) => {
    const ref = useRef(null);
    ref.current ??= shared(initial);
    return ref.current;
  };
  const Animated = { createAnimatedComponent: (Component) => Component, View, Text };
  return {
    __esModule: true,
    default: Animated,
    ...Animated,
    useSharedValue,
    useDerivedValue: (read) => ({ get: read }),
    useAnimatedStyle: (style) => style(),
    withTiming: (to, _config, done) => {
      if (done) queueMicrotask(() => done(true));
      return to;
    },
    Easing: { bezier: () => undefined },
    cubicBezier: (x1, y1, x2, y2) => `cubic-bezier(${x1}, ${y1}, ${x2}, ${y2})`,
  };
});

// One thread under Jest: run the function right away.
jest.mock('react-native-worklets', () => ({
  scheduleOnUI: (fn, ...args) => fn(...args),
  scheduleOnRN: (fn, ...args) => fn(...args),
}));

// The keyboard library ships its own mock (its chat list renders as a plain
// ScrollView). It cannot show how the chat moves with a real keyboard.
jest.mock('react-native-keyboard-controller', () =>
  require('react-native-keyboard-controller/jest'),
);
