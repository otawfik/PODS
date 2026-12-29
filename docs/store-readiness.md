# Store readiness — updated December 28, 2026

## Decisions
- **Domain:** `podsapp.app` (Cloudflare Registrar, Christian's Cloudflare account; Omar to be invited as Super Administrator). `joinpods/getpods/usepods.app` and all `.com` variants were taken.
- **Support email:** `support@podsapp.app` → Cloudflare Email Routing → Christian's Gmail (receive only; catch-all disabled so unknown addresses bounce). Tested working.
- **Bundle ID / package:** `app.podsapp.pods` (iOS and Android). Permanent after the first store upload.
- **App name:** "Pods App" on the App Store, "Pods" on the Home Screen. Known risks: an existing App Store app "Pods: Groups & Communities" (RAG Inc., general group app, 1 rating, last updated May) and the PODS storage brand. Plan: USPTO search + short trademark consult before public launch.
- **Operator named in the policies:** "Omar Tawfik and Christian Johnson" (Christian's legal surname is Johnson). Age: **18+**. Governing law: Massachusetts.
- **Apple developer account:** individual (Christian or Omar) for now; App Transfer to the LLC later.
- **LLC:** form where the founders actually operate. A Massachusetts LLC costs $500 to file plus $500 a year; forming elsewhere still requires foreign registration in the home state. Get a lawyer/CPA consult.
- **Recommendations:** keyword ranking for now; Claude (`claude-haiku-5-5`) later, with a spend limit.
- **Edge Functions:** `delete-account` and `recommend-pods` deployed to `utnezmiwsftmcijwuika`; `send-push` deployed December 28. Migrations through `20261208000000` are applied to that project.
- **Builds:** EAS Build + EAS Submit; Xcode only for the iOS Simulator.
- **Content filter policy:** severe terms (slurs, explicit sexual terms, self-harm taunts) blocked everywhere; ordinary profanity blocked in public text (pod names/descriptions, activity titles/tags/place names, profiles) but **allowed in chat**.
- **Reviewer access:** sign-in is email + password, so the App Review demo account is an ordinary account whose email is added to `public.signup_email_allowlist` (the `.edu` gate's exception list).

## Built (all on `main`, pushed to GitHub as of Dec 10)
- `site/`: podsapp.app home, `/privacy`, `/terms` (zero-tolerance community guidelines, Apple EULA section), `/support`, `/delete-account`, `_redirects`. Campus Paper style. Host on Cloudflare Pages (direct upload of `site/`, custom domain `podsapp.app`). See `site/README.md`.
- In-app: terms agreement line at sign-up; Profile → "About Pods" links (`src/constants/links.ts`).
- `app.config.js`: name "Pods", slug `pods`, owner `pods-team`, bundle ID/package, phone-only, `usesNonExemptEncryption: false`, foreground-only location string, EAS project ID.
- `eas.json`: development / development-simulator / preview / production profiles; remote app versioning with auto-increment.
- Content filter (`20261210000000_content_filter.sql` + harassment terms as severe), with tests. Known limits: `f*ck`-style self-censoring passes; "chink" also blocks "chink in the armor"; reports, blocks and 24-hour review are the backstop.

## Open before submission
**Done (December 28)**
- Apple Developer enrollment (Omar, individual). Build 1.0.0 (3) is on TestFlight and selected for version 1.0.
- Content filter is live. `site/` is live on `podsapp.app`.
- App Store Connect: listing text, categories, 18+ age rating, free, United States only. Privacy answers are filled in but not published.
- `send-push` is deployed with its secrets. Delivery to a real phone is still to be confirmed.
- Reviewer login `review@podsapp.app` and its private demo pods (`supabase/review-demo.sql`) are live. Two of the activities end within hours, so run the file again right before each submission.

**Blocking**
- Reviewer password in App Store Connect (never in this repo).
- Content Rights answer, and publishing the privacy answers.
- iPhone screenshots.
- Supabase plan: a free-tier project pauses after a week of inactivity; upgrade or keep it active so it is up during review.

**Before the pilot / public launch**
- Policies reviewed (BU law-student clinic); Claude is not a lawyer.
- Move verification/reset emails off personal Gmail SMTP to a domain sender (e.g. Resend, `no-reply@podsapp.app`).
- Moderation routine: who checks reports, and how, within 24 hours.
- Trademark search on "Pods".
