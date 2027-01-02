# App Store listing: Pods (US English)

Drafted 2026-12-22. `store.config.json` holds the same text in the format `eas metadata:push` uploads; edit both together. Fields are in the order App Store Connect shows them. Character counts were checked with a script.

## How this was researched

- **Search results** (live US App Store, Dec 22): "pods" alone returns AirPods utilities and podcast apps, so the name needs words that say what Pods does. "College study group", "campus events" and "meet students" are crowded with small apps (most under 50 ratings). The big ones are ZeeMee (28.7k ratings), CampusGroups (5.3k) and MeetYourClass (234). None of them lead with small, time-bound meetups with a set number of spots. That's the angle here.
- **Keyword scores:** Sonar's free daily allowance was already used up, so popularity and difficulty numbers are missing. Re-run `sonar_keyword_metrics` on the keyword field after midnight UTC (5 free a day, or connect a Sonar account) and swap out any keyword with no demand.
- **Rules applied:** no competitor names, no price words, no word repeated across name, subtitle and keyword field, singular forms only, and every claim checked against the app and the privacy policy.

## Product page

**App name (8/30)**

```
Pods App
```

Omar's pick (2026-12-23). "Pods: College Meetups" read as a dating app, and "Pods: Campus Groups" would echo the CampusGroups app's name. "Pods" alone sits next to AirPods and podcast apps and another app already uses "Pods: Groups & Communities", so the plain "Pods App" (already the App Store Connect name) carries the brand and the subtitle and keywords say what it does. The home screen still shows just "Pods".

**Subtitle (30/30)**

```
Campus study groups & hangouts
```

**Keywords (100/100)**

```
student,university,friend,club,event,activity,college,meet,social,pickup,classmate,dorm,boston,sport
```

**Promotional text (136/170)**

```
Now at Boston University. Sign up with your .edu email, join a pod, and grab a spot at tonight's study session, pickup game or food run.
```

This can be changed at any time without a new build. Update it when you add a second campus.

**Description (1704/4000)**

```
Find your people on campus and make real plans.

Pods is for college students who want to do things together: a library session before the midterm, pickup basketball after class, a ramen crawl on Friday. Join a pod around something you like, see what's happening today, and request a spot.

HOW IT WORKS
• Pods are groups around a shared interest: a class, a sport, a club, a food spot. Join public pods in one tap, or private ones with an invite code.
• Activities are plans with a time and a set number of spots, like "Library grind, 7–10 pm, 5 spots."
• Request a spot. The host approves, or lets everyone in automatically.
• Each activity gets its own group chat for the people going. It's temporary and is cleared after the activity ends.
• Add a map pin so everyone knows where to meet.

STUDENTS ONLY
Sign-up needs your school email, verified with a 6-digit code. Your university comes from your email, so campus-wide activities are visible only to students at your school.

HOST YOUR OWN
Post an activity in seconds: pick a time, set the number of spots, choose who can see it (your pod or your whole campus), and approve who joins.

STAY IN THE LOOP
Get a notification when someone asks to join, when you're approved, and when there's something new in your pods. Mute any pod you want.

SAFETY
• Report or block anyone, from any profile, pod, activity or message.
• Offensive words are filtered out of public posts.
• Reports are reviewed within 24 hours.
• Your location stays on your phone unless you choose to pin a place.
• Delete your account and your data from inside the app, any time.

Pods has no ads and doesn't track you. It's for students 18 and older, starting at Boston University.
```

**What's New (version 1.0.1) (293/4000)**

```text
Texting got a big upgrade.

• Smoother chats that move with your keyboard
• Reactions: double tap to heart, or hold for more
• GIFs, and big emoji
• Pick a chat background, or use your own photo
• Add a profile photo, pronouns and class year
• Give your pod its own banner
• A warmer dark mode
```

**What's New (version 1.0) (96/4000)**

```
Welcome to Pods! This is our first release. Tell us what you'd like next at support@podsapp.app.
```

**URLs**
- Support URL: https://podsapp.app/support
- Marketing URL: https://podsapp.app
- Privacy Policy URL: https://podsapp.app/privacy (must be live before you submit)

**Categories:** Social Networking (primary), Education (secondary). The friend and campus apps Pods competes with sit in Social Networking.

**Copyright:** 2026 Omar Tawfik (matches the individual Apple account in Omar's name).

## Age rating

Pods' Terms and privacy policy say 18 and older, so the rating should be **18+**.

- User-generated content: **Yes** (pods, activities, profiles).
- Messaging or chat: **Yes** (pod and activity chats).
- Profanity or crude humor: **Infrequent/Mild**. The filter blocks ordinary profanity in public text but allows it in chat.
- Everything else (violence, sexual content, gambling, drugs, horror, medical): **None**.
- Unrestricted web access: **No**.
- If the questionnaire comes out lower than 18+, use App Store Connect's option to pick a higher age rating and choose 18+. `store.config.json` can't set that yet, so do it by hand.

Apple's age-rating questions changed in 2025, so check the exact wording in App Store Connect.

## App Privacy ("nutrition label")

**Tracking: No.** No ads, no third-party analytics, no advertising ID.

Data collected, all **linked to the user** unless noted. Used for **App Functionality**; Other User Content is also used for **Product Personalization** (interests, major and bio rank the pod suggestions):

| Apple category | What Pods collects |
|---|---|
| Contact Info > Email Address | School email for sign-in and verification codes |
| Contact Info > Name | Display name |
| User Content > Photos or Videos | Profile photos and pod banners a student adds (from 1.0.1) |
| User Content > Other User Content | Pods, activities, bio, pronouns, major, class year, interests, reactions, reports |
| User Content > Emails or Text Messages | Pod and activity chat messages |
| User Content > Customer Support | Emails to support@podsapp.app |
| Location > Precise Location | Only when a host taps "Use my location" to pin an activity |
| Search History | GIF searches, which go to KLIPY (from 1.0.1). **Not linked** to the user |
| Identifiers > User ID | Account ID |
| Identifiers > Device ID | Push token, only if the student allows notifications |

**Not collected:** contacts, the photo library, chat background photos (they stay on the phone), browsing history, health, financial info, diagnostics, usage analytics, device ID for ads. Location for "Show my location" stays on the phone, so it isn't "collected" in Apple's sense. Re-check this table if you add analytics, crash reporting or an outside AI service.

## App Review information

- Sign-in required: **Yes**. Demo account is required.
- Contact: first and last name, phone, and support@podsapp.app. Fill in the placeholders in `store.config.json`.

**Review notes (1289/4000)**

```
Pods is for college students and normally requires a .edu email. The demo account below is on our sign-up allowlist so you can sign in without one.

Demo account: REVIEW_EMAIL / REVIEW_PASSWORD (already verified; no code needed).

To test:
1. Log in. The Home tab shows activities at the demo university.
2. Go to My Pods > Pickup Basketball > "Weekend basketball run" and tap Request to Join. It approves automatically, so you get in right away.
3. Open the "Midterm review" chat from the Messages tab. Activity chats are temporary and are cleared after the activity ends.
4. Create an activity from a pod with the + button.
5. To join another pod, enter the invite code DEMOFD where the app asks "Have an invite code?".

The demo pods are private so that real students never see demo content.

User-generated content: every profile, pod, activity and message has Report and Block. Offensive terms are filtered from public text. We review reports within 24 hours and remove content and users that break our Terms (podsapp.app/terms).

Account deletion: Profile > Delete account.
Location: asked only when the user taps "Show my location" or "Use my location" on a map. Never collected in the background.
Push notifications: optional, for join requests, approvals and new activities.
```

Before you submit, make sure all of this is true:
- The demo email is in `public.signup_email_allowlist`, it's signed up and verified, and the password works.
- `supabase/review-demo.sql` has been run on the live project after the reviewer account was created. Run it again right before you submit, because activities expire.
- Someone is named to check reports within 24 hours. Apple expects that for apps with user content.
- The content-filter migration is applied on the live Supabase project.

## Screenshots

Use real screens from the app on a 6.9-inch iPhone (check Apple's current screenshot sizes page before exporting). The app is phone-only, so no iPad set is needed. Up to 10 are allowed; 6 is enough. No prices and no "free" in images.

| # | Screen | Caption |
|---|---|---|
| 1 | Home with today's activities | See what's happening on campus tonight |
| 2 | Activity detail with spots and "Request to join" | Grab a spot. The host lets you in. |
| 3 | A pod's page | Find your pod: classes, sports, food |
| 4 | Create activity | Post a plan in seconds |
| 5 | Activity chat | A group chat for the people going |
| 6 | Activity map pin | Know exactly where to meet |

Captions in Fraunces on the Campus Paper ivory, with the screen in a plain phone frame. Take the screenshots after the new app icon lands, from a build with the demo data loaded.

## Still blocking submission

- Privacy and support pages live on podsapp.app (Cloudflare Pages).
- Apple Developer Program enrollment in Omar's name.
- New app icon (in progress on `feat/app-icon`).
- First production build uploaded with `eas build -p ios --profile production`, then `eas submit`. For a new app, `eas metadata:push` works only after the first build is uploaded.
- Demo account and demo data (above).
