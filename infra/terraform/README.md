# Terraform — GCP scaffold

Single-environment GCP scaffold for Parity. Provisions Cloud Run (backend + frontend), Cloud SQL (Postgres 18), Artifact Registry, Secret Manager, and the Workload Identity Federation pool that lets GitHub Actions deploy without service-account JSON keys.

## First-run playbook

```sh
# 1. Authenticate locally and pick the target project.
gcloud auth application-default login
export TF_VAR_project_id="your-gcp-project-id"
export TF_VAR_github_repo="your-org/your-repo"

# 2. Create a GCS bucket for Terraform state. State is secret-bearing.
export TF_STATE_BUCKET="your-gcp-project-id-tfstate"
gcloud storage buckets create "gs://${TF_STATE_BUCKET}" \
  --project="${TF_VAR_project_id}" \
  --location="europe-west3" \
  --uniform-bucket-level-access
gcloud storage buckets update "gs://${TF_STATE_BUCKET}" --versioning

# 3. Generate a URI-safe DB password and pass it via env (not via a tfvars file).
export TF_VAR_db_password="$(openssl rand -hex 24)"

# 4. (Optional) override the rest from the env or a gitignored terraform.tfvars.
#    See terraform.tfvars.example for shape.

cd infra/terraform
terraform init \
  -backend-config="bucket=${TF_STATE_BUCKET}" \
  -backend-config="prefix=parity"
terraform validate
terraform plan
terraform apply
```

After `apply`, surface the outputs into GitHub repo variables for `deploy.yml`:

| Output                        | GitHub repo variable          |
| ----------------------------- | ----------------------------- |
| `workload_identity_provider`  | `WIF_PROVIDER`                |
| `service_account_email`       | `WIF_SERVICE_ACCOUNT`         |
| `artifact_registry_repo`      | `AR_REPO`                     |
| `db_instance_connection_name` | `DB_INSTANCE_CONNECTION_NAME` |
| (input)                       | `GCP_PROJECT_ID`              |
| (input)                       | `GCP_REGION`                  |
| (input)                       | `APP_NAME`                    |
| (optional custom domain)      | `FRONTEND_ORIGIN`             |

```sh
gh variable set GCP_PROJECT_ID    --body "${TF_VAR_project_id}"
gh variable set GCP_REGION        --body "europe-west3"
gh variable set APP_NAME          --body "parity"
gh variable set WIF_PROVIDER      --body "$(terraform output -raw workload_identity_provider)"
gh variable set WIF_SERVICE_ACCOUNT --body "$(terraform output -raw service_account_email)"
gh variable set AR_REPO           --body "$(terraform output -raw artifact_registry_repo)"
gh variable set DB_INSTANCE_CONNECTION_NAME --body "$(terraform output -raw db_instance_connection_name)"
# Optional after a custom domain is ready:
# gh variable set FRONTEND_ORIGIN --body "https://parity.example.com"
```

The first `deploy.yml` run will replace the placeholder hello images with freshly built backend/frontend images, execute the migration job before rolling the backend service, and then update backend CORS to the exact frontend origin. Terraform's `lifecycle.ignore_changes` keeps it from fighting CI on every push.

Before deploying extraction, add the OpenAI key as a Secret Manager version outside Terraform so the key is not written to Terraform state:

```sh
gcloud secrets versions add APP_LLM_API_KEY --data-file=/path/to/key-file
```

The deploy workflow wires Cloud Run with `APP_LLM_API_KEY=APP_LLM_API_KEY:latest`, while Terraform only owns the secret container and runtime IAM access.

## Two ways to provide secrets

1. **`TF_VAR_*` env vars.** Preferred for CI and shared workstations:
   ```sh
   export TF_VAR_db_password="..."
   terraform apply
   ```
2. **Gitignored `terraform.tfvars`.** Convenient for solo dev:
   ```sh
   cp terraform.tfvars.example terraform.tfvars
   $EDITOR terraform.tfvars     # fill in db_password etc.
   ```
   `terraform.tfvars` is in `.gitignore`. Never check it in.

## Secret rotation

`APP_DATABASE_URL` lives in Secret Manager and uses the Cloud SQL Unix socket path. To rotate the DB password:

```sh
# 1. Generate a new password and update Cloud SQL.
NEW_PW="$(openssl rand -hex 24)"
DB_USER="$(terraform output -raw db_user)"
DB_NAME="$(terraform output -raw db_name)"
INSTANCE_NAME="$(terraform output -raw db_instance_connection_name | cut -d: -f3)"
CONNECTION_NAME="$(terraform output -raw db_instance_connection_name)"
gcloud sql users set-password "$DB_USER" --instance="$INSTANCE_NAME" --password="$NEW_PW"

# 2. Add a new Secret Manager version with the new URL.
gcloud secrets versions add APP_DATABASE_URL --data-file=<(echo "postgresql+asyncpg://${DB_USER}:${NEW_PW}@/${DB_NAME}?host=/cloudsql/${CONNECTION_NAME}")

# 3. Trigger a redeploy so Cloud Run picks up `latest`.
gh workflow run deploy.yml
```

Cloud Run is wired with `--update-secrets APP_DATABASE_URL=APP_DATABASE_URL:latest`, so a fresh deploy pins the new version automatically.

## Tear-down

```sh
# Cloud SQL has deletion protection disabled in this scaffold; instances
# nevertheless need to be dropped before the project can be cleared.
terraform destroy
```

If `terraform destroy` blocks on the Cloud SQL instance, force-delete via `gcloud sql instances delete <name>` and re-run `terraform destroy`.

## What lives where

| File                       | Purpose                                                        |
| -------------------------- | -------------------------------------------------------------- |
| `versions.tf`              | Pins Terraform/provider versions and declares the GCS backend. |
| `main.tf`                  | All resources (APIs, AR, WIF, Cloud SQL, secrets, Cloud Run).  |
| `variables.tf`             | Inputs. Defaults are prototype-friendly, not production-grade. |
| `outputs.tf`               | Surfaced after `apply`; feed these into GitHub repo variables. |
| `terraform.tfvars.example` | Template for `terraform.tfvars` (gitignored).                  |
| `.gitignore`               | Local protection against committing state, plans, or secrets.  |
