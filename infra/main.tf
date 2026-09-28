locals {
  services = [
    "run.googleapis.com",
    "sqladmin.googleapis.com",
    "artifactregistry.googleapis.com",
    "secretmanager.googleapis.com",
    "pubsub.googleapis.com",
    "cloudtasks.googleapis.com",
    "identitytoolkit.googleapis.com",
    "vision.googleapis.com",
    "monitoring.googleapis.com",
    "billingbudgets.googleapis.com",
    "iamcredentials.googleapis.com",
  ]
}

resource "google_project_service" "enabled" {
  for_each           = toset(local.services)
  service            = each.value
  disable_on_destroy = false
}

resource "google_artifact_registry_repository" "images" {
  repository_id = "pullup"
  format        = "DOCKER"
  location      = var.region
  depends_on    = [google_project_service.enabled]
}
