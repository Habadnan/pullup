terraform {
  required_version = ">= 1.6"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
  # After the first apply, move state into a GCS bucket:
  # backend "gcs" { bucket = "<project-id>-tfstate" }
}

provider "google" {
  project = var.project_id
  region  = var.region
}
