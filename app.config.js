// Expo app config. Supabase settings come from EXPO_PUBLIC_SUPABASE_* in
// .env (read directly in src/services/supabase.ts). Copy .env.example to .env.
export default {
  expo: {
    // Not "Pods": Expo names the Xcode project after this, and ios/Pods/ is
    // CocoaPods' own folder, so prebuild could not find AppDelegate.swift.
    // The home screen still shows "Pods" (CFBundleDisplayName below).
    name: "Pods App",
    slug: "pods",
    // EAS project @pods-team/pods (shared team account on expo.dev).
    owner: "pods-team",
    // Deep links: pods://activity/<id>, pods://pod/<id>, pods://chat/<activityId>
    // (src/navigation/linking.ts). Takes effect in development/production builds.
    scheme: "pods",
    version: "1.0.1",
    orientation: "portrait",
    icon: "./assets/icon.png",
    plugins: [
      "expo-status-bar",
      [
        "expo-splash-screen",
        {
          // Matches lightTheme.background in src/constants/colors.ts
          // (__tests__/appIcon.test.ts checks it). No dark variant: the app
          // opens light whatever the phone's appearance setting.
          image: "./assets/splash-icon.png",
          imageWidth: 160,
          backgroundColor: "#F6F1E7",
        },
      ],
      "expo-notifications",
      [
        "expo-image-picker",
        {
          // Choosing a photo asks for nothing; only taking one does. Apple still
          // wants both texts present because the library contains that code.
          photosPermission:
            "Pods uses the photos you choose for your profile, your pods and your chat backgrounds.",
          cameraPermission: "Pods uses the camera when you take a profile photo or a pod banner.",
          microphonePermission: false,
        },
      ],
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
      // Builds everything in targets/ into the iPhone app.
      "@bacons/apple-targets",
    ],
    userInterfaceStyle: "automatic",
    ios: {
      // "P." mark in the Campus Paper colours. Dark and tinted versions are
      // used by iOS 18+ when the person picks those home screen styles.
      icon: {
        light: "./assets/icon.png",
        dark: "./assets/icon-dark.png",
        tinted: "./assets/icon-tinted.png",
      },
      // Permanent once the first build is uploaded to App Store Connect.
      bundleIdentifier: "app.podsapp.pods",
      appleTeamId: "QP42B9GY36",
      // Share links (src/utils/share.ts) open the app. The other half is
      // site/.well-known/apple-app-site-association.
      associatedDomains: ["applinks:podsapp.app"],
      entitlements: {
        // Message notifications with the sender's photo (targets/notifications).
        "com.apple.developer.usernotifications.communication": true,
      },
      // Phone-only for v1: avoids iPad screenshots and iPad-specific review.
      supportsTablet: false,
      config: {
        // Only standard HTTPS/TLS, which is exempt from export compliance.
        usesNonExemptEncryption: false,
      },
      infoPlist: {
        CFBundleDisplayName: "Pods",
        NSUserActivityTypes: ["INSendMessageIntent"],
        // Lets animations run at 120 fps on ProMotion iPhones instead of 60.
        CADisableMinimumFrameDurationOnPhone: true,
      },
    },
    android: {
      // Permanent once the first build is uploaded to Google Play.
      package: "app.podsapp.pods",
      adaptiveIcon: {
        backgroundColor: "#F6F1E7",
        foregroundImage: "./assets/android-icon-foreground.png",
        backgroundImage: "./assets/android-icon-background.png",
        monochromeImage: "./assets/android-icon-monochrome.png"
      }
    },
    web: {
      favicon: "./assets/favicon.png"
    },
    extra: {
      eas: {
        // Links builds to the EAS project; push notifications need it too
        // (src/services/notifications.ts).
        projectId: "a7e1475d-7719-4b15-ba48-6ce9ba76668b",
      },
    },
  },
};
