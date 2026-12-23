# UI polish foundation, PR 1: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every tap in Pods springs and (on key actions) buzzes, every tappable thing is 44 pt with a label, back buttons are iOS chevrons, the tab bar follows the safe area, and lint is clean.

**Architecture:** Three shared building blocks (`haptics` helper, `PressableScale`, `BackButton`) in `src/`, then a sweep that swaps them in where the screens hand-roll the same thing. No visual tokens change; the chosen look restyles the blocks later.

**Tech Stack:** Expo SDK 58, React Native 0.88 `Animated` + `Pressable` + `AccessibilityInfo`, `expo-haptics`, React Navigation 7, Jest + @testing-library/react-native.

**Spec:** `docs/superpowers/specs/2026-12-21-ui-polish-foundation-design.md`

## Global Constraints

- Press spring scales to 0.97, native driver; no spring when Reduce Motion is on.
- Haptics: light impact on join/request/send/create; success notification when the action completes; all through `src/utils/haptics.ts`.
- Minimum touch target 44×44 pt (`minHeight`/`minWidth`, never fixed `height` around text).
- Icon-only buttons get `accessibilityLabel`; custom pressables get `accessibilityRole="button"`.
- No `any` in new code; no raw hex outside `src/constants/colors.ts`; `Text` from `src/components/Typography`.
- Keep the PR under ~400 changed lines (excluding `package-lock.json`).
- Before the PR: `npm run lint && npm run typecheck && npm test && npm run test:db` all pass, lint with 0 warnings.

## Review Focus

1. Reduce Motion on: pressing still fires `onPress`, but no scale animation runs. (Test in Task 2.)
2. Haptics unavailable (web, simulator, a phone with haptics off): the helper resolves quietly and the action still happens. (Test in Task 1.)
3. A disabled `PressableScale`: no `onPress`, no haptic. (Test in Task 2.)
4. Join button inside a pressable card: tapping "Request to join" calls `onRequestJoin` only, not the card's `onPress`. (Test in Task 4.)
5. Largest accessibility text: buttons grow with the text because targets use `minHeight`. (Checked in Task 4's review of styles; no test.)

---

### Task 1: Haptics helper

**Files:**
- Create: `src/utils/haptics.ts`
- Test: `__tests__/haptics.test.ts`
- Modify: `package.json`, `package-lock.json` (via `npx expo install expo-haptics`)

**Interfaces:**
- Produces: `export function tap(): Promise<void>` (light impact), `export function success(): Promise<void>` (success notification), `export function warn(): Promise<void>` (warning notification). Each never rejects. `export type HapticKind = 'tap' | 'success' | 'warn'` and `export function play(kind: HapticKind): Promise<void>`.

- [ ] **Step 1: Install** `npx expo install expo-haptics`; expect it added to `dependencies` at the SDK 58 version.
- [ ] **Step 2: Write failing tests** in `__tests__/haptics.test.ts` with `jest.mock('expo-haptics', …)`:
  - `tap()` calls `impactAsync(ImpactFeedbackStyle.Light)` once.
  - `success()` calls `notificationAsync(NotificationFeedbackType.Success)`.
  - `play('warn')` calls `notificationAsync(NotificationFeedbackType.Warning)`.
  - when `impactAsync` rejects, `await tap()` resolves (no throw).
- [ ] **Step 3: Run** `npx jest __tests__/haptics.test.ts` → FAIL (module not found).
- [ ] **Step 4: Implement** `src/utils/haptics.ts`; skip the call when `Platform.OS === 'web'`; wrap each call in try/catch.
- [ ] **Step 5: Run** the test → PASS.
- [ ] **Step 6: Commit** `git add -- package.json package-lock.json src/utils/haptics.ts __tests__/haptics.test.ts && git commit -m "Add haptics helper"`

### Task 2: `useReduceMotion` and `PressableScale`

**Files:**
- Create: `src/hooks/useReduceMotion.ts`, `src/components/PressableScale.tsx`
- Test: `__tests__/PressableScale.test.tsx`

**Interfaces:**
- Consumes: `play(kind: HapticKind)` from Task 1.
- Produces:
  - `export function useReduceMotion(): boolean` — initial value from `AccessibilityInfo.isReduceMotionEnabled()`, updates on the `reduceMotionChanged` event.
  - `export default function PressableScale(props: PressableScaleProps)` where `PressableScaleProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; haptic?: HapticKind | false; scaleTo?: number }`. Defaults: `haptic = false`, `scaleTo = 0.97`, `accessibilityRole = 'button'`.

- [ ] **Step 1: Write failing tests** (`jest.mock('../src/utils/haptics')`):
  - `pressing calls onPress` — `fireEvent.press(getByRole('button'))` → `onPress` called once.
  - `plays the haptic it is given` — `haptic="tap"` → `play` called with `'tap'`; default → `play` not called.
  - `disabled does nothing` — `disabled` → neither `onPress` nor `play` called.
  - `reduce motion skips the spring` — mock `AccessibilityInfo.isReduceMotionEnabled` → `true`, spy `Animated.spring`; after `pressIn` + `press`, `Animated.spring` not called and `onPress` called.
  - `passes accessibilityLabel through` — `getByLabelText('Join')` finds it.
- [ ] **Step 2: Run** `npx jest __tests__/PressableScale.test.tsx` → FAIL.
- [ ] **Step 3: Implement** the hook, then the component: an `Animated.View` holding the `Pressable`'s children; `onPressIn` springs to `scaleTo`, `onPressOut` springs to 1 (`useNativeDriver: true`); both skipped when reduce motion is on. `onPress` fires `play(haptic)` (not awaited) then the caller's `onPress`.
- [ ] **Step 4: Run** the test → PASS.
- [ ] **Step 5: Commit** `git commit -m "Add PressableScale with spring, haptics and Reduce Motion"` (stage the three files by path).

### Task 3: `BackButton` and its six call sites

**Files:**
- Create: `src/components/BackButton.tsx`
- Test: `__tests__/BackButton.test.tsx`
- Modify: `src/screens/discover/ActivityDetailScreen.tsx`, `src/screens/pods/PodDiscoveryScreen.tsx`, `src/screens/messages/ChatScreen.tsx` (two headers), `src/screens/host/JoinRequestsScreen.tsx`, `src/screens/pods/PodDetailScreen.tsx`

**Interfaces:**
- Consumes: `PressableScale` from Task 2.
- Produces: `export default function BackButton(props: { color?: string; onPress?: () => void; style?: StyleProp<ViewStyle> })`. Default `onPress` is `navigation.goBack()` from `useNavigation()`; default color `colors.text`. Renders Ionicons `chevron-back` size 28 in a 44×44 target, `accessibilityLabel="Back"`.

- [ ] **Step 1: Write failing tests** (mock `@react-navigation/native`'s `useNavigation` to return `{ goBack }`): `getByLabelText('Back')` exists with role button; pressing calls `goBack`; a passed `onPress` is called instead of `goBack`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Replace** each hand-made back `TouchableOpacity` + `arrow-back` icon with `<BackButton />`, passing `color={colors.onInk}` on the Activity Detail hero and `color={colors.white}` on the Pod Detail banner (replaces the raw `"#FFFFFF"`). Remove styles that only served the old button.
- [ ] **Step 6: Run** `npx jest __tests__/ActivityDetailScreen.test.tsx __tests__/BackButton.test.tsx` → PASS; `grep -rn "arrow-back" src` → no results.
- [ ] **Step 7: Commit** `git commit -m "iOS back button: chevron, 44 pt, labelled"`.

### Task 4: Cards, join buttons and touch targets

**Files:**
- Modify: `src/components/ActivityCard.tsx`, `src/components/PodCard.tsx`, `src/components/CategoryChip.tsx`, `src/components/LocationPicker.tsx`, `src/screens/discover/DiscoverScreen.tsx`, `src/screens/messages/ChatScreen.tsx`, `src/screens/pods/PodDiscoveryScreen.tsx`, `src/screens/messages/MessagesScreen.tsx`, `src/screens/pods/CreatePodScreen.tsx`, `src/screens/pods/PodDetailScreen.tsx`
- Test: `__tests__/ActivityCard.test.tsx`

**Interfaces:**
- Consumes: `PressableScale` (Task 2).

- [ ] **Step 1: Write failing test** in `__tests__/ActivityCard.test.tsx`: `pressing Request to join does not open the card` — press the "Request to join" button → `onRequestJoin` called once, `onPress` not called. Also assert the card itself has `accessibilityRole="button"` (find by role with the activity title as accessible name via `accessibilityLabel={activity.title}` on the card).
- [ ] **Step 2: Run** → FAIL (card has no role).
- [ ] **Step 3: Implement:**
  - `ActivityCard`, `PodCard`: outer `TouchableOpacity` → `PressableScale` (no haptic), `accessibilityLabel` = title / pod name; join buttons → `PressableScale haptic="tap"`, `minHeight: 44`.
  - Raise to `minHeight: 44` (and `minWidth: 44` for icon buttons): Discover filter chips (32/36), `CategoryChip`, `LocationPicker` button (32), Chat send button (36 → 44), PodDiscovery icon (24), ActivityMap control (36).
  - Chat send button: `PressableScale haptic="tap"` with `accessibilityLabel="Send message"`.
  - Every remaining icon-only `TouchableOpacity` in `src/` gets an `accessibilityLabel` (find them with `grep -rn -A2 "<TouchableOpacity" src | grep -B1 Ionicons`).
  - Raw hex in `.tsx`: `'#FFFFFF'` → `colors.white`, `'#000'` → `colors.black` in `MessagesScreen`, `CreatePodScreen`, `PodDetailScreen`, `CategoryChip`, `AvatarInitials`.
- [ ] **Step 4: Run** `npm test` → all PASS.
- [ ] **Step 5: Check** `grep -rnE "'#[0-9A-Fa-f]{3,8}'" src --include=*.tsx | grep -v constants` → no results.
- [ ] **Step 6: Commit** `git commit -m "Spring cards, 44 pt targets, labels on icon buttons"`.

### Task 5: Safe-area tab bar and clean lint

**Files:**
- Modify: `src/navigation/MainTabs.tsx`, `src/screens/discover/ActivityDetailScreen.tsx`, `src/screens/host/JoinRequestsScreen.tsx`, `src/screens/pods/PodDetailScreen.tsx`, the six test files flagged by `no-require-imports`

- [ ] **Step 1:** In `MainTabs`, delete `height`, `paddingBottom`, `paddingTop` from `tabBarStyle` so React Navigation applies the safe-area inset; keep colors and the 1 px top border.
- [ ] **Step 2:** Fix the five `react-hooks/exhaustive-deps` warnings by wrapping `load` in `useCallback` with its real deps (or moving it inside the effect) and extracting the complex dependency to a variable. Behavior must not change: the same loads run on the same triggers.
- [ ] **Step 3:** Silence `no-require-imports` only inside `jest.mock` factories: add `__tests__/**` to the ESLint override in `eslint.config.js` that disables `@typescript-eslint/no-require-imports` (jest factories can't use `import`).
- [ ] **Step 4: Run** `npm run lint` → `0 problems`; `npm run typecheck` → no output; `npm test` → all PASS.
- [ ] **Step 5: Commit** `git commit -m "Tab bar follows safe area; lint clean"`.

### Task 6: Full check

- [ ] **Step 1: Run** `npm run lint && npm run typecheck && npm test && npm run test:db` → all pass.
- [ ] **Step 2: Run** `git diff --stat main...HEAD -- . ':!package-lock.json' ':!docs'` → under ~400 lines changed.
