resource "google_cloud_run_v2_service" "api" {
  name     = "pullup-api"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.api.email

    scaling {
      min_instance_count = 0 # API scales down; Cloud SQL still incurs charges
      max_instance_count = 5 # limits normal API concurrency; not a billing cap
    }

    volumes {
      name = "cloudsql"
      cloud_sql_instance {
        instances = [google_sql_database_instance.main.connection_name]
      }
    }

    containers {
      image = var.api_image

      env {
        name = "DATABASE_URL"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.database_url.secret_id
            version = "latest"
          }
        }
      }
      env {
        name  = "GOOGLE_CLOUD_PROJECT"
        value = var.project_id
      }
      env {
        name  = "ADMIN_UIDS"
        value = join(",", var.admin_uids)
      }
      env {
        name  = "CORS_ORIGINS"
        value = join(",", var.cors_origins)
      }

      volume_mounts {
        name       = "cloudsql"
        mount_path = "/cloudsql"
      }

      startup_probe {
        http_get {
          path = "/healthz"
        }
      }
    }
  }

  lifecycle {
    # CI deploys new images; don't let `terraform apply` roll them back.
    ignore_changes = [template[0].containers[0].image, client, client_version]
  }

  depends_on = [google_secret_manager_secret_iam_member.api_db_url, google_secret_manager_secret_version.database_url, google_project_iam_member.api_roles]
}

# The mobile app calls the API directly. User identity is enforced in the API with Identity Platform tokens.
resource "google_cloud_run_v2_service_iam_member" "public" {
  name     = google_cloud_run_v2_service.api.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}
