# PRD: Pods v1 (App Store launch at Boston University)

> Version: V0.1
> Date: 2026-12-23
> Authors: Omar Tawfik, Christian Johnson (drafted with Claude)
> Related: [Problem Framing](1-problem-framing.md) · [SRD](2-srd.md) · App Store listing `docs/app-store-listing.md` (PR #17)

---

## 1. Revision History

| Version | Date | Author | Change |
|--------|------|--------|--------|
| V0.1 | 2026-12-23 | Omar Tawfik (with Claude) | First draft, written from the code on `main`, open PRs #13–#17 and the roadmap |

## 2. Background

Pods is an iPhone app where college students post time-bound plans with a set number of spots inside interest groups ("pods"), and verified classmates request to join. v1 goes straight to the public App Store, limited to `.edu` emails and launching at Boston University. Most of v1 is already built. This PRD records what v1 must do, so the submission, the reviewer demo and launch QA can check against one list. The why is in the Problem Framing; scope and phasing are in the SRD.

## 3. Summary

| Item | Detail |
|------|--------|
| Requirement | Pods v1, iOS App Store submission |
| Designs | Campus Paper theme in the app (`src/constants/colors.ts`); mockups canvas https://claude.ai/artifact/NaWJBpZNs3s2y9y3Wpb672 (look A = current direction) |
| Platform | iOS (iPhone only, `supportsTablet: false`). Android later. |
| Language | US English |
| Screens | Welcome, Create Account, Verify Email, Log In (and reset); Home; My Pods, Pod Discovery, Pod Detail, Create Pod; Activity Detail, Create Activity, Join Requests; Messages, Chat; Profile |
| Core function | Post a plan with spots in a pod or to your campus; classmates request to join; the host approves; the group chats until the plan ends |

## 4. Product Requirements

### 4.0 User Flow

| Step | Screen | User action | Key metric | Branch |
|------|--------|-------------|-----------|--------|
| 1 | Welcome → Create Account | Enter display name, `.edu` email, password (≥ 6 characters) | Sign-up starts | Non-.edu email → error under the field; the server hook also rejects it |
| 2 | Verify Email | Enter the 6-digit code from the email | Verified accounts | Wrong or expired code → inline error; Resend code |
| 3 | Home | See activities at my university and in my pods; pod suggestions | — | Empty → prompt to join a pod or post an activity |
| 4 | Pod Discovery / Pod Detail | Join a public pod, or enter an invite code for a private one | Share of sign-ups who join a pod within 24 h | Already a member → open the pod |
| 5 | Activity Detail | Tap **Request to join** | Requests per activity | Auto-approve → joined immediately; full → can't request |
| 6 | Join Requests (host) | Approve or decline | Share of activities with at least 1 approved join | Declined → requester sees it |
| 7 | Chat | Message the people going | Messages per activity | Locks when the activity ends; deleted after 24 h |
| 8 | Profile | Edit profile, mute pods, block list, log out, delete account | — | Delete → confirm → account and data removed immediately |

Data passed between screens: Home → Activity Detail passes `activityId`. Pod Detail → Create Activity passes `podId`. Activity Detail → Chat passes `activityId`. Activity Detail → Join Requests passes `activityId` (host only).

### 4.1 Frontend (iOS app)

**Accounts**
- Sign-up is only for emails on a known university domain. The university comes from the domain on the server and can't be edited.
- Verification and password reset use a 6-digit code typed into the app (no links).
- Errors appear under the field and clear when that field is edited. Server errors are in plain words (PR #14).
- Buttons that send a request ignore a second tap while the first is still running (PR #15).
- Autofill offers saved passwords on Log In and suggests strong ones on Create Account.

**Pods**
- Create: name, description, category, color, public or private. A private pod gets an invite code.
- Join a public pod in one tap, or a private pod with its invite code. Leave a pod.
- Roles: owner and admins. Admins can delete activities in the pod and grant or remove admin. The last admin can't leave without handing over.
- Per-pod mute stops push notifications from that pod.

**Activities**
- Create from a pod: title, category, tags, start and end time, number of spots, visibility (pod only, or everyone at my university), auto-approve on or off, optional place (typed name or address, "Use my location", map pin).
- Activity Detail shows the host, time, place and map, spots left, who's going, and **Request to join** / **Request Pending…** / joined / full states.
- Hosts see pending requests and approve or decline. Capacity is enforced on the server, so two people can't take the last spot.
- An activity expires at its end time (the server job runs every minute). Expired activities leave the feeds.

**Chat**
- Pod chat for members; activity chat for the host and approved participants.
- Messages update in real time. The Messages tab lists chats with previews.
- Activity chat locks at the end and is deleted 24 hours later (CJ's `feat/chat-expiry-24h`).

**Safety**
- Report a user, pod, activity or message with a reason and optional details (limit 20 reports a day).
- Block hides chat messages and university-wide activities in both directions and stops join requests and pushes. The blocked list is on Profile.
- Content filter: severe terms are blocked everywhere; ordinary profanity is blocked in public text (names, descriptions, titles, tags, profiles) but allowed in chat.
- Delete account from Profile, with a confirmation.

**Feel and accessibility (PR #13)**
- Cards and buttons scale slightly on press. A haptic fires on join and create. Reduce Motion falls back to dimming.
- Tap targets are at least 44 pt. Icon buttons have VoiceOver labels and roles. A join action is available from a card with VoiceOver.
- Light and dark themes. Text uses Fraunces for headings and Inter for body.

**Acceptance criteria**
- [ ] A `gmail.com` email at Create Account shows an error under the email field, and no account is created.
- [ ] A wrong 6-digit code shows "wrong or expired code" under the field. **Resend code** sends a new code and shows a green note.
- [ ] Tapping **Log In** twice quickly sends one request.
- [ ] A user at `bu.edu` never sees a university-wide activity from another university.
- [ ] With 1 spot left and two users requesting at the same moment on an auto-approve activity, exactly one gets in.
- [ ] After an activity's end time, it disappears from Home within 2 minutes and its chat no longer accepts messages.
- [ ] A blocked user's chat messages are hidden, and they can't request to join my activities.
- [ ] Posting a pod named with a severe term fails with an inline error. The same word in a chat message is blocked; ordinary profanity in chat is allowed.
- [ ] Delete account removes the profile, sent messages and hosted activities. Signing in again with the same email fails.
- [ ] Every screen shows a loading state, an empty state and an error state with a retry.
- [ ] At the largest Dynamic Type size, no button text is cut off on an iPhone SE.

### 4.2 Data and business logic

- **Visibility (RLS):** public pods are readable by signed-in users. Private pods are readable by members. Pod-only activities are readable by pod members. University-wide activities are readable by users whose `current_university()` matches. Chats are readable only by participants.
- **Feed ordering:** Home shows upcoming and ongoing activities by start time. > ⚠️ TBD: confirm the exact ordering and filters with the code owner.
- **Suggestions:** the `recommend-pods` Edge Function ranks open pods at my university against my interests, major and bio, cached per student. In v1 production, use keyword ranking only: the privacy policy says suggestions run on our servers, so `ANTHROPIC_API_KEY` stays unset until the policy changes.
- **Expiry:** a `pg_cron` job expires activities past their end time. Join requests expire with the activity.
- **Fallbacks:** if suggestions fail, show the pod list without ranking. If push isn't permitted, the app still works and shows state on refresh.

### 4.3 Admin and moderation

- No admin web app in v1. Reports and content are reviewed in the Supabase dashboard (the `reports` table, which snapshots the reported content).
- **Moderator of record:** support@podsapp.app. > ⚠️ TBD: name who checks reports every day (24-hour response).
- **Reviewer access:** the demo account's email is added to `public.signup_email_allowlist` so it can sign up without `.edu`.

### 4.4 Backend and API

**Product summary**
- All business rules are server-side RPCs: `create_pod`, `join_pod`, `join_pod_with_code`, `leave_pod`, `grant_pod_admin`, `remove_pod_admin`, `delete_pod`, `create_activity`, `request_join_activity`, `approve_join_request`, `reject_join_request`, `leave_activity`, `delete_activity`, `report_content`, `block_user`, `unblock_user`, `set_pod_mute`, `register_push_token`.
- Auth: Supabase Auth with email codes and a `before user created` hook (`.edu` or the allowlist).
- Edge Functions: `recommend-pods`, `send-push` (drains `notification_outbox` to the Expo Push API), `delete-account`.
- Performance expectation: Home loads in under 1 s on campus Wi-Fi with BU-scale data (hundreds of activities).

**Technical detail**
> ⚠️ To be filled in by the dev lead: confirm migrations through `20261210000100` are applied to project `utnezmiwsftmcijwuika`; deploy `send-push` with `EXPO_ACCESS_TOKEN` after the first EAS build; decide between Supabase Pro and keeping the free tier active.

### 4.6 Content rules (user-generated content)

- Text only in v1: no photo or file uploads.
- The content filter applies to pod names and descriptions, activity titles, tags and place names, profiles and chat (see §4.1 Safety).
- Community guidelines and zero-tolerance terms are at podsapp.app/terms. Violating content is removed and users are banned on report review.

## 5. Data Requirements

### 5.1 Event tracking

No analytics SDK in v1: the privacy policy promises no third-party analytics or tracking. The SRD §6 metrics come from SQL on existing tables (`profiles.created_at`, pod membership, `activities` participants and requests, `messages`). > ⚠️ TBD: write the saved queries once the targets are set.

### 5.2 A/B Testing

> ⚠️ TBD: none in v1.

## 6. Non-functional Requirements

### 6.1 Performance

Cold start to Home in under 3 s on an iPhone 12 or newer. Chat messages appear in under 1 s. Press feedback runs on the UI thread (Reanimated), at 120 fps on ProMotion iPhones.

### 6.2 Fallbacks and error handling

Every screen has an error state with retry. Offline errors are in plain words. A failed push doesn't block the action. If the Supabase project is paused, sign-in fails, so the project must stay active during review.

### 6.3 Accessibility (ADA)

VoiceOver labels and roles on all controls; 44-pt targets; contrast ≥ 4.5:1 for text and ≥ 3:1 for field borders in both themes; errors announced to VoiceOver; Reduce Motion respected; Dynamic Type not disabled.

### 6.4 SEO

Not applicable to the app. The website (podsapp.app) carries meta and OG tags (website PR).

### 6.5 Security and privacy

- RLS on every table. Clients can update only `display_name`, `bio`, `profile_photo`, `major` and `interests`.
- Secrets live only in Supabase function secrets.
- Location is foreground-only and the viewer's position stays on the device; only a pin a host chooses to save is stored.
- No ads, no tracking, no advertising ID. App Privacy answers are in PR #17.

## 7. Launch Strategy

| Item | Detail |
|------|--------|
| Release method | Public App Store listing, sign-up limited to `.edu` (+ reviewer allowlist), launching at BU; manual release after approval |
| Dependencies | Merge #13 → #14 → #15, then CJ's chat-expiry branch, #16, #17 and the website PR; podsapp.app live (privacy and support URLs); Apple Developer enrollment in Omar's name; content-filter migration confirmed; demo account and fresh demo content; first `eas build -p ios --profile production` and TestFlight check; `send-push` deployed |
| Rollback | Server issues: fix forward with a migration or an OTA-safe JS fix. Bad build: remove from sale or ship a new build (EAS Update is not configured yet). > ⚠️ TBD |
| Launch date | > ⚠️ TBD |
