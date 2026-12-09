// Expo app config. Supabase settings come from EXPO_PUBLIC_SUPABASE_* in
// .env (read directly in src/services/supabase.ts). Copy .env.example to .env.
export default {
  expo: {
    name: "PODS",
    slug: "PODS",
    // Deep links: pods://activity/<id>, pods://pod/<id>, pods://chat/<activityId>
    // (src/navigation/linking.ts). Takes effect in development/production builds.
    scheme: "pods",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    plugins: [
      "expo-status-bar",
      "expo-notifications",
      [
        "expo-location",
        {
          // Foreground only: used to show "you are here" next to an
          // activity and to let hosts pin where they are. Never stored.
          locationWhenInUsePermission:
            "Pods uses your location to show how far you are from an activity and to let you pin where you're hosting.",
          locationAlwaysAndWhenInUsePermission: false,
          locationAlwaysPermission: false,
          motionUsagePermission: false,
        },
      ],
    ],
    userInterfaceStyle: "automatic",
    splash: {
      image: "./assets/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#F6F1E7"
    },
    ios: {
      supportsTablet: true
    },
    android: {
      adaptiveIcon: {
        backgroundColor: "#E6F4FE",
        foregroundImage: "./assets/android-icon-foreground.png",
        backgroundImage: "./assets/android-icon-background.png",
        monochromeImage: "./assets/android-icon-monochrome.png"
      }
    },
    web: {
      favicon: "./assets/favicon.png"
    },
  },
};
