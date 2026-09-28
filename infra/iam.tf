# One service account per workload, each with only the roles it needs.

resource "google_service_account" "api" {
  account_id   = "pullup-api"
  display_name = "PullUp API (Cloud Run)"
}

resource "google_service_account" "notify" {
  account_id   = "pullup-notify"
  display_name = "PullUp notification worker"
}

resource "google_project_iam_member" "api_roles" {
  for_each = toset([
    "roles/cloudsql.client",
    "roles/pubsub.publisher",
    "roles/cloudtasks.enqueuer",
  ])
  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.api.email}"
}

resource "google_project_iam_member" "notify_roles" {
  for_each = toset([
    "roles/cloudsql.client",
    "roles/firebasecloudmessaging.admin",
  ])
  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.notify.email}"
}

resource "google_secret_manager_secret_iam_member" "api_db_url" {
  secret_id = google_secret_manager_secret.database_url.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.api.email}"
}

resource "google_storage_bucket_iam_member" "api_photos" {
  bucket = google_storage_bucket.photos.name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.api.email}"
}

# The API signs upload URLs as itself, which needs the token creator role on its own account.
resource "google_service_account_iam_member" "api_sign_urls" {
  service_account_id = google_service_account.api.name
  role               = "roles/iam.serviceAccountTokenCreator"
  member             = "serviceAccount:${google_service_account.api.email}"
}
