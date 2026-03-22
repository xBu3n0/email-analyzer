from app.application.ports import EmailRequestRepository


class DeleteEmailRequestHistoryItemUseCase:
    def __init__(
        self,
        *,
        email_request_repository: EmailRequestRepository,
    ) -> None:
        self._email_request_repository = email_request_repository

    async def execute(self, *, request_id: str) -> bool:
        return await self._email_request_repository.delete_by_request_id(request_id)
