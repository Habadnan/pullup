resource "google_sql_database_instance" "main" {
  name             = "pullup-db"
  database_version = "POSTGRES_16"
  region           = var.region

  settings {
    # Smallest shared-core tier. Bump the tier (and enable HA) before real launch traffic.
    tier              = "db-f1-micro"
    edition           = "ENTERPRISE"
    availability_type = "ZONAL"
    disk_size         = 10

    backup_configuration {
      enabled = true
    }

    ip_configuration {
      # Cloud Run connects through the Cloud SQL connector, so no authorized networks are needed.
      ipv4_enabled = true
    }
  }

  deletion_protection = true
  depends_on          = [google_project_service.enabled]
}

resource "google_sql_database" "pullup" {
  name     = "pullup"
  instance = google_sql_database_instance.main.name
}

resource "random_password" "db" {
  length  = 32
  special = false
}

resource "google_sql_user" "api" {
  name     = "pullup"
  instance = google_sql_database_instance.main.name
  password = random_password.db.result
}

resource "google_secret_manager_secret" "database_url" {
  secret_id = "database-url"
  replication {
    auto {}
  }
  depends_on = [google_project_service.enabled]
}

resource "google_secret_manager_secret_version" "database_url" {
  secret      = google_secret_manager_secret.database_url.id
  secret_data = "postgres://${google_sql_user.api.name}:${random_password.db.result}@/${google_sql_database.pullup.name}?host=/cloudsql/${google_sql_database_instance.main.connection_name}"
}
