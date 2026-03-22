# Email Productivity Analyzer

Aplicação full stack para análise de produtividade de e-mails, com frontend React, backend FastAPI, persistência em PostgreSQL, orquestração assíncrona via Kafka e visualização do histórico de análises.

O projeto já implementa o fluxo principal de envio, processamento, streaming do resultado em tempo real e histórico paginado. O serviço heurístico continua simples e serve como apoio de classificação baseada em regras.

Para um resumo operacional curto voltado a agentes e contribuidores, consulte `AGENTS.md`.

## Sumário

- [Visão geral](#visão-geral)
- [Documentação por serviço](#documentação-por-serviço)
- [Arquitetura atual](#arquitetura-atual)
- [Estado atual do produto](#estado-atual-do-produto)
- [Decisão sobre autenticação](#decisão-sobre-autenticação)
- [Contratos principais](#contratos-principais)
- [Workers](#workers)
- [Banco de dados](#banco-de-dados)
- [Kafka](#kafka)
- [Ambiente](#ambiente)
- [Execução local](#execução-local)
- [Execução com Docker](#execução-com-docker)
- [Containers e compose](#containers-e-compose)
- [TLS e Nginx](#tls-e-nginx)
- [AKHQ](#akhq)
- [CI e deploy](#ci-e-deploy)
- [Próximos passos naturais](#próximos-passos-naturais)

## Visão geral

| Área | Finalidade |
| --- | --- |
| `backend/` | API FastAPI organizada em camadas (`domain`, `application`, `infrastructure`, `interfaces`) |
| `frontend/` | SPA em React + Vite com Tailwind, roteamento baseado em arquivos, i18n, tema claro/escuro e histórico |
| `internal-email-processor/` | Worker Kafka reservado ao processor interno de classificação de e-mails |
| `llm-email-processor/` | Worker Kafka que usa uma API OpenAI-compatible para gerar classificação, resumo e resposta sugerida |
| `model/` | Workspace offline para análise, estudo, treinamento e testes dos modelos candidatos ao `internal-email-processor` |
| `nginx/` | Proxy reverso e TLS para os fluxos Docker |
| `scripts/` | Utilitários para gerar ambiente, certificados e subir a stack local/Docker |

| Acesso | URL |
| --- | --- |
| Ambiente publicado | `https://mbueno.xyz/` |
| Infraestrutura de visualização | deploy em instância Amazon EC2 na AWS |

## Documentação por serviço

| Serviço | Onde detalhar |
| --- | --- |
| Frontend | [`frontend/README.md`](/home/bueno/github/desafio-autou/frontend/README.md) |
| Backend | [`backend/README.md`](/home/bueno/github/desafio-autou/backend/README.md) |
| Processor interno | código e configuração em [`internal-email-processor/`](/home/bueno/github/desafio-autou/internal-email-processor) |
| Processor LLM | código e configuração em [`llm-email-processor/`](/home/bueno/github/desafio-autou/llm-email-processor) |
| Workspace de modelos | [`model/README.md`](/home/bueno/github/desafio-autou/model/README.md) |

## Arquitetura atual

| Etapa | Fluxo |
| --- | --- |
| 1 | O usuário envia texto bruto ou um arquivo `.txt`/`.pdf` pelo frontend |
| 2 | O backend valida/extrai o conteúdo, persiste a solicitação no PostgreSQL e publica a mensagem em Kafka |
| 3 | O `internal-email-processor` consome a solicitação e publica uma classificação interna |
| 4 | O `llm-email-processor` consome a mesma solicitação e publica classificação, resumo e resposta sugerida |
| 5 | O backend consome os resultados, atualiza o registro persistido e transmite o progresso/resultado final via WebSocket |
| 6 | O frontend acompanha o processamento em tempo real e também exibe o histórico salvo com paginação e exclusão |

```mermaid
flowchart TD
    A["Frontend<br/>React + Vite"] -->|"POST /api/email-requests<br/>ou /api/email-requests/upload"| B["FastAPI Backend"]
    A -->|"WS /api/ws/request_id"| B

    B -->|"persiste solicitacao inicial"| C[("PostgreSQL")]
    B -->|"publica solicitacao"| D[("Kafka<br/>KAFKA_EMAIL_REQUEST_TOPIC")]

    D --> E["Internal Email Processor"]
    D --> F["LLM Email Processor"]

    E -->|"prediction"| G[("Kafka<br/>KAFKA_INTERNAL_RESULT_TOPIC")]
    F -->|"prediction + summary + suggested_response"| H[("Kafka<br/>KAFKA_GPT_RESULT_TOPIC")]

    G -->|"consumer de resultados"| B
    H -->|"consumer de resultados"| B

    B -->|"atualiza registro persistido"| C
    B -->|"envia status e resultado final via WebSocket"| A
    A -->|"consulta histórico"| B
    B -->|"retorna itens persistidos"| A
```

## Estado atual do produto

| Tipo | Itens |
| --- | --- |
| Funcionalidades implementadas | submissão de e-mail em texto bruto; submissão de arquivo `.txt` ou `.pdf`; normalização de conteúdo no backend antes da fila; extração de texto no backend; persistência do histórico de análises em PostgreSQL; processamento assíncrono com Kafka; streaming do andamento e do resultado via WebSocket; visualização de histórico paginado; exclusão de análises do histórico; classificação de produtividade com categoria quando aplicável; tema claro/escuro persistido; internacionalização `en` e `pt-BR`; link de contato por WhatsApp no frontend |
| Limitações atuais | `internal-email-processor` ainda está implementado com uma heurística simples e hoje representa apenas o slot do processor interno; `llm-email-processor` depende de um endpoint OpenAI-compatible configurado por ambiente; a pasta `model/` ainda não participa do fluxo principal |

## Decisão sobre autenticação

Neste momento a aplicação não exige autenticação para uso da plataforma.

Essa decisão foi intencional para manter a experiência o mais intuitiva e simples possível:

- acesso direto à aplicação sem etapa adicional de cadastro ou login
- menor atrito para testar o fluxo principal de análise
- uso imediato sem depender de manual, onboarding ou instruções extras para entrar na plataforma

Se o sistema evoluir para um contexto com múltiplos perfis, dados sensíveis ou regras de acesso, autenticação e autorização passam a ser uma evolução natural do produto.

## Contratos principais

| Tipo | Contrato | Resumo |
| --- | --- | --- |
| HTTP | `GET /health` | verifica disponibilidade do backend |
| HTTP | `POST /api/email-requests` | recebe JSON `{ "email": "..." }` e retorna o `request_id` da solicitação aceita |
| HTTP | `POST /api/email-requests/upload` | recebe `multipart/form-data` com `file` (`.txt` ou `.pdf`) e retorna o `request_id` da solicitação aceita |
| HTTP | `GET /api/email-requests/history?page=1&page_size=10` | retorna histórico paginado com status, classificações, resumo e resposta sugerida |
| HTTP | `DELETE /api/email-requests/{request_id}` | remove um item salvo do histórico |
| WebSocket | `GET /api/ws/{request_id}` | envia eventos de `status`, `result` e `error` |
| Docs | `GET /api/docs` e `GET /api/redoc` | documentação automática da API |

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
  "productive_category": "meeting",
  "score": 1.0,
  "internal_prediction": true,
  "gpt_prediction": true,
  "summary": "Resumo curto",
  "suggested_response": "Resposta sugerida",
  "provider": "internal+gpt",
  "extracted_text_preview": "Primeiros caracteres do texto"
}
```

## Workers

### `internal-email-processor`

Serviço reservado ao processor interno.

| Aspecto | Detalhe |
| --- | --- |
| Tipo | Serviço reservado ao processor interno |
| Uso atual | Consome mensagens do tópico de solicitações |
| Implementação atual | Aplica uma heurística simples baseada em palavras-chave e tamanho do conteúdo |
| Saída atual | Publica apenas a classificação interna |

Esse serviço não deve ser interpretado como a solução final de modelagem.

### `llm-email-processor`

Worker Kafka que chama uma API OpenAI-compatible configurada por ambiente.

| Aspecto | Detalhe |
| --- | --- |
| Tipo | Worker Kafka conectado a uma API OpenAI-compatible |
| Uso atual | Consome mensagens do tópico de solicitações |
| Resolução de modelo | Resolve um modelo automaticamente se `LLM_PROCESSOR_OPENAI_MODEL` não estiver definido |
| Contrato do modelo | JSON com `productive`, `productive_category`, `summary` e `suggested_response` |
| Idioma de saída | Usa o idioma dominante do e-mail; se não conseguir identificar com confiança, usa português do Brasil |
| Saída atual | Publica o resultado no tópico GPT |

Ele pode apontar tanto para a API da OpenAI quanto para um endpoint local compatível, dependendo das variáveis de ambiente.

## Banco de dados

| Item | Detalhe |
| --- | --- |
| Tabela principal | `email_requests_records` |
| Campos persistidos | `request_id`, `email_content`, `source_type`, `filename`, `character_count`, `topic`, `status`, `internal_prediction`, `gpt_prediction`, `productive_category`, `summary`, `suggested_response`, `received_at`, `created_at` |

O histórico exibido no frontend é derivado diretamente desses registros.

## Kafka

| Variável | Uso |
| --- | --- |
| `KAFKA_EMAIL_REQUEST_TOPIC` | Entrada das solicitações |
| `KAFKA_INTERNAL_RESULT_TOPIC` | Resultado do worker interno |
| `KAFKA_GPT_RESULT_TOPIC` | Resultado do worker LLM |

O backend publica no tópico de entrada e consome os dois tópicos de resultado para atualizar o banco e o WebSocket.

## Ambiente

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
| Backend | `APP_NAME`, `API_PREFIX`, `BACKEND_HOST`, `BACKEND_PORT`, `DATABASE_URL`, `MAX_TEXT_LENGTH`, `CORS_ORIGINS` |
| Kafka | `KAFKA_BOOTSTRAP_SERVERS`, `KAFKA_EMAIL_REQUEST_TOPIC`, `KAFKA_INTERNAL_RESULT_TOPIC`, `KAFKA_GPT_RESULT_TOPIC` e consumer groups |
| Worker LLM | `LLM_PROCESSOR_OPENAI_BASE_URL`, `LLM_PROCESSOR_OPENAI_API_KEY`, `LLM_PROCESSOR_OPENAI_MODEL` |
| Frontend | `VITE_API_BASE_URL`, `VITE_ANALYSIS_WS_URL_TEMPLATE`, `VITE_GITHUB_URL`, `VITE_LINKEDIN_URL`, `VITE_CONTACT_EMAIL`, `VITE_CONTACT_PHONE` |

Observação:

- `VITE_CONTACT_PHONE` é usado pelo frontend para montar o link público de WhatsApp

## Execução local

Script:

```bash
./scripts/run-local.sh
```

| Tópico | Detalhe |
| --- | --- |
| O que o script faz | exige `.env.local`; cria `backend/.venv` se necessário; instala dependências Python se necessário; instala dependências do frontend se `node_modules` não existir; sobe FastAPI com `uvicorn --reload` e Vite em modo dev |
| Endpoints locais | frontend: `http://localhost:5173`; backend: `http://localhost:8000`; docs: `http://localhost:8000/api/docs`; health: `http://localhost:8000/health` |
| Importante | `run-local.sh` não sobe PostgreSQL, Kafka, AKHQ, Nginx nem os workers; para o fluxo completo fora do Docker, você precisa ter essas dependências rodando separadamente e alinhadas com `.env.local`; para a experiência completa, o caminho recomendado é Docker |

## Execução com Docker

Script:

```bash
./scripts/run-container.sh dev
./scripts/run-container.sh prod
```

Ações suportadas:

```bash
./scripts/run-container.sh dev up
./scripts/run-container.sh dev down
./scripts/run-container.sh dev restart
./scripts/run-container.sh dev logs

./scripts/run-container.sh prod up
./scripts/run-container.sh prod down
./scripts/run-container.sh prod restart
./scripts/run-container.sh prod logs
```

Antes da primeira execução Docker:

```bash
./scripts/generate-env.sh
./scripts/generate-certs.sh
```

## Containers e compose

| Arquivo | Uso | Serviços | Características |
| --- | --- | --- | --- |
| `compose.dev.yml` | Stack de desenvolvimento com hot reload | `postgres`, `kafka`, `akhq`, `internal-email-processor`, `llm-email-processor`, `backend`, `frontend`, `nginx` | backend com `uvicorn --reload`; frontend com Vite dev server; bind mount de `backend/` e `frontend/`; Nginx roteando `/api/*` para o backend e demais requests para o frontend |
| `compose.yml` | Stack estilo produção | `postgres`, `kafka`, `akhq`, `internal-email-processor`, `llm-email-processor`, `backend`, `frontend`, `nginx` | backend sem `--reload`; frontend servido por imagem de produção; Nginx termina TLS e expõe `80` e `443` |

Os compose files também aplicam limites de memória por container via `.env.docker`, com foco em rodar a stack em uma máquina de 2 GB de RAM. Os processos Java recebem heap explícito:

| Variável | Valor padrão |
| --- | --- |
| `POSTGRES_MEMORY_LIMIT` | `192m` |
| `KAFKA_MEMORY_LIMIT` | `384m` |
| `KAFKA_HEAP_OPTS` | `-Xms192m -Xmx256m` |
| `AKHQ_MEMORY_LIMIT` | `320m` |
| `AKHQ_JAVA_TOOL_OPTIONS` | `-Xms128m -Xmx256m` |
| `INTERNAL_EMAIL_PROCESSOR_MEMORY_LIMIT` | `128m` |
| `LLM_EMAIL_PROCESSOR_MEMORY_LIMIT` | `128m` |
| `BACKEND_MEMORY_LIMIT` | `192m` |
| `FRONTEND_MEMORY_LIMIT` | `192m` |
| `NGINX_MEMORY_LIMIT` | `64m` |

## TLS e Nginx

O Nginx é usado apenas nos fluxos Docker.

| Aspecto | Detalhe |
| --- | --- |
| Escuta | `80` com redirecionamento para `443` |
| TLS | Termina TLS com certificado local |
| Proxy HTTP | Encaminha `/api/*` para o backend |
| Proxy frontend | Encaminha o restante para o frontend |
| WebSocket | Suporta upgrade para WebSocket |
| Hosts adicionais | `https://akhq.<host>` para AKHQ |
| PostgreSQL | acesso direto em `db.<host>:5432` apontando o DNS para o host Docker; nao passa pelo Nginx |

Gerar certificado local:

```bash
./scripts/generate-certs.sh
```

| Tópico | Detalhe |
| --- | --- |
| O script faz | lê `.env.docker`, gera certificado self-signed com `openssl` e escreve nos caminhos definidos por `TLS_CERT_PATH` e `TLS_KEY_PATH`; se `NGINX_SERVER_NAME=example.com`, o certificado cobre `example.com` e `*.example.com` |
| Entradas Docker | `http://localhost` redireciona para HTTPS; `https://localhost` |

## AKHQ

O projeto inclui `AKHQ` nos compose files para inspecionar Kafka localmente.

| Item | Valor |
| --- | --- |
| Porta padrão | `http://localhost:8080` |

## CI e deploy

| Tipo | Itens |
| --- | --- |
| Workflows em `.github/workflows` | `ci.yml`: executa testes backend e build do frontend; `deploy-aws-ec2.yml`: conecta em uma instância Amazon EC2 na AWS, executa `git pull` no projeto já provisionado e reinicia os containers |
| Visualização publicada | a aplicação exposta em `https://mbueno.xyz/` é servida a partir desse deploy em EC2 |
| Secrets exigidos no deploy | `AWS_EC2_HOST`, `AWS_EC2_USER`, `AWS_EC2_SSH_KEY`, `AWS_ENV_DOCKER`, `AWS_APP_DIR` |

## Próximos passos naturais

- substituir a heurística atual do `internal-email-processor` pela implementação clássica final, se esse processor permanecer no pipeline
- decidir o papel da pasta `model/` no pipeline final
- adicionar autenticação e controle de acesso se o sistema deixar de ser ambiente local/demo
- expandir testes de integração para cobrir Kafka, banco e WebSocket
