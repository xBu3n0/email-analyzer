import asyncio
import json
import os

from aiokafka import AIOKafkaConsumer, AIOKafkaProducer


def build_prediction(content: str) -> bool:
    productive_keywords = ("meeting", "invoice", "deadline", "follow-up", "proposal")
    lower_content = content.lower()
    return any(keyword in lower_content for keyword in productive_keywords) or len(content) > 120


async def main() -> None:
    consumer = AIOKafkaConsumer(
        os.environ["KAFKA_EMAIL_REQUEST_TOPIC"],
        bootstrap_servers=os.environ["KAFKA_BOOTSTRAP_SERVERS"],
        group_id=os.environ["CLASSICAL_PROCESSOR_CONSUMER_GROUP"],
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

            await producer.send_and_wait(
                os.environ["KAFKA_INTERNAL_RESULT_TOPIC"],
                {
                    "request_id": request_id,
                    "processor": "internal",
                    "prediction": build_prediction(content),
                },
            )
    finally:
        await consumer.stop()
        await producer.stop()


if __name__ == "__main__":
    asyncio.run(main())
