from fastapi import Depends

from app.application.use_cases import GetHealthStatusUseCase
from app.infrastructure.container import AppContainer
from app.interfaces.http.dependencies.shared import get_container


def get_health_status_use_case(
    container: AppContainer = Depends(get_container),
) -> GetHealthStatusUseCase:
    return container.build_get_health_status_use_case()
