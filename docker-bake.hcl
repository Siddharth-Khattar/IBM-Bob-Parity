# ABOUTME: Declarative buildx bake file driving local and CI image builds for both services.
# ABOUTME: Local `make bake` builds natively; CI adds --push + registry + GHA cache via `bake-action`.

# Registry + tag: overridable from CI or `make bake REGISTRY=... IMAGE_TAG=...`
variable "REGISTRY" {
  default = "local"
}

variable "IMAGE_TAG" {
  default = "dev"
}

variable "APP_NAME" {
  default = "parity"
}

# Cloud Run runs linux/amd64; default to that so ARM dev machines produce images
# the platform will actually schedule. Override for multi-arch builds if needed.
variable "PLATFORMS" {
  default = ["linux/amd64"]
}

# Cache toggles. Local builds export inline cache metadata without trying to
# import a non-existent inline source. CI sets CACHE_FROM/CACHE_TO to type=gha.
variable "CACHE_FROM" {
  default = ""
}

variable "CACHE_TO" {
  default = "type=inline"
}

variable "VITE_API_BASE_URL" {
  default = ""
}

group "default" {
  targets = ["backend", "frontend"]
}

target "_common" {
  platforms = PLATFORMS
  cache-from = CACHE_FROM == "" ? [] : split(",", CACHE_FROM)
  cache-to = split(",", CACHE_TO)
}

target "backend" {
  inherits = ["_common"]
  context = "./backend"
  dockerfile = "Dockerfile"
  tags = ["${REGISTRY}/${APP_NAME}-backend:${IMAGE_TAG}"]
  target = "runtime"
}

target "frontend" {
  inherits = ["_common"]
  context = "."
  dockerfile = "frontend/Dockerfile"
  tags = ["${REGISTRY}/${APP_NAME}-frontend:${IMAGE_TAG}"]
  target = "runtime"
  args = {
    VITE_API_BASE_URL = "${VITE_API_BASE_URL}"
  }
}
