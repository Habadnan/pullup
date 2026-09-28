# notify (week 3)

Cloud Run function subscribed to the `hangout-events` Pub/Sub topic.

- `hangout.joined` → push to the host: "Sam is pulling up to Pickup basketball"
- `hangout.starting` (fired by Cloud Tasks 15 min before `starts_at`) → push to attendees

It looks up `device_tokens` in Cloud SQL and sends through Firebase Cloud Messaging.
Failed messages retry and then land on the `hangout-events-dlq` dead-letter topic.
