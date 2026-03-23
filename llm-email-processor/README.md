# LLM Email Processor

Worker Kafka responsável por classificar a solicitação com apoio de uma API OpenAI-compatible e gerar categoria, título curto, resumo e resposta sugerida.

## Sumário

- [Serviço](#serviço)
- [Stack](#stack)
- [Papel no fluxo](#papel-no-fluxo)
  - [Contrato exigido do modelo](#contrato-exigido-do-modelo)
- [Resolução do modelo](#resolução-do-modelo)
  - [Comportamento em caso de falha](#comportamento-em-caso-de-falha)
- [Contrato de entrada e saída](#contrato-de-entrada-e-saída)
- [Configuração e ambiente](#configuração-e-ambiente)
- [Execução](#execução)

## Serviço

Esta seção resume o papel do processor LLM na arquitetura.

| Item | Descrição |
| --- | --- |
| Serviço | Worker Kafka do provider LLM |
| Tecnologia principal | Python 3.11 + aiokafka + OpenAI SDK |
| Entrada principal | Mensagens do tópico de solicitações |
| Saída principal | Classificação GPT, categoria, título curto, resumo e resposta sugerida |
| Objetivo | Produzir uma análise mais rica do conteúdo com apoio de um modelo compatível com OpenAI |

## Stack

Esta seção lista a base técnica usada no serviço.

| Categoria | Ferramentas |
| --- | --- |
| Linguagem | Python 3.11 |
| Mensageria | aiokafka |
| Cliente LLM | `openai` com `AsyncOpenAI` |
| Runtime | Pacote Python com entrypoint em `app.py` e módulos em `app/` |
| Container | Imagem Python slim com execução direta via `python app.py` |

## Papel no fluxo

Esta seção mostra como o processor LLM participa do pipeline.

| Etapa | O que acontece |
| --- | --- |
| 1 | Consome uma solicitação do tópico `KAFKA_EMAIL_REQUEST_TOPIC` |
| 2 | Lê `request_id` e `content` do payload |
| 3 | Resolve o modelo a ser usado |
| 4 | Envia o conteúdo para a API OpenAI-compatible |
| 5 | Interpreta o JSON retornado pela API compatível |
| 6 | Publica o resultado em `KAFKA_GPT_RESULT_TOPIC` |

### Contrato exigido do modelo

O prompt do worker exige um JSON estrito com:

- `productive`
- `category`
- `title`
- `summary`
- `suggested_response`

Quando `productive` é `true`, `category` deve ser exatamente um entre:

- `meeting`
- `task`
- `follow_up`
- `project`
- `request`
- `finance`
- `hiring`
- `support`
- `administrative`

Quando `productive` é `false`, `category` deve ser exatamente um entre:

- `greeting`
- `gratitude`
- `celebration`
- `social`
- `marketing`
- `spam`

## Resolução do modelo

Esta seção explica como o worker decide qual modelo chamar.

Se `LLM_PROCESSOR_OPENAI_MODEL` estiver definido, o worker usa esse valor. Caso contrário, ele lista os modelos disponíveis no endpoint configurado e seleciona o primeiro da lista retornada.

### Comportamento em caso de falha

Se o endpoint estiver indisponível, não retornar modelos ou devolver uma resposta inválida, o worker registra a exceção em log e publica um erro estruturado no tópico GPT. Esse payload inclui `status_code` quando disponível e o corpo bruto `error` retornado pela API OpenAI-compatible, para que o backend monte a mensagem final do WebSocket.

## Contrato de entrada e saída

Esta seção resume o payload esperado e o payload produzido pelo serviço.

Entrada esperada:

```json
{
  "request_id": "uuid",
  "content": "texto do e-mail"
}
```

Os demais campos publicados pelo backend podem existir no payload, mas o processor depende principalmente de `request_id` e `content`.

Saída produzida:

```json
{
  "request_id": "uuid",
  "processor": "gpt",
  "content": "texto do e-mail",
  "prediction": true,
  "category": "meeting",
  "title": "Reunião ainda hoje",
  "summary": "ℹ️ Resumo em múltiplas linhas",
  "suggested_response": "Resposta sugerida"
}
```

Saída de erro:

```json
{
  "request_id": "uuid",
  "processor": "gpt",
  "status_code": 404,
  "error": {
    "message": "The model `model-that-does-not-exist` does not exist or you do not have access to it.",
    "type": "invalid_request_error",
    "code": "model_not_found"
  }
}
```

## Configuração e ambiente

Esta seção lista as variáveis de ambiente relevantes para o worker.

| Variável | Uso |
| --- | --- |
| `KAFKA_BOOTSTRAP_SERVERS` | Endereço do cluster Kafka |
| `KAFKA_EMAIL_REQUEST_TOPIC` | Tópico de entrada |
| `KAFKA_GPT_RESULT_TOPIC` | Tópico de saída |
| `LLM_PROCESSOR_CONSUMER_GROUP` | Consumer group do serviço |
| `LLM_PROCESSOR_OPENAI_BASE_URL` | Base URL do endpoint OpenAI-compatible |
| `LLM_PROCESSOR_OPENAI_API_KEY` | Chave usada no cliente OpenAI |
| `LLM_PROCESSOR_OPENAI_MODEL` | Modelo explícito; opcional |

## Execução

Esta seção mostra o modo básico de instalação e execução do processor.

> **Pré-requisito:** o Kafka e o endpoint OpenAI-compatible precisam estar disponíveis antes de iniciar o serviço. O modo recomendado para subir o ambiente completo é via Docker — consulte o [`README.md`](../README.md) na raiz do projeto.

| Etapa | Comando |
| --- | --- |
| Instalar dependências | `pip install -r llm-email-processor/requirements.txt` |
| Rodar localmente | `cd llm-email-processor && python app.py` |
