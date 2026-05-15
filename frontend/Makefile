# ABOUTME: Developer entry points for the frontend. Run `make help` to list targets.

SHELL := /usr/bin/env bash
BUN   ?= bun

.DEFAULT_GOAL := help

.PHONY: help install dev build preview test lint lint-fix fmt fmt-check typecheck precommit gen-api clean

help: ## Show this help
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Install workspace dependencies from the lockfile (root-level bun install).
	cd .. && $(BUN) install --frozen-lockfile

dev: ## Start the Vite dev server
	$(BUN) run dev

build: ## Production build (type-check + bundle)
	$(BUN) run build

preview: ## Serve the production build locally
	$(BUN) run preview

test: ## Run Vitest
	$(BUN) run test

lint: ## Biome check (non-fixing; commit gate)
	$(BUN) run lint

lint-fix: ## Biome check with auto-fix
	$(BUN) run lint:fix

fmt: ## Biome format write
	$(BUN) run format

fmt-check: ## Biome format check
	$(BUN) run format:check

typecheck: ## tsc --noEmit across the project references
	$(BUN) run typecheck

precommit: fmt-check lint typecheck test ## Local commit gate

gen-api: ## Regenerate the TypeScript API client (delegates to root)
	$(MAKE) -C .. gen-api

clean: ## Remove build artifacts and node_modules
	rm -rf dist node_modules .vite coverage
