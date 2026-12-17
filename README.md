# NexusLink

NexusLink is a MERN fixed-reward promotion marketplace. Brands fund campaigns upfront, verified promoters apply and submit proof of promotion, NexusLink admins approve rewards, and payouts are sent manually over UPI.

The public landing page is preserved as-is. The application lives in three hash-based portals: **Brands**, **Promoters**, and **Admin**.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19 + Vite (JavaScript, hash-based app shell) |
| Backend | Node.js + Express |
| Database | MongoDB + Mongoose |
| Image storage | ImageKit.io (local `server/uploads` fallback in development only) |
| Auth | JWT bearer tokens + bcrypt password hashes |
| Payouts | Manual UPI workflow recorded by an admin (no payment gateway) |

## Roles

| Role | Capabilities |
| --- | --- |
| `BRAND` | Create and fund campaigns, edit campaign briefs and rewards, review applications, view promotion proof |
| `PROMOTER` | Submit verification proof, apply to campaigns, submit promotion proof, request UPI payouts |
| `ADMIN` | Verify promoters, approve/reject applications and rewards, process payouts, audit ledger and events |

Public registration creates only `BRAND` or `PROMOTER` accounts. `ADMIN` accounts are bootstrapped from environment variables. Role values are always enforced on the server.

## How money moves

1. A brand creates a campaign with a **fixed reward per approved promotion** and funds it upfront.
2. An admin verifies a promoter before that promoter can apply.
3. A brand (or admin) approves an application. One fixed reward is **reserved** from the campaign budget and the promoter receives an active assignment.
4. The promoter submits proof (screenshots + notes). Uploads go to ImageKit, or to `server/uploads` when ImageKit is not configured in development.
5. An **admin** approves the proof. The reservation is settled, the campaign's paid amount increases, and the reward is credited to the promoter's available balance.
6. The promoter requests a UPI payout. An admin either pays it manually (recording the UPI transaction reference) or rejects it.
7. Rejected applications, rejected proofs, and cancelled promotions release the reservation back to the campaign budget.

All balances, reservations, and settlement calculations are server-authoritative.

## Project structure

```text
nexuslink/
├── client/                 # React + Vite frontend
│   ├── public/assets/      # frozen landing assets
│   └── src/
│       ├── api/            # fetch wrapper
│       ├── components/     # shared UI, campaign modals, auth modal
│       ├── context/        # Auth, Data, Toast providers
│       ├── utils/          # role helpers, formatters
│       └── views/          # Landing, Brand, Promoter, Admin
├── server/                 # Express API
│   ├── src/
│   │   ├── config/         # environment and MongoDB connection
│   │   ├── controllers/    # auth, campaigns, payouts, dashboards, uploads
│   │   ├── middleware/     # auth, role checks, errors
│   │   ├── models/         # Mongoose schemas
│   │   ├── routes/         # API route groups
│   │   ├── services/       # ledger, earnings, campaigns, ImageKit, audit
│   │   └── utils/          # constants and money helpers
│   └── uploads/            # local dev upload fallback (git-ignored)
├── package.json            # root convenience scripts
└── README.md
```

## Prerequisites

- Node.js 20 LTS or newer
- MongoDB 6+ running locally, or a MongoDB Atlas connection string
- ImageKit account (optional for local development)

## Local setup

1. Install dependencies for both apps:

   ```bash
   npm run install:all
   ```

2. Create `server/.env` from the example and fill in the values:

   ```bash
   cp server/.env.example server/.env
   ```

   Minimum required values:

   ```dotenv
   NODE_ENV=development
   PORT=3000
   MONGODB_URI=mongodb://127.0.0.1:27017/nexuslink
   JWT_SECRET=replace_with_a_long_random_secret
   CORS_ORIGIN=http://localhost:5173
   ```

3. Create the first admin account. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env`, then run:

   ```bash
   npm --prefix server run db:seed
   ```

   The bootstrap only creates an admin when the email does not already exist. It never deletes or rewrites existing records. Alternatively, start once with `SEED_ON_START=true`.

4. Start the API and the Vite dev server in separate terminals:

   ```bash
   npm run dev:server
   npm run dev:client
   ```

5. Open `http://localhost:5173`. Vite proxies `/api` and `/uploads` to `http://localhost:3000`.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | No | `development` (default) or `production` |
| `PORT` | No | API port, default `3000` |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes in production | Signing secret for bearer tokens |
| `JWT_EXPIRES_IN` | No | Token lifetime, default `7d` |
| `CORS_ORIGIN` | No | Allowed frontend origin, default `http://localhost:5173` |
| `IMAGEKIT_PUBLIC_KEY` | Production | ImageKit public key |
| `IMAGEKIT_PRIVATE_KEY` | Production | ImageKit private key (server-side uploads) |
| `IMAGEKIT_URL_ENDPOINT` | Production | ImageKit URL endpoint |
| `ALLOW_LOCAL_UPLOADS` | No | Set `false` to disable the local upload fallback |
| `ADMIN_EMAIL` | Seed only | Admin email for bootstrap |
| `ADMIN_PASSWORD` | Seed only | Admin password for bootstrap (min 8 characters) |
| `SEED_ON_START` | No | Set `true` to bootstrap the admin on server start |

In production, the server refuses to start without `MONGODB_URI`, `JWT_SECRET`, and the three ImageKit values.

## Production build

```bash
npm run build
npm start
```

The Express server serves `client/dist` on port `3000`, so the API and the SPA run from one origin. All non-API routes fall back to `index.html` for the hash-based app shell.

## API overview

| Area | Endpoints |
| --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/profile` |
| Public | `GET /api/health` |
| Brand | `/api/brand/dashboard`, `/api/brand/campaigns` (list/create/update/fund/status), `/api/brand/applications`, `/api/brand/submissions` |
| Promoter | `/api/promoter/dashboard`, `/api/promoter/marketplace`, `/api/promoter/campaigns/:id/apply`, `/api/promoter/assignments`, `/api/promoter/submissions`, `/api/promoter/verification`, `/api/promoter/payouts` |
| Admin | `/api/admin/dashboard`, `/api/admin/campaigns`, `/api/admin/promoters`, `/api/admin/applications`, `/api/admin/submissions`, `/api/admin/payouts`, `/api/admin/audit-logs`, `/api/admin/ledger`, `/api/admin/ledger/export-csv` |
| Uploads | `POST /api/uploads/image` |

## Testing

A read-only smoke suite is included. Start the server first, then run:

```bash
npm --prefix server test
```

Credentials are configurable through environment variables:

```dotenv
TEST_ADMIN_EMAIL=
TEST_ADMIN_PASSWORD=
TEST_BRAND_EMAIL=
TEST_BRAND_PASSWORD=
TEST_PROMOTER_EMAIL=
TEST_PROMOTER_PASSWORD=
```

The suite checks health, removed legacy portal endpoints, unauthenticated access rejection, canonical role logins, role-protected dashboards, and CSV export. It does not create, modify, or delete records.

## Data compatibility and safety

- Existing MongoDB records are never deleted or rewritten by the application.
- Legacy-only collections from earlier versions (promoter links, tasks, click logs, threat logs, withdrawals, notifications) are no longer used by the app. Their documents remain in MongoDB.
- Legacy role values from earlier versions are not normalized. Accounts that still use an unsupported role cannot sign in and are told to contact support; the records remain in the database.
- Historical wallet balances are never converted into campaign funding or new payout balances.
- Legacy campaigns with no fixed reward (`fixed_reward: 0`) are hidden from the promoter marketplace. A brand can open the campaign in the Brand dashboard and set a fixed reward to publish it without changing its existing funding.
- New financial activity is written to the immutable `FinancialLedger`; admin decisions are written to `AuditLog`.
- `nexuslink.db` at the repository root is a legacy SQLite backup. The application does not read or write it.

## Security notes

- Passwords are hashed with bcrypt and never returned by the API.
- JWTs are verified on every protected request; role checks are enforced server-side.
- Upload payloads are validated as data URLs, size-limited to 8 MB, and stored with randomized names.
- Set a strong `JWT_SECRET`, remove development accounts before a public launch, use `NODE_ENV=production`, and keep `server/.env` out of version control.
- The landing visuals are a frozen boundary: `client/src/views/LandingView.jsx`, `client/src/components/Footer.jsx`, `client/index.html`, and `client/public/assets/` should not change without an explicit design request. `Header.jsx`, `MobileBottomNav.jsx`, and `client/src/index.css` are shared shell files; only minimal navigation or layout fixes belong there.
