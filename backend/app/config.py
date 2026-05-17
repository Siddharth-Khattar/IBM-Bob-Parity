# ABOUTME: Environment-driven settings for the backend, parsed once at startup.
# ABOUTME: All runtime configuration flows through this module so deploy targets (local, Cloud Run) stay uniform.

from __future__ import annotations

from enum import StrEnum
from functools import lru_cache
from typing import Annotated, Self

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Environment(StrEnum):
    LOCAL = "local"
    STAGING = "staging"
    PRODUCTION = "production"


class LogFormat(StrEnum):
    JSON = "json"
    CONSOLE = "console"


class Settings(BaseSettings):
    """Typed view of the APP_* environment variables.

    Values are loaded once per process; call `get_settings()` to access the
    memoized instance. Cloud Run injects `PORT`, which we honor without the
    APP_ prefix to match the platform contract.
    """

    model_config = SettingsConfigDict(
        env_prefix="APP_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    environment: Environment = Environment.LOCAL
    database_url: str = Field(
        default="postgresql+asyncpg://parity:parity_dev@db:5432/parity",
        description="Async SQLAlchemy URL; must use an async driver (asyncpg in prod, aiosqlite in tests).",
    )
    db_pool_size: int = Field(
        default=5,
        description="Baseline number of persistent connections kept in the SQLAlchemy pool.",
    )
    db_max_overflow: int = Field(
        default=10,
        description="Extra connections the pool can open above db_pool_size before clients block.",
    )
    db_pool_recycle_seconds: int = Field(
        default=1800,
        description="Recycle connections after this many seconds to dodge stale TCP/idle-killer cuts.",
    )
    log_level: str = "INFO"
    log_format: LogFormat = LogFormat.JSON
    # NoDecode opts out of pydantic-settings' JSON pre-parsing so the field_validator below
    # can accept a comma-separated string, which is friendlier for shell env files than JSON.
    cors_origins: Annotated[list[str], NoDecode] = Field(default_factory=list)

    # Cloud Run injects PORT without a prefix; we fall back to 8000 for local use.
    port: int = Field(default=8000, validation_alias="PORT")

    docs_enabled: bool = Field(
        default=True,
        description="Gate /api/docs + /api/openapi.json; keep off in production.",
    )

    # LLM extraction settings — APP_* prefix inherited from model_config
    llm_provider: str = Field(default="openai", description="LLM provider: openai, anthropic.")
    llm_model: str = Field(default="gpt-5.4-mini", description="Model name for extraction calls.")
    llm_api_key: str = Field(default="", description="API key for the configured LLM provider.")
    llm_temperature: float = Field(default=0.1, description="Temperature for extraction calls.")
    llm_max_chunk_tokens: int = Field(default=7500, description="Max tokens per artifact chunk.")

    # OAuth credentials — APP_* prefix inherited from model_config
    github_client_id: str = Field(default="", description="GitHub OAuth App client ID.")
    github_client_secret: str = Field(default="", description="GitHub OAuth App client secret.")
    gitlab_client_id: str = Field(default="", description="GitLab OAuth App client ID.")
    gitlab_client_secret: str = Field(default="", description="GitLab OAuth App client secret.")
    session_secret_key: str = Field(
        default="dev-insecure-secret-change-in-prod",
        description="Secret key for Starlette SessionMiddleware cookie signing.",
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _split_cors(cls, value: object) -> object:
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return value

    @field_validator("database_url")
    @classmethod
    def _require_async_driver(cls, value: str) -> str:
        if "+asyncpg" not in value and "+aiosqlite" not in value:
            raise ValueError(
                "database_url must use an async driver "
                "(postgresql+asyncpg://... in prod, sqlite+aiosqlite://... in tests)."
            )
        return value

    @model_validator(mode="after")
    def _reject_unsafe_session_secret(self) -> Self:
        if self.environment is Environment.PRODUCTION and self.session_secret_key.startswith("dev-"):
            raise ValueError("session_secret_key must be changed from the dev default in production.")
        return self

    @model_validator(mode="after")
    def _reject_unsafe_production_settings(self) -> Self:
        if self.environment is Environment.PRODUCTION and "*" in self.cors_origins:
            raise ValueError("cors_origins cannot contain '*' in production; set exact frontend origins.")
        if self.environment is Environment.PRODUCTION and self.docs_enabled:
            raise ValueError("docs_enabled must be false in production.")
        return self

    @property
    def is_local(self) -> bool:
        return self.environment is Environment.LOCAL


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
