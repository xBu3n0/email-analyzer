from fastapi import APIRouter, Depends

from app.application.use_cases import GetHealthStatusUseCase
from app.interfaces.http.dependencies import get_health_status_use_case
from app.interfaces.http.schemas import HealthStatusResponse

router = APIRouter(tags=["health"])


@router.get(
    "/health",
    response_model=HealthStatusResponse,
    summary="Health check",
    description="Returns the current backend status and the active analysis provider.",
)
async def healthcheck(
    use_case: GetHealthStatusUseCase = Depends(get_health_status_use_case),
) -> HealthStatusResponse:
    return HealthStatusResponse.from_entity(await use_case.execute())
