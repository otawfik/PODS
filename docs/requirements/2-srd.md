# SRD: Pods v1 (App Store launch at Boston University)

> Version: V0.1
> Date: 2026-12-23
> Authors: Omar Tawfik, Christian Johnson (drafted with Claude)
> Builds on: [Problem Framing](1-problem-framing.md)

---

## 1. Customer

College students aged 18+ with a verified `.edu` email, starting with Boston University (`bu.edu`).

- **Primary:** students in the same course who want 2–4 people for a study session before a deadline.
- **Secondary:** clubs, intramural teams and interest groups that need a set number of people for a plan.
- **Internal:** the two founders. They also act as moderators of record: reports go to them, and Apple expects a response within 24 hours.
- **Not targeted in v1:** Greek life and large parties (liability and App Store review risk), anyone under 18, and non-students.

## 2. Job to be Done

Find a few people from my school who want to do the same thing at the same time, agree on where and when, and actually meet, without spamming a big group chat or messaging strangers.

## 3. Benefit

### 3.1 Customer value

- A plan with open spots fills with verified students from your own school.
- "What's happening on campus today" is visible at a glance, with spots left and times.
- Hosts control who joins (approve each request, or auto-approve).
- A temporary group chat per activity covers the logistics, so nobody has to share a phone number.
- Safety: .edu-only sign-up, report and block, a content filter, and in-app account deletion. No ads, no tracking, and location stays on the phone unless a host pins a place.

### 3.2 Business value

- Prove density at one campus: students come back weekly and plans actually fill. That's the precondition for a second campus, funding or a business model.
- v1 has no revenue model. It's free, with no ads and no in-app purchases.
- > ⚠️ TBD: quantified targets (see §6).

### 3.3 Brand impact

The brand is "the campus app for doing things with good company": trustworthy (students only), low-pressure and specific. Its visual identity is "Campus Paper", a newspaper look with the "P." mark. The LinkedIn page and website use the same identity.

## 4. Problem

- **Nowhere to post "doing X at Y, N spots."** Class GroupMes die out by week four, Discord servers are noisy and unofficial, Piazza is for staff questions, and Instagram reaches friends, not classmates.
- **Big chats don't produce commitment.** A message to 200 people gets reactions, not 3 confirmed attendees, and there's no notion of a spot or a host.
- **Trust.** Meeting strangers from the internet feels risky. Meeting verified students from your own school is much less so.
- **When it hurts:** the evening before a deadline, a free afternoon, or an organizer short of players.
- > ⚠️ TBD: no measured evidence yet. The roadmap's validation sessions have not been reported.

## 5. Solution

### 5.1 Benchmark Analysis

| App | What it does | Gap Pods fills |
|-----|--------------|----------------|
| ZeeMee (28.7k ratings) | Meet other students before and at college, mostly a social feed | Not organized around a specific plan, a time and a number of spots |
| MeetYourClass | Class group chats and roommate finding | Chats, not committed plans |
| CampusGroups, Corq, Afterclass | Official club and event listings | Top-down events, not student-hosted small meetups |
| GroupMe, Discord | General group chat | No spots, no host approval, chats that never end |

Source: live US App Store search, Dec 22, 2026 (PR #17).

### 5.2 Before/After Comparison

| Before | After |
|--------|-------|
| Post in a 200-person GroupMe and hope | Post "Library grind, 7–10 pm, 5 spots" to your course pod or your whole campus |
| Unknown who's actually coming | Requests and approvals show exactly who's in |
| Swap phone numbers or DM strangers | A temporary activity chat that disappears after the plan |
| Anyone can join a public chat | Only verified students at your school see campus-wide plans |

### 5.3 Scope

| In scope (v1, built on `main` or in open PRs) | Out of scope (v1) |
|---|---|
| .edu-only sign-up with an emailed 6-digit code; university from the email domain; password reset by code | Invite-only pilot gate (decided: straight to the App Store) |
| Profile: display name, bio, major, interests | Profile photos (no storage upload in v1) |
| Pods: public, or private with an invite code; categories; owner and admins; per-pod mute | Attendance tracking, no-show cooldown and reliability badges (roadmap Phase 4 §8); owner removing a member (decided, not built) |
| Activities: title, category, tags, time, spots, visibility (pod or whole university), auto-approve, optional map pin; host or pod admin deletes | Editing an activity after posting (decided "until start time", not built); online activity toggle and meeting links |
| Request to join, host approves or declines, leave; capacity enforced on the server | Recurring activities; kudos and commendations UI |
| Activity chat (Realtime) that locks at the end and is deleted after 24 h (PR from CJ); pod chat | In-app "Send feedback" sheet |
| Push notifications for join requests, approvals, new activities and messages | Analytics and crash reporting (the privacy policy promises no third-party tracking) |
| Pod suggestions by keyword matching | Claude-ranked suggestions in production (the privacy policy says suggestions run on our own servers; update the policy first) |
| Report and block on users, pods, activities and messages; content filter; in-app account deletion | Moderation inbox email and a web admin page (reports are read in Supabase) |
| UI polish, inline form errors and the double-tap guard (PRs #13–#15); "P." icon (#16) | Android release (the Play Console 12-tester rule); iPad |
| Website: home, privacy, terms, support and delete-account on podsapp.app | Second campus |

### 5.4 Phasing

| Phase | Scope | Goal | Depends on |
|------|------|------|------|
| 1: Submission | Merge #13–#17, the website PR and CJ's chat-expiry branch; site live; demo account and content; first production build; TestFlight; App Store review | Approved iOS listing | Apple Developer enrollment (Omar), Cloudflare access |
| 2: BU launch | Seed course and club pods with a plan already posted; outreach to clubs; weekly review of reports and the funnel | Real weekly use at BU | Phase 1 |
| 3: Retention | Attendance and reliability, feedback sheet, domain email sender, Claude suggestions after the policy update, recurring plans | Plans fill and people return | Phase 2 data |
| 4: Expand | Android release, second campus | Growth | Phase 3 |

## 6. Success Metrics

> ⚠️ TBD: not decided yet. The candidates below come from the roadmap (Phase 6 §5). They can be measured with database queries, so no tracking SDK is needed.

| Type | Metric | Target |
|------|--------|--------|
| Core | Share of new sign-ups who join a pod within 24 hours | TBD (roadmap suggests ≥ 40%) |
| Core | Share of activities that get at least one approved join | TBD (roadmap suggests ≥ 25%) |
| Observation | Crash-free sessions | TBD (roadmap suggests ≥ 99%; needs crash reporting, currently out of scope) |
| Observation | Weekly active hosts; activities posted per week; repeat joiners | TBD |
| Observation | Reports opened and resolved within 24 h | 100% within 24 h (App Store expectation) |

## 7. Risks & Mitigation

| Type | Risk | Mitigation |
|------|------|------------|
| Business | Cold start: empty feeds make students leave | Seed every course pod the founders and volunteers are in with a plan already posted; clubs second |
| Business | The problem isn't validated with real turnout | Run the first sessions by hand at launch and count requests, show-ups and returns |
| App Review | Reviewer can't sign up without .edu, or sees an empty app | Allowlisted demo account plus seeded demo pods, activities and chat refreshed before submission; review notes (PR #17) |
| App Review | User-generated content rules (guideline 1.2) | Report, block and the content filter are built; a named person checks reports within 24 h; terms on the site |
| Legal/Brand | "Pods" trademark conflict (PODS storage, an existing "Pods" app) | Store name "Pods App" with a descriptive subtitle; trademark search before the public push |
| Privacy | The policy says suggestions run on our servers, but the Claude function exists | Keep `ANTHROPIC_API_KEY` unset in production until the policy is updated |
| Technical | Supabase free tier pauses after a week idle; Gmail SMTP limits for codes | Upgrade to Pro or keep it active through review; move email to a domain sender (`no-reply@podsapp.app`) |
| Timing | Apple enrollment and Cloudflare access are outside the code | Enroll now; CJ or Omar deploys the site |
| Safety | Off-campus meetups between strangers | Students only, host approval, report and block, 18+ |

## 8. Feedback Loops

### 8.1 Stakeholder feedback

- **Key stakeholders:** Omar and Christian (founders); early pod owners (club officers, study-group hosts); BU Student Wellbeing (seed grant).
- **Tracks and documents feedback:** support@podsapp.app; reports in Supabase; GitHub issues for bugs. A feedback sheet is in Phase 3.
- **Prioritizes feedback:** safety and App Review issues first, then anything that stops a plan from filling, then polish.

### 8.2 A/B Testing

> ⚠️ TBD: not planned for v1. The user base is too small for A/B tests at launch.

### 8.3 Before/After Data

Compare the §6 metrics week by week from launch, using SQL on `activities`, `pods` and `profiles`.

## 9. Product Requirements

Summary: .edu sign-up; pods; activities with spots; request and approve; temporary activity chat; map pin; push; suggestions; report, block, content filter and account deletion. Detailed spec: [PRD](3-prd.md).

## 10. UI/UX Requirements

- Campus Paper theme in light and dark, with Fraunces and Inter.
- Native iOS patterns: tab bar (Home, My Pods, Messages, Profile), chevron back, 44-pt tap targets, VoiceOver labels and Reduce Motion support.
- Errors shown under each field.
- Every screen has loading, empty and error states.
- Details in the PRD §4.1.
