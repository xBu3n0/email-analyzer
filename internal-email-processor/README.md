# Internal Email Processor

Worker Kafka responsável pela classificação interna da solicitação de análise.

## Sumário

- [Serviço](#serviço)
- [Stack](#stack)
- [Papel no fluxo](#papel-no-fluxo)
  - [Heurística de classificação](#heurística-de-classificação)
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
| Objetivo | Fornecer uma decisão de classificação rápida baseada em heurística |

## Stack

Esta seção lista a base técnica usada no serviço.

| Categoria | Ferramentas |
| --- | --- |
| Linguagem | Python 3.11 |
| Mensageria | aiokafka |
| Runtime | Script único em `app.py` |
| Container | Imagem Python slim com execução direta via `python app.py` |

## Papel no fluxo

Esta seção mostra como o processor interno participa do pipeline.

| Etapa | O que acontece |
| --- | --- |
| 1 | Consome uma solicitação do tópico `KAFKA_EMAIL_REQUEST_TOPIC` |
| 2 | Lê `request_id` e `content` do payload |
| 3 | Aplica a heurística de classificação |
| 4 | Publica o resultado em `KAFKA_INTERNAL_RESULT_TOPIC` |

### Heurística de classificação

O conteúdo é classificado como produtivo quando:

- contém ao menos uma palavra-chave como `meeting`, `invoice`, `deadline`, `follow-up` ou `proposal`
- ou possui mais de `120` caracteres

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

## Execução

Esta seção mostra o modo básico de instalação e execução do processor.

> **Pré-requisito:** Kafka precisa estar disponível antes de iniciar o serviço. O modo recomendado para subir o ambiente completo é via Docker — consulte o [`README.md`](../README.md) na raiz do projeto.

| Etapa | Comando |
| --- | --- |
| Instalar dependências | `pip install -r internal-email-processor/requirements.txt` |
| Rodar localmente | `cd internal-email-processor && python app.py` |
