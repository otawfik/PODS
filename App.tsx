import React from 'react';
import { View } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme, type Theme } from '@react-navigation/native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { AuthProvider } from './src/context/AuthContext';
import { ChatBackgroundProvider } from './src/context/ChatBackgroundContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { FONT_ASSETS } from './src/constants/typography';
import RootNavigator from './src/navigation/RootNavigator';
import { navigationRef } from './src/navigation/linking';
import { useDeepLinks } from './src/navigation/useDeepLinks';
import { configureForegroundNotifications } from './src/services/notifications';

configureForegroundNotifications();

function AppContent() {
  const { colors, isDark } = useTheme();
  // Opens the right screen for notification taps and pods:// links.
  const onNavigationReady = useDeepLinks();
  // Keep React Navigation's own surfaces (screen backgrounds during
  // transitions, borders) on the Campus Paper palette.
  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme: Theme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
      notification: colors.primary,
    },
  };
  return (
    <NavigationContainer theme={navTheme} ref={navigationRef} onReady={onNavigationReady}>
      <RootNavigator />
      <StatusBar style={isDark ? 'light' : 'dark'} />
    </NavigationContainer>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts(FONT_ASSETS);

  // Fonts load in a few hundred ms; show plain paper until then. If they
  // fail to load, carry on with the system font rather than a blank screen.
  if (!fontsLoaded && !fontError) {
    return <View style={{ flex: 1, backgroundColor: '#F6F1E7' }} />;
  }

  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <ThemeProvider>
          <ChatBackgroundProvider>
            <AuthProvider>
              <AppContent />
            </AuthProvider>
          </ChatBackgroundProvider>
        </ThemeProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}
