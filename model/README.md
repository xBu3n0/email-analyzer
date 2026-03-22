# Model Workspace

Esta pasta é o ambiente de análise, estudo, treinamento e teste dos modelos que poderão ser utilizados no `classical-email-processor`.

Ela não faz parte do fluxo online da aplicação neste momento.
O papel dela é apoiar a seleção, validação e evolução dos modelos clássicos de classificação de e-mails antes de integrá-los ao processor em produção.

## Objetivo

Este workspace existe para:

- analisar dados e comportamento dos e-mails
- explorar features para classificação
- treinar e avaliar modelos clássicos de classificação
- comparar resultados entre abordagens
- validar métricas antes de promover um modelo para o `classical-email-processor`
- organizar artefatos e experimentos de forma separada do código operacional da aplicação

## Como esta pasta se relaciona com o projeto

| Área | Papel |
| --- | --- |
| `model/` | ambiente offline de estudo, experimentação, treinamento e avaliação |
| `classical-email-processor/` | serviço operacional que consome mensagens e aplica a classificação no fluxo da aplicação |

Em outras palavras:

- o `model/` é onde os modelos são estudados e escolhidos
- o `classical-email-processor/` é onde o modelo selecionado será aplicado no pipeline real

## Estrutura sugerida

- `src/`: código de preparação, treino, avaliação e exportação de modelos
- `requirements.txt`: dependências locais do ambiente de estudo
- `datasets/`: bases locais de treino, validação e teste
- `artifacts/`: modelos exportados, vocabulários, serializações e outros artefatos gerados
- `notebooks/`: exploração, análise de dados e experimentos

## Resultado esperado deste workspace

O resultado esperado desta pasta não é uma API.

O resultado esperado é:

- entendimento melhor do problema de classificação
- benchmark entre alternativas clássicas
- definição de features e pipeline de pré-processamento
- seleção do modelo com melhor custo-benefício para uso no `classical-email-processor`
- geração dos artefatos necessários para integração posterior

## Direção de uso

Quando um modelo estiver maduro o suficiente, ele pode ser incorporado ao `classical-email-processor` junto com:

- pipeline de pré-processamento compatível
- artefatos serializados necessários
- critérios de versionamento e atualização do modelo
