# Email Productivity Analyzer

Aplicação full stack para análise de produtividade de e-mails, com frontend React, backend FastAPI, persistência em PostgreSQL, orquestração assíncrona via Kafka e visualização do histórico de análises.

O projeto já implementa o fluxo principal de envio, processamento, streaming do resultado em tempo real e histórico paginado. O processor interno agora consome um modelo BERT exportado e servido pelo MinIO, enquanto o worker LLM continua produzindo a análise enriquecida.

Para um resumo operacional curto voltado a agentes e contribuidores, consulte `AGENTS.md`.

Para uma visão arquitetural integrada da aplicação, consulte [`architecture.md`](./architecture.md).

## Sumário

- [Visão geral](#visão-geral)
  - [O que o projeto entrega](#o-que-o-projeto-entrega)
- [Ambiente publicado para teste](#ambiente-publicado-para-teste)
  - [Quando usar esse ambiente](#quando-usar-esse-ambiente)
- [Documentação por serviço](#documentação-por-serviço)
  - [Como navegar pela documentação](#como-navegar-pela-documentação)
- [Arquitetura](#arquitetura)
  - [Motivação da arquitetura](#motivação-da-arquitetura)
- [Estado atual do produto](#estado-atual-do-produto)
  - [Leitura do estado atual](#leitura-do-estado-atual)
- [Decisão sobre autenticação](#decisão-sobre-autenticação)
- [Contratos principais](#contratos-principais)
  - [Comportamento de erro](#comportamento-de-erro)
  - [Como interpretar esta seção](#como-interpretar-esta-seção)
- [Workers](#workers)
  - [Papel dos workers no fluxo](#papel-dos-workers-no-fluxo)
  - [Comportamento com falha parcial](#comportamento-com-falha-parcial)
- [Banco de dados](#banco-de-dados)
  - [O que fica persistido](#o-que-fica-persistido)
- [Kafka](#kafka)
  - [Papel do Kafka na aplicação](#papel-do-kafka-na-aplicação)
- [Ambiente](#ambiente)
  - [Como preparar o ambiente](#como-preparar-o-ambiente)
- [Execução local](#execução-local)
  - [Quando usar este modo](#quando-usar-este-modo)
- [Execução com Docker](#execução-com-docker)
- [Containers e compose](#containers-e-compose)
  - [Como escolher o compose](#como-escolher-o-compose)
- [Acesso com Docker](#acesso-com-docker)
  - [Padrão de acesso](#padrão-de-acesso)
- [AKHQ](#akhq)
  - [Quando usar o AKHQ](#quando-usar-o-akhq)
- [CI e deploy](#ci-e-deploy)
  - [Provisionamento da instância EC2](#provisionamento-da-instância-ec2)
  - [Fluxo de publicação](#fluxo-de-publicação)

## Visão geral

Esta seção apresenta o escopo do projeto e os diretórios principais da solução.

| Área | Finalidade |
| --- | --- |
| `backend/` | API FastAPI organizada em camadas (`domain`, `application`, `infrastructure`, `interfaces`) |
| `frontend/` | SPA em React + Vite com Tailwind, roteamento baseado em arquivos, i18n, tema claro/escuro e histórico |
| `internal-email-processor/` | Worker Kafka reservado ao processor interno de classificação de e-mails |
| `llm-email-processor/` | Worker Kafka que usa uma API OpenAI-compatible para gerar classificação, categoria, título curto, resumo e resposta sugerida |
| `model/` | Workspace offline para análise, estudo, treinamento e testes dos modelos candidatos ao `internal-email-processor`. Não participa do fluxo principal de análise, mas seus artefatos exportados podem ser expostos via MinIO para download e integração posterior. |
| `nginx/` | Configuração de acesso da stack Docker |
| `scripts/` | Utilitários para gerar ambiente e subir a stack |

| Acesso | URL |
| --- | --- |
| Ambiente publicado | `https://web.mbueno.xyz/` |

### O que o projeto entrega

O foco do projeto é permitir que um usuário envie um e-mail ou documento, acompanhe o processamento em tempo real e receba uma classificação com resumo e resposta sugerida gerados por dois providers independentes: o processor interno baseado em modelo e o processor LLM.

## Ambiente publicado para teste

Esta seção mostra onde acessar uma versão já publicada da aplicação.

O projeto também pode ser testado em um ambiente já publicado para facilitar a exploração da aplicação sem depender da configuração local inicial.

Esse ambiente foi deployado em uma instância Amazon EC2 na AWS e está disponível em:

- `https://web.mbueno.xyz/`

### Quando usar esse ambiente

Esse ambiente é útil para explorar a aplicação já rodando, validar o fluxo principal e revisar a interface antes de preparar o ambiente local.

## Documentação por serviço

Esta seção aponta onde aprofundar a leitura de cada parte do sistema.

| Serviço | Onde detalhar |
| --- | --- |
| Frontend | [`frontend/README.md`](./frontend/README.md) |
| Backend | [`backend/README.md`](./backend/README.md) |
| Processor interno | [`internal-email-processor/README.md`](./internal-email-processor/README.md) |
| Processor LLM | [`llm-email-processor/README.md`](./llm-email-processor/README.md) |
| Workspace de modelos | [`model/README.md`](./model/README.md) |

### Como navegar pela documentação

Este `README.md` descreve o projeto de forma integrada. Quando a dúvida for específica de implementação, contrato interno ou estrutura de um serviço, o caminho mais útil é abrir o `README.md` do serviço correspondente.

## Arquitetura

Esta seção resume como os serviços se conectam do envio da solicitação até a entrega do resultado.

| Etapa | Fluxo |
| --- | --- |
| 1 | O usuário envia texto bruto ou um arquivo `.txt`/`.pdf` pelo frontend |
| 2 | O backend valida/extrai o conteúdo, persiste a solicitação no PostgreSQL ou mantém estado transitório em memória e publica a mensagem em Kafka |
| 3 | O `internal-email-processor` consome a solicitação e publica uma classificação interna |
| 4 | O `llm-email-processor` consome a mesma solicitação e publica classificação, categoria, título curto, resumo e resposta sugerida |
| 5 | O backend consome os resultados de ambos os workers, atualiza o estado da solicitação e transmite o progresso/resultado via WebSocket |
| 6 | O frontend acompanha o processamento em tempo real e também exibe o histórico salvo com paginação e exclusão |

```mermaid
flowchart TD
    A["Frontend<br/>React + Vite"] -->|"POST /api/email-requests<br/>ou /api/email-requests/upload"| B["FastAPI Backend"]
    A -->|"WS /api/ws/request_id"| B

    B -->|"persiste solicitação (se persist_result=true)"| C[("PostgreSQL")]
    B -->|"mantém estado temporário (se persist_result=false)"| M[("Memória")]
    B -->|"publica solicitação"| D[("Kafka<br/>KAFKA_EMAIL_REQUEST_TOPIC")]

    D --> E["Internal Email Processor"]
    D --> F["LLM Email Processor"]

    E -->|"prediction"| G[("Kafka<br/>KAFKA_INTERNAL_RESULT_TOPIC")]
    F -->|"prediction + category + title + summary + suggested_response"| H[("Kafka<br/>KAFKA_GPT_RESULT_TOPIC")]

    G -->|"consumer de resultados"| B
    H -->|"consumer de resultados"| B

    B -->|"atualiza estado"| C
    B -->|"atualiza estado"| M
    B -->|"envia status e resultado final via WebSocket"| A
    A -->|"consulta histórico"| B
    B -->|"retorna itens persistidos"| A
```

### Motivação da arquitetura

A arquitetura separa interface, orquestração, processamento e persistência para manter o backend simples, permitir processamento assíncrono e viabilizar a evolução independente dos processors. Os dois workers — interno e LLM — processam a mesma solicitação em paralelo e de forma independente; o campo `provider` no resultado final indica quais deles responderam com sucesso.

### Diagramas de apoio

As imagens abaixo complementam o diagrama textual e ajudam na visualização do fluxo completo da aplicação.

**Diagrama manual da arquitetura**

Esta imagem foi criada manualmente no Excalidraw durante a etapa de arquitetura, antes do desenvolvimento da aplicação, para organizar a estrutura inicial da solução e visualizar como frontend, backend, Kafka, banco de dados e processors se conectariam no fluxo principal.

![Architecture](./.docs/architecture.png)

**Diagrama complementar gerado por IA**

Este diagrama foi gerado por IA com base na documentação do projeto e serve como apoio visual para entender o caminho completo entre interface, backend, mensageria, processors e persistência.

![Architecture AI](./.docs/architecture_ai.png)

## Estado atual do produto

Esta seção consolida o estágio atual do produto em termos de entrega e limitações.

**Funcionalidades implementadas**

| Área | Funcionalidades |
| --- | --- |
| Submissão | texto bruto; arquivo `.txt` ou `.pdf`; normalização e extração de conteúdo no backend antes da fila |
| Processamento | processamento assíncrono com Kafka; dois providers independentes (modelo interno via MinIO + LLM) |
| Resultado | classificação de produtividade com categoria; título curto, resumo e resposta sugerida; streaming via WebSocket |
| Histórico | persistência opcional em PostgreSQL; visualização paginada; filtros e contadores por classificação/categoria; exclusão de análises persistidas |
| UX | tema claro/escuro persistido; internacionalização `en` e `pt-BR`; link de contato por WhatsApp |

**Limitações atuais**

| Área | Limitação |
| --- | --- |
| Processor interno | carrega um modelo BERT exportado via MinIO e executa inferência local para decidir entre `productive` e `non_productive` |
| Processor LLM | depende de um endpoint OpenAI-compatible configurado por variável de ambiente |
| Workspace de modelos | a pasta `model/` não participa do fluxo principal de análise; ela é usada para desenvolvimento e avaliação local de modelos e seus artefatos exportados podem ser servidos pelo MinIO |

### Leitura do estado atual

Esta seção resume o que já está disponível para uso e o que deve ser entendido como evolução natural do projeto.

## Decisão sobre autenticação

Autenticação não foi implementada nesta versão para simplificar o fluxo de avaliação e reduzir atrito no acesso ao produto. Se o sistema evoluir para um contexto com múltiplos perfis, dados sensíveis ou regras de acesso, autenticação e autorização passam a ser uma evolução natural.

## Contratos principais

Esta seção lista os contratos externos mais relevantes para uso e integração com a aplicação.

| Tipo | Contrato | Resumo |
| --- | --- | --- |
| HTTP | `GET /health` | verifica disponibilidade do backend |
| HTTP | `POST /api/email-requests` | recebe JSON com `email` e `persist_result` e retorna o `request_id` da solicitação aceita |
| HTTP | `POST /api/email-requests/upload` | recebe `multipart/form-data` com `file` (`.txt` ou `.pdf`) e `persist_result`, e retorna o `request_id` da solicitação aceita |
| HTTP | `GET /api/email-requests/history?page=1&page_size=10` | retorna histórico paginado com filtros globais opcionais, resumo global de contadores e resposta persistida |
| HTTP | `DELETE /api/email-requests/{request_id}` | remove um item salvo do histórico |
| WebSocket | `GET /api/ws/{request_id}` | envia eventos de `status`, `result` e `error` |
| Docs | `GET /api/docs` e `GET /api/redoc` | documentação automática da API |

**Limites de entrada**

| Variável | Comportamento |
| --- | --- |
| `MAX_TEXT_LENGTH` | Define o tamanho máximo do conteúdo textual aceito (após extração). Requisições que excedam esse limite retornam `HTTP 422` com mensagem de erro descritiva. Consulte `.env.local.example` para o valor padrão. |
| Tipos de arquivo | Apenas `.txt` e `.pdf` são aceitos no endpoint de upload. Outros tipos retornam `HTTP 422`. |

Payload de aceitação:

```json
{
  "request_id": "uuid",
  "topic": "email-productivity.requests",
  "source_type": "raw",
  "character_count": 1234,
  "status": "pending",
  "filename": null
}
```

Parâmetros opcionais do histórico:

| Parâmetro | Uso |
| --- | --- |
| `classifications` | aplica filtro global por `productive`, `not_productive` e `unknown` antes da paginação |
| `categories` | aplica filtro global por categoria antes da paginação |

Valores fechados usados nos contratos:

| Campo | Valores |
| --- | --- |
| `source_type` | `raw`, `txt`, `pdf` |
| `status` | `pending`, `processing`, `completed`, `failed` |
| `provider` | `internal`, `gpt`, `internal+gpt` |
| `category` | `meeting`, `task`, `follow_up`, `project`, `request`, `finance`, `hiring`, `support`, `administrative`, `greeting`, `gratitude`, `celebration`, `social`, `marketing`, `spam` |

Evento final do WebSocket:

```json
{
  "type": "result",
  "request_id": "uuid",
  "created_at": "2026-03-22T12:00:00+00:00",
  "source_type": "raw",
  "filename": null,
  "character_count": 1234,
  "productive": true,
  "category": "meeting",
  "title": "Reunião hoje à tarde",
  "score": 1.0,
  "internal_prediction": true,
  "gpt_prediction": true,
  "summary": "Resumo curto",
  "suggested_response": "Resposta sugerida",
  "provider": "internal+gpt",
  "extracted_text_preview": "Primeiros caracteres do texto"
}
```

O campo `provider` indica quais workers contribuíram para o resultado consolidado. No fluxo atual, o evento final de WebSocket só é emitido quando ambos os workers responderam com dados suficientes para concluir a solicitação. Por isso, esse payload final tende a chegar com `provider: "internal+gpt"`.

Payload resumido do histórico:

```json
{
  "items": [],
  "page": 1,
  "page_size": 10,
  "total_items": 0,
  "total_pages": 0,
  "summary": {
    "classification_counts": {
      "productive": 0,
      "not_productive": 0,
      "unknown": 0
    },
    "category_counts": {
      "meeting": 3,
      "spam": 2
    }
  }
}
```

Os contadores em `summary` são globais e consideram todos os registros persistidos no banco, não apenas a página atual.

### Comportamento de erro

| Situação | Comportamento |
| --- | --- |
| Arquivo inválido ou tipo não suportado | `HTTP 422` com descrição do erro |
| Conteúdo acima de `MAX_TEXT_LENGTH` | `HTTP 422` com descrição do erro |
| Worker LLM falha | a solicitação é marcada como `failed` e o WebSocket envia o erro estruturado do processor |
| Worker interno falha | a solicitação é marcada como `failed` e o WebSocket envia o erro estruturado do processor |
| Timeout de consolidação | se não houver resultado final em até 30 segundos, a solicitação é marcada como `failed` |
| Kafka indisponível | `HTTP 503` na aceitação da solicitação |

### Como interpretar esta seção

Os contratos acima representam os pontos de integração mais importantes para frontend, testes manuais e validação do comportamento da API.

## Workers

Esta seção descreve os serviços responsáveis pelo processamento assíncrono das solicitações.

Os dois workers consomem a mesma solicitação em paralelo e de forma independente. O backend aguarda as respostas de ambos e consolida o resultado — o campo `provider` no payload final indica quais workers responderam com sucesso.

### `internal-email-processor`

Serviço reservado ao processor interno.

| Aspecto | Detalhe |
| --- | --- |
| Tipo | Serviço reservado ao processor interno |
| Uso atual | Consome mensagens do tópico de solicitações |
| Implementação atual | Baixa do MinIO o modelo exportado em `model/artifacts`, carrega um `BertForSequenceClassification` e executa inferência local |
| Saída atual | Publica a classificação interna (`internal_prediction`) ou um erro estruturado se a inferência falhar |

O modelo atualmente carregado é o artefato exportado em `model/artifacts/bertimbau_email_productivity/final_model`.

### `llm-email-processor`

Worker Kafka que chama uma API OpenAI-compatible configurada por ambiente.

| Aspecto | Detalhe |
| --- | --- |
| Tipo | Worker Kafka conectado a uma API OpenAI-compatible |
| Uso atual | Consome mensagens do tópico de solicitações |
| Resolução de modelo | Se `LLM_PROCESSOR_OPENAI_MODEL` não estiver definido, o worker lista os modelos disponíveis no endpoint configurado e seleciona o primeiro da lista retornada |
| Contrato do modelo | JSON com `productive`, `category`, `title`, `summary` e `suggested_response` |
| Idioma de saída | Usa o idioma dominante do e-mail; se não conseguir identificar com confiança, usa português do Brasil |
| Saída atual | Publica o resultado no tópico GPT (`gpt_prediction`, `category`, `title`, `summary`, `suggested_response`) ou um erro estruturado com `status_code` e corpo `error` |

Ele pode apontar tanto para a API da OpenAI quanto para um endpoint local compatível, dependendo das variáveis de ambiente.

### Papel dos workers no fluxo

Os dois workers processam a mesma solicitação em paralelo, cada um com uma responsabilidade distinta, e devolvem seus resultados ao backend por meio do Kafka. O resultado final do WebSocket é emitido apenas quando os dois conjuntos de dados necessários já foram recebidos.

### Comportamento com falha parcial

Se um worker publicar erro, a solicitação passa para `failed` e o WebSocket informa qual processor falhou, junto de `status`, `type`, `code` e `message` quando esses dados estiverem disponíveis. Se nenhum resultado final chegar em até 30 segundos, o backend também marca a solicitação como `failed`.

## Banco de dados

Esta seção resume o que é mantido em persistência para suportar histórico e reconciliação do processamento.

| Item | Detalhe |
| --- | --- |
| Tabela principal | `email_requests_records` |
| Campos persistidos | `request_id`, `email_content`, `source_type`, `filename`, `character_count`, `topic`, `status`, `internal_prediction`, `gpt_prediction`, `category`, `title`, `summary`, `suggested_response`, `received_at`, `created_at` |
| Campos com valores fechados | `source_type`, `status` e `category` |

O histórico exibido no frontend é derivado diretamente desses registros.

### O que fica persistido

O banco armazena apenas os registros que devem permanecer disponíveis para consulta posterior no histórico.

## Kafka

Esta seção mostra como a mensageria é usada para desacoplar recebimento e processamento.

| Variável | Uso |
| --- | --- |
| `KAFKA_EMAIL_REQUEST_TOPIC` | Entrada das solicitações |
| `KAFKA_INTERNAL_RESULT_TOPIC` | Resultado do worker interno |
| `KAFKA_GPT_RESULT_TOPIC` | Resultado do worker LLM |

O backend publica no tópico de entrada e consome os dois tópicos de resultado para atualizar o banco e o WebSocket.

### Papel do Kafka na aplicação

O Kafka desacopla o recebimento da solicitação do processamento assíncrono, permitindo que o backend aceite a análise rapidamente e acompanhe os resultados depois.

## Ambiente

Esta seção resume como preparar as variáveis necessárias para executar o projeto.

O código da aplicação lê apenas variáveis de ambiente.

| Tipo | Arquivos |
| --- | --- |
| Template | `.env.local.example`, `.env.docker.example` |
| Gerados | `.env.local`, `.env.docker` |

Gerar ou sincronizar:

```bash
./scripts/generate-env.sh
```

Forçar recriação a partir do template:

```bash
./scripts/generate-env.sh --force
```

| Grupo | Variáveis |
| --- | --- |
| Backend | `APP_NAME`, `API_PREFIX`, `BACKEND_HOST`, `BACKEND_PORT`, `DATABASE_URL`, `MAX_TEXT_LENGTH`, `CORS_ORIGINS`, `CORS_ORIGIN_REGEX` |
| Kafka | `KAFKA_BOOTSTRAP_SERVERS`, `KAFKA_EMAIL_REQUEST_TOPIC`, `KAFKA_INTERNAL_RESULT_TOPIC`, `KAFKA_GPT_RESULT_TOPIC`, `KAFKA_NODE_ID`, `KAFKA_EXTERNAL_ADVERTISED_HOST` e consumer groups |
| Worker LLM | `LLM_PROCESSOR_OPENAI_BASE_URL`, `LLM_PROCESSOR_OPENAI_API_KEY`, `LLM_PROCESSOR_OPENAI_MODEL` |
| MinIO | `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`, `MINIO_BUCKET`, `MINIO_PORT`, `MINIO_CONSOLE_PORT` |
| Modelo interno | `INTERNAL_PROCESSOR_MODEL_MINIO_ENDPOINT`, `INTERNAL_PROCESSOR_MODEL_BUCKET`, `INTERNAL_PROCESSOR_MODEL_PREFIX`, `INTERNAL_PROCESSOR_MODEL_CACHE_DIR`, `INTERNAL_PROCESSOR_MODEL_MAX_LENGTH` |
| Frontend | `VITE_API_BASE_URL`, `VITE_ANALYSIS_WS_URL_TEMPLATE`, `VITE_GITHUB_URL`, `VITE_LINKEDIN_URL`, `VITE_CONTACT_EMAIL`, `VITE_CONTACT_PHONE` |

Observações:

- `VITE_CONTACT_PHONE` é usado pelo frontend para montar o link público de WhatsApp
- `LLM_PROCESSOR_OPENAI_MODEL` é opcional. Se omitido, o worker seleciona automaticamente o primeiro modelo disponível no endpoint configurado. Para garantir consistência de resultados em produção, defina esse valor explicitamente.
- `MAX_TEXT_LENGTH` controla o limite de caracteres aceito após extração do conteúdo. Consulte `.env.local.example` para o valor padrão.
- `KAFKA_BOOTSTRAP_SERVERS` deve continuar apontando para o listener interno usado pelos containers, enquanto `KAFKA_EXTERNAL_ADVERTISED_HOST` deve apontar para o DNS/IP publico do host no deploy.
- O serviço `minio-seed` espelha `model/artifacts/` para o bucket configurado em `MINIO_BUCKET`. Com o valor padrão `models`, o arquivo `model/artifacts/bertimbau_email_productivity/final_model/model.safetensors` fica disponível como `models/bertimbau_email_productivity/final_model/model.safetensors`.
- O `internal-email-processor` usa `MINIO_ROOT_USER` e `MINIO_ROOT_PASSWORD` para autenticar no MinIO e baixar o prefixo configurado em `INTERNAL_PROCESSOR_MODEL_BUCKET` e `INTERNAL_PROCESSOR_MODEL_PREFIX` antes de começar a consumir Kafka.

### Como preparar o ambiente

O projeto centraliza configuração em variáveis de ambiente para que a mesma base funcione tanto localmente quanto via Docker e deploy.

## Execução local

> **Atenção:** este modo não sobe Kafka, PostgreSQL nem os workers. Sem essas dependências, o fluxo de processamento assíncrono não funciona. Para a experiência completa, use o modo Docker descrito na próxima seção.

Script:

```bash
./scripts/run-local.sh
```

| Tópico | Detalhe |
| --- | --- |
| O que o script faz | exige `.env.local`; cria `backend/.venv` se necessário; instala dependências Python se necessário; instala dependências do frontend se `node_modules` não existir; sobe FastAPI com `uvicorn --reload` e Vite em modo dev |
| Endpoints locais | frontend: `http://localhost:5173`; backend: `http://localhost:8000`; docs: `http://localhost:8000/api/docs` |

### Quando usar este modo

Esse modo é o mais útil para desenvolvimento rápido do frontend e do backend isoladamente, quando não há necessidade de subir toda a stack containerizada.

## Execução com Docker

Esta seção apresenta o fluxo recomendado para rodar a stack completa de forma integrada.

Script:

```bash
./scripts/run-container.sh [dev|prod] [up|down|restart|logs]
```

Padrões:

- sem argumentos: equivalente a `./scripts/run-container.sh dev up`
- `./scripts/run-container.sh dev [up|down|restart|logs]`
- `./scripts/run-container.sh prod [up|down|restart|logs]`

Antes da primeira execução Docker:

```bash
./scripts/generate-env.sh
./scripts/generate-certs.sh
```

### Quando usar este modo

Esse é o caminho mais próximo do ambiente integrado da aplicação, incluindo infraestrutura de fila, banco e proxy de acesso.

## Containers e compose

Esta seção mostra os compose files disponíveis e o perfil de uso de cada um.

| Arquivo | Uso | Serviços | Características |
| --- | --- | --- | --- |
| `compose.dev.yml` | Stack de desenvolvimento com hot reload | `postgres`, `kafka`, `akhq`, `minio`, `minio-seed`, `internal-email-processor`, `llm-email-processor`, `backend`, `frontend`, `nginx` | recomendado para desenvolvimento local |
| `compose.yml` | Stack estilo produção | `postgres`, `kafka`, `akhq`, `minio`, `minio-seed`, `internal-email-processor`, `llm-email-processor`, `backend`, `frontend`, `nginx` | útil para validar o ambiente mais próximo do deploy |

Os compose files também aplicam limites de memória por container via `.env.docker`. As configurações de exemplo foram usadas para rodar a stack em uma instância Amazon EC2 na AWS com 2 GB de RAM.

| Variável | Valor padrão |
| --- | --- |
| `POSTGRES_MEMORY_LIMIT` | `192m` |
| `KAFKA_MEMORY_LIMIT` | `384m` |
| `KAFKA_HEAP_OPTS` | `-Xms192m -Xmx256m` |
| `AKHQ_MEMORY_LIMIT` | `320m` |
| `AKHQ_JAVA_TOOL_OPTIONS` | `-Xms128m -Xmx256m` |
| `MINIO_MEMORY_LIMIT` | `192m` |
| `INTERNAL_EMAIL_PROCESSOR_MEMORY_LIMIT` | `1024m` |
| `LLM_EMAIL_PROCESSOR_MEMORY_LIMIT` | `128m` |
| `BACKEND_MEMORY_LIMIT` | `192m` |
| `FRONTEND_MEMORY_LIMIT` | `192m` |
| `FRONTEND_DEV_MEMORY_LIMIT` | `384m` |
| `NGINX_MEMORY_LIMIT` | `64m` |

### Como escolher o compose

Use `compose.dev.yml` quando a prioridade for desenvolvimento com feedback rápido e `compose.yml` quando a intenção for validar um cenário mais próximo do deploy.

## Acesso com Docker

Esta seção resume como os serviços ficam acessíveis quando a aplicação roda com Docker.

| Aspecto | Detalhe |
| --- | --- |
| Host padrão | redireciona para `https://web.<host>` |
| Frontend | `https://web.<host>` acessa o frontend |
| API | `https://api.<host>` acessa o backend |
| Caminho API | `https://web.<host>/api/*` também pode ser usado para acessar o backend |
| AKHQ | `https://akhq.<host>` |
| MinIO S3 API | `http://localhost:9100` por padrão, com as credenciais definidas em `.env.docker` |
| MinIO Console | `http://localhost:9101` por padrão |

Os compose files usam um volume próprio para o MinIO e o serviço `minio-seed` para espelhar `./model/artifacts` para o bucket configurado. Isso evita problemas com nomes de bucket inválidos e mantém os artefatos exportados acessíveis via S3.

Gerar certificado local:

```bash
./scripts/generate-certs.sh
```

O script também aceita um DNS explícito:

```bash
./scripts/generate-certs.sh mbueno.xyz
```

### Padrão de acesso

Com Docker, a stack expõe serviços por subdomínio para separar claramente frontend, API e ferramentas auxiliares.

## AKHQ

Esta seção apresenta a ferramenta usada para inspecionar os tópicos e mensagens do Kafka.

O projeto inclui `AKHQ` nos compose files para inspecionar Kafka localmente.

| Item | Valor |
| --- | --- |
| Via Nginx | `https://akhq.<host>` |

### Quando usar o AKHQ

O AKHQ serve como apoio de inspeção da mensageria, principalmente para verificar tópicos, mensagens e comportamento dos consumers durante desenvolvimento e testes.

## CI e deploy

Esta seção resume a automação disponível para validação e publicação da aplicação.

| Tipo | Itens |
| --- | --- |
| Workflows em `.github/workflows` | `ci.yml`: executa testes backend e build do frontend; `deploy-aws-ec2.yml`: conecta em uma instância Amazon EC2 na AWS, executa `git pull` no projeto já provisionado e reinicia os containers |
| Visualização publicada | a aplicação exposta em `https://web.mbueno.xyz/` é servida a partir desse deploy em EC2 |
| Secrets exigidos no deploy | `AWS_EC2_HOST`, `AWS_EC2_USER`, `AWS_EC2_SSH_KEY`, `AWS_ENV_DOCKER`, `AWS_APP_DIR` |

### Provisionamento da instância EC2

O workflow de deploy (`deploy-aws-ec2.yml`) assume que a instância já está provisionada com as dependências necessárias. Para reproduzir o ambiente, a instância precisa ter:

- Docker e Docker Compose instalados
- O repositório clonado no diretório definido em `AWS_APP_DIR`
- O arquivo `.env.docker` gerado e presente no diretório do projeto (o conteúdo desse arquivo deve ser configurado no secret `AWS_ENV_DOCKER` do repositório)
- Certificados TLS gerados via `./scripts/generate-certs.sh <domínio>` antes da primeira execução

O workflow não executa provisionamento — ele apenas puxa as alterações e reinicia os containers em uma instância já preparada.

### Fluxo de publicação

O repositório já possui automação para validar o projeto em CI e para publicar a aplicação em uma instância EC2 previamente provisionada.
