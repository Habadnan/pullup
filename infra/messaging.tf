resource "google_pubsub_topic" "hangout_events" {
  name       = "hangout-events"
  depends_on = [google_project_service.enabled]
}

resource "google_pubsub_topic" "hangout_events_dlq" {
  name = "hangout-events-dlq"
}

# Cloud Tasks queue for per-hangout timers: "starting soon" reminders and expiry cleanup.
resource "google_cloud_tasks_queue" "hangout_timers" {
  name     = "hangout-timers"
  location = var.region

  retry_config {
    max_attempts = 5
  }

  depends_on = [google_project_service.enabled]
}
