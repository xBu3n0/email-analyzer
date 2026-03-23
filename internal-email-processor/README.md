# Internal Email Processor

Worker Kafka responsável pela classificação interna da solicitação de análise.

## Sumário

- [Serviço](#serviço)
- [Stack](#stack)
- [Papel no fluxo](#papel-no-fluxo)
  - [Carga do modelo](#carga-do-modelo)
- [Contrato de entrada e saída](#contrato-de-entrada-e-saída)
- [Execução](#execução)

## Serviço

Esta seção resume o papel do processor interno na arquitetura.

| Item | Descrição |
| --- | --- |
| Serviço | Worker Kafka do provider interno |
| Tecnologia principal | Python 3.11 + aiokafka |
| Entrada principal | Mensagens do tópico de solicitações |
| Saída principal | Classificação interna publicada no tópico de resultado interno |
| Objetivo | Fornecer uma decisão de classificação com o modelo interno exportado |

## Stack

Esta seção lista a base técnica usada no serviço.

| Categoria | Ferramentas |
| --- | --- |
| Linguagem | Python 3.11 |
| Mensageria | aiokafka |
| Inferência | PyTorch + Transformers |
| Storage | MinIO via API S3 |
| Runtime | Entry point em `app.py` com módulos em `app/` |
| Container | Imagem Python slim com execução direta via `python app.py` |

## Papel no fluxo

Esta seção mostra como o processor interno participa do pipeline.

| Etapa | O que acontece |
| --- | --- |
| 1 | Consome uma solicitação do tópico `KAFKA_EMAIL_REQUEST_TOPIC` |
| 2 | Antes de consumir Kafka, baixa do MinIO o prefixo configurado do modelo exportado |
| 3 | Se o S3/MinIO estiver indisponível após as tentativas configuradas, ou se o bundle do modelo estiver ausente/incompleto, carrega um classificador mock |
| 4 | Lê `request_id` e `content` do payload |
| 5 | Tokeniza o texto, executa inferência com `BertForSequenceClassification` e converte o rótulo `productive` em boolean, ou usa o mock para retornar `false` |
| 6 | Publica o resultado em `KAFKA_INTERNAL_RESULT_TOPIC` |

### Carga do modelo

Por padrão, o worker espera encontrar no MinIO:

- bucket: `bertimbau_email_productivity`
- prefixo: `final_model`

Esse prefixo deve conter pelo menos `config.json`, `tokenizer.json`, `tokenizer_config.json` e `model.safetensors`. O worker baixa esse conjunto para um diretório de cache local e só começa a consumir Kafka depois que o modelo é carregado com sucesso.

Se o endpoint S3/MinIO estiver indisponível depois de `INTERNAL_PROCESSOR_MODEL_LOAD_MAX_ATTEMPTS`, ou se o prefixo baixado não contiver os arquivos mínimos do modelo exportado, o serviço entra em fallback e passa a usar um classificador mock que sempre equivale a `{ "productive": false }`, publicado no contrato atual como `"prediction": false`.

## Contrato de entrada e saída

Esta seção resume o payload esperado e o payload produzido pelo serviço.

Entrada esperada (campos relevantes para este processor):

```json
{
  "request_id": "uuid",
  "content": "texto do e-mail"
}
```

Os demais campos publicados pelo backend (`source_type`, `filename`, `character_count`, `received_at`) são ignorados por este processor.

Saída produzida:

```json
{
  "request_id": "uuid",
  "processor": "internal",
  "prediction": true
}
```

Se a inferência falhar para uma mensagem específica, o worker publica um erro estruturado no mesmo tópico de resultado interno.

## Execução

Esta seção mostra o modo básico de instalação e execução do processor.

> **Pré-requisito:** Kafka precisa estar disponível antes de iniciar o serviço. O modo recomendado para subir o ambiente completo é via Docker — consulte o [`README.md`](../README.md) na raiz do projeto.

| Etapa | Comando |
| --- | --- |
| Instalar dependências | `pip install -r internal-email-processor/requirements.txt` |
| Rodar localmente | `cd internal-email-processor && python app.py` |

Variáveis de ambiente relevantes:

- `INTERNAL_PROCESSOR_MODEL_MINIO_ENDPOINT`
- `INTERNAL_PROCESSOR_MODEL_BUCKET`
- `INTERNAL_PROCESSOR_MODEL_PREFIX`
- `INTERNAL_PROCESSOR_MODEL_CACHE_DIR`
- `INTERNAL_PROCESSOR_MODEL_MAX_LENGTH`
- `MINIO_ROOT_USER`
- `MINIO_ROOT_PASSWORD`
