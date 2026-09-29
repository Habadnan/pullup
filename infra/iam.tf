resource "google_service_account" "api" {
  account_id   = "pullup-api"
  display_name = "PullUp V1 API"
}
resource "google_project_iam_member" "api_roles" {
  for_each = toset(["roles/cloudsql.client", "roles/firebaseauth.admin"])
  project  = var.project_id
  role     = each.value
  member   = "serviceAccount:${google_service_account.api.email}"
}
resource "google_secret_manager_secret_iam_member" "api_db_url" {
  secret_id = google_secret_manager_secret.database_url.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.api.email}"
}
