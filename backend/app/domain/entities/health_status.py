from dataclasses import dataclass

from app.domain.value_objects.health import ServiceStatus


@dataclass(slots=True, init=False)
class HealthStatus:
    status: ServiceStatus

    def __init__(
        self,
        *,
        status: ServiceStatus,
    ) -> None:
        if not isinstance(status, ServiceStatus):
            raise TypeError("HealthStatus.status must be a ServiceStatus.")

        self.status = status
