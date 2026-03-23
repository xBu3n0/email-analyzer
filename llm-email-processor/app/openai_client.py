import os

from openai import AsyncOpenAI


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
