from typing import Protocol

from app.domain import EmailQueueMessage


class EmailRequestPublisher(Protocol):
    async def publish(self, message: EmailQueueMessage) -> str: ...
