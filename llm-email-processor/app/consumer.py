import json
import logging
import os

from aiokafka import AIOKafkaConsumer, AIOKafkaProducer

from app.analyzer import analyze_content
from app.errors import build_llm_error_payload
from app.openai_client import build_openai_client, resolve_model_name

logger = logging.getLogger(__name__)


async def run_consumer() -> None:
    client = build_openai_client()
    consumer = AIOKafkaConsumer(
        os.environ["KAFKA_EMAIL_REQUEST_TOPIC"],
        bootstrap_servers=os.environ["KAFKA_BOOTSTRAP_SERVERS"],
        group_id=os.environ["LLM_PROCESSOR_CONSUMER_GROUP"],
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
                model_name = await resolve_model_name(client)
                result = await analyze_content(
                    client=client,
                    model=model_name,
                    content=content,
                )
            except Exception as exc:
                status_code, error_payload = build_llm_error_payload(exc)
                logger.exception(
                    "Failed to analyze content with the local OpenAI-compatible endpoint.",
                    extra={
                        "request_id": request_id,
                        "base_url": os.environ.get("LLM_PROCESSOR_OPENAI_BASE_URL", ""),
                    },
                )
                await producer.send_and_wait(
                    os.environ["KAFKA_GPT_RESULT_TOPIC"],
                    {
                        "request_id": request_id,
                        "processor": "gpt",
                        "error": error_payload,
                        "status_code": status_code,
                    },
                )
                continue

            await producer.send_and_wait(
                os.environ["KAFKA_GPT_RESULT_TOPIC"],
                {
                    "request_id": request_id,
                    "processor": "gpt",
                    "content": content,
                    "prediction": result["prediction"],
                    "category": result["category"],
                    "title": result["title"],
                    "summary": result["summary"],
                    "suggested_response": result["suggested_response"],
                },
            )
    finally:
        await consumer.stop()
        await producer.stop()
