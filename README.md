# PullUp

**Post what you're doing. Anyone nearby can pull up.**

PullUp is a mobile app for spontaneous, real-life hangouts. Post "pickup basketball at the rec center, need 2 more" or "studying in the library till 6", and people nearby can see it on the map and tap *I'm pulling up*. Hangouts expire when they end, so the feed is always what's happening now.

Built with Expo (iOS + Android) on a serverless Google Cloud backend, fully provisioned with Terraform.

## Architecture

```
 Expo app (iOS / Android)
   │  HTTPS + Identity Platform ID token
   ▼
 Cloud Run: pullup-api ──────────────► Cloud SQL (Postgres 16 + PostGIS)
   │   │   │                            hangouts, attendees, users, blocks, reports
   │   │   └─► Cloud Storage (private) ◄── signed-URL uploads from the app
   │   │           └─► Cloud Vision SafeSearch (photo moderation)
   │   └─► Cloud Tasks: hangout-timers ── "starting soon" + expiry
   └─► Pub/Sub: hangout-events ──► notify worker ──► Firebase Cloud Messaging ──► push
                     └─► hangout-events-dlq (failed deliveries)

 Secret Manager · Artifact Registry · Cloud Monitoring (uptime + alerts) · Billing budget
 Everything in infra/ (Terraform) · CI/CD with GitHub Actions + Workload Identity Federation
```

## Design decisions

| Decision | Why |
|---|---|
| **Cloud Run** over GKE or Compute Engine | Traffic is spiky (lunch, evenings) and near zero overnight. Scale-to-zero keeps cost near $0 without managing a cluster. |
| **Cloud SQL + PostGIS** over Firestore | "Hangouts within 5 km that haven't ended" is a geo query. PostGIS does it with a GiST index; Firestore would need geohash workarounds. |
| **Row lock when joining** | Two people tapping the last spot at the same moment can't both get it (`SELECT … FOR UPDATE` in `api/src/server.ts`). |
| **Cloud Tasks** for expiry and reminders | One task per hangout, fired at the exact time, instead of a cron job polling the whole table. |
| **Pub/Sub** between the API and notifications | The API responds fast and doesn't fail if push delivery is slow. Retries and a dead-letter topic handle failures. |
| **Private bucket + signed URLs** | Photos are never publicly listable, and uploads go straight to Cloud Storage instead of through the API. |
| **One service account per workload** | Least privilege: the API can't send pushes, and the worker can't touch photos. |
| **Location only while the app is open, never stored as history** | Enough for "near me", better for privacy and battery, and simpler App Store review. |
| **`max_instance_count = 5`** | Caps cost, and caps Cloud SQL connections (5 instances × pool of 5) under the micro tier's limit. |

## Repo layout

```
app/        Expo app (SDK 57, Expo Router, expo-location, expo-maps, expo-notifications)
api/        Cloud Run API (TypeScript, Fastify, pg) + SQL migrations
functions/  Pub/Sub workers (notify)
infra/      Terraform for all GCP resources
```

## Run it locally

```bash
docker compose up -d          # Postgres + PostGIS, runs api/migrations on first start
cd api && npm install && npm run dev
cd app && npm install && npx expo run:ios   # development build (maps + push need native code, so not Expo Go)
```

Copy `app/.env.example` to `app/.env`. On a physical phone, set `EXPO_PUBLIC_API_URL` to your computer's LAN IP.
In local dev the API accepts an `x-dev-user` header in place of a real login.

## Deploy to GCP

```bash
cd infra
cp terraform.tfvars.example terraform.tfvars   # fill in project, billing account, email
terraform init && terraform apply
```

Then build and push the API image to the `image_repo` output and deploy it to Cloud Run (automated in week 1's CI task).
Run `api/migrations/001_init.sql` against Cloud SQL once (Cloud SQL Studio or `gcloud sql connect`). Don't run `002_seed_dev.sql` in production.

---

## Build plan

### Week 1: Foundation
- [x] Repo scaffold: Expo app, API, Terraform, local PostGIS
- [x] Schema + migrations (hangouts, attendees, users, blocks, reports, device tokens)
- [x] API: nearby feed, create hangout, join with spot limits
- [ ] Create GCP project, turn on billing, `terraform apply`
- [ ] Move Terraform state to a GCS bucket
- [ ] GitHub Actions: test → build image → push to Artifact Registry → deploy to Cloud Run, using Workload Identity Federation (no JSON keys)
- [ ] Identity Platform: email + Sign in with Apple + Google, verify ID tokens in `api/src/auth.ts`

### Week 2: Core app
- [ ] Sign-in screens
- [ ] Map view of nearby hangouts (expo-maps) + list view
- [ ] "Post a hangout" screen: what, where (pin), when, spots, public vs campus
- [ ] Hangout detail screen with "I'm pulling up" / leave
- [ ] Profile basics: name, photo (signed-URL upload)

### Week 3: Real-time and events
- [ ] Live attendee counts (poll first, then consider WebSockets or Firestore listeners, and write up the trade-off)
- [ ] Cloud Tasks: expire hangouts, "starting in 15 min" reminders
- [ ] Pub/Sub → notify worker → FCM push ("Sam is pulling up")
- [ ] Register device tokens from the app

### Week 4: Safety, ops, polish
- [ ] Report hangout, block user, hide blocked users' content
- [ ] Photo moderation with Cloud Vision SafeSearch
- [ ] Campus mode: .edu email verification, `campus` visibility
- [ ] In-app account deletion
- [ ] Monitoring dashboard: request latency, error rate, DB connections
- [ ] Cost write-up: actual monthly cost, and what changes at 10k users
- [ ] Record a 60-second demo video for this README

## App Store and Play Store checklist

- [ ] Apple Developer Program ($99/yr) and Google Play Console ($25 once)
- [ ] `npx eas-cli@latest init` to link the EAS project
- [ ] Development build: `eas build --profile development`
- [ ] **Start the Play closed test early.** New personal accounts need 12+ testers opted in for 14 days before production.
- [ ] TestFlight build for iOS testers
- [ ] Privacy policy and support contact (a simple hosted page)
- [ ] Apple UGC requirements: report, block, content filtering, contact info (week 4 above)
- [ ] Account deletion inside the app
- [ ] Sign in with Apple (required because Google sign-in is offered)
- [ ] Store listing: screenshots, description, age rating, data safety form (Play) and privacy labels (Apple)
- [ ] `eas build --profile production` → `eas submit`
- [ ] Ship JS fixes after launch with `eas update`
