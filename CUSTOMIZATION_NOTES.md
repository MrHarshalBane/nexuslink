# NexusLink frontend notes

This project uses a Vite + React single-page app with a hash-based portal shell.
The public landing page is preserved; the application itself is limited to the
Brand, Promoter, and Admin portals.

## Where things live

| Concern | Location |
| --- | --- |
| Landing page (visual boundary) | `client/src/views/LandingView.jsx` |
| Landing assets | `client/public/assets/` |
| Landing styles | `client/src/index.css` |
| Header / footer / mobile nav | `client/src/components/Header.jsx`, `Footer.jsx`, `MobileBottomNav.jsx` |
| Portal shell and hash routing | `client/src/App.jsx` |
| Brand dashboard | `client/src/views/BrandView.jsx` |
| Promoter dashboard | `client/src/views/PromoterView.jsx` |
| Admin dashboard | `client/src/views/AdminView.jsx` |
| Auth and session handling | `client/src/context/AuthContext.jsx` |
| API state and actions | `client/src/context/DataContext.jsx` |
| Campaign create / edit modals | `client/src/components/CampaignModal.jsx`, `CampaignEditModal.jsx` |
| Vite config and `/api` proxy | `client/vite.config.js` |

## Frozen landing boundary

The landing page is intentionally preserved. Do not change these files unless a
design change is explicitly requested:

- `client/src/views/LandingView.jsx`
- `client/src/components/Footer.jsx`
- `client/index.html`
- `client/public/assets/`

The shared shell files `Header.jsx`, `MobileBottomNav.jsx`, and
`client/src/index.css` may receive minimal navigation or layout fixes only.

## Run locally

See the root `README.md` for full setup. In short:

```bash
npm run install:all
cp server/.env.example server/.env   # then edit values
npm --prefix server run db:seed      # bootstrap the first admin
npm run dev:server                   # API on :3000
npm run dev:client                   # Vite on :5173
```

## Removed legacy code

The previous 3D Network Portal, overview metrics, anti-fraud console, threat
lists, and notification UI have been removed. The corresponding client views,
canvas component, server routes, notification service, and the `three`
dependency are gone.

The root-level static and SQLite application files from the earlier version are
no longer used. `nexuslink.db` is retained only as a historical backup; the
current app uses MongoDB and never reads it.

Legacy-only Mongoose models (promoter links, tasks, click logs, threat logs,
withdrawals, notifications) were also removed. Existing documents in MongoDB are
left untouched, but those collections are no longer queried by the app.

The current test suite is `server/test_complete_suite.js`.
