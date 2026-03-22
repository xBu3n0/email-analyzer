import json

from aiokafka import AIOKafkaProducer

from app.application.errors import MessagePublishError
from app.domain import EmailQueueMessage


class KafkaEmailRequestPublisher:
    def __init__(
        self,
        *,
        bootstrap_servers: str,
        topic: str,
        client_id: str,
    ) -> None:
        self._topic = topic
        self._bootstrap_servers = bootstrap_servers
        self._client_id = client_id
        self._producer: AIOKafkaProducer | None = None

    async def start(self) -> None:
        if self._producer is None:
            self._producer = AIOKafkaProducer(
                bootstrap_servers=self._bootstrap_servers,
                client_id=self._client_id,
                value_serializer=lambda payload: json.dumps(payload).encode("utf-8"),
            )

        await self._producer.start()

    async def stop(self) -> None:
        if self._producer is None:
            return

        await self._producer.stop()
        self._producer = None

    async def publish(self, message: EmailQueueMessage) -> str:
        if self._producer is None:
            raise MessagePublishError("The email request publisher is not initialized.")

        payload = {
            "request_id": message.request_id.value,
            "content": message.email.value,
            "source_type": message.source_type.value,
            "filename": message.filename.value if message.filename else None,
            "character_count": message.character_count.value,
            "received_at": message.received_at.isoformat(),
        }

        try:
            await self._producer.send_and_wait(self._topic, payload)
        except Exception as exc:  # pragma: no cover - broker failures depend on runtime
            raise MessagePublishError("Failed to publish the email request to Kafka.") from exc

        return self._topic
