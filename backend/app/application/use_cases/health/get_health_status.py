from app.domain.entities.health_status import HealthStatus
from app.domain.value_objects import AnalysisProvider, ServiceStatus


class GetHealthStatusUseCase:
    def __init__(self, *, analysis_provider: AnalysisProvider) -> None:
        self._analysis_provider = analysis_provider

    async def execute(self) -> HealthStatus:
        return HealthStatus(
            status=ServiceStatus("ok"),
            analysis_provider=self._analysis_provider,
        )
