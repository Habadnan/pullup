# PullUp

**Make a plan. Find your people. Pull up.**

PullUp is a small mobile app for real, nearby hangouts. Create an account, introduce yourself, post a plan at a public meeting place, and let other members join.

V1 focuses on one complete experience: **sign up → verify email → create a profile → create or discover a hangout → join or leave.** There are no demo accounts, seeded hangouts, or simulated activity. A new database starts empty.

## V1 scope

| Feature       | Included                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------- |
| Accounts      | Email/password signup, email verification, sign-in/out, password reset, account deletion          |
| Profiles      | Display name, optional bio, public hosted hangouts; your own profile also shows your joined plans |
| Hangouts      | Title, description, public meeting place, coordinates, start/end time, optional guest limit       |
| Discovery     | Nearby list within 5 km, current location or a manually selected area                             |
| Participation | Details, attendee list, join, leave, accurate available spots                                     |
| Hosting       | Cancel a hangout and remove an attendee                                                           |
| Safety        | Block/unblock, report a user or hangout, administrator report review and hangout removal          |

Guest limits exclude the host. Cancelled, expired, moderated, and blocked-host hangouts disappear from discovery. A removed guest cannot rejoin that hangout. Blocking removes attendance at each other's hosted hangouts; it does not prevent attending the same third person's event.

Chat, follows, photos, push notifications, campus verification, maps, and app-store release work are outside V1.

## Current status

The repository contains the V1 app, API, SQL migrations, infrastructure definitions, and automated checks. **It is not a provisioned or verified live deployment.** Firebase configuration, GCP deployment, and the two-person device acceptance check are required before inviting users. See [release checklist](docs/ACCEPTANCE.md).

## Architecture

```text
Expo app (iOS / Android)
  ├── Firebase Authentication: email/password, verification, reset
  └── HTTPS + verified Firebase ID token
        └── Cloud Run: TypeScript / Fastify API
              └── Cloud SQL: PostgreSQL + PostGIS

Terraform: API, database, service account, Secret Manager,
           Artifact Registry, uptime monitoring, budget alerts
GitHub Actions: build, typecheck, lint, database integration tests, Terraform validation
```

Cloud Run runs the API without managing servers. PostgreSQL stores the relationships between users, hangouts, and attendance; PostGIS handles nearby searches. Joining locks the hangout row to protect the last available spot. Firebase manages passwords; the API verifies tokens and email verification, including revocation checks. No development authentication bypass exists.

## Start locally

Use Node.js 22.13+ and Docker. Configure a real Firebase project with Email/Password enabled first; follow [setup and deployment](docs/SETUP.md).

```bash
docker compose up -d
cd api
cp .env.example .env  # fill in GOOGLE_CLOUD_PROJECT
npm ci
npm run dev
```

In another terminal:

```bash
cd app
cp .env.example .env  # enter Firebase config and the API URL
npm ci
npx expo start
```

On a phone, use your computer's LAN address for `EXPO_PUBLIC_API_URL`. Both devices must be able to reach the API. Create your own account and verify its email; no account is preloaded. Local Postgres credentials are for local development only.

## Repository

- `app/` — Expo Router screens and Firebase client authentication
- `api/` — authenticated API, database migrations, integration tests
- `infra/` — the GCP resources needed by V1
- `docs/` — setup, release acceptance, and operating notes

## Checks

```bash
npm run build --prefix api
npm run typecheck --prefix app
npm run lint --prefix app
cd infra && terraform init -backend=false && terraform validate
```

API integration tests require a **separate, disposable PostGIS database whose name ends in `_test`**. They rebuild its public schema. Test identities are injected only into the test process and never into a running app or deployed database.

```bash
cd api
TEST_DATABASE_URL=postgres://postgres:password@localhost:5432/pullup_test npm test
```

See [operating notes](docs/OPERATIONS.md) for report review, deletion recovery, data visibility, and costs.
