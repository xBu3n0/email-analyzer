from dataclasses import dataclass

from app.domain.value_objects.health import AnalysisProvider, ServiceStatus


@dataclass(slots=True, init=False)
class HealthStatus:
    status: ServiceStatus
    analysis_provider: AnalysisProvider

    def __init__(
        self,
        *,
        status: ServiceStatus,
        analysis_provider: AnalysisProvider,
    ) -> None:
        if not isinstance(status, ServiceStatus):
            raise TypeError("HealthStatus.status must be a ServiceStatus.")

        if not isinstance(analysis_provider, AnalysisProvider):
            raise TypeError("HealthStatus.analysis_provider must be an AnalysisProvider.")

        self.status = status
        self.analysis_provider = analysis_provider
