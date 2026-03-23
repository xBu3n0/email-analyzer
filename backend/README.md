# Backend

API assíncrona em FastAPI responsável por receber solicitações de análise, persistir histórico quando necessário, publicar eventos no Kafka, consumir os resultados dos processors e expor HTTP + WebSocket para o frontend.

## Sumário

- [Serviço](#serviço)
  - [O que o backend entrega](#o-que-o-backend-entrega)
- [Stack](#stack)
- [Papel no fluxo](#papel-no-fluxo)
- [Estrutura](#estrutura)
  - [Camadas e padrão](#camadas-e-padrão)
- [Bootstrap e ciclo de vida](#bootstrap-e-ciclo-de-vida)
- [Persistência e estados](#persistência-e-estados)
  - [Persistência opcional](#persistência-opcional)
  - [O que vai para o histórico](#o-que-vai-para-o-histórico)
- [Mensageria e realtime](#mensageria-e-realtime)
  - [Comportamento com falha parcial](#comportamento-com-falha-parcial)
- [Padrões de implementação](#padrões-de-implementação)
- [Testes](#testes)
- [Ambiente](#ambiente)
- [Execução](#execução)

## Serviço

Esta seção resume o papel do backend dentro da aplicação.

| Item | Descrição |
| --- | --- |
| Serviço | Backend HTTP + WebSocket da aplicação |
| Tecnologia principal | FastAPI |
| Entrada principal | Requisições HTTP e conexões WebSocket do frontend |
| Integrações | PostgreSQL, Kafka, processor interno e processor LLM |
| Objetivo | Orquestrar o fluxo de análise de e-mails e manter histórico persistido quando solicitado |

### O que o backend entrega

O backend centraliza o contrato externo da aplicação: aceita a solicitação, publica o trabalho na fila, consolida os resultados dos providers e entrega progresso e resultado final ao frontend.

## Stack

Esta seção lista a base técnica do backend.

| Categoria | Ferramentas |
| --- | --- |
| Linguagem | Python 3.11 |
| API | FastAPI |
| Persistência | SQLAlchemy Async, asyncpg, PostgreSQL |
| Mensageria | aiokafka |
| Arquivos | pypdf |
| Testes | pytest |

## Papel no fluxo

Esta seção mostra como o backend participa do fluxo completo da análise.

| Etapa | O que acontece |
| --- | --- |
| 1 | Recebe texto bruto ou arquivo `.txt`/`.pdf` |
| 2 | Valida o conteúdo e extrai texto quando necessário |
| 3 | Persiste a solicitação no PostgreSQL ou mantém estado transitório em memória, dependendo do parâmetro recebido |
| 4 | Publica a mensagem normalizada no tópico de entrada do Kafka |
| 5 | Consome os resultados dos processors interno e LLM |
| 6 | Consolida o estado final da solicitação |
| 7 | Transmite progresso e resultado por WebSocket |

```mermaid
flowchart TD
    A["Frontend"] -->|"POST /api/email-requests"| B["FastAPI"]
    A -->|"POST /api/email-requests/upload"| B
    A -->|"WS /api/ws/request_id"| B

    B -->|"persiste no banco (se persist=true)"| C[("PostgreSQL")]
    B -->|"estado transitório em memória (se persist=false)"| M[("Memória")]
    B -->|"publica solicitação"| D[("Kafka request topic")]

    D --> E["Internal Processor"]
    D --> F["LLM Processor"]

    E -->|"prediction"| G[("Kafka internal result")]
    F -->|"prediction + category + title + summary"| H[("Kafka llm result")]

    G -->|"consumer backend"| B
    H -->|"consumer backend"| B

    B -->|"atualiza estado"| C
    B -->|"atualiza estado"| M
    B -->|"status e resultado"| A
```

## Estrutura

Esta seção resume a organização principal do código do backend.

| Caminho | Finalidade |
| --- | --- |
| `app/main.py` | Bootstrap da aplicação, CORS, docs/OpenAPI, routers e ciclo de vida |
| `app/domain/` | Núcleo do domínio, sem dependência de framework |
| `app/application/` | Casos de uso, portas e erros de aplicação |
| `app/infrastructure/` | Persistência, mensageria, realtime, settings e container |
| `app/interfaces/` | Borda HTTP, com controllers, schemas, dependencies e tradução de erros |
| `tests/` | Suíte atual de testes |

### Camadas e padrão

`domain`

- concentra entidades e value objects
- validação fica próxima do dado
- evita strings soltas espalhadas pelo código

`application`

- orquestra casos de uso sem depender de infraestrutura concreta
- define portas via `Protocol`
- centraliza erros de aplicação

`infrastructure`

- implementa repository, sessão, publisher, consumer, extractor e hub de stream
- contém o container da aplicação
- concentra leitura de ambiente e integrações externas

`interfaces/http`

- expõe controllers, schemas e dependências de borda
- traduz exceções para respostas HTTP
- mantém controllers finos

## Bootstrap e ciclo de vida

Esta seção resume como o backend sobe e encerra seus recursos.

O backend usa o `lifespan` do FastAPI.

Na inicialização:

| Etapa | O que acontece |
| --- | --- |
| Container | O container é criado e armazenado em `app.state.container` |
| Schema | O schema do banco é criado automaticamente via `Base.metadata.create_all` |
| Mensageria | O producer Kafka e o consumer de resultados são iniciados |

> **Atenção:** o backend não sobe se o PostgreSQL ou o Kafka estiverem indisponíveis. Certifique-se de que ambos estão prontos antes de iniciar o serviço. No modo Docker, o `compose.dev.yml` já define a ordem de dependência entre os containers.

No shutdown, consumer, producer e engine SQLAlchemy são encerrados de forma ordenada.

## Persistência e estados

Esta seção resume como a solicitação é representada ao longo do processamento.

A tabela principal é `email_requests_records`.

Campos de destaque:

| Campo | Papel |
| --- | --- |
| Conteúdo original recebido | Mantém o conteúdo submetido para consulta posterior |
| Origem do conteúdo (`raw`, `txt`, `pdf`) | Indica como o conteúdo entrou no sistema |
| Status da solicitação | Representa o estágio de processamento |
| Classificações persistidas | Armazena os sinais produzidos pelos workers |
| Categoria final | Registra a categoria retornada pelo provider LLM, tanto produtiva quanto não produtiva |
| Título curto | Guarda a chamada curta usada no histórico |
| Resumo e resposta sugerida | Guarda os campos textuais retornados pelo provider LLM |
| Datas de recebimento e criação | Permitem ordenação e rastreabilidade |

Campos com valores fechados:

| Campo | Valores |
| --- | --- |
| `source_type` | `raw`, `txt`, `pdf` |
| `status` | `pending`, `processing`, `completed`, `failed` |
| `category` | `meeting`, `task`, `follow_up`, `project`, `request`, `finance`, `hiring`, `support`, `administrative`, `greeting`, `gratitude`, `celebration`, `social`, `marketing`, `spam` |

Esses campos usam enums no domínio e na persistência para manter o contrato consistente no código e no banco.

Status usados:

| Status | Descrição |
| --- | --- |
| `pending` | Solicitação aceita, aguardando processamento |
| `processing` | Pelo menos um worker já respondeu; aguardando consolidação final |
| `completed` | Ambos os workers responderam com os dados necessários para consolidar o resultado |
| `failed` | O fluxo falhou por erro de processor ou por timeout sem resultado final |

### Persistência opcional

A persistência é controlada por um parâmetro da requisição. Quando habilitada, o backend grava o registro no PostgreSQL e ele aparece no histórico. Quando desabilitada, o backend mantém apenas um estado transitório em memória para sustentar o WebSocket até o fim do processamento — nenhum dado é gravado em banco e a solicitação não aparece no histórico.

Consulte os contratos da API em [`/api/docs`](http://localhost:8000/api/docs) para o nome exato do parâmetro e os valores aceitos.

### O que vai para o histórico

A página de histórico mostra apenas solicitações persistidas no banco. Solicitações transitórias continuam acessíveis apenas durante o processamento em tempo real e não são recuperáveis após o encerramento da conexão WebSocket.

O endpoint de histórico também devolve um resumo global com contadores por classificação e categoria, calculado sobre todos os registros persistidos no banco.

## Mensageria e realtime

Esta seção descreve a integração do backend com Kafka e WebSocket.

Mensagem publicada no tópico de entrada:

- `request_id`
- `content`
- `source_type`
- `filename`
- `character_count`
- `received_at`

Resultados consumidos:

- o processor interno publica `prediction`
- o processor LLM publica `prediction`, `category`, `title`, `summary` e `suggested_response`
- em caso de falha, o worker pode publicar `status_code` e um corpo `error` para que o backend estruture a mensagem final do WebSocket

Quando um resultado chega:

| Etapa | O que acontece |
| --- | --- |
| Atualização de estado | O repository (banco) ou o estado transitório (memória) é atualizado conforme o modo de persistência |
| Status | O hub envia evento de status aos clientes conectados |
| Resultado | Quando há dados suficientes, o hub envia o payload de resultado |
| Falha | Se um processor falhar, o backend marca a solicitação como `failed` e envia o erro estruturado via WebSocket |

### Comportamento com falha parcial

Se apenas um worker responder com sucesso, a solicitação pode ficar em `processing` temporariamente. Se um processor publicar erro, o backend muda a solicitação para `failed`. Se o resultado final não for consolidado em até 30 segundos, o backend também marca a solicitação como `failed`.

### Histórico com filtros globais

O endpoint `GET /api/email-requests/history` aceita filtros opcionais antes da paginação:

| Parâmetro | Uso |
| --- | --- |
| `classifications` | filtra por `productive`, `not_productive` e `unknown` |
| `categories` | filtra por qualquer valor fechado de `category` |

A resposta também inclui `summary.classification_counts` e `summary.category_counts`, ambos calculados globalmente no banco para permitir que o frontend mostre contadores totais sem depender dos itens da página atual.

## Padrões de implementação

Esta seção resume decisões importantes do código atual.

- tudo relevante é assíncrono
- dependências concretas ficam fora dos use cases
- portas usam `Protocol` para reduzir acoplamento
- controllers não contêm regra de negócio
- schemas HTTP não reutilizam entidades diretamente
- a aplicação sobe sem migração formal; o schema é criado por `Base.metadata.create_all`

## Testes

Esta seção descreve a cobertura atual disponível no backend.

Cobertura atual:

| Caminho | O que cobre |
| --- | --- |
| `tests/unit/value_objects/` | Validações dos value objects de e-mail e health |
| `tests/unit/test_email_text_normalization.py` | Normalização do conteúdo textual antes da publicação na fila |

Lacunas conhecidas:

- use cases de aplicação não têm cobertura unitária ainda
- publisher Kafka e repository não têm testes isolados
- extração de PDF não tem testes dedicados
- `tests/integration/` existe mas ainda não cobre o fluxo HTTP/Kafka/WebSocket completo

## Ambiente

Esta seção lista as variáveis de ambiente consumidas pelo backend.

| Variável | Descrição |
| --- | --- |
| `APP_NAME` | Nome da aplicação exibido no OpenAPI |
| `API_PREFIX` | Prefixo de todas as rotas (ex: `/api`) |
| `BACKEND_HOST` | Host em que o uvicorn escuta |
| `BACKEND_PORT` | Porta em que o uvicorn escuta |
| `DATABASE_URL` | URL de conexão com o PostgreSQL (formato asyncpg) |
| `MAX_TEXT_LENGTH` | Limite de caracteres aceito após extração do conteúdo; exceder retorna `HTTP 422` |
| `CORS_ORIGINS` | Origens permitidas para CORS |
| `CORS_ORIGIN_REGEX` | Regex adicional para origens permitidas em CORS |
| `KAFKA_BOOTSTRAP_SERVERS` | Endereço do broker Kafka |
| `KAFKA_EMAIL_REQUEST_TOPIC` | Tópico de publicação das solicitações |
| `KAFKA_INTERNAL_RESULT_TOPIC` | Tópico de consumo dos resultados do processor interno |
| `KAFKA_GPT_RESULT_TOPIC` | Tópico de consumo dos resultados do processor LLM |

Consulte `.env.local.example` na raiz do projeto para os valores padrão e demais variáveis de consumer group.

## Execução

Esta seção lista o modo básico de instalação, execução e teste do backend.

> **Pré-requisito:** PostgreSQL e Kafka precisam estar disponíveis e configurados nas variáveis de ambiente antes de iniciar o backend. Sem essas dependências, o serviço não sobe. O caminho mais simples para subir o ambiente completo é via Docker — consulte o [`README.md`](../README.md) na raiz do projeto.

Instalar dependências:

```bash
pip install -r backend/requirements.txt
```

Rodar localmente (com `.env.local` configurado na raiz):

```bash
cd backend
export $(grep -v '^#' ../.env.local | xargs)
PYTHONPATH=. uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Testes:

```bash
cd backend
pytest
```
