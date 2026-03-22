from pydantic import BaseModel

from app.domain import HealthStatus


class HealthStatusResponse(BaseModel):
    status: str

    @classmethod
    def from_entity(cls, health_status: HealthStatus) -> "HealthStatusResponse":
        return cls(status=health_status.status.value)
