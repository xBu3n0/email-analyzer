# Backend

API assíncrona em FastAPI responsável por receber solicitações de análise, persistir o histórico, publicar eventos no Kafka, consumir os resultados dos processors e expor HTTP + WebSocket para o frontend.

## Sumário

- [Serviço](#serviço)
- [Para que está sendo utilizado](#para-que-está-sendo-utilizado)
- [Stack](#stack)
- [Papel no fluxo](#papel-no-fluxo)
- [Estrutura](#estrutura)
- [Camadas e padrão](#camadas-e-padrão)
- [Bootstrap e ciclo de vida](#bootstrap-e-ciclo-de-vida)
- [Persistência e estados](#persistência-e-estados)
- [Mensageria e realtime](#mensageria-e-realtime)
- [Padrões de implementação](#padrões-de-implementação)
- [Testes](#testes)
- [Execução](#execução)

## Serviço

| Item | Descrição |
| --- | --- |
| Serviço | Backend HTTP + WebSocket da aplicação |
| Tecnologia principal | FastAPI |
| Entrada principal | Requisições HTTP e conexões WebSocket do frontend |
| Integrações | PostgreSQL, Kafka, processor interno e processor LLM |
| Objetivo | Orquestrar o fluxo de análise de e-mails e manter o histórico persistido |

## Para que está sendo utilizado

| Uso | Como o backend participa |
| --- | --- |
| Receber solicitações | Aceita texto bruto e upload de arquivos `.txt` e `.pdf` |
| Validar e normalizar | Padroniza trim, quebras de linha e espaços inúteis antes de validar o conteúdo |
| Persistir histórico | Salva a solicitação e os resultados em `email_requests_records` |
| Publicar para processamento | Envia o payload normalizado para o Kafka |
| Consolidar resultados | Consome resultados dos dois processors e atualiza o registro salvo |
| Entregar progresso em tempo real | Emite eventos de status e resultado final por WebSocket |
| Expor consulta operacional | Oferece healthcheck, histórico paginado e deleção de itens |

## Stack

| Categoria | Ferramentas |
| --- | --- |
| Linguagem | Python 3.11 |
| API | FastAPI |
| Persistência | SQLAlchemy Async, asyncpg, PostgreSQL |
| Mensageria | aiokafka |
| Arquivos | pypdf |
| Testes | pytest |

## Papel no fluxo

| Etapa | O que acontece |
| --- | --- |
| 1 | Recebe texto bruto ou arquivo `.txt`/`.pdf` |
| 2 | Valida o conteúdo e extrai texto quando necessário |
| 3 | Persiste a solicitação com status inicial no banco |
| 4 | Publica a mensagem normalizada no tópico de entrada do Kafka |
| 5 | Consome os resultados dos processors interno e LLM |
| 6 | Atualiza o registro salvo |
| 7 | Transmite progresso e resultado final por WebSocket |

```mermaid
flowchart TD
    A["Frontend"] -->|"POST /api/email-requests"| B["FastAPI"]
    A -->|"POST /api/email-requests/upload"| B
    A -->|"WS /api/ws/request_id"| B

    B -->|"persiste inicial"| C[("PostgreSQL")]
    B -->|"publica solicitacao"| D[("Kafka request topic")]

    D --> E["Internal Processor"]
    D --> F["LLM Processor"]

    E -->|"prediction"| G[("Kafka internal result")]
    F -->|"prediction + summary"| H[("Kafka llm result")]

    G -->|"consumer backend"| B
    H -->|"consumer backend"| B

    B -->|"atualiza registro"| C
    B -->|"status e resultado"| A
```

## Estrutura

| Caminho | Finalidade |
| --- | --- |
| `app/main.py` | Bootstrap da aplicação, CORS, URLs de docs/OpenAPI, registro de routers e ciclo de vida |
| `app/domain/` | Núcleo do domínio, sem dependência de framework |
| `app/application/` | Casos de uso, portas e erros de aplicação |
| `app/infrastructure/` | Implementação concreta de persistência, mensageria, realtime, settings e container |
| `app/interfaces/` | Borda HTTP, com controllers, schemas, dependencies e tradução de erros |
| `tests/` | Suíte atual de testes |

## Camadas e padrão

### `domain`

Concentra entidades e value objects.

- `entities/email/`: `EmailQueueMessage`, `QueuedEmailRequest` e `EmailSourceType`.
- `entities/health_status.py`: entidade simples para a rota de health.
- `value_objects/email/`: ids, texto, filename, status, topic e contagem de caracteres.
- `value_objects/health/`: provider e status do serviço.
- `exceptions.py`: exceção de domínio para valores inválidos.

Padrão adotado:

- validação próxima ao dado
- tipos explícitos para evitar strings soltas se espalhando pelo código
- entidades pequenas, orientadas a contrato
- `normalize_email_text(...)` concentra a transformação do conteúdo recebido
- `EmailText` valida apenas texto já normalizado, sem mutação implícita

### `application`

Orquestra regras de uso sem conhecer detalhes de infraestrutura.

- `use_cases/email/queue_email_request.py`: valida limite de tamanho, gera `request_id`, monta a mensagem e coordena persistência + publicação.
- `use_cases/email/list_email_requests_history.py`: pagina o histórico.
- `use_cases/email/delete_email_request_history_item.py`: remove um item salvo.
- `use_cases/health/get_health_status.py`: retorna o estado do backend.
- `ports/`: contratos `Protocol` para publisher, repository e extractor.
- `errors/`: erros de aplicação traduzidos depois para HTTP.

Padrão adotado:

- controller chama use case
- use case depende de portas
- infraestrutura implementa as portas

### `infrastructure`

Implementa as dependências concretas.

- `container.py`: compõe `session_manager`, repository, publisher, consumer, extractor e hub de WebSocket.
- `settings.py`: leitura centralizada de variáveis de ambiente.
- `persistence/`: modelo SQLAlchemy, session manager e repository.
- `messaging/`: publisher Kafka da solicitação e consumer Kafka dos resultados.
- `realtime/`: payloads de stream e hub de conexões WebSocket por `request_id`.
- `email/document_content_extractor.py`: extração de texto de TXT e PDF.

Pontos importantes:

- `AppContainer.initialize()` cria o schema e inicia publisher + consumer.
- `SqlAlchemySessionManager` encapsula commit/rollback por contexto.
- `KafkaProcessedEventConsumer` reconcilia resultados assíncronos com retry curto quando o registro ainda não foi persistido.
- `DefaultDocumentContentExtractor` normaliza o texto extraído antes de criar `EmailText`

### `interfaces/http`

É a camada de entrada da aplicação.

- `controllers/health/`: expõe `GET /health`.
- `controllers/email/`: expõe fila, upload, histórico, deleção e stream por WebSocket.
- `schemas/`: request/response models com mapeamento explícito a partir do domínio/persistência.
- `dependencies/`: resolve use cases e dependências concretas via `AppContainer`.
- `exceptions/` e `handlers.py`: padronizam a resposta HTTP para erros da aplicação.

Padrão adotado:

- controllers finos
- validação de contrato na borda com Pydantic/FastAPI
- mapeamento explícito de exceções para status HTTP
- payload bruto é normalizado na borda HTTP antes de entrar no domínio

## Bootstrap e ciclo de vida

O backend usa o `lifespan` do FastAPI.

- na inicialização, o container é criado e armazenado em `app.state.container`
- o schema do banco é criado automaticamente
- o producer Kafka e o consumer de resultados são iniciados
- no shutdown, consumer, producer e engine SQLAlchemy são encerrados

## Persistência e estados

A tabela principal é `email_requests_records`.

Campos de destaque:

- conteúdo original recebido
- origem do conteúdo (`raw`, `txt`, `pdf`)
- status da solicitação
- classificações persistidas
- categoria produtiva quando o resultado classifica o e-mail como produtivo
- resumo e resposta sugerida
- datas de recebimento e criação

Status usados hoje:

- `pending`
- `processing`
- `completed`

Observação importante:

- internamente o backend ainda persiste os campos `internal_prediction` e `gpt_prediction`, porque esse é o contrato atual de reconciliação dos resultados

## Mensageria e realtime

Mensagem publicada no tópico de entrada:

- `request_id`
- `content`
- `source_type`
- `filename`
- `character_count`
- `received_at`

Resultados consumidos:

- processor interno publica `prediction`
- processor LLM publica `prediction`, `productive_category`, `summary` e `suggested_response`

Quando um resultado chega:

- o repository atualiza o registro correspondente
- o hub envia evento de status aos clientes conectados
- quando a solicitação fica completa, o hub envia o payload final de resultado com classificação, categoria produtiva, resumo e resposta sugerida

## Padrões de implementação

- tudo relevante é assíncrono
- dependências concretas ficam fora dos use cases
- portas usam `Protocol` para reduzir acoplamento
- controllers não contêm regra de negócio
- schemas HTTP não reutilizam entidades diretamente
- a aplicação sobe sem migração formal; o schema é criado por `Base.metadata.create_all`

## Testes

Cobertura atual:

- `tests/unit/value_objects/`: validações dos value objects de e-mail e health
- `tests/unit/test_email_text_normalization.py`: normalização aplicada ao conteúdo documental antes da fila

Estado atual:

- `tests/integration/` existe, mas ainda não cobre o fluxo HTTP/Kafka/WebSocket

## Execução

Instalar dependências:

```bash
pip install -r backend/requirements.txt
```

Rodar localmente:

```bash
cd backend
PYTHONPATH=. uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Testes:

```bash
cd backend
pytest
```
