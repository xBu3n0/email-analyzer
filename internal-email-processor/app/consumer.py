import asyncio
import json
import logging
import os

from aiokafka import AIOKafkaConsumer, AIOKafkaProducer

from app.classifier import load_classifier
from app.errors import build_internal_error_payload
from app.settings import InternalModelSettings

logger = logging.getLogger(__name__)


async def run_consumer() -> None:
    settings = InternalModelSettings.from_env()
    classifier = await asyncio.to_thread(load_classifier, settings)
    consumer = AIOKafkaConsumer(
        os.environ["KAFKA_EMAIL_REQUEST_TOPIC"],
        bootstrap_servers=os.environ["KAFKA_BOOTSTRAP_SERVERS"],
        group_id=os.environ["INTERNAL_PROCESSOR_CONSUMER_GROUP"],
        auto_offset_reset="earliest",
        value_deserializer=lambda value: json.loads(value.decode("utf-8")),
    )
    producer = AIOKafkaProducer(
        bootstrap_servers=os.environ["KAFKA_BOOTSTRAP_SERVERS"],
        value_serializer=lambda payload: json.dumps(payload).encode("utf-8"),
    )

    await consumer.start()
    await producer.start()

    try:
        async for message in consumer:
            payload = message.value
            content = payload.get("content")
            request_id = payload.get("request_id")

            if not isinstance(content, str) or not isinstance(request_id, str):
                continue

            try:
                prediction = await asyncio.to_thread(classifier.predict, content)
            except Exception as exc:  # pragma: no cover - depends on runtime failures
                logger.exception(
                    "Failed to run internal model inference.",
                    extra={"request_id": request_id},
                )
                await producer.send_and_wait(
                    os.environ["KAFKA_INTERNAL_RESULT_TOPIC"],
                    {
                        "request_id": request_id,
                        "processor": "internal",
                        "error": build_internal_error_payload(exc),
                    },
                )
                continue

            await producer.send_and_wait(
                os.environ["KAFKA_INTERNAL_RESULT_TOPIC"],
                {
                    "request_id": request_id,
                    "processor": "internal",
                    "prediction": prediction,
                },
            )
    finally:
        await consumer.stop()
        await producer.stop()
