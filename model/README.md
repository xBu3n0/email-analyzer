# Model Workspace

Workspace offline dedicado a analise do problema e ao treinamento de modelos para classificacao de emails em `produtivo` e `nao produtivo`.

## Objetivo

Esta pasta existe para apoiar a definicao da melhor abordagem de classificacao para o dominio de emails internos.

O foco atual e:

- entender o problema de classificacao;
- explorar os dados disponiveis;
- treinar e comparar modelos;
- avaliar resultados antes de promover qualquer abordagem para uso operacional.

## Papel no projeto

O workspace `model/` nao participa diretamente do runtime da aplicacao. Ele funciona como area de estudo, experimentacao, treinamento e validacao dos modelos que poderao ser utilizados futuramente pelo `internal-email-processor`.

Quando a stack Docker e iniciada com MinIO, o diretorio `artifacts/` tambem passa a ser espelhado para um bucket S3 valido para facilitar download e integracao dos modelos exportados.

Em termos praticos:

- `model/` e o ambiente onde o problema e analisado e os modelos sao treinados;
- `internal-email-processor` e o servico que podera consumir o modelo escolhido no fluxo real.

## Estado atual

Os experimentos desta pasta servem para descobrir quais abordagens conseguem separar corretamente emails produtivos e nao produtivos com qualidade suficiente para uso posterior.

O notebook `notebooks/autoencoder.ipynb` foi usado para avaliar uma abordagem one-class com autoencoder a partir dos exemplos positivos. Esse experimento ajudou na analise inicial do problema, mas nao atingiu uma acuracia aceitavel para uso.

O notebook `notebooks/email_detection.ipynb` foi usado para comparar modelos classicos de classificacao binaria entre emails produtivos e nao produtivos. Apesar de organizar bem a etapa de comparacao entre abordagens, os resultados tambem nao chegaram a uma acuracia aceitavel para uso.

O notebook `notebooks/03_bert_finetuning.ipynb` foi criado para fine-tuning de um BERT em portugues voltado ao mesmo problema. Entre os experimentos realizados ate o momento, essa foi a abordagem com melhor acuracia e, por isso, o BERT foi selecionado como modelo atual de referencia, mesmo com um custo computacional maior de treino e inferencia.

Esses resultados precisam ser analisados levando em conta a base utilizada no estudo. O conjunto disponivel foi relativamente pequeno e nao existe, no momento, uma base especifica e consolidada para o problema de classificacao de produtividade de emails com exemplos positivos e negativos representativos do dominio.

## Estrutura

| Caminho | Finalidade |
| --- | --- |
| `src/` | codigo de preparacao, treino, avaliacao e exportacao de modelos |
| `requirements.txt` | dependencias locais do ambiente de estudo |
| `datasets/` | bases locais de treino, validacao e teste |
| `artifacts/` | modelos treinados e exportados, serializacoes e demais artefatos para consulta posterior |
| `notebooks/` | exploracao, analise e experimentos, incluindo o autoencoder one-class, o notebook de classificacao binaria `email_detection.ipynb` e o fine-tuning do BERT em portugues em `03_bert_finetuning.ipynb` |

Todos os modelos treinados devem ficar disponiveis em `artifacts/` para visualizacao e consulta posterior.

Com a configuracao padrao do Docker Compose, o servico `minio-seed` espelha `artifacts/` para o bucket `models`. Assim, um arquivo salvo em `artifacts/bertimbau_email_productivity/final_model/model.safetensors` pode ser acessado em `models/bertimbau_email_productivity/final_model/model.safetensors`.

## Resultado esperado

Espera-se que esta pasta produza:

- melhor entendimento do problema de classificacao;
- comparacao entre abordagens candidatas;
- definicao de pipeline de preprocessamento e features;
- selecao do modelo mais adequado para classificar emails em produtivos e nao produtivos;
- artefatos necessarios para integracao futura.

## Direcao de uso

Quando uma abordagem atingir qualidade suficiente, ela podera ser promovida para uso no `internal-email-processor` junto com:

- pipeline de preprocessamento compativel com o treino;
- artefatos serializados necessarios;
- criterios de versionamento e atualizacao.
