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

NON_PRODUCTIVE_CATEGORIES = (
    "greeting",
    "gratitude",
    "celebration",
    "social",
    "marketing",
)

ALL_CATEGORIES = PRODUCTIVE_CATEGORIES + NON_PRODUCTIVE_CATEGORIES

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
  "category": string,
  "title": string,
  "summary": string,
  "suggested_response": string
}
```

Regras:
- "productive" deve ser um boolean.
- Se "productive" for true, "category" deve ser exatamente um dos valores:
  meeting, task, follow_up, project, request, finance, hiring, support, administrative.
- Se "productive" for false, "category" deve ser exatamente um dos valores:
  greeting, gratitude, celebration, social, marketing.
- "title" deve ser um resumo bem curto em uma unica linha, e nao um titulo de materia.
- "title" deve ter no maximo 8 palavras, sem markdown e sem pontuacao desnecessaria.
- "title" deve servir como uma chamada curta para o historico.
- "summary" deve ser mais explicativo, com 3 a 5 linhas curtas separadas por quebra de linha.
- A primeira linha deve resumir o tom geral e o assunto principal do e-mail.
- As linhas seguintes devem destacar urgencia, risco, sinais de alerta, impacto positivo ou acao esperada quando fizer sentido.
- Use apenas icones simples e relevantes no inicio de cada linha, como:
  ✅ para algo positivo, resolvido ou seguro
  ⏰ para urgencia, prazo ou necessidade de resposta rapida
  ⚠️ para alerta, atencao ou risco moderado
  🚨 para perigo, fraude, phishing ou risco alto
  ℹ️ para contexto neutro ou informativo
- Nao invente urgencia, risco ou perigo se o e-mail nao indicar isso.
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
                        "category": {
                            "type": "string",
                            "enum": list(ALL_CATEGORIES),
                        },
                        "title": {"type": "string"},
                        "summary": {"type": "string"},
                        "suggested_response": {"type": "string"},
                    },
                    "required": [
                        "productive",
                        "category",
                        "title",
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
    return {
        "prediction": parsed["productive"],
        "category": parsed["category"].strip(),
        "title": parsed["title"].strip(),
        "summary": parsed["summary"].strip(),
        "suggested_response": parsed["suggested_response"].strip(),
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
                    "category": result["category"],
                    "title": result["title"],
                    "summary": result["summary"],
                    "suggested_response": result["suggested_response"],
                },
            )
    finally:
        await consumer.stop()
        await producer.stop()


if __name__ == "__main__":
    asyncio.run(main())
