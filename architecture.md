# Architecture

Este documento descreve a arquitetura atual do projeto com base no código e na documentação existente, sem substituir os `README.md` dos serviços. O objetivo aqui é mostrar como os componentes se conectam, como os dados atravessam as camadas e quais responsabilidades ficam em cada parte da aplicação.

## Sumário

- [Visão geral](#visão-geral)
  - [Topologia externa](#topologia-externa)
  - [Fluxo principal](#fluxo-principal)
- [Domínio](#domínio)
  - [Entidades](#entidades)
  - [Value objects e enums](#value-objects-e-enums)
- [Aplicação](#aplicação)
  - [Casos de uso](#casos-de-uso)
  - [Ports](#ports)
- [Infraestrutura](#infraestrutura)
  - [Persistência](#persistência)
  - [Mensageria](#mensageria)
  - [Tempo real](#tempo-real)
  - [Configuração e composição](#configuração-e-composição)
- [Interfaces](#interfaces)
  - [Frontend](#frontend)
  - [HTTP e WebSocket](#http-e-websocket)
  - [Nginx](#nginx)
- [Kafka](#kafka)
  - [Tópicos](#tópicos)
  - [Contratos de mensagem](#contratos-de-mensagem)
- [Classifiers](#classifiers)
  - [Internal classifier](#internal-classifier)
  - [LLM classifier](#llm-classifier)
- [Banco de dados](#banco-de-dados)
  - [Persistência opcional](#persistência-opcional)
  - [Campos principais](#campos-principais)
- [Fluxos de status e resultado](#fluxos-de-status-e-resultado)
  - [Progressão da análise](#progressão-da-análise)
  - [Composição do resultado final](#composição-do-resultado-final)
- [Falhas, timeout e recuperação](#falhas-timeout-e-recuperação)
  - [Falhas de processor](#falhas-de-processor)
  - [Timeout do stream](#timeout-do-stream)
- [Workspace de modelo](#workspace-de-modelo)

## Visão geral

O sistema é uma aplicação web para análise de e-mails. O frontend recebe o conteúdo bruto ou o upload de um arquivo, o backend valida e enfileira a solicitação, dois workers processam o mesmo conteúdo em paralelo via Kafka, e o backend consolida o estado para entregar progresso em tempo real e histórico persistido.

```mermaid
flowchart LR
    U[Usuario] --> W[web.<host>]
    W --> N[Nginx]
    N --> F[Frontend React/Vite]
    N --> B[Backend FastAPI]
    N --> A[AKHQ]

    B --> P[(PostgreSQL)]
    B --> K[(Kafka)]

    K --> I[internal-email-processor]
    K --> L[llm-email-processor]

    I --> K
    L --> K
    K --> B
```

### Topologia externa

Na borda, o Nginx expõe três entradas principais:

| Host | Destino | Objetivo |
| --- | --- | --- |
| `web.<host>` | frontend | UI principal da aplicação |
| `api.<host>` | backend | API HTTP e documentação OpenAPI |
| `akhq.<host>` | AKHQ | inspeção operacional do Kafka |

Além disso, o host raiz em HTTPS redireciona para `web.<host>`.

### Fluxo principal

O fluxo nominal da aplicação segue esta ordem:

| Etapa | Componente | Responsabilidade |
| --- | --- | --- |
| 1 | frontend | coleta texto bruto ou arquivo `.txt` / `.pdf` |
| 2 | backend HTTP | valida entrada, extrai texto, cria `request_id` e enfileira a solicitação |
| 3 | PostgreSQL ou memória transitória | registra o estado inicial conforme `persist_result` |
| 4 | Kafka request topic | distribui o mesmo conteúdo para os dois classifiers |
| 5 | internal-email-processor | produz uma classificação heurística booleana |
| 6 | llm-email-processor | produz classificação, categoria, título curto, resumo detalhado e resposta sugerida |
| 7 | backend Kafka consumer | consome os resultados, consolida estado e identifica falhas |
| 8 | WebSocket | notifica progresso, conclusão ou erro em tempo real |
| 9 | histórico HTTP | lista apenas registros persistidos, com filtros globais e contadores globais |

```mermaid
sequenceDiagram
    participant UI as Frontend
    participant API as Backend
    participant DB as PostgreSQL/Transient store
    participant K as Kafka
    participant INT as Internal processor
    participant LLM as LLM processor
    participant WS as WebSocket

    UI->>API: POST /api/email-requests
    API->>DB: salva ou registra request pendente
    API->>K: publica request topic
    API-->>UI: 202 Accepted + request_id
    UI->>API: WS /api/ws/{request_id}
    API-->>UI: status: listening

    K->>INT: request event
    K->>LLM: request event

    INT->>K: internal result
    LLM->>K: gpt result

    K->>API: processed events
    API->>DB: atualiza predictions/status
    API-->>WS: status por processor
    API-->>WS: result ou error
```

## Domínio

O domínio concentra os conceitos estáveis da aplicação: tipos de entrada, identidade da solicitação, estados de fila, categorias de e-mail e o status de saúde da aplicação.

### Entidades

As entidades de domínio atuais ficam principalmente em `backend/app/domain/entities`.

| Entidade | Papel |
| --- | --- |
| `EmailQueueMessage` | representa a mensagem publicada no tópico de solicitação |
| `QueuedEmailRequest` | representa a resposta imediata após o backend aceitar a análise |
| `EmailDocumentContent` | encapsula o texto extraído de upload e seus metadados |
| `HealthStatus` | representa o estado de saúde retornado pelo endpoint de health |

### Value objects e enums

Os value objects e enums vivem em `backend/app/domain/value_objects` e impõem formato, conjunto fechado de valores e coerência dos contratos.

| Tipo | Papel |
| --- | --- |
| `EmailRequestId` | identidade estável da solicitação |
| `EmailText` | texto normalizado do e-mail |
| `EmailFilename` | nome do arquivo quando a origem é upload |
| `CharacterCount` | número de caracteres do texto processado |
| `TopicName` | nome lógico do tópico Kafka associado à solicitação |
| `QueueStatus` | estado da análise: `pending`, `processing`, `completed`, `failed` |
| `EmailProcessor` | identifica o originador do resultado: `internal` ou `gpt` |
| `EmailSourceType` | origem do conteúdo: texto bruto ou upload |
| `AnalysisProvider` | indica quem compôs o resultado final: `internal`, `gpt` ou `internal_gpt` |
| `ProductiveCategory` | subcategorias produtivas |
| `NonProductiveCategory` | subcategorias não produtivas |
| `EmailCategory` | união de `ProductiveCategory` e `NonProductiveCategory` |
| `ServiceStatus` | enum usado no health do serviço |

O sistema separa categorias produtivas e não produtivas em enums distintos no domínio, mas armazena ambas em um único campo `category` no banco.

## Aplicação

A camada de aplicação coordena o fluxo entre domínio e infraestrutura. Ela não conhece detalhes de Kafka, SQLAlchemy ou WebSocket; trabalha com casos de uso e ports.

### Casos de uso

Os casos de uso atuais ficam em `backend/app/application/use_cases`.

| Caso de uso | Responsabilidade |
| --- | --- |
| `QueueEmailRequestUseCase` | valida texto, gera `request_id`, publica no Kafka e registra estado inicial |
| `ListEmailRequestsHistoryUseCase` | busca histórico paginado e resumo global de classificações/categorias |
| `DeleteEmailRequestHistoryItemUseCase` | remove um item persistido do histórico |
| `GetHealthStatusUseCase` | monta a resposta de saúde da aplicação |

### Ports

Os ports definem o contrato esperado da infraestrutura.

| Port | Papel |
| --- | --- |
| `EmailRequestPublisher` | publicação da solicitação para o broker |
| `EmailRequestRepository` | persistência e consulta do histórico |
| `EmailRequestRuntimeStore` | armazenamento transitório para requests não persistidos |
| `DocumentContentExtractor` | extração de texto a partir de `.txt` e `.pdf` |

Essa separação permite que a camada de aplicação permaneça orientada a regras de negócio, não a detalhes de framework ou integração.

## Infraestrutura

A infraestrutura implementa as dependências concretas do sistema: banco, Kafka, WebSocket, parsing de documentos e a composição dos objetos usados pelo backend.

### Persistência

A persistência principal usa SQLAlchemy assíncrono com PostgreSQL.

| Componente | Papel |
| --- | --- |
| `SqlAlchemySessionManager` | cria schema e gerencia sessões assíncronas |
| `SqlAlchemyEmailRequestRepository` | salva requests, atualiza resultados e serve o histórico |
| `EmailRequestRecordModel` | modelo persistido da tabela `email_requests_records` |

Além do banco, existe armazenamento transitório em memória para requests que não devem aparecer no histórico:

| Componente | Papel |
| --- | --- |
| `TransientEmailRequestStore` | mantém estado transitório de requests não persistidos |
| `ProcessorFailureStore` | guarda falhas de processors para replay no WebSocket |

### Mensageria

A mensageria usa Kafka como barramento assíncrono entre backend e workers.

| Componente | Papel |
| --- | --- |
| `KafkaEmailRequestPublisher` | publica a mensagem inicial de análise |
| `KafkaProcessedEventConsumer` | consome resultados dos processors |
| `processed_event_payload.py` | parseia o payload consumido do Kafka |
| `processed_event_state_updater.py` | aplica resultados ao banco ou store transitório |
| `processed_event_failures.py` | estrutura detalhes de falha vindos dos processors |

O consumer do backend é o ponto de consolidação do estado assíncrono.

### Tempo real

O backend usa um hub de WebSocket para entregar evolução da análise em tempo real.

| Componente | Papel |
| --- | --- |
| `RequestStreamHub` | gerencia conexões WebSocket por `request_id` |
| `email_request_stream_payloads.py` | monta eventos de status, erro e resultado |
| `email_stream_controller.py` | expõe o endpoint WS e aplica timeout do stream |

### Configuração e composição

A composição do backend é centralizada no container de infraestrutura.

| Componente | Papel |
| --- | --- |
| `Settings` | lê variáveis de ambiente como banco, CORS e tópicos Kafka |
| `AppContainer` | instancia repositórios, publishers, consumers e use cases |
| `main.py` | monta o FastAPI, registra middlewares e routers |

## Interfaces

A camada de interfaces traduz HTTP, WebSocket e navegação do usuário para os contratos internos da aplicação.

### Frontend

O frontend é uma SPA React/Vite responsável pela experiência de uso, pela integração com a API e pela visualização do estado em tempo real e do histórico.

| Área | Papel |
| --- | --- |
| `src/pages/index.tsx` | fluxo de nova análise |
| `src/pages/history.tsx` | histórico com filtros globais e contadores globais |
| `src/api.ts` | boundary HTTP/WebSocket do frontend |
| `src/components/analyzer/*` | painel de envio e resultado |
| `src/components/history/*` | cards e resumo do histórico |
| `src/site-config.ts` | links públicos do shell, como repositório, docs da API e AKHQ |

O frontend envia `persist_result` junto com a solicitação, consome o WebSocket por `request_id` e usa a API para filtrar o histórico no backend, não localmente.

### HTTP e WebSocket

O backend expõe duas superfícies principais:

| Interface | Objetivo |
| --- | --- |
| HTTP REST | enfileirar análise, listar histórico, remover item, health |
| WebSocket | transmitir progresso, falha e resultado da análise |

Os contratos mais relevantes são:

| Endpoint | Objetivo |
| --- | --- |
| `POST /api/email-requests` | enfileirar texto bruto |
| `POST /api/email-requests/upload` | enfileirar arquivo `.txt` ou `.pdf` |
| `GET /api/email-requests/history` | listar histórico persistido com filtros globais |
| `DELETE /api/email-requests/{request_id}` | remover item persistido |
| `GET /health` | health do backend |
| `WS /api/ws/{request_id}` | progresso e resultado da análise |

### Nginx

O Nginx funciona como borda TLS e roteador por subdomínio.

| Regra | Destino |
| --- | --- |
| `web.<host>` | frontend |
| `web.<host>/api/*` | backend |
| `api.<host>` | backend |
| `akhq.<host>` | AKHQ |
| `<host>` | redirecionamento para `web.<host>` |

Essa organização permite separar navegação da UI, API e ferramentas operacionais, mantendo o mesmo domínio base.

## Kafka

O Kafka é o backbone assíncrono da aplicação. O backend publica a solicitação uma única vez, e os dois processors consomem a mesma mensagem em paralelo.

### Tópicos

Os nomes concretos vêm do `.env`, mas a arquitetura trabalha com três papéis fixos:

| Papel do tópico | Publicador | Consumidor |
| --- | --- | --- |
| request topic | backend | internal-email-processor e llm-email-processor |
| internal result topic | internal-email-processor | backend |
| gpt result topic | llm-email-processor | backend |

### Contratos de mensagem

Os contratos mais relevantes são:

| Fluxo | Payload principal |
| --- | --- |
| request | `request_id`, `content`, `source_type`, `filename`, `character_count`, `received_at` |
| internal result | `request_id`, `processor=internal`, `prediction` |
| gpt result sucesso | `request_id`, `processor=gpt`, `content`, `prediction`, `category`, `title`, `summary`, `suggested_response` |
| gpt result falha | `request_id`, `processor=gpt`, `status_code`, `error` |

O backend não espera resposta síncrona do Kafka. Ele aceita a solicitação, devolve `202 Accepted` e continua o fluxo por consumo assíncrono.

## Classifiers

Os dois classifiers executam papéis complementares. O interno é barato e heurístico; o LLM é mais rico e semântico.

### Internal classifier

O `internal-email-processor` é um worker simples, mantido em um único `app.py`.

| Aspecto | Comportamento |
| --- | --- |
| Entrada | consome o tópico de solicitação |
| Regra | classifica como produtivo se encontrar palavras-chave ou se o texto for longo |
| Saída | publica apenas `prediction` booleana |
| Objetivo | entregar um sinal rápido e barato ao backend |

Ele não produz categoria, título, resumo ou resposta sugerida.

### LLM classifier

O `llm-email-processor` é um worker modularizado em `app/`, responsável pela análise semântica completa.

| Módulo | Papel |
| --- | --- |
| `consumer.py` | consome Kafka e publica resultados |
| `analyzer.py` | chama a API OpenAI-compatible e interpreta o JSON |
| `prompts.py` | define o prompt e o schema esperado |
| `categories.py` | centraliza os valores aceitos de categoria |
| `errors.py` | extrai `status_code` e corpo bruto de erro |
| `openai_client.py` | monta o client e resolve o modelo |
| `runner.py` | inicializa a execução do worker |

O retorno esperado do LLM contém:

| Campo | Objetivo |
| --- | --- |
| `productive` | decisão principal booleana |
| `category` | subcategoria produtiva ou não produtiva |
| `title` | resumo muito curto para histórico |
| `summary` | resumo detalhado em múltiplas linhas |
| `suggested_response` | resposta sugerida ao e-mail |

## Banco de dados

O banco guarda apenas solicitações que o usuário escolheu persistir.

### Persistência opcional

Quando `persist_result=true`, a solicitação é salva no PostgreSQL e passa a aparecer no histórico. Quando `persist_result=false`, o backend mantém estado apenas em memória para viabilizar o WebSocket, mas nada é listado depois no histórico.

### Campos principais

A tabela `email_requests_records` concentra entrada, estado e resposta final.

| Campo | Papel |
| --- | --- |
| `request_id` | identidade da solicitação |
| `email_content` | texto completo normalizado |
| `source_type` | origem do conteúdo |
| `filename` | nome do arquivo, quando houver |
| `character_count` | tamanho do texto |
| `topic` | tópico usado na fila |
| `status` | estado atual da solicitação |
| `internal_prediction` | resultado do classifier interno |
| `gpt_prediction` | resultado do classifier LLM |
| `category` | categoria final em string, aceita valores produtivos e não produtivos |
| `title` | resumo curto do histórico |
| `summary` | resumo detalhado |
| `suggested_response` | resposta sugerida |
| `received_at` | instante da recepção |
| `created_at` | instante de persistência |

O histórico trabalha sobre dados persistidos e agora suporta filtros globais por classificação e categoria, com contadores globais calculados no backend.

## Fluxos de status e resultado

O backend mantém um fluxo de status incremental para que o frontend mostre progresso mesmo antes do resultado final.

### Progressão da análise

Os eventos de stream são organizados em três tipos:

| Tipo | Papel |
| --- | --- |
| `status` | informa evolução da solicitação |
| `error` | informa falha estruturada |
| `result` | entrega o resultado final consolidado |

Os estados mais importantes são:

| Status | Significado |
| --- | --- |
| `pending` | request aceita e aguardando processamento |
| `processing` | pelo menos um processor já entregou atualização parcial |
| `completed` | resultado final pronto |
| `failed` | falha de processor ou timeout sem resultado final |

### Composição do resultado final

O backend consolida os resultados dos processors da seguinte forma:

| Campo final | Regra atual |
| --- | --- |
| `productive` | usa `gpt_prediction` quando existir; caso contrário usa `internal_prediction` |
| `provider` | `internal`, `gpt` ou `internal_gpt`, conforme quais predictions existem |
| `category` | vem do LLM |
| `title` | vem do LLM |
| `summary` | vem do LLM |
| `suggested_response` | vem do LLM |

Na prática, o classifier interno é usado como fallback e como sinal rápido, enquanto o LLM enriquece a resposta final.

## Falhas, timeout e recuperação

O sistema trata falhas como parte normal do fluxo, não como exceção invisível.

### Falhas de processor

Quando um processor falha:

| Etapa | Comportamento |
| --- | --- |
| 1 | o processor publica um evento de erro no Kafka |
| 2 | o backend registra a falha em `ProcessorFailureStore` |
| 3 | a solicitação é marcada como `failed` no banco ou no store transitório |
| 4 | o WebSocket recebe um `status` de falha e depois um `error` estruturado |

No caso do LLM, o worker envia `status_code` e o corpo bruto do erro da API. O backend é responsável por estruturar a mensagem final mostrada ao usuário.

### Timeout do stream

O endpoint WebSocket aplica timeout de 30 segundos. Se a solicitação não terminar nesse intervalo:

| Efeito | Comportamento |
| --- | --- |
| status | a solicitação é marcada como `failed` |
| erro | o frontend recebe um evento `error` com código `timeout` |
| detalhe | se houver falhas de processors armazenadas, elas são reutilizadas; caso contrário é emitida mensagem de timeout |

Esse timeout protege a experiência do usuário e evita deixar a UI em espera indefinida.

## Workspace de modelo

O diretório `model/` faz parte do repositório, mas não participa do fluxo online da aplicação. Ele funciona como um workspace separado para experimentação offline com artefatos, datasets, notebooks e código de apoio.

Na arquitetura operacional descrita neste documento, `model/` não interfere no backend, no frontend, no Kafka nem nos processors em tempo de execução.
