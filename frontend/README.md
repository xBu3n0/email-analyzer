# Frontend

SPA em React responsável por enviar o conteúdo para análise, acompanhar o processamento em tempo real via WebSocket e exibir o histórico persistido.

## Sumário

- [Serviço](#serviço)
  - [O que o frontend entrega](#o-que-o-frontend-entrega)
- [Stack](#stack)
- [Papel no fluxo](#papel-no-fluxo)
  - [Como o resultado chega à interface](#como-o-resultado-chega-à-interface)
- [Estrutura](#estrutura)
  - [Organização e padrão](#organização-e-padrão)
- [Fluxo principal da análise](#fluxo-principal-da-análise)
  - [Persistência opcional](#persistência-opcional)
  - [Tratamento de erros na interface](#tratamento-de-erros-na-interface)
- [Camada de API](#camada-de-api)
  - [URLs esperadas](#urls-esperadas)
- [Estado e hooks](#estado-e-hooks)
- [Tema, idioma e shell](#tema-idioma-e-shell)
  - [Navegação e links públicos](#navegação-e-links-públicos)
- [Configuração e ambiente](#configuração-e-ambiente)
  - [Como o frontend resolve o backend](#como-o-frontend-resolve-o-backend)
- [Scripts](#scripts)
- [Build e entrega](#build-e-entrega)
  - [Padrões práticos do código atual](#padrões-práticos-do-código-atual)

## Serviço

Esta seção resume o papel do frontend dentro da aplicação.

| Item | Descrição |
| --- | --- |
| Serviço | Frontend web da aplicação |
| Tecnologia principal | React + Vite |
| Entrada principal | Interação do usuário no navegador |
| Integrações | Backend HTTP, WebSocket de análise, variáveis `VITE_*` |
| Objetivo | Submeter conteúdo, acompanhar processamento e exibir resultados e histórico |
| Compatibilidade | Navegadores modernos (Chrome, Firefox, Safari, Edge — versões recentes). Sem suporte declarado a navegadores legados. |

### O que o frontend entrega

O frontend oferece a experiência completa de uso do produto: envio do conteúdo, acompanhamento do progresso, leitura do resultado e consulta do histórico salvo.

## Stack

Esta seção lista a base técnica usada na interface.

| Categoria | Ferramentas |
| --- | --- |
| Base | React 18, TypeScript |
| Build e dev server | Vite |
| Navegação | React Router |
| UI | Tailwind CSS, componentes locais no estilo shadcn |
| Motion | Framer Motion |
| Qualidade | ESLint e Prettier configurados via `package.json` |

## Papel no fluxo

Esta seção mostra como o frontend participa do fluxo de ponta a ponta.

| Etapa | O que acontece |
| --- | --- |
| 1 | Permite envio por texto bruto ou upload de arquivo |
| 2 | Chama a API para enfileirar a solicitação |
| 3 | Abre o WebSocket do `request_id` aceito |
| 4 | Atualiza o estado da tela conforme os eventos chegam |
| 5 | Exibe o resultado final ou mensagem de erro |
| 6 | Lista, filtra via API e remove itens do histórico persistido |

```mermaid
flowchart TD
    A["Usuário"] -->|"digita texto ou envia arquivo"| B["Página Analyzer"]
    B -->|"POST https://api.<host>/email-requests"| C["Backend API"]
    B -->|"POST https://api.<host>/email-requests/upload"| C

    C -->|"retorna request_id"| B
    B -->|"abre WS wss://api.<host>/ws/request_id"| D["Analysis Stream"]
    D -->|"status e resultado"| B
    D -->|"error"| B

    A -->|"abre histórico"| E["Página History"]
    E -->|"GET https://api.<host>/email-requests/history"| C
    C -->|"itens paginados"| E

    E -->|"DELETE https://api.<host>/email-requests/request_id"| C
    C -->|"204 ou erro"| E
```

### Como o resultado chega à interface

Depois que a solicitação é aceita, a tela principal passa a escutar o `request_id` pelo WebSocket e reflete os eventos de progresso e o resultado final sem polling adicional.

## Estrutura

Esta seção resume a organização principal do código do frontend.

| Caminho | Finalidade |
| --- | --- |
| `src/main.tsx` | Bootstrap React, `BrowserRouter` e `I18nProvider` |
| `src/App.tsx` | Composição principal, resolução de rotas e transição entre páginas |
| `src/api.ts` | Cliente HTTP/WebSocket da aplicação |
| `src/config/` | Constantes de contrato, chaves de storage e regras de rota |
| `src/pages/` | Páginas roteáveis |
| `src/components/` | Layout, templates de página, componentes reutilizáveis e primitives de UI |
| `src/hooks/` | Hooks compartilhados |
| `src/i18n/` | Provider, dicionário e formatação |
| `src/lib/` | Utilitários pequenos, inclusive a camada base de `fetch` |
| `src/routing/` | Construção das rotas baseada em arquivos |

### Organização e padrão

- `pages/` concentra a coordenação do fluxo de cada rota.
- `components/` agrupa blocos reutilizáveis por contexto.
- `components/templates/` padroniza a moldura visual das páginas.
- `routing/file-routes.tsx` usa descoberta de rotas a partir de `src/pages`.
- `api.ts` concentra a borda remota do frontend.

## Fluxo principal da análise

Esta seção destaca o comportamento da tela principal de análise.

O núcleo do fluxo fica em `src/pages/index.tsx`, apoiado por `components/analyzer/`.

Responsabilidades principais:

| Responsabilidade | Descrição |
| --- | --- |
| Modo de entrada | Alternar entre modo texto e modo arquivo |
| Validação | Validar a entrada antes do envio |
| Enfileiramento | Chamar `queueRawEmail` ou `queueEmailDocument` |
| Stream | Abrir o stream com `waitForAnalysisResult` |
| Fases | Refletir fases como `connecting`, `queued`, `processing`, `failed` e `completed` |
| Resultado | Exibir classificação, categoria, título curto, resumo, resposta sugerida e conteúdo recebido |

### Persistência opcional

Antes do envio, o usuário pode marcar um checkbox para decidir se a solicitação será persistida no banco. Quando marcado, a solicitação aparece no histórico após o processamento. Quando desmarcado, o resultado é exibido apenas durante a sessão atual e não fica disponível no histórico.

### Tratamento de erros na interface

| Situação | Comportamento |
| --- | --- |
| API retorna erro HTTP (ex: `422`, `503`) | Exibe card de erro inline na página com a descrição retornada pelo backend |
| WebSocket emite evento `error` | Atualiza a solicitação para `failed` e exibe a mensagem estruturada do processor |
| WebSocket fecha inesperadamente | A promise do stream é rejeitada, a solicitação vai para `failed` e a página exibe erro inline |
| Upload de arquivo com tipo não suportado | O backend rejeita a solicitação com `HTTP 422`; o frontend exibe a mensagem retornada |

## Camada de API

Esta seção resume a borda de integração do frontend com o backend.

`src/api.ts` concentra:

- requests HTTP para fila, upload, histórico e exclusão
- parsing defensivo dos eventos de WebSocket
- tradução de status do socket para fases exibidas na UI
- montagem da URL do WebSocket a partir do template configurável
- envio dos filtros globais do histórico por query string

Valores fechados consumidos pelo frontend:

| Campo | Valores |
| --- | --- |
| `source_type` | `raw`, `txt`, `pdf` |
| `status` | `pending`, `processing`, `completed`, `failed` |
| `provider` | `internal`, `gpt`, `internal+gpt` |
| `category` | `meeting`, `task`, `follow_up`, `project`, `request`, `finance`, `hiring`, `support`, `administrative`, `greeting`, `gratitude`, `celebration`, `social`, `marketing`, `spam` |

Esses valores são tipados no frontend para manter o contrato alinhado com a API. No caso de erro do processor, a UI mostra a mensagem já estruturada pelo backend no formato `processor | status | type | code | message`.

### URLs esperadas

- `VITE_API_BASE_URL` define a base HTTP usada pelo frontend
- `VITE_ANALYSIS_WS_URL_TEMPLATE` define o template do socket
- o ambiente atual espera acesso HTTP por `https://api.<host>`
- o frontend também pode operar com `/api` quando está atrás do roteamento do Nginx
- os links públicos do shell (`API docs` e `AKHQ`) derivam `api.<host>` e `akhq.<host>` a partir do host atual

## Estado e hooks

Esta seção descreve como o frontend organiza estado e comportamento reutilizável.

O frontend usa estado local e hooks utilitários, sem biblioteca global de state management.

Na página de histórico, a interface consulta a API com filtros globais de classificação e categoria. Os contadores mostrados na UI vêm de `summary.classification_counts` e `summary.category_counts`, calculados sobre todos os registros persistidos no banco, e não apenas sobre a página atual.

Isso permite:

| Comportamento | Resultado |
| --- | --- |
| Selecionar classificações | a consulta do histórico já volta filtrada pela API |
| Selecionar categorias | a consulta do histórico já volta filtrada pela API |
| Ver contadores | os números refletem o total persistido no banco |

Hooks atuais:

| Hook | Responsabilidade |
| --- | --- |
| `use-async-data.ts` | Carregamento assíncrono com `AbortController`; cancela a requisição quando o componente desmonta |
| `use-theme.ts` | Sincroniza o tema claro/escuro com o DOM e persiste a preferência no `localStorage` |
| `use-classification-presentation.ts` | Centraliza os rótulos de texto e as variantes visuais (cor, ícone) para cada categoria de classificação retornada pela API |

## Tema, idioma e shell

Esta seção resume os elementos compartilhados da experiência do frontend.

- o tema é inicializado já em `frontend/index.html` para evitar flash incorreto
- `use-theme.ts` controla alternância claro/escuro
- `i18n/provider.tsx` resolve idioma, título e formatação de data
- `i18n/translations.ts` mantém os dicionários `en` e `pt-BR`
- `components/app-shell.tsx` monta o layout comum entre páginas

### Navegação e links públicos

O shell expõe links públicos úteis para exploração da aplicação, incluindo API docs e AKHQ, além dos links de contato configurados por ambiente.

## Configuração e ambiente

Esta seção resume os arquivos e variáveis centrais da configuração do frontend.

Arquivos centrais:

- `vite.config.ts`: alias `@`, `envDir` apontando para a raiz e proxy `/api` no dev server
- `src/config/app.ts`: contratos locais do app, marcadores de rota, storage keys e paths de API
- `src/site-config.ts`: montagem dos links públicos e de contato

Variáveis de ambiente do frontend (prefixo `VITE_*`, lidas pelo código da aplicação):

| Variável | Uso |
| --- | --- |
| `VITE_API_BASE_URL` | Base HTTP usada pelo frontend |
| `VITE_ANALYSIS_WS_URL_TEMPLATE` | Template da URL do WebSocket |
| `VITE_GITHUB_URL` | Link público do GitHub |
| `VITE_LINKEDIN_URL` | Link público do LinkedIn |
| `VITE_CONTACT_EMAIL` | E-mail público exibido no shell |
| `VITE_CONTACT_PHONE` | Número usado para montar o link público de WhatsApp |

Variáveis de ambiente do container (lidas pelo Docker/compose, não pelo código da aplicação):

| Variável | Uso |
| --- | --- |
| `FRONTEND_DEV_PROXY_TARGET` | Target do proxy reverso usado pelo container em modo de desenvolvimento |

### Como o frontend resolve o backend

Em desenvolvimento local, o Vite pode encaminhar `/api` para o backend. Em Docker ou deploy, o frontend pode usar tanto `api.<host>` diretamente quanto `/api` via Nginx, dependendo da configuração exposta no ambiente.

## Scripts

Esta seção lista os comandos usuais de desenvolvimento e qualidade.

```bash
npm run dev
npm run build
npm run preview
npm run lint
npm run lint:fix
npm run format
npm run format:check
```

## Build e entrega

Esta seção resume como o frontend é empacotado e servido.

- em desenvolvimento, o Vite faz proxy de `/api` e suporta WebSocket
- em acesso via Nginx, o frontend pode usar tanto `api.<host>` diretamente quanto `/api` e `/api/ws/{requestId}` por meio do roteamento configurado
- em produção, o build gera `dist/`
- o container final do frontend serve os assets estáticos por Nginx

### Padrões práticos do código atual

- alias `@` para imports a partir de `src`
- páginas coordenam o fluxo e delegam blocos reutilizáveis para `components/`
- cliente de API centralizado
- contratos do app em `config/app.ts`
- animações localizadas com Framer Motion, sem estado global adicional
- persistência de preferências no navegador
