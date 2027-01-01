# Pods public pages (podsapp.app)

Static pages the app stores require. No build step: the `site/` folder is uploaded as-is to Cloudflare as a **Workers static-assets project** (not a Pages project) named `podsapp`, in CJ's Cloudflare account, with the custom domain `podsapp.app`. Email routing for the domain (its MX records) is separate; leave it alone when deploying.

| Page | URL | Needed for |
|---|---|---|
| `privacy/index.html` | https://podsapp.app/privacy | App Store Connect "Privacy Policy URL"; Google Play "Privacy policy"; linked in the app (Profile → About Pods) |
| `terms/index.html` | https://podsapp.app/terms | Users agree to it at sign-up (App Store guideline 1.2); linked in the app |
| `support/index.html` | https://podsapp.app/support | App Store Connect "Support URL"; linked in the app |
| `delete-account/index.html` | https://podsapp.app/delete-account | Google Play "Delete account URL" (Data safety form) |
| `remove-photo/index.html` | https://podsapp.app/remove-photo | How anyone, with or without an account, asks for an intimate image to be removed (US TAKE IT DOWN Act). What to do when a request comes in: [docs/photo-removal.md](../docs/photo-removal.md) |
| `index.html` | https://podsapp.app | Landing page |
| `plan/index.html`, `pod/index.html` | https://podsapp.app/plan/, /pod/ | What people without the app see when they open a shared link. `assets/share.js` fills in the details from our database (`share_preview`) |
| `.well-known/apple-app-site-association` | same path | Lets iPhones open those links in the app |

`_redirects` keeps the older `/privacy.html`-style addresses working.

Other files:

- `style.css`: the whole design ("Campus Paper", same colors as `src/constants/colors.ts`), light and dark.
- `fonts/`: Fraunces and Inter, self-hosted (SIL Open Font License, texts alongside). They're Latin subsets of the TTFs in `node_modules/@expo-google-fonts` (Fraunces 600, 600 italic, 900; Inter 400, 600, 700), made with fontTools: `pyftsubset <ttf> --unicodes="U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2190-2193,U+2212,U+2215,U+2713,U+00D7" --flavor=woff2 --layout-features=kern,liga,calt,tnum,lnum,case --output-file=fonts/<name>.woff2`. If you regenerate one, give it a new file name or wait out the 7-day cache in `_headers`. Nothing is loaded from Google or any other domain, which keeps the privacy policy's "no third-party analytics or tracking" true for the website too.
- `assets/home.js` plays the phone mockup on the home page once (it skips to the end with reduced motion). `assets/toc.js` opens the policy pages' contents list on wide screens.
- `_headers`: security headers (Workers static assets read this file, as Pages does), including a Content-Security-Policy that only allows this site's own files (`/plan/` and `/pod/` may also call our Supabase project). Adding an outside script, font or analytics breaks under it on purpose: update the CSP and the privacy policy together.
- `brand/` holds exact copies of the app icon files from PR #16 (`icon.png`, `icon-dark.png`, `splash-icon.png`, `favicon.png`). They're the one place the mark comes from. `scripts/site-brand.py` (needs Pillow, and `node_modules` for the preview's fonts) resizes them into `favicon.ico`, `apple-touch-icon.png`, `assets/logo.png`, `assets/logo-dark.png` and `assets/og.png` (the link preview). If the app icon changes, copy the new files into `brand/` and rerun the script.

The app's links live in `src/constants/links.ts`.

## Updating

Edit the files, merge to `main`, then in the Cloudflare dashboard: **Workers & Pages → podsapp → Deployments** and upload the `site` folder, or a zip of its contents. Leave `README.md` out: anything uploaded is public, and it would be served at `/README.md`.

`.well-known` is a hidden folder, so Finder and some zip commands skip it. After a deploy, check that https://podsapp.app/.well-known/apple-app-site-association answers 200 with `Content-Type: application/json`; without it, shared links open the website and not the app. Apple caches the file, so a change can take a day to reach phones.

Folder pages are served with a trailing slash: `/privacy` redirects (307) to `/privacy/`. That's why the canonical links and `_redirects` targets end in `/`. The app's links in `src/constants/links.ts` still work through that redirect.

After a deploy, check that https://podsapp.app/privacy/ loads, that its response has the `Content-Security-Policy` header from `_headers`, and that the browser console shows no errors.

Preview locally with `python3 -m http.server 8137 --directory site` and open http://127.0.0.1:8137 (Python doesn't apply `_headers` or `_redirects`; Cloudflare does).

Leave Cloudflare Web Analytics off for this project: turning it on adds a third-party script that the privacy policy says the site doesn't have.

If the app starts collecting anything new (analytics, crash reports, profile photo uploads, AI ranking with Anthropic), update `privacy/index.html` and make the App Store privacy label and Google Play Data safety answers match. Change the "Effective" date when the policy changes.

**These pages were written from the codebase, not by a lawyer.** Have someone qualified read them before launch.
