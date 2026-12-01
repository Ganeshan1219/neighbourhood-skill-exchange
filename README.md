# Neighbourhood Skill Exchange Platform

A full-stack, neighbourhood-scoped community support application built to match the supplied Phase 1 requirements. It is a community coordination tool, not an emergency dispatch service or a substitute for licensed professional advice.

## Stack
- Frontend: React 18 + Vite + responsive CSS
- Backend: Node.js + Express
- Database: MongoDB + Mongoose
- Authentication: JWT + bcrypt password hashing
- Security basics: Helmet, rate limiting, JSON size limit, neighbourhood-scoped queries

## Features implemented
- Registration/login, JWT-protected routes, editable profile
- Neighbourhood selection at signup; skill discovery is restricted to the signed-in user's neighbourhood
- Profession, skill tags, experience, availability, contact preference
- Search and category/availability filters
- Expandable seeded skill catalogue with recommendations, keyword autocomplete, and catalogue administration
- Real neighbour discovery by skill, availability, and neighbourhood, with an all-area search option
- Profile-managed catalogue/custom skills with per-skill experience and descriptions
- Help request creation with Emergency/Urgent/Normal urgency
- Matching available neighbours receive in-app notifications
- Accept/decline-by-availability (accept endpoint), In Progress, Completed, Cancelled lifecycle
- Response time captured on acceptance
- Feedback and 1–5 ratings after completion; helper average rating recalculated
- Misuse reporting
- Admin dashboard: KPI overview, member verification/deactivation, reports
- Responsive desktop/mobile web interface

## Requirements
- Node.js 22.x (backend runtime)
- MongoDB local instance or MongoDB Atlas database

## Run locally
1. Copy `server/.env.example` to `server/.env` and set `MONGO_URI`, `JWT_SECRET` (at least 32 characters), and `CLIENT_URL`.
2. Install packages from the project root:
   ```bash
   npm install
   npm install --prefix server
   npm install --prefix client
   ```
   Or run `npm run install:all`.
3. Start MongoDB.
4. Start both apps from root:
   ```bash
   npm run dev
   ```
5. Open the Vite URL printed in the terminal (normally http://localhost:5173). The client uses Vite's `/api` proxy in development, so an automatically selected alternate Vite port works too. API health check: http://localhost:5000/api/health.

If port 5000 is already occupied, choose a free API port and point the Vite proxy at it before starting both processes (PowerShell example):
```powershell
$env:PORT = "5001"
$env:VITE_DEV_API_TARGET = "http://localhost:5001"
npm run dev
```

## Admin setup
Before allowing public registration, bootstrap the first admin once using environment variables `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (minimum 12 characters), and `BOOTSTRAP_ADMIN_NEIGHBOURHOOD`, then run `npm run admin:create --prefix server`. The command only creates an admin when the database has no users and bcrypt-hashes the password. Remove the bootstrap credentials from the environment immediately after use. Public registration always creates a regular user; it cannot assign admin privileges. For an existing database, promote a trusted account through a controlled database migration process.

Set `SKILL_SEED_EXPECTED_DB` on the backend to the exact database name that the backend should use for catalogue seeding. The admin catalogue panel displays the active and expected database names and disables seeding if they differ. An administrator can then click **Seed predefined catalogue** and confirm the operation. The endpoint uses the backend's existing MongoDB connection; it never receives or returns credentials, and it does not run automatically on startup. It reports inserted and already-existing counts and does not change users or delete custom catalogue data.

The standalone command is also available for controlled environments and uses the same database-name guard:
```bash
npm run skills:seed --prefix server
```

## Environment variables
| Variable | Description |
|---|---|
| `PORT` | API port (default 5000) |
| `MONGO_URI` | MongoDB connection string |
| `SKILL_SEED_EXPECTED_DB` | Exact active MongoDB database name allowed for the manual catalogue seed action |
| `JWT_SECRET` | Long random signing secret |
| `CLIENT_URL` | Allowed frontend origin; comma-separated origins supported |
| `BOOTSTRAP_ADMIN_NAME` | One-time initial admin name; used only by the admin bootstrap command |
| `BOOTSTRAP_ADMIN_EMAIL` | One-time initial admin email; used only by the admin bootstrap command |
| `BOOTSTRAP_ADMIN_PASSWORD` | One-time bootstrap password (at least 12 characters) |
| `BOOTSTRAP_ADMIN_NEIGHBOURHOOD` | Initial admin's neighbourhood |

Frontend optional variables: set `VITE_DEV_API_TARGET=http://localhost:5001` when the development API uses a non-default port. For deployment, set Vercel's `VITE_API_URL` to the Render service origin (for example, `https://your-api.onrender.com`) or its `/api` base; the frontend normalizes either form to `/api`. Set Render's `CLIENT_URL` to the exact deployed Vercel origin (for example, `https://your-app.vercel.app`).

## Deployment outline
- Deploy `client` as a Vercel project; set `VITE_API_URL` to the Render service origin or its `/api` base.
- Deploy `server` to Render/Railway/Fly.io; set all server environment variables and use the exact deployed frontend origin in `CLIENT_URL`.
- Ensure Render's `MONGO_URI` selects the intended existing database and set `SKILL_SEED_EXPECTED_DB` to the exact same database name. Verify both before using the admin seed button.
- Use MongoDB Atlas with network access restricted to the API host where possible.
- Use HTTPS in production. Set a strong unique `JWT_SECRET`; never commit `.env` files.

## Important production hardening before public launch
This is a working project starter, not a certified emergency-response system. Before serving real residents: add email/phone verification, professional credential verification workflows, audit logs, abuse/rate controls per account, retention/deletion policies, backup/restore tests, monitoring, accessibility review, automated tests, and legal/privacy review. Do not publish precise home addresses or expose phone numbers by default. The current UI intentionally uses neighbourhood-level visibility and optional coarse area hints.

## API overview
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/me`
- `GET /api/skills?q=&category=&limit=` (authenticated catalogue, recommendations, popular skills)
- `GET /api/users/skills?q=&skill=&category=&availability=&area=&neighbourhood=` (authenticated real-neighbour discovery)
- `GET /api/users/:id?area=&neighbourhood=` (authenticated neighbour profile)
- `POST /api/requests`, `GET /api/requests`, `GET /api/requests/mine`
- `PATCH /api/requests/:id/accept`, `PATCH /api/requests/:id/decline`, `PATCH /api/requests/:id/status`
- `POST /api/requests/:id/feedback`, `POST /api/requests/:id/report`
- `GET /api/notifications`, `PATCH /api/notifications/read-all`
- Admin: existing overview/member/report endpoints plus `GET /api/admin/skills`, `POST /api/admin/skills/seed`, `POST/PATCH /api/admin/skills`, and `POST/PATCH /api/admin/skills/categories`

## Requirement mapping
| Supplied requirement | Implementation |
|---|---|
| Registration, login, neighbourhood profile | Auth + profile routes/UI |
| Profession, skills, availability | User model + profile form |
| Nearby discovery, category filtering | Neighbourhood-scoped skill search |
| Emergency/guidance request | Help request form + urgency |
| Notifications and response tracking | In-app notifications + response seconds |
| Accept/decline and completion | Request state transitions; unavailable users cannot accept |
| Ratings and feedback | Completed-request feedback endpoint |
| Verification and misuse reports | Admin verification + report queue |
| User/admin dashboards and KPIs | Dashboard and admin overview |
| Responsive web | Responsive CSS breakpoints |

## Notes
- “Emergency” priority is a community urgency label only. The app does not contact emergency services, guarantee a response, or validate that a user is a licensed professional.
- Notifications are in-app and refreshed when the relevant screen is opened. Push/SMS/email delivery is not included in Phase 1.
- Community verification is an admin-controlled status, not a government or professional licence verification.
