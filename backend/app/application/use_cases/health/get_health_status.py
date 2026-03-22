from app.domain.entities.health_status import HealthStatus
from app.domain.value_objects import ServiceStatus


class GetHealthStatusUseCase:
    async def execute(self) -> HealthStatus:
        return HealthStatus(status=ServiceStatus("ok"))
