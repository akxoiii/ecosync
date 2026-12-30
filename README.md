# EcoSync

**Connecting waste generation to responsible recovery.**

EcoSync is waste management coordination and recycling accountability software
that an institution owns and runs itself. Institutions, independent collectors
and recyclers are connected by one shared, verified record for every waste
lot — across an **8-stage journey**:

1. Waste Recorded
2. Collection Requested
3. Collector Accepted
4. Actual Quantity Recorded
5. Institution Verified
6. Handed Over to Recycler
7. Recycler Receipt Confirmed
8. Recycled / Recovered

Estimated kg, actual kg and recovered kg are tracked separately, with
variance and recovery-rate analytics — so "collected" is never confused with
"recycled". Price and payment are settled offline between the parties;
EcoSync records the kilograms and the accountability.

## What is inside

- **4 role accounts** — Administrator (sees everything), Institution,
  Collector, Recycler. Each role sees its own workspace; roles can be
  switched from the sidebar.
- **Editable participants** — add / edit / delete institutions (college,
  residential, industry), collectors and recyclers. Acharya Institute of
  Technology is the initial institution and is fully editable.
- **Full workflow** — record a waste audit, request collection, collector
  accepts and records actual kg, institution verifies, handover to a chosen
  recycler, recycler confirms receipt and records recovered kg + method.
- **Analytics** — generated / collected / recovered, recovery rate,
  category distribution, estimated vs actual vs recovered, JSON export.
- **Installable app (PWA)** — manifest + service worker; install EcoSync on
  a phone or laptop home screen and open it like a native app, offline shell
  included.
- **Two data modes** — local data on the device out of the box, or real
  shared multi-device data through Supabase (free tier) after a 3-minute
  setup below.

> Seed data note: the app ships with editable seed participants and example
> waste lots (for example a 100 kg plastic lot collected at 95 kg and
> recovered at 80 kg) so every screen works immediately. Edit or delete them
> and record your own; the Analytics "Reset all data" button restores the
> seed data.

## Role accounts

Click an account on the sign-in screen to fill it, then press Login.

| Role          | Email                       | Password  |
|---------------|-----------------------------|-----------|
| Administrator | admin@ecosync.com           | admin123  |
| Institution   | institution@acharya.edu.in  | inst123   |
| Collector     | collector@ecohaul.com       | coll123   |
| Recycler      | recycler@regen.com         | recy123   |

Change these in `js/app.js` (`ACCOUNTS`) before sharing your deployment
widely.

## Run it locally

No build step, no dependencies to install. Either open `index.html` in a
browser, or serve the folder (recommended, so the installable-app features
work):

```bash
npx serve .
# or
python3 -m http.server 8000
```

Then open the printed local URL.

## Deploy free on Vercel (recommended)

1. Push this folder to a GitHub repository (or use Vercel's drag-and-drop
   deploy at https://vercel.com/new).
2. In Vercel: **Add New → Project → Import** your repository.
3. Framework preset: **Other**. Leave build command and output directory
   empty — EcoSync is a static site and `vercel.json` is already included.
4. Click **Deploy**. You get a free live URL like
   `https://ecosync.vercel.app` — your own app, on your own address.

Netlify works the same way (`netlify.toml` is included): **Add new site →
Import an existing project**, publish directory `.`.

GitHub Pages also works: push to a repo, then **Settings → Pages → Deploy
from branch → main / (root)**.

### Custom domain (optional, the only paid part)

A custom domain is **not required**. If you want one later
(for example `ecosync.in`, roughly ₹500–800/year from any registrar):

1. Buy the domain from a registrar of your choice.
2. Vercel project → **Settings → Domains → Add** your domain.
3. Add the DNS records Vercel shows you at your registrar.
4. HTTPS is issued automatically. Done.

## Real shared data with Supabase (free)

Out of the box, data is stored in the browser (`localStorage`) — perfect for
one device. To make every phone and laptop share the same live data:

1. Create a free project at https://supabase.com (free tier is enough).
2. In the Supabase dashboard, open **SQL Editor**, paste the contents of
   `supabase/schema.sql`, and click **Run**. This creates the `participants`,
   `journeys` and `journey_events` tables with Row Level Security policies.
3. Open **Project Settings → API** and copy the **Project URL** and the
   **anon public** key.
4. Paste both into `js/config.js`:

   ```js
   window.ECOSYNC_CONFIG = {
     supabaseUrl: 'https://your-project.supabase.co',
     supabaseAnonKey: 'your-anon-public-key'
   };
   ```

5. Redeploy (or refresh locally). The badge in EcoSync changes to
   **"Supabase connected — shared live data"**. On first connection the seed
   data is uploaded automatically; after that, every change syncs to
   Supabase and every device loads the shared data on open.

Notes:

- The anon key is meant to be public in a web app; access is controlled by
  the Row Level Security policies in `schema.sql`. **Never** put the
  `service_role` key in `config.js`.
- The included policies are open (anyone with the app URL can read/write),
  which suits a single trusted institution running its own EcoSync. Before
  opening a deployment to the public, tighten the policies and move sign-in
  to Supabase Auth.
- If Supabase is unreachable, EcoSync keeps working with local data and the
  badge says so.

## Install as an app

After deploying over HTTPS, open EcoSync on a phone or laptop:

- **Android / Chrome:** menu → **Install app** (or the "Install EcoSync app"
  button in the sidebar when it appears).
- **iPhone / Safari:** Share → **Add to Home Screen**.
- **Desktop Chrome/Edge:** install icon in the address bar.

EcoSync then opens full-screen from its own icon, like a native app.

## Tech stack

- HTML + CSS + vanilla JavaScript (no build step, no framework lock-in)
- Canvas charts drawn in plain JavaScript
- `localStorage` for on-device data; Supabase (PostgreSQL) for shared data
- PWA: `manifest.webmanifest` + `sw.js` service worker
- Deploy config included: `vercel.json`, `netlify.toml`

## Project structure

```
index.html              App entry page
css/styles.css          Dark charcoal / forest-green / emerald theme
js/app.js               Roles, workflow, participants, analytics
js/config.js            Supabase URL + anon key (paste yours here)
js/supabase-sync.js     Supabase load/save sync layer
supabase/schema.sql     Database tables + security policies
manifest.webmanifest    Installable-app manifest
sw.js                   Service worker (offline app shell)
icons/                  App icons (192 / 512)
vercel.json             Vercel deploy config
netlify.toml            Netlify deploy config
```

## Licence

MIT — see `LICENSE`. Any institution can fork, edit and run its own EcoSync.
