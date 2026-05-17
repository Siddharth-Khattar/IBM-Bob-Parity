# ABOUTME: GCP scaffold: Cloud Run (backend + frontend), Cloud SQL Postgres, Artifact Registry, Secret Manager, WIF/OIDC.
# ABOUTME: Single-environment per fork; layer Terraform workspaces yourself if you need staging/prod splits.

provider "google" {
  project = var.project_id
  region  = var.region
}

# ---------------------------------------------------------------------------
# 1. APIs
# ---------------------------------------------------------------------------
locals {
  services = [
    "sqladmin.googleapis.com",
    "run.googleapis.com",
    "artifactregistry.googleapis.com",
    "secretmanager.googleapis.com",
    "sts.googleapis.com",
    "iamcredentials.googleapis.com",
    "cloudresourcemanager.googleapis.com",
    "compute.googleapis.com",
  ]
}

resource "google_project_service" "enabled" {
  for_each           = toset(local.services)
  service            = each.key
  disable_on_destroy = false
}

# ---------------------------------------------------------------------------
# 2. Artifact Registry
# ---------------------------------------------------------------------------
resource "google_artifact_registry_repository" "repo" {
  repository_id = var.app_name
  format        = "DOCKER"
  location      = var.region
  depends_on    = [google_project_service.enabled]
}

# ---------------------------------------------------------------------------
# 3. Workload Identity Federation for GitHub Actions
# ---------------------------------------------------------------------------
resource "google_iam_workload_identity_pool" "github_pool" {
  workload_identity_pool_id = "github-actions-pool"
  display_name              = "GitHub Actions Pool"
  depends_on                = [google_project_service.enabled]
}

resource "google_iam_workload_identity_pool_provider" "github_provider" {
  workload_identity_pool_id          = google_iam_workload_identity_pool.github_pool.workload_identity_pool_id
  workload_identity_pool_provider_id = "github-provider"
  attribute_mapping = {
    "google.subject"             = "assertion.sub"
    "attribute.actor"            = "assertion.actor"
    "attribute.repository"       = "assertion.repository"
    "attribute.repository_owner" = "assertion.repository_owner"
  }
  attribute_condition = "assertion.repository == \"${var.github_repo}\""
  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}

resource "google_service_account" "ci_account" {
  account_id   = "github-actions-ci"
  display_name = "GitHub Actions CI service account"
}

resource "google_project_iam_member" "ci_registry_writer" {
  project = var.project_id
  role    = "roles/artifactregistry.writer"
  member  = "serviceAccount:${google_service_account.ci_account.email}"
}

resource "google_project_iam_member" "ci_run_admin" {
  project = var.project_id
  role    = "roles/run.admin"
  member  = "serviceAccount:${google_service_account.ci_account.email}"
}

resource "google_project_iam_member" "ci_service_account_user" {
  project = var.project_id
  role    = "roles/iam.serviceAccountUser"
  member  = "serviceAccount:${google_service_account.ci_account.email}"
}

resource "google_project_iam_member" "ci_secret_accessor" {
  project = var.project_id
  role    = "roles/secretmanager.secretAccessor"
  member  = "serviceAccount:${google_service_account.ci_account.email}"
}

resource "google_service_account_iam_member" "wif_binding" {
  service_account_id = google_service_account.ci_account.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github_pool.name}/attribute.repository/${var.github_repo}"
}

# ---------------------------------------------------------------------------
# 4. Cloud SQL (Postgres)
# ---------------------------------------------------------------------------
resource "random_id" "db_suffix" {
  byte_length = 4
  keepers = {
    app_name = var.app_name
    region   = var.region
  }
}

resource "google_sql_database_instance" "postgres" {
  name             = "${var.app_name}-db-${random_id.db_suffix.hex}"
  database_version = var.postgres_version
  region           = var.region

  settings {
    tier = var.db_tier
    ip_configuration {
      ipv4_enabled = true
    }
  }
  deletion_protection = false
  depends_on          = [google_project_service.enabled]
}

resource "google_sql_user" "app_user" {
  name     = var.app_name
  instance = google_sql_database_instance.postgres.name
  password = var.db_password
}

resource "google_sql_database" "app_db" {
  name     = var.app_name
  instance = google_sql_database_instance.postgres.name
}

# ---------------------------------------------------------------------------
# 5. Secrets
# ---------------------------------------------------------------------------
resource "google_secret_manager_secret" "db_url" {
  secret_id = "APP_DATABASE_URL"
  replication {
    auto {}
  }
  depends_on = [google_project_service.enabled]
}

resource "google_secret_manager_secret" "llm_api_key" {
  secret_id = "APP_LLM_API_KEY"
  replication {
    auto {}
  }
  depends_on = [google_project_service.enabled]
}

resource "google_secret_manager_secret_version" "db_url_val" {
  secret = google_secret_manager_secret.db_url.id
  secret_data = format(
    "postgresql+asyncpg://%s:%s@/%s?host=%s",
    var.app_name,
    urlencode(var.db_password),
    var.app_name,
    urlencode("/cloudsql/${google_sql_database_instance.postgres.connection_name}"),
  )
}

# Allow Cloud Run's default service account to read secrets.
data "google_compute_default_service_account" "default" {
  depends_on = [google_project_service.enabled]
}

resource "google_secret_manager_secret_iam_member" "db_url_access" {
  secret_id = google_secret_manager_secret.db_url.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${data.google_compute_default_service_account.default.email}"
}

resource "google_secret_manager_secret_iam_member" "llm_api_key_access" {
  secret_id = google_secret_manager_secret.llm_api_key.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${data.google_compute_default_service_account.default.email}"
}

resource "google_project_iam_member" "runtime_cloudsql_client" {
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${data.google_compute_default_service_account.default.email}"
}

# ---------------------------------------------------------------------------
# 6. Cloud Run services
#    Initial deploy uses the public hello image so endpoints exist before CI
#    pushes a real build. `lifecycle.ignore_changes` then lets gcloud run
#    deploy own the image tag so terraform doesn't fight CI on every push.
# ---------------------------------------------------------------------------
resource "google_cloud_run_v2_service" "backend" {
  name     = "${var.app_name}-backend"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"
  template {
    scaling {
      max_instance_count = 2
    }

    volumes {
      name = "cloudsql"
      cloud_sql_instance {
        instances = [google_sql_database_instance.postgres.connection_name]
      }
    }

    containers {
      image = "us-docker.pkg.dev/cloudrun/container/hello"
      env {
        name  = "APP_ENVIRONMENT"
        value = "production"
      }
      env {
        name  = "APP_LOG_FORMAT"
        value = "json"
      }
      env {
        name  = "APP_CORS_ORIGINS"
        value = var.cors_origins
      }
      env {
        name  = "APP_DOCS_ENABLED"
        value = "false"
      }
      env {
        name = "APP_DATABASE_URL"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.db_url.secret_id
            version = "latest"
          }
        }
      }
      volume_mounts {
        name       = "cloudsql"
        mount_path = "/cloudsql"
      }
    }
  }
  depends_on = [
    google_project_service.enabled,
    google_secret_manager_secret_version.db_url_val,
    google_secret_manager_secret_iam_member.db_url_access,
    google_project_iam_member.runtime_cloudsql_client,
  ]
  lifecycle {
    ignore_changes = [template[0].containers[0].image]
  }
}

resource "google_cloud_run_v2_job" "migrate" {
  name     = "${var.app_name}-migrate"
  location = var.region
  template {
    template {
      volumes {
        name = "cloudsql"
        cloud_sql_instance {
          instances = [google_sql_database_instance.postgres.connection_name]
        }
      }

      containers {
        image   = "us-docker.pkg.dev/cloudrun/container/hello"
        command = ["alembic"]
        args    = ["upgrade", "head"]
        env {
          name  = "APP_ENVIRONMENT"
          value = "production"
        }
        env {
          name  = "APP_LOG_FORMAT"
          value = "json"
        }
        env {
          name  = "APP_DOCS_ENABLED"
          value = "false"
        }
        env {
          name = "APP_DATABASE_URL"
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.db_url.secret_id
              version = "latest"
            }
          }
        }
        volume_mounts {
          name       = "cloudsql"
          mount_path = "/cloudsql"
        }
      }
    }
  }
  depends_on = [
    google_project_service.enabled,
    google_secret_manager_secret_version.db_url_val,
    google_secret_manager_secret_iam_member.db_url_access,
    google_project_iam_member.runtime_cloudsql_client,
  ]
  lifecycle {
    ignore_changes = [template[0].template[0].containers[0].image]
  }
}

resource "google_cloud_run_v2_service" "frontend" {
  name     = "${var.app_name}-frontend"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"
  template {
    scaling {
      max_instance_count = 2
    }

    containers {
      image = "us-docker.pkg.dev/cloudrun/container/hello"
    }
  }
  depends_on = [
    google_project_service.enabled,
    google_cloud_run_v2_service.backend,
  ]
  lifecycle {
    ignore_changes = [template[0].containers[0].image]
  }
}

# Allow public invocation for prototype scope. Forks that ship to real users
# should remove these and front Cloud Run with IAP or an authenticated proxy.
resource "google_cloud_run_v2_service_iam_member" "backend_public" {
  project  = var.project_id
  location = google_cloud_run_v2_service.backend.location
  name     = google_cloud_run_v2_service.backend.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_cloud_run_v2_service_iam_member" "frontend_public" {
  project  = var.project_id
  location = google_cloud_run_v2_service.frontend.location
  name     = google_cloud_run_v2_service.frontend.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}
