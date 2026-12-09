# PODS public pages

Static pages the app stores require. No build step: host the folder as-is.

| Page | Needed for |
|---|---|
| `privacy.html` | App Store Connect "Privacy Policy URL"; Google Play "Privacy policy" |
| `support.html` | App Store Connect "Support URL" |
| `delete-account.html` | Google Play "Delete account URL" (Data safety form) |
| `index.html` | A landing page so the domain root isn't empty |

## Before publishing

Replace these placeholders in every `.html` file:

- `YOUR-DOMAIN`: the domain, once bought (it appears in `support@YOUR-DOMAIN`). Create that mailbox or forward it first.
- `EFFECTIVE-DATE` in `privacy.html`: the day the policy goes live.
- `OPERATOR-NAME` in `privacy.html`: the legal name of whoever publishes the app (the individual on the Apple Developer account for now; the LLC later).

Then check `privacy.html` against the app as shipped. It was written from the code on `main` in December 2026. If the app starts collecting anything new (analytics, crash reports, profile photo uploads), update the table, and make the App Store "privacy nutrition label" and Google Play "Data safety" answers match it.

**This is a draft written from the codebase, not legal advice.** Have someone qualified read it before launch, especially if PODS expands beyond US college students.

## Hosting (free options)

- **Cloudflare Pages** or **GitHub Pages**: point either at this `site/` folder, then attach the domain.
- URLs to give the stores: `https://YOUR-DOMAIN/privacy.html`, `/support.html`, `/delete-account.html`.
