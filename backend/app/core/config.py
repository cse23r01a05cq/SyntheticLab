"""Application configuration loaded from environment variables."""

from functools import lru_cache
from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed runtime settings for SyntheticLab."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "SyntheticLab"
    APP_VERSION: str = "0.1.0"
    APP_ENV: Literal["development", "staging", "production", "test"] = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"
    LOG_LEVEL: str = "INFO"

    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    MONGODB_URI: str = "mongodb://localhost:27017"
    MONGODB_DB_NAME: str = "syntheticlab"

    JWT_SECRET_KEY: str = "dev-only-change-in-production-syntheticlab-secret-key"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    LLM_PROVIDER: Literal["openai", "anthropic", "gemini", "openai_compatible", "demo"] = "demo"
    LLM_API_KEY: str = ""
    LLM_MODEL: str = "gpt-4o-mini"
    LLM_BASE_URL: str = ""
    LLM_TIMEOUT_SECONDS: int = 45
    LLM_MAX_RETRIES: int = 2
    LLM_TEMPERATURE: float = 0.7

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        """Support comma-separated strings or JSON arrays for CORS_ORIGINS."""
        if isinstance(value, str):
            stripped = value.strip()
            if stripped.startswith("["):
                import json

                return json.loads(stripped)
            return [origin.strip() for origin in stripped.split(",") if origin.strip()]
        return value

    @property
    def is_demo_ai_mode(self) -> bool:
        """Return True when running in explicit demo simulation mode."""
        return self.LLM_PROVIDER == "demo" or not self.LLM_API_KEY.strip()

    @property
    def effective_ai_mode(self) -> str:
        """Human-readable label describing the active AI generation mode."""
        return "demo" if self.is_demo_ai_mode else f"live:{self.LLM_PROVIDER}"


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
