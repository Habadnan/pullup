# Profile and hangout photos. Private bucket: the app uploads and downloads through signed URLs from the API.
resource "google_storage_bucket" "photos" {
  name                        = "${var.project_id}-photos"
  location                    = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  cors {
    origin          = ["*"]
    method          = ["GET", "PUT"]
    response_header = ["Content-Type"]
    max_age_seconds = 3600
  }
}
