# podsapp.app redesign (2026-12-22)

## Intent
The site is the first thing a Boston University student (and App Review) sees. It has to sell Pods in a few seconds, and the privacy, terms, support and delete-account pages must be live and easy to read before App Store submission. Omar keeps the "Campus Paper" look and wants it bolder and more alive.

## Goals
- A home page that explains Pods in one screen and the full flow below it: pod → activity with a set number of spots → request to join → host approves → temporary group chat → map pin. Safety and privacy, launching at BU, one honest call to action ("Coming soon to the App Store").
- Policy pages restyled for reading, wording untouched.
- Static HTML/CSS plus a few lines of vanilla JS. No build step, no third-party requests at all (fonts self-hosted), so the privacy policy's "no third-party analytics or tracking" stays true.

## Non-goals / anti-goals
- No email form, waitlist backend, user counts, testimonials or invented features.
- No AI-recommendation claim: the privacy policy says suggestions run on our own servers (see the PR's open question).
- Not a different style. Not a SaaS card kit.

## Approaches considered
1. **Front-page edition with a live phone (picked).** Masthead with a "Boston University edition" line, a big Fraunces headline, and an HTML/CSS phone that plays the real request → approved → chat moment once on load. The flow below is a numbered itinerary (it is a real sequence) with small UI fragments from the app. Safety sits in an inverted navy block. One motion moment, everything else quiet.
2. Long scroll storytelling (scroll-linked phone that changes screen per step). More impressive but heavier JS, harder to keep accessible and reduced-motion friendly, and fragile on iOS Safari.
3. Restyle the current single column. Safe, but doesn't meet "bolder and more alive".

## Tokens
- Paper #F6F1E7, card #FFFDF8, ink #1F2A44, terracotta #B04425, sub #5E6475, rule #E2DACB; category inks from the app (Study #2F5D8A, Sports #9A6416, Social #4F6B47, Gym #6E4A7E, Gaming #2C6E6F). Night edition from `darkTheme`.
- Fraunces 600, 600 italic and 900 for display, Inter 400/600/700 for text, Latin subsets self-hosted as woff2.
- Labels in Fraunces italic sentence case, not tracked caps.

## Builder's calls
- The "P." mark comes only from exact copies of the app icon files from PR #16 in `site/brand/`; `scripts/site-brand.py` resizes them into the favicon, header logo and OG image.
- Motion runs once (about 7 s) when the phone scrolls into view, then offers "Play again"; under `prefers-reduced-motion` it shows the end state.
