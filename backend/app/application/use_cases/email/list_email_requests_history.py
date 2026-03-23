from dataclasses import dataclass

from app.application.ports import EmailRequestRepository
from app.infrastructure.persistence.models import EmailRequestRecordModel


@dataclass(slots=True, frozen=True)
class EmailRequestHistoryPage:
    items: list[EmailRequestRecordModel]
    page: int
    page_size: int
    total_items: int
    classification_counts: dict[str, int]
    category_counts: dict[str, int]

    @property
    def total_pages(self) -> int:
        if self.total_items == 0:
            return 0

        return (self.total_items + self.page_size - 1) // self.page_size


class ListEmailRequestsHistoryUseCase:
    def __init__(
        self,
        *,
        email_request_repository: EmailRequestRepository,
    ) -> None:
        self._email_request_repository = email_request_repository

    async def execute(
        self,
        *,
        page: int,
        page_size: int,
        classifications: tuple[str, ...] = (),
        categories: tuple[str, ...] = (),
    ) -> EmailRequestHistoryPage:
        classification_counts, category_counts = (
            await self._email_request_repository.get_history_summary()
        )
        items, total_items = await self._email_request_repository.list_history(
            page=page,
            page_size=page_size,
            classifications=classifications,
            categories=categories,
        )

        return EmailRequestHistoryPage(
            items=items,
            page=page,
            page_size=page_size,
            total_items=total_items,
            classification_counts=classification_counts,
            category_counts=category_counts,
        )
