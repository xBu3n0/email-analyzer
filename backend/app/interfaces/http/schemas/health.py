from pydantic import BaseModel

from app.domain import HealthStatus
from app.domain.value_objects.health import ServiceStatus


class HealthStatusResponse(BaseModel):
    status: ServiceStatus

    @classmethod
    def from_entity(cls, health_status: HealthStatus) -> "HealthStatusResponse":
        return cls(status=health_status.status)
