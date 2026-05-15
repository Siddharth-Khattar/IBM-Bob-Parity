# ABOUTME: Input variables. Override in terraform.tfvars (gitignored) or via TF_VAR_* env vars.

variable "project_id" {
  type        = string
  description = "GCP project id this stack lives in."
}

variable "region" {
  type        = string
  description = "GCP region for Cloud Run, Cloud SQL, and Artifact Registry."
  default     = "europe-west3"
}

variable "app_name" {
  type        = string
  description = "Generic application slug. Used as the Artifact Registry repo id and the Cloud Run service prefix."
  default     = "parity"
}

variable "github_repo" {
  type        = string
  description = "owner/repo string used to scope the Workload Identity Federation provider."
}

variable "db_password" {
  type        = string
  description = "Initial Cloud SQL password for the app user. Pass via TF_VAR_db_password to keep it out of disk."
  sensitive   = true
}

variable "db_tier" {
  type        = string
  description = "Cloud SQL machine tier. db-f1-micro is the cheapest tier suitable for prototypes."
  default     = "db-f1-micro"
}

variable "postgres_version" {
  type        = string
  description = "Cloud SQL Postgres major version."
  default     = "POSTGRES_18"
}

variable "cors_origins" {
  type        = string
  description = "Comma-separated browser origins allowed to call the backend. Leave empty until deploy wires the frontend URL."
  default     = ""
}
