# Model Workspace

Workspace offline dedicado à análise do problema e ao treinamento de modelos para classificação de emails em `produtivo` e `não produtivo`.

## Objetivo

Esta pasta existe para apoiar a definição da melhor abordagem de classificação para o domínio de emails internos.

O foco atual é:

- entender o problema de classificação;
- explorar os dados disponíveis;
- treinar e comparar modelos;
- avaliar resultados antes de promover qualquer abordagem para uso operacional.

## Papel no projeto

O workspace `model/` não participa diretamente do runtime da aplicação. Ele funciona como área de estudo, experimentação, treinamento e validação dos modelos que poderão ser utilizados futuramente pelo `internal-email-processor`.

Quando a stack Docker é iniciada com MinIO, o diretório `artifacts/` também passa a ser espelhado para um bucket S3 válido para facilitar download e integração dos modelos exportados.

Em termos práticos:

- `model/` é o ambiente onde o problema é analisado e os modelos são treinados;
- `internal-email-processor` é o serviço que poderá consumir o modelo escolhido no fluxo real.

## Estado atual

Os experimentos desta pasta servem para descobrir quais abordagens conseguem separar corretamente emails produtivos e não produtivos com qualidade suficiente para uso posterior.

O notebook `notebooks/autoencoder.ipynb` foi usado para avaliar uma abordagem one-class com autoencoder a partir dos exemplos positivos. Esse experimento ajudou na análise inicial do problema, mas não atingiu uma acurácia aceitável para uso.

O notebook `notebooks/email_detection.ipynb` foi usado para comparar modelos clássicos de classificação binária entre emails produtivos e não produtivos. Apesar de organizar bem a etapa de comparação entre abordagens, os resultados também não chegaram a uma acurácia aceitável para uso.

O notebook `notebooks/03_bert_finetuning.ipynb` foi criado para fine-tuning de um BERT em português voltado ao mesmo problema. Entre os experimentos realizados até o momento, essa foi a abordagem com melhor acurácia e, por isso, o BERT foi selecionado como modelo atual de referência, mesmo com um custo computacional maior de treino e inferência.

Esses resultados precisam ser analisados levando em conta a base utilizada no estudo. O conjunto disponível foi relativamente pequeno e não existe, no momento, uma base específica e consolidada para o problema de classificação de produtividade de emails com exemplos positivos e negativos representativos do domínio.

## Estrutura

| Caminho | Finalidade |
| --- | --- |
| `src/` | código de preparação, treino, avaliação e exportação de modelos |
| `requirements.txt` | dependências locais do ambiente de estudo |
| `datasets/` | bases locais de treino, validação e teste |
| `artifacts/` | modelos treinados e exportados, serializações e demais artefatos para consulta posterior |
| `notebooks/` | exploração, análise e experimentos, incluindo o autoencoder one-class, o notebook de classificação binária `email_detection.ipynb` e o fine-tuning do BERT em português em `03_bert_finetuning.ipynb` |

Todos os modelos treinados devem ficar disponíveis em `artifacts/` para visualização e consulta posterior.

Com a configuração padrão do Docker Compose, o serviço `minio-seed` espelha `artifacts/` para o bucket `models`. Assim, um arquivo salvo em `artifacts/bertimbau_email_productivity/final_model/model.safetensors` pode ser acessado em `models/bertimbau_email_productivity/final_model/model.safetensors`.

## Resultado esperado

Espera-se que esta pasta produza:

- melhor entendimento do problema de classificação;
- comparação entre abordagens candidatas;
- definição de pipeline de preprocessamento e features;
- seleção do modelo mais adequado para classificar emails em produtivos e não produtivos;
- artefatos necessários para integração futura.

## Direção de uso

Quando uma abordagem atingir qualidade suficiente, ela poderá ser promovida para uso no `internal-email-processor` junto com:

- pipeline de preprocessamento compatível com o treino;
- artefatos serializados necessários;
- critérios de versionamento e atualização.
