from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str
    api_prefix: str
    cors_origins: str
    cors_origin_regex: str | None = r"^https?://web\..+(:\d+)?$"
    analysis_provider: str
    database_url: str
    max_text_length: int
    kafka_bootstrap_servers: str
    kafka_client_id: str
    kafka_email_request_topic: str
    kafka_internal_result_topic: str
    kafka_gpt_result_topic: str
    backend_result_consumer_group: str

    model_config = SettingsConfigDict(
        case_sensitive=False,
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
