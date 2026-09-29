# Operating V1

## Reports

Set `admin_uids` in Terraform or `ADMIN_UIDS` locally to actual operator Firebase UIDs. The API authorizes every admin request. Operators see **Review reports** in Account & safety. Review the reason and target before resolving or hiding content. Suspend users by disabling their Firebase Authentication accounts; API token verification checks disabled/revoked status.

There are no automated moderation or notification services. Operators must check the report queue regularly. Blocking hides profiles/hosted events in both directions and removes attendance at each other's events; it does not prevent both people attending a third person's event.

## Visibility

Verified members can see meeting locations, hosts, attendees, names, bios, and upcoming hosted plans. Your own profile also shows your joined plans. Email addresses stay in Firebase and are not in public profile responses. Search coordinates are not saved as location history, but may appear in request logs; restrict log retention. Meeting coordinates are stored with hangouts. Use public meeting places rather than home addresses.

## Account deletion

Deletion requires sign-in within five minutes. The app asks for the password and reauthenticates. The API marks the profile as deleting, deletes Firebase identity, then deletes the SQL user and dependent data. If SQL cleanup is interrupted after Firebase deletion, the profile stays hidden and marked for cleanup.

Run `npm run retry-deletions` inside `api/` with deployment database/Firebase credentials to complete interrupted deletions. It operates only on marked profiles. Check API logs for deletion failures.

## Costs and limits

Cloud Run can scale to zero; Cloud SQL still costs money while idle. Maximum instances and budget alerts are not hard spending caps. Review current regional prices and actual billing after deployment.

Keep `.env`, credentials, Terraform state, and `.tfvars` private. Use the attached Cloud Run service account rather than downloaded keys. Firebase Auth administration supports account deletion/revocation checks; database credentials are in Secret Manager.

V1 loads up to 100 nearby/profile hangouts and 100 open reports. Discovery offers 1, 5, 10, or 25 miles and refreshes manually or when returning to a screen. Rate limits are per instance. The initial audience should be small. Provide a privacy policy and support contact before broader distribution.

## Dependency maintenance

The current dependency audit reports moderate transitive advisories in Firebase Admin's optional storage dependency and Expo tooling/router dependencies (`uuid` and `decode-uri-component`). Compatible automatic fixes did not clear every advisory. Do not run a forced audit downgrade that changes the Expo SDK. Recheck upstream patches before broader distribution; the API does not use Storage/Firestore or UUID buffer-generation APIs.

## Location providers

Only ZIP codes are sent to Zippopotam.us. Place queries and the selected search center are sent to Photon; user identity is not included. Provider requests time out and show an error rather than inventing locations. ZIP responses are cached in memory for a day and identical place searches for five minutes, with bounded caches. These caches are not permanent location histories. Lookup routes allow 20 requests/minute per IP per API instance. Search areas reset when the app session ends. Public Photon is for modest usage; arrange hosted capacity before growing traffic.

Business matches retain separate branches and are filtered to the chosen radius and US country code. OpenStreetMap may lack some branches or full street addresses. Users can inspect a result on OpenStreetMap before selecting it. The selected meeting address and OSM place reference are stored with the hangout; raw user location is not stored in the profile. Attribution remains visible alongside search results.
