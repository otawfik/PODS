# Inline Form Errors (PR 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 22 `Alert.alert` calls on the five forms (Sign-up, Log in with forgot/reset, Verify email, Create pod, Create activity) with inline messages: field errors under the field, server errors and confirmations as a note in the form.

**Architecture:** Two small shared components (`FieldError`, `FormMessage`) and one pure helper (`friendlyError`) that turns Supabase's raw messages into student-friendly copy. Each screen keeps a `Record<field, string>` of errors plus one form message, validates on submit, and clears a field's error when that field changes.

**Tech Stack:** Expo SDK 58, React Native 0.88, TypeScript 6 strict, Jest (jest-expo) + RNTL 14.

**Spec:** `docs/superpowers/specs/2026-12-21-ui-polish-foundation-design.md` ("Decided: Validation", "Two PRs: (2)").

**Branch:** `feat/inline-form-errors`, stacked on `feat/ui-polish-foundation` (PR #13). The PR targets that branch until #13 merges.

## Global Constraints

- "Validation: an inline `FieldError` under the field, cleared on edit. Server errors (network, wrong code) also go inline at the form's foot; confirmations like 'Code sent' stay as short inline notes, not alerts." (spec)
- CLAUDE.md: never `Alert.alert` for validation errors; no `any` in new code (`catch (err: unknown)`); no raw hex outside `src/constants/colors.ts`; `Text`/`TextInput` from `src/components/Typography`.
- Copy is exactly the table below (UX copy pass, 2026-12-22). No titles like "Error" or "Failed".
- No behaviour change beyond how messages are shown: same services, same navigation, same data.

### Copy

| Key | Text |
|---|---|
| nameRequired | Enter your name. |
| eduEmail | Use your .edu college email. |
| passwordShort | Use at least 6 characters. |
| emailRequired | Enter your email. |
| passwordRequired | Enter your password. |
| forgotNeedsEmail | Enter your email first, then tap Forgot Password? |
| codeSent | We sent a code to {email}. |
| codeResent | New code sent to {email}. |
| sendFailed | Couldn't send the code. Check your connection and try again. |
| codeRequired | Enter the 6-digit code from the email. |
| podName | Give your pod a name. |
| podDescription | Add a short description. |
| activityTitle | Give your activity a title. |
| noPod | Open a pod first, then post an activity from there. |
| podSaveFailed | Couldn't create your pod. {friendly} |
| activitySaveFailed | Couldn't post your activity. {friendly} |

`friendlyError` mapping (case-insensitive substring on the message):

| Raw contains | Returns |
|---|---|
| `invalid login credentials` | That email and password don't match. Try again or reset your password. |
| `expired` or `invalid` + (`token` or `otp` or `code`) | That code is wrong or has expired. Check the email or send a new code. |
| `rate limit` or `for security purposes` | Too many tries. Wait a minute, then try again. |
| `network request failed` or `failed to fetch` | You're offline. Check your connection and try again. |
| anything else, non-empty | the message unchanged |
| empty / not an Error / not a string | the `fallback` argument, default `Something went wrong. Try again.` |

## Review Focus

1. A field error that stays after the student fixes that field: each form test edits the field and asserts the error is gone.
2. A server error left showing after the student edits or resubmits: the form message clears on any field edit and on submit. Tested on Log in.
3. VoiceOver never hears the error: `FieldError`/`FormMessage` announce on appear. Tested in the component test.
4. A thrown value that isn't an `Error` (string, `undefined`, Supabase object): `friendlyError` returns the fallback or the string. Tested.
5. A long server message cut off: no `numberOfLines` on either component. Covered by review only.

---

### Task 1: Shared pieces

**Files:**
- Create: `src/utils/friendlyError.ts`, `src/components/FieldError.tsx`, `src/components/FormMessage.tsx`
- Test: `__tests__/friendlyError.test.ts`, `__tests__/FormFeedback.test.tsx`, extend `__tests__/colorContrast.test.ts`

**Interfaces:**
- Produces: `friendlyError(err: unknown, fallback?: string): string`
- Produces: `FieldError({ message }: { message?: string | null })` renders nothing for an empty message; otherwise danger-colored text, `accessibilityRole="alert"`, `accessibilityLiveRegion="polite"`, and calls `AccessibilityInfo.announceForAccessibility(message)` when the message changes to a non-empty value.
- Produces: `FormMessage({ message, tone }: { message?: string | null; tone: 'error' | 'success' })`, same announce rules; `error` uses `colors.danger`, `success` uses `colors.success`.

- [ ] **Step 1: Write the failing tests**
  - `friendlyError`: each row of the mapping table; `friendlyError('plain string')` → `'plain string'`; `friendlyError(undefined)` → default fallback; `friendlyError(new Error(''), 'X')` → `'X'`.
  - `FieldError`: `message=""` renders no text; `message="Enter your name."` is found by `getByRole('alert', { name: 'Enter your name.' })` and `AccessibilityInfo.announceForAccessibility` was called with it.
  - `FormMessage`: `tone="success"` text has `color: colors.success` (light theme).
  - Contrast: `danger` and `success` on `background` are ≥ 4.5:1 in both themes.
- [ ] **Step 2: Run** `npx jest __tests__/friendlyError.test.ts __tests__/FormFeedback.test.tsx __tests__/colorContrast.test.ts`. Expected: FAIL, modules not found (contrast may already pass).
- [ ] **Step 3: Implement** the three files; font size 13, `marginTop: 6` for `FieldError`; `FormMessage` 14 pt with `marginBottom: 16`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** "Inline form feedback: FieldError, FormMessage, friendlyError".

### Task 2: Sign-up

**Files:** Modify `src/screens/auth/RegisterScreen.tsx`; Test `__tests__/AuthForms.test.tsx`

**Interfaces:** Consumes Task 1.

- [ ] **Step 1: Failing tests** in the Sign-up describe:
  - Submitting empty shows `Enter your name.`, `Use your .edu college email.` and `Use at least 6 characters.` together; `registerUser` not called; `Alert.alert` not called.
  - Typing in Display Name clears `Enter your name.` only.
  - `registerUser` rejecting with `Error('Email rate limit exceeded')` shows `Too many tries. Wait a minute, then try again.`
- [ ] **Step 2: Run** `npx jest __tests__/AuthForms.test.tsx`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Validate all three fields at once and show every error, not only the first. The live `.edu` check keeps working through the same `errors.email`. Inputs with an error get `inputError` (border `colors.danger`). The server error is a `FormMessage tone="error"` above the Create Account button.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** "Sign-up: inline field and server errors".

### Task 3: Log in, forgot and reset password

**Files:** Modify `src/screens/auth/LoginScreen.tsx`; Test `__tests__/AuthForms.test.tsx`

- [ ] **Step 1: Failing tests** in the Log in describe:
  - Empty submit shows `Enter your email.` and `Enter your password.`; no `loginUser` call.
  - `loginUser` rejecting with `Error('Invalid login credentials')` shows the mapped text; typing in Password clears it.
  - Forgot Password? with no email shows `Enter your email first, then tap Forgot Password?` under the email field.
  - Forgot Password? with an email: `sendPasswordResetCode` resolves, the reset screen shows `We sent a code to me@bu.edu.`
  - On the reset screen, `Set New Password` with an empty code shows `Enter the 6-digit code from the email.`; `resetPasswordWithCode` rejecting with `Error('Token has expired or is invalid')` shows the mapped code text under the code field.
- [ ] **Step 2: Run** `npx jest __tests__/AuthForms.test.tsx`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.** Separate error state for the log-in form and the reset form. "Resend code" on the reset screen sets the success note (`codeSent`) again, or `sendFailed`/friendly on failure. Remove the "Password updated" alert (signing in confirms it). The `submitting` ref guard stays.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** "Log in and password reset: inline errors and notes".

### Task 4: Verify email

**Files:** Modify `src/screens/auth/VerifyEmailScreen.tsx`; Test: create `__tests__/VerifyEmailScreen.test.tsx`

- [ ] **Step 1: Failing tests:** short code shows `Enter the 6-digit code from the email.`; `verifyEmailCode` rejecting with `Error('Token has expired or is invalid')` shows the mapped text; typing clears it; `resendVerificationCode` resolving shows `New code sent to {email}.`; rejecting with `Error('Network request failed')` shows `You're offline. Check your connection and try again.`
- [ ] **Step 2: Run** `npx jest __tests__/VerifyEmailScreen.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** Field error under the code input; resend note and resend error as `FormMessage` under the Resend button. The code input gets an `accessibilityLabel="Verification code"`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** "Verify email: inline errors and resend note".

### Task 5: Create pod and Create activity

**Files:** Modify `src/screens/pods/CreatePodScreen.tsx`, `src/screens/discover/CreateActivityScreen.tsx`; Test: create `__tests__/CreateForms.test.tsx`

- [ ] **Step 1: Failing tests:**
  - Create pod: tapping Create empty shows `Give your pod a name.` and `Add a short description.`; `createPod` not called. `createPod` rejecting with `Error('Network request failed')` shows `Couldn't create your pod. You're offline. Check your connection and try again.`
  - Create activity: Post with no title shows `Give your activity a title.`; with a title and no `podId` shows `Open a pod first, then post an activity from there.`; `createActivity` rejecting shows `Couldn't post your activity. …`
- [ ] **Step 2: Run** `npx jest __tests__/CreateForms.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** The form-level message sits at the top of the scroll view (the header's Create/Post is far from the form's foot), and the scroll view scrolls to the top when it appears. Field inputs get `accessibilityLabel`s ("Pod Name", "Description", "Activity Title").
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** "Create pod and activity: inline errors".

## Final checks

- Run: `npm run lint && npm run typecheck && npm test && npm run test:db`. Expected: all pass.
- Run: `grep -n "Alert.alert" src/screens/auth/*.tsx src/screens/pods/CreatePodScreen.tsx src/screens/discover/CreateActivityScreen.tsx`. Expected: no output.
