# Store readiness — updated December 10, 2026

## Decisions
- **Domain:** `podsapp.app` (Cloudflare Registrar, Christian's Cloudflare account; Omar to be invited as Super Administrator). `joinpods/getpods/usepods.app` and all `.com` variants were taken.
- **Support email:** `support@podsapp.app` → Cloudflare Email Routing → Christian's Gmail (receive only; catch-all disabled so unknown addresses bounce). Tested working.
- **Bundle ID / package:** `app.podsapp.pods` (iOS and Android). Permanent after the first store upload.
- **App name:** stays "Pods" for now. Known risks: an existing App Store app "Pods: Groups & Communities" (RAG Inc., general group app, 1 rating, last updated May) and the PODS storage brand. Plan: USPTO search + short trademark consult before public launch.
- **Operator named in the policies:** "Christian Johnson and Omar Tawfik" (Christian's legal surname is Johnson). Age: **18+**. Governing law: Massachusetts.
- **Apple developer account:** individual (Christian) for now; App Transfer to the LLC later.
- **LLC:** form where the founders actually operate. A Massachusetts LLC costs $500 to file plus $500 a year; forming elsewhere still requires foreign registration in the home state. Get a lawyer/CPA consult.
- **Recommendations:** keyword ranking for now; Claude (`claude-haiku-5-5`) later, with a spend limit.
- **Edge Functions:** `delete-account` and `recommend-pods` deployed to `utnezmiwsftmcijwuika`; `send-push` waits for a real (EAS) build. Migrations through `20261208000000` are applied to that project.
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
**Blocking**
- Run the content-filter migrations on the Supabase project (confirm in SQL Editor), then `20261222000000_chat_expiry_grace.sql` (activity chats lock at expiry and are deleted 24 h later).
- Deploy `site/` to Cloudflare Pages and attach `podsapp.app`; App Store Connect needs the Privacy Policy and Support URLs live.
- Apple Developer Program enrollment ($99/yr, individual) confirmed active.
- App icon: `assets/icon.png`, splash and Android adaptive icons are still the Expo template defaults (1024×1024, no transparency for iOS).
- First `eas build -p ios --profile production` (let EAS create the distribution certificate, provisioning profile and push key); then deploy `send-push` with `EXPO_ACCESS_TOKEN` and test push on TestFlight.
- Reviewer demo account: allowlist the email, sign it up, verify it, and make sure the review environment has visible pods, activities and chat (seed production demo content).
- App Store Connect record and metadata: name, subtitle, description, keywords, category, privacy policy and support URLs, age rating questionnaire (user-generated content + messaging), App Privacy labels, screenshots (6.9" iPhone set), review notes with demo credentials.
- Supabase plan: a free-tier project pauses after a week of inactivity; upgrade or keep it active so it is up during review.

**Before the pilot / public launch**
- Policies reviewed (BU law-student clinic); Claude is not a lawyer.
- Move verification/reset emails off personal Gmail SMTP to a domain sender (e.g. Resend, `no-reply@podsapp.app`).
- Moderation routine: who checks reports, and how, within 24 hours.
- Trademark search on "Pods".
