# Setup and deployment

## Firebase Authentication

1. Create a Firebase project on the GCP project you will use for PullUp, or add Firebase to that project.
2. Register a **web app** to obtain the JS SDK configuration used by Expo.
3. Enable **Email/Password** under Authentication → Sign-in method. Do not enable anonymous sign-in. Set a password policy of at least eight characters and enable email enumeration protection.
4. Configure verification/password-reset templates. Use Firebase's hosted email action handler. Check authorized domains for web testing; add localhost explicitly if needed.
5. Put the web app's API key, auth domain, project ID, and app ID in `app/.env`. These identify the client project, not admin credentials. Never put admin credentials in the app.
6. Set `GOOGLE_CLOUD_PROJECT` in `api/.env` to the same project. Locally, run `gcloud auth application-default login` with an account permitted to manage Firebase Auth users. Cloud Run uses its attached service account.

Sign up with actual email addresses and verify before creating a profile. Native sessions persist across restarts.

References: [Expo Firebase guide](https://docs.expo.dev/guides/using-firebase/), [Firebase email/password](https://firebase.google.com/docs/auth/web/password-auth), [ID token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens).

## Local API and app

From the repository root, `docker compose up -d` starts PostGIS. A new volume runs `001_init.sql`, `003_v1.sql`, then `004_meeting_place.sql`; there is no seed migration. Copy `api/.env.example` to `api/.env`, configure it, then run `npm ci` and `npm run dev` inside `api/`. The development script reads `.env`.

Existing volumes do not automatically run new migrations. Back up any database you care about, then apply any missing migrations (003 then 004) once. It preserves users and public hangouts, cancels legacy campus hangouts rather than exposing them publicly, and removes unused campus/device-token fields. Previously loaded development seed data is not automatically deleted: use a new empty database for real users. Never run integration tests against the app database.

Copy `app/.env.example` to `app/.env`, fill in every value, then run `npm ci` and `npx expo start` inside `app/`. Use a matching Expo Go version or EAS development build. On a phone, use your computer's LAN IP in the API URL. Restart Expo after environment changes. Native release builds require production values at build time; configure the EAS environment first.

US ZIP lookup and nearby business search run through the API; location permission is optional. The free Zippopotam.us/Photon services require outbound HTTPS, not API keys or billing. You can set `PHOTON_URL` on the API to your own trusted Photon `/api/` endpoint. Search is explicit (not on every keystroke), rate-limited, and briefly cached. Native device checks remain the release gate.

## GCP deployment

Cloning or running checks does not provision anything. The commands below provision billable resources.

1. Enable project billing and authenticate `gcloud` and Terraform.
2. Copy `infra/terraform.tfvars.example` to `infra/terraform.tfvars`. Fill in the project, billing account, email, actual image URL, admin UIDs, and allowed web origins. Obtain your real account UID from Firebase Authentication.
3. In `infra/`, run `terraform init`. Bootstrap the APIs and image repository for the first deployment:

   ```bash
   terraform apply -target=google_project_service.enabled -target=google_artifact_registry_repository.images
   ```

4. From the repository root, build and push the actual API image (replace `PROJECT_ID` and use your selected region):

   ```bash
   gcloud auth configure-docker us-central1-docker.pkg.dev
   docker buildx build --platform linux/amd64 -t us-central1-docker.pkg.dev/PROJECT_ID/pullup/api:v1 --push ./api
   ```

5. Set `api_image` to that URL. Provision the database/secrets before the API so migrations can run before its database-aware startup probe:

   ```bash
   cd infra
   terraform apply -target=google_sql_database.pullup -target=google_secret_manager_secret_version.database_url
   ```

6. Connect with Cloud SQL Auth Proxy and an authorized database user. Run `001_init.sql`, `003_v1.sql`, then `004_meeting_place.sql`, once each, on a new database using `psql -v ON_ERROR_STOP=1`. On an existing database with 001 applied, run 003 then 004 (or only 004 if 003 is already applied). Do not run seed SQL or test fixtures.
7. Run ordinary `terraform plan`, review it, then `terraform apply` for the API, IAM, and monitoring.
8. Set the app API URL to the `api_url` output, rebuild/restart, and run [acceptance checks](ACCEPTANCE.md).
9. Move state into a private, versioned GCS backend before collaborating. State contains database credentials; never commit it.

For later releases, push a uniquely tagged image and run `gcloud run deploy pullup-api --image IMAGE_URL --region us-central1`. Terraform ignores later image updates. GitHub Actions runs checks only, not production deployments.

If the larger infrastructure was previously applied, review the plan carefully: removal of old photos/messaging/notification definitions may propose deleting those resources. This repository update does not apply that plan.
