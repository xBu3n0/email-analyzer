# Frontend

SPA em React responsável por enviar o conteúdo para análise, acompanhar o processamento em tempo real via WebSocket e exibir o histórico salvo.

## Sumário

- [Serviço](#serviço)
- [Decisão de acesso](#decisão-de-acesso)
- [Para que está sendo utilizado](#para-que-está-sendo-utilizado)
- [Stack](#stack)
- [Papel no fluxo](#papel-no-fluxo)
- [Estrutura](#estrutura)
- [Organização e padrão](#organização-e-padrão)
- [Fluxo principal da análise](#fluxo-principal-da-análise)
- [Camada de API](#camada-de-api)
- [Estado e hooks](#estado-e-hooks)
- [Tema, idioma e shell](#tema-idioma-e-shell)
- [Componentes](#componentes)
- [Configuração e ambiente](#configuração-e-ambiente)
- [Scripts](#scripts)
- [Build e entrega](#build-e-entrega)
- [Padrões práticos do código atual](#padrões-práticos-do-código-atual)

## Serviço

| Item                 | Descrição                                                                   |
| -------------------- | --------------------------------------------------------------------------- |
| Serviço              | Frontend web da aplicação                                                   |
| Tecnologia principal | React + Vite                                                                |
| Entrada principal    | Interação do usuário no navegador                                           |
| Integrações          | Backend HTTP, WebSocket de análise, variáveis `VITE_*`                      |
| Objetivo             | Submeter conteúdo, acompanhar processamento e exibir resultados e histórico |

## Decisão de acesso

O frontend foi mantido sem autenticação na experiência atual.

Motivação:

- permitir acesso imediato à aplicação
- reduzir atrito para envio e leitura do resultado
- evitar dependência de manual, onboarding ou instruções adicionais só para começar a usar a plataforma

## Para que está sendo utilizado

| Uso                          | Como o frontend participa                                                    |
| ---------------------------- | ---------------------------------------------------------------------------- |
| Submissão de conteúdo        | Permite envio por texto bruto ou upload de arquivo                           |
| Acompanhamento em tempo real | Abre o WebSocket do `request_id` e acompanha os eventos de status            |
| Exibição do resultado        | Mostra decisão final, score, resumo, resposta sugerida e preview do conteúdo |
| Consulta de histórico        | Busca a lista paginada de análises persistidas                               |
| Gestão do histórico          | Permite excluir solicitações salvas                                          |
| Experiência do usuário       | Mantém idioma, tema, navegação e links públicos de contato                   |

## Stack

| Categoria          | Ferramentas                                       |
| ------------------ | ------------------------------------------------- |
| Base               | React 18, TypeScript                              |
| Build e dev server | Vite                                              |
| Navegação          | React Router                                      |
| UI                 | Tailwind CSS, componentes locais no estilo shadcn |
| Motion             | Framer Motion                                     |
| Qualidade          | ESLint e Prettier configurados via `package.json` |

## Papel no fluxo

| Etapa | O que acontece                                       |
| ----- | ---------------------------------------------------- |
| 1     | Permite envio por texto bruto ou upload de arquivo   |
| 2     | Chama a API para enfileirar a solicitação            |
| 3     | Abre o WebSocket do `request_id` aceito              |
| 4     | Atualiza o estado da tela conforme os eventos chegam |
| 5     | Exibe o resultado final                              |
| 6     | Lista e remove itens do histórico persistido         |

```mermaid
flowchart TD
    A["Usuário"] -->|"digita texto ou envia arquivo"| B["Página Analyzer"]
    B -->|"POST https://api.<host>/email-requests"| C["Backend API"]
    B -->|"POST https://api.<host>/email-requests/upload"| C

    C -->|"retorna request_id"| B
    B -->|"abre WS wss://api.<host>/ws/request_id"| D["Analysis Stream"]
    D -->|"status e resultado"| B

    A -->|"abre histórico"| E["Página History"]
    E -->|"GET https://api.<host>/email-requests/history"| C
    C -->|"itens paginados"| E

    E -->|"DELETE https://api.<host>/email-requests/request_id"| C
    C -->|"204 ou erro"| E
```

## Estrutura

| Caminho           | Finalidade                                                         |
| ----------------- | ------------------------------------------------------------------ |
| `src/main.tsx`    | Bootstrap React, `BrowserRouter` e `I18nProvider`                  |
| `src/App.tsx`     | Composição principal, resolução de rotas e transição entre páginas |
| `src/api.ts`      | Cliente HTTP/WebSocket da aplicação                                |
| `src/config/`     | Constantes de contrato, chaves de storage e regras de rota         |
| `src/pages/`      | Páginas roteáveis                                                  |
| `src/components/` | Layout, templates de página, componentes reutilizáveis e primitives de UI |
| `src/hooks/`      | Hooks compartilhados                                               |
| `src/i18n/`       | Provider, dicionário e formatação                                  |
| `src/lib/`        | Utilitários pequenos, inclusive a camada base de `fetch`           |
| `src/routing/`    | Construção das rotas baseada em arquivos                           |

## Organização e padrão

### Bootstrap

O ponto de entrada é simples:

- `main.tsx` monta a aplicação
- `I18nProvider` controla idioma, título e formatação de data
- `BrowserRouter` entrega o contexto de navegação
- `App.tsx` resolve rotas e envolve tudo em `AppShell`

### Rotas

O projeto usa descoberta automática de páginas a partir de `src/pages`.

- `routing/file-routes.tsx` usa `import.meta.glob`
- `index.tsx` gera a rota raiz ou índice do segmento
- segmentos em `[]` viram params dinâmicos
- segmentos em `()` funcionam como agrupadores que não entram na URL
- `App.tsx` acrescenta um fallback `*` para `404`

Esse padrão deixa a definição de rota próxima da página, sem arquivo central manual de mapping.

### Páginas e composição

Padrão atual:

- `pages/` concentra a lógica principal de cada rota
- `components/` agrupa blocos reutilizáveis por contexto (`app`, `analyzer`, `history`, `feedback`, `page`, `templates`)
- `components/templates/` padroniza a moldura visual das páginas

Exemplo atual:

- `pages/index.tsx` coordena o fluxo principal de envio e resultado
- `pages/history.tsx` mantém a tela de histórico com paginação e deleção
- `pages/not-found.tsx` cobre rotas inválidas

## Fluxo principal da análise

O coração do produto está em `src/pages/index.tsx`, apoiado por componentes específicos do analyzer.

Responsabilidades do componente:

- alternar entre modo texto e modo arquivo
- validar a entrada antes do envio
- chamar `queueRawEmail` ou `queueEmailDocument`
- abrir o stream com `waitForAnalysisResult`
- refletir status como `connecting`, `queued`, `processing` e `completed`
- exibir resumo, resposta sugerida, score e classificações persistidas

Padrão adotado:

- a página orquestra o fluxo inteiro
- `api.ts` concentra chamadas remotas
- o formulário e o painel de resultado ficam desacoplados em `components/analyzer/`

## Camada de API

`src/api.ts` é a borda de integração do frontend.

Ela concentra:

- requests HTTP para fila, upload, histórico e exclusão
- parsing defensivo dos eventos de WebSocket
- tradução de status do socket para fases exibidas na UI
- montagem da URL do WebSocket a partir do template configurável

Base técnica:

- `lib/request.ts` encapsula `fetch`
- `requestJson` e `requestVoid` padronizam leitura de erro por `detail`
- `VITE_API_BASE_URL` pode sobrescrever a base HTTP; quando vazio, o frontend troca `web.<host>` por `api.<host>`
- `VITE_ANALYSIS_WS_URL_TEMPLATE` pode sobrescrever o template do socket; quando vazio, o frontend troca `web.<host>` por `api.<host>`

## Estado e hooks

O frontend usa estado local e hooks utilitários, sem biblioteca global de state management.

Hooks atuais:

- `use-async-data.ts`: padrão pequeno para carregamento assíncrono com `AbortController`
- `use-theme.ts`: sincroniza tema com DOM e `localStorage`
- `use-classification-presentation.ts`: centraliza rótulos e tons visuais das classificações

Padrão adotado:

- estado próximo do componente que o consome
- hooks utilitários apenas quando o comportamento é reaproveitável
- sem abstração pesada para casos simples

## Tema, idioma e shell

### Tema

O tema é inicializado já em `frontend/index.html` para evitar flash incorreto na carga.

Depois disso:

- `use-theme.ts` controla alternância claro/escuro
- `config/app.ts` centraliza chaves, classes e mapeamentos de tema
- o valor é persistido em `localStorage`

### Internacionalização

`i18n/provider.tsx` resolve:

- idioma inicial com padrão em `pt-BR`, usando `localStorage` e `navigator.language` como apoio
- troca de título da página
- atualização de `document.documentElement.lang`
- formatação de data por locale

`i18n/translations.ts` mantém o dicionário `en` e `pt-BR`.

### Shell

`components/app-shell.tsx` monta:

- cabeçalho fixo
- toggles de idioma e tema
- container visual compartilhado entre páginas
- footer público com links de referência e contato

## Componentes

`src/components/` mistura dois tipos de peça:

- componentes de composição da aplicação, como `app-shell`, `site-footer`, `page-template`, `animated-alert`
- componentes básicos em `components/ui/`, como `button`, `card`, `input`, `textarea`, `tabs`

Padrão adotado:

- primitives pequenas e reutilizáveis em `ui/`
- composição de tela fora de `ui/`

## Configuração e ambiente

Arquivos centrais:

- `vite.config.ts`: alias `@`, `envDir` apontando para a raiz e proxy `/api` no dev server
- `src/config/app.ts`: contratos locais do app, marcadores de rota, tipos de source, storage keys e paths de API
- `src/site-config.ts`: montagem dos links de contato vindos das variáveis de ambiente

Variáveis mais relevantes:

- `VITE_API_BASE_URL`
- `VITE_ANALYSIS_WS_URL_TEMPLATE`
- `VITE_GITHUB_URL`
- `VITE_LINKEDIN_URL`
- `VITE_CONTACT_EMAIL`
- `VITE_CONTACT_PHONE`
- `FRONTEND_DEV_PROXY_TARGET`

Observação:

- `VITE_CONTACT_PHONE` é transformado em link `https://wa.me/...` no shell público da aplicação

## Scripts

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

- em desenvolvimento, o Vite faz proxy de `/api` e suporta WebSocket
- em acesso via Nginx, o frontend usa `api.<host>` automaticamente quando carregado em `web.<host>`
- em produção, o build gera `dist/`
- o container final do frontend serve os assets estáticos por Nginx
- lint e formatação ficam disponíveis como tooling local do projeto, sem alterar o fluxo de build por padrão

## Padrões práticos do código atual

- alias `@` para imports a partir de `src`
- páginas coordenam o fluxo e delegam blocos reutilizáveis para `components/`
- cliente de API centralizado
- contratos do app em `config/app.ts`
- animações localizadas com Framer Motion, sem estado global adicional
- persistência de preferências no navegador
