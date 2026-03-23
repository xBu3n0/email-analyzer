import json

from openai import AsyncOpenAI

from app.categories import ALL_CATEGORIES
from app.prompts import SYSTEM_PROMPT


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
