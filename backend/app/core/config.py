from functools import lru_cache

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file="../.env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str
    jwt_secret_key: SecretStr
    jwt_access_token_minutes: int = 30
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    app_name: str = "BhoomiSetu API"

    @field_validator("jwt_secret_key")
    @classmethod
    def require_private_secret(cls, value: SecretStr) -> SecretStr:
        secret = value.get_secret_value()
        if len(secret.encode("utf-8")) < 32 or secret.startswith("replace_with_"):
            raise ValueError("JWT_SECRET_KEY must be a private random value of at least 32 bytes")
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
