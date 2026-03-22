from pydantic import BaseModel

from app.domain import HealthStatus


class HealthStatusResponse(BaseModel):
    status: str
    analysis_provider: str

    @classmethod
    def from_entity(cls, health_status: HealthStatus) -> "HealthStatusResponse":
        return cls(
            status=health_status.status.value,
            analysis_provider=health_status.analysis_provider.value,
        )
