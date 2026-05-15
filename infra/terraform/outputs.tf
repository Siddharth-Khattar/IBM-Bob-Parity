# ABOUTME: Outputs surfaced after `terraform apply`. Wire these into GitHub repo variables for the deploy workflow.

output "artifact_registry_repo" {
  description = "Artifact Registry path used by the deploy workflow as the image registry."
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.repo.repository_id}"
}

output "workload_identity_provider" {
  description = "WIF provider resource name. Set this as the WIF_PROVIDER GitHub repo variable."
  value       = google_iam_workload_identity_pool_provider.github_provider.name
}

output "service_account_email" {
  description = "CI service account. Set this as the WIF_SERVICE_ACCOUNT GitHub repo variable."
  value       = google_service_account.ci_account.email
}

output "backend_url" {
  description = "Public Cloud Run URL for the backend."
  value       = google_cloud_run_v2_service.backend.uri
}

output "frontend_url" {
  description = "Public Cloud Run URL for the frontend."
  value       = google_cloud_run_v2_service.frontend.uri
}

output "db_instance_connection_name" {
  description = "Cloud SQL connection name used by Cloud Run service/job socket wiring and deploy.yml."
  value       = google_sql_database_instance.postgres.connection_name
}

output "db_name" {
  description = "Application database name."
  value       = google_sql_database.app_db.name
}

output "db_user" {
  description = "Application database user."
  value       = google_sql_user.app_user.name
}

output "db_url_secret_id" {
  description = "Secret Manager secret id holding the APP_DATABASE_URL value."
  value       = google_secret_manager_secret.db_url.secret_id
}
