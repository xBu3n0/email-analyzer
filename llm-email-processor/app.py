import asyncio
import json
import logging
import os

from aiokafka import AIOKafkaConsumer, AIOKafkaProducer
from openai import AsyncOpenAI

logger = logging.getLogger(__name__)


SYSTEM_PROMPT = """
You analyze a received email and decide whether it is productive or not.
The email may be written in Portuguese or in English.

Detect the language of the email and write both the summary and the suggested response
in the same language as the email. If the language is mixed, use the dominant one.
If the language cannot be identified with confidence, default to Portuguese (Brazil).

Classification rule:
- Productive emails are related to work, meetings, tasks, deadlines, deliveries, follow-ups,
  requests, decisions, projects, hiring, invoices, or any business activity that requires action
  or supports professional execution.
- Non-productive emails are purely social, celebratory, casual, or personal with no practical
  work outcome, such as happy birthday messages, greetings only, or generic compliments.

Return only valid JSON with this exact shape:
```
{
  "productive": boolean,
  "summary": string,
  "suggested_response": string
}
```

Rules:
- "productive" must be a boolean.
- "summary" must be concise.
- "suggested_response" must be a practical response to the email.
- Do not include markdown fences or any extra text.
""".strip()


def build_openai_client() -> AsyncOpenAI:
    base_url = os.environ["LLM_PROCESSOR_OPENAI_BASE_URL"].rstrip("/")
    return AsyncOpenAI(
        api_key=os.environ["LLM_PROCESSOR_OPENAI_API_KEY"],
        base_url=base_url,
    )


async def resolve_model_name(client: AsyncOpenAI) -> str:
    configured_model = os.environ.get("LLM_PROCESSOR_OPENAI_MODEL", "").strip()

    if configured_model:
        return configured_model

    try:
        models = await client.models.list()
    except Exception as exc:
        base_url = os.environ.get("LLM_PROCESSOR_OPENAI_BASE_URL", "")
        raise RuntimeError(
            "Unable to resolve a model from the local OpenAI-compatible endpoint. "
            f"Ensure the service is reachable at '{base_url}' or set LLM_PROCESSOR_OPENAI_MODEL explicitly."
        ) from exc

    if not models.data:
        raise RuntimeError("No models are available on the configured OpenAI-compatible endpoint.")

    return models.data[0].id


async def analyze_content(
    *,
    client: AsyncOpenAI,
    model: str,
    content: str,
) -> dict[str, object]:
    response = await client.chat.completions.create(
        model=model,
        messages=[
            {
                "role": "system",
                "content": SYSTEM_PROMPT,
            },
            {
                "role": "user",
                "content": f"Email content:\n{content}",
            },
        ],
        response_format={
            "type": "json_schema",
            "json_schema": {
                "name": "email_analysis",
                "strict": True,
                "schema": {
                    "type": "object",
                    "additionalProperties": False,
                    "properties": {
                        "productive": {"type": "boolean"},
                        "summary": {"type": "string"},
                        "suggested_response": {"type": "string"},
                    },
                    "required": ["productive", "summary", "suggested_response"],
                },
            },
        },
    )

    output_text = response.choices[0].message.content
    if not output_text:
        raise RuntimeError("The local model returned an empty response.")

    print(output_text)

    parsed = json.loads(output_text)
    productive = parsed.get("productive")
    summary = parsed.get("summary")
    suggested_response = parsed.get("suggested_response")

    if not isinstance(productive, bool):
        raise RuntimeError("The local model response did not include a boolean 'productive' field.")

    if not isinstance(summary, str) or not summary.strip():
        raise RuntimeError("The local model response did not include a valid 'summary'.")

    if not isinstance(suggested_response, str):
        raise RuntimeError("The local model response did not include a valid 'suggested_response'.")

    return {
        "prediction": productive,
        "summary": summary.strip(),
        "suggested_response": suggested_response.strip(),
    }


async def main() -> None:
    logging.basicConfig(level=logging.INFO)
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
            except Exception:
                logger.exception(
                    "Failed to analyze content with the local OpenAI-compatible endpoint.",
                    extra={
                        "request_id": request_id,
                        "base_url": os.environ.get("LLM_PROCESSOR_OPENAI_BASE_URL", ""),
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
                    "summary": result["summary"],
                    "suggested_response": result["suggested_response"],
                },
            )
    finally:
        await consumer.stop()
        await producer.stop()


if __name__ == "__main__":
    asyncio.run(main())
