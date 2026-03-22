import asyncio
import json
import logging
import os

from aiokafka import AIOKafkaConsumer, AIOKafkaProducer
from openai import AsyncOpenAI

logger = logging.getLogger(__name__)

PRODUCTIVE_CATEGORIES = (
    "meeting",
    "task",
    "follow_up",
    "project",
    "request",
    "finance",
    "hiring",
    "support",
    "administrative",
)

SYSTEM_PROMPT = """
Voce analisa um e-mail recebido e decide se ele e produtivo ou nao.
O e-mail pode estar escrito em portugues ou em ingles.

Detecte o idioma do e-mail e escreva tanto o resumo quanto a resposta sugerida
no mesmo idioma do e-mail. Se o idioma estiver misturado, use o idioma dominante.
Se nao for possivel identificar o idioma com confianca, use portugues do Brasil.

Regra de classificacao:
- E-mails produtivos estao relacionados a trabalho, reunioes, tarefas, prazos, entregas,
  acompanhamentos, solicitacoes, decisoes, projetos, contratacao, cobrancas ou qualquer
  atividade de negocio que exija acao ou apoie a execucao profissional.
- E-mails nao produtivos sao puramente sociais, comemorativos, casuais ou pessoais, sem
  resultado pratico de trabalho, como mensagens de aniversario, cumprimentos isolados
  ou elogios genericos.

Retorne apenas JSON valido com este formato exato:
```
{
  "productive": boolean,
  "productive_category": string | null,
  "summary": string,
  "suggested_response": string
}
```

Regras:
- "productive" deve ser um boolean.
- "productive_category" deve ser null para e-mails nao produtivos.
- Se "productive" for true, "productive_category" deve ser exatamente um dos valores:
  meeting, task, follow_up, project, request, finance, hiring, support, administrative.
- "summary" deve ser conciso.
- "suggested_response" deve ser uma resposta pratica para o e-mail.
- Nao inclua markdown, cercas de codigo ou qualquer texto extra.
""".strip()


def build_llm_error_payload(exc: Exception) -> tuple[int | None, dict[str, object]]:
    body = getattr(exc, "body", None)
    if isinstance(body, dict):
        return getattr(exc, "status_code", None), body

    return getattr(exc, "status_code", None), {
        "error": {
            "message": str(exc).strip(),
            "type": type(exc).__name__,
            "code": "unknown_error",
        }
    }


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
                "content": f"Conteudo do e-mail:\n{content}",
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
                        "productive_category": {
                            "anyOf": [
                                {
                                    "type": "string",
                                    "enum": list(PRODUCTIVE_CATEGORIES),
                                },
                                {"type": "null"},
                            ]
                        },
                        "summary": {"type": "string"},
                        "suggested_response": {"type": "string"},
                    },
                    "required": [
                        "productive",
                        "productive_category",
                        "summary",
                        "suggested_response",
                    ],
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
    productive_category = parsed.get("productive_category")
    summary = parsed.get("summary")
    suggested_response = parsed.get("suggested_response")

    if not isinstance(productive, bool):
        raise RuntimeError("The local model response did not include a boolean 'productive' field.")

    if productive:
        if productive_category not in PRODUCTIVE_CATEGORIES:
            raise RuntimeError(
                "The local model response did not include a valid 'productive_category' for a productive email."
            )
    elif productive_category is not None:
        raise RuntimeError(
            "The local model response must set 'productive_category' to null for non-productive emails."
        )

    if not isinstance(summary, str) or not summary.strip():
        raise RuntimeError("The local model response did not include a valid 'summary'.")

    if not isinstance(suggested_response, str):
        raise RuntimeError("The local model response did not include a valid 'suggested_response'.")

    return {
        "prediction": productive,
        "productive_category": productive_category,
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
                    "productive_category": result["productive_category"],
                    "summary": result["summary"],
                    "suggested_response": result["suggested_response"],
                },
            )
    finally:
        await consumer.stop()
        await producer.stop()


if __name__ == "__main__":
    asyncio.run(main())
