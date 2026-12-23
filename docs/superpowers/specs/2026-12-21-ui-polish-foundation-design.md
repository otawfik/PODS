# UI polish foundation: design

Date: 2026-12-21 · Branch: `feat/ui-polish-foundation`

## Intent

Omar wants Pods to feel polished and look very good before the App Store
submission. The visual direction (one of four mockups: Campus Paper elevated,
Night edition, Native clean, Sticker zine) is still his to pick. This piece
is the work that every direction needs, so it can start now and the chosen
look lands on top of it.

## Goals

- Every tap feels alive: pressed cards and buttons spring, key actions give
  a haptic tap. Reduce Motion turns the spring off.
- Forms show errors inline under the field, not in pop-up alerts (also a
  CLAUDE.md rule the auth and create forms break today).
- Every tappable thing is at least 44×44 points; icon-only buttons have an
  accessibility label.
- Back buttons look and behave like iOS (chevron, 44 pt, labelled "Back").
- The tab bar sizes itself from the safe area instead of fixed numbers.
- Lint is clean (today: 11 warnings).

## Non-goals

- Colors, fonts, card layouts, Home layout, Pod page restructure, app icon:
  these depend on the look and come after Omar picks.
- New features or backend changes.

## Anti-goals

- Anything that changes what a screen does or the data it loads.
- Adding a library the chosen look might not want (gradients, blur, images).

## Constraints

- Expo SDK 58, React Native 0.88, React Navigation 7 native stack.
- Runs in Expo Go and the EAS dev client. `expo-haptics` is in Expo Go, so
  no native rebuild is needed to try it.
- CLAUDE.md rules: no `any` in new code, no raw hex outside the colors file,
  `Text` from `components/Typography`, PRs under ~400 lines.
- No simulator or web build on this Mac: verification is lint, typecheck,
  Jest, plus Omar on his phone.

## Approaches

1. **Shared building blocks, then sweep the screens (picked).** Add
   `PressableScale`, `BackButton`, `FieldError` and a `haptics` helper, then
   replace the ad-hoc `TouchableOpacity`s and alerts screen by screen. One
   place to restyle when the look lands.
2. **Fix each screen in place.** Quicker per screen, but the look change
   would then touch every screen again.
3. **Wait for the look and do it all at once.** No wasted work, but nothing
   moves until Omar picks, and the PR would be far over 400 lines.

## Decided

- Motion: a spring to scale 0.97 on press in, built on React Native's own
  `Animated` with the native driver (builder's call: no new animation
  library until the chosen look needs gestures); off when Reduce Motion is on. Haptics: light impact on join/request/send/create, success
  notification when an action completes, through one helper so it can be
  muted in one place.
- Validation: an inline `FieldError` under the field, cleared on edit.
  Server errors (network, wrong code) also go inline at the form's foot;
  confirmations like "Code sent" stay as short inline notes, not alerts.
- Two PRs: (1) motion, touch, back button, tab bar, a11y labels, lint;
  (2) inline validation on Register, Login, Verify email, Create pod,
  Create activity.

## Left to the builder

- Exact spring constants and which buttons get which haptic.
- Test shape: unit tests for `PressableScale` (fires onPress, has role) and
  for each form's inline errors.

## Later decision (2026-12-21, after the Expo animation skill)

Press feedback moved from React Native's `Animated` to **Reanimated 4**: a CSS transition on `transform` (120 ms, cubic-bezier(0.23, 1, 0.32, 1)) on the UI thread, with Reduce Motion dimming instead of shrinking. This adds the native modules `react-native-reanimated` and `react-native-worklets` (and `expo-haptics`), so any existing EAS development build must be rebuilt; Expo Go SDK 58 already includes them.

