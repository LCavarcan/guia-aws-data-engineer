M({
  id: '3.1', dom: 3, titulo: 'Automatizar o processamento de dados', conferido: '2026-12-25', horas: 6,
  hab: ['Orquestrar com MWAA e Step Functions', 'Diagnosticar workflows gerenciados', 'Chamar SDKs no código', 'Recursos de EMR, Redshift e Glue', 'Manter APIs de dados', 'Preparar dados (DataBrew, SageMaker Unified Studio)', 'Consultar com Athena', 'Automatizar com Lambda', 'Eventos e agendadores'],
  aula: `## De "alguém roda" para "acontece"
Toda segunda, uma pessoa baixa um arquivo, abre um script e carrega uma tabela. Nas férias dela, o relatório para. Automatizar é tirar a pessoa do caminho feliz e chamá-la só quando algo foge do normal.
## Montando a automação
- **Quando?** Se é um horário, use EventBridge Scheduler. Se é a chegada de um arquivo, use um evento do S3.
- **O quê?** Tarefa curta vai para Lambda. ETL pesado vai para Glue ou EMR. SQL vai para Athena ou Redshift.
- **Em que ordem?** Step Functions ou MWAA.
- **E se falhar?** Repetição, desvio e alerta.
## O DAG que não aparece
No MWAA, uma equipe envia um DAG novo e ele não surge na tela. As causas comuns são simples: o arquivo não está na pasta certa do bucket, falta uma biblioteca no **requirements.txt** ou o Python tem erro de importação. Os **logs do scheduler e do processamento de DAGs no CloudWatch** contam qual foi. Olhar o log antes de recriar o ambiente economiza horas.
## Quem prepara os dados sem programar
O **Glue DataBrew** tem interface visual e mais de 250 transformações prontas. Analistas montam uma receita e a reutilizam.`,
  ex: { p: 'Uma Lambda inicia uma consulta longa no Athena e fica esperando o resultado, às vezes estourando o timeout. Como redesenhar?', r: 'Não espere dentro da Lambda. Use o Step Functions com a integração do Athena em modo .sync, que espera sem custo de Lambda. Outra opção é reagir ao evento de mudança de estado da consulta no EventBridge.' },
  apostila: `## Athena
- Serverless, motor baseado em Trino e Presto, cobra por dado lido (ou capacidade provisionada).
- **CTAS** cria tabela nova a partir de uma consulta e já converte para Parquet particionado.
- **INSERT INTO** acrescenta dados.
- **Workgroups** separam equipes, limitam dado lido e controlam custo.
- **Consulta federada** lê outras fontes por conectores. Muitos rodam em Lambda, mas alguns criados desde abril de 2026 usam só uma conexão do Glue.
- **Reuso de resultados** evita ler de novo em consultas repetidas.
- Um CTAS grava no máximo **100 partições**. Para mais, complete com INSERT INTO.
@@ CTAS|https://docs.aws.amazon.com/athena/latest/ug/ctas.html
@@ Limites do CTAS|https://docs.aws.amazon.com/athena/latest/ug/ctas-considerations-limitations.html
@@ Limites por workgroup|https://docs.aws.amazon.com/athena/latest/ug/workgroups-setting-control-limits-cloudwatch.html
@@ Consulta federada|https://docs.aws.amazon.com/athena/latest/ug/federated-queries.html
@@ Reuso de resultados|https://docs.aws.amazon.com/athena/latest/ug/reusing-query-results.html
## Redshift
- **Consultas agendadas** pelo editor v2 com EventBridge.
- **Stored procedures** para ELT.
- **Data API** para chamadas assíncronas a partir de Lambda e Step Functions.
- **Streaming ingestion** lê de Kinesis e MSK para uma view materializada.
- **Zero-ETL** replica sem pipeline próprio de fontes como Aurora, RDS, DynamoDB e aplicativos como o Salesforce.
@@ Consultas agendadas|https://docs.aws.amazon.com/redshift/latest/mgmt/query-editor-v2-schedule-query-create.html
@@ Stored procedures|https://docs.aws.amazon.com/redshift/latest/dg/stored-procedure-overview.html
@@ Data API|https://docs.aws.amazon.com/redshift/latest/mgmt/data-api.html
@@ Streaming ingestion|https://docs.aws.amazon.com/redshift/latest/dg/materialized-view-streaming-ingestion.html
@@ Zero-ETL|https://docs.aws.amazon.com/redshift/latest/mgmt/zero-etl-using.html
## EMR
**Steps** são tarefas enviadas ao cluster. O cluster pode terminar ao fim delas. **Bootstrap actions** instalam programas antes de tudo. **Managed scaling** ajusta o tamanho.
@@ Steps|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-work-with-steps.html
@@ Bootstrap actions|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-plan-bootstrap.html
@@ Managed scaling|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-managed-scaling.html
## Glue
**Triggers** podem ser por agenda, condicionais (quando outro job ou crawler termina) ou sob demanda. **Workflows** ligam jobs e crawlers, e um evento do EventBridge pode iniciar um workflow.
@@ Triggers|https://docs.aws.amazon.com/glue/latest/dg/about-triggers.html
@@ Workflow por evento|https://docs.aws.amazon.com/glue/latest/dg/starting-workflow-eventbridge.html
## Preparação visual
| Ferramenta | Público |
| Glue DataBrew | Analistas, sem código, com receitas |
| Glue Studio | ETL visual que gera Spark |
| SageMaker Unified Studio | Ambiente único para dados, SQL e ML |
@@ DataBrew|https://docs.aws.amazon.com/databrew/latest/dg/what-is.html
@@ SageMaker Unified Studio|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/what-is-sagemaker-unified-studio.html
## SDK
Com o **boto3** você inicia jobs, consultas e máquinas de estado. Trate paginação, limites com backoff e erros. As credenciais vêm da role.
## Diagnóstico de workflows
| Sintoma | Verifique |
| DAG não aparece no MWAA | Pasta do S3, requirements.txt, logs do CloudWatch |
| Tarefa do MWAA parada em queued | Workers insuficientes ou limites do ambiente |
| Step Functions com States.TaskFailed | Histórico da execução e role |
| Glue sem acesso ao banco | Security group, sub-rede, credenciais |
| Glue sem dados novos | Bookmark já avançou ou caminho errado |
@@ Dependências no MWAA|https://docs.aws.amazon.com/mwaa/latest/userguide/working-dags-dependencies.html
@@ Logs do MWAA|https://docs.aws.amazon.com/mwaa/latest/userguide/monitoring-airflow.html
@@ Tarefas paradas no MWAA|https://docs.aws.amazon.com/mwaa/latest/userguide/t-apache-airflow-202.html
@@ Erros no Step Functions|https://docs.aws.amazon.com/step-functions/latest/dg/concepts-error-handling.html
## Outros serviços da lista da prova
| Serviço | Para quê |
| Systems Manager | Operar servidores em escala: executar comandos, aplicar correções e guardar parâmetros (Parameter Store) |
| Well-Architected Tool | Avaliar uma arquitetura com as boas práticas da AWS |
| SageMaker AI | Construir, treinar e publicar modelos de ML |
| Amazon Q Developer | Assistente de IA para código. Os plugins de IDE serão descontinuados em 30/04/2027 |
| Amazon Q Business | Assistente de IA para dados da empresa. Não aceita novos clientes, e a AWS indica o Amazon Quick |
@@ Systems Manager|https://docs.aws.amazon.com/systems-manager/latest/userguide/what-is-systems-manager.html
@@ Well-Architected Tool|https://docs.aws.amazon.com/wellarchitected/latest/userguide/intro.html
@@ SageMaker AI|https://docs.aws.amazon.com/sagemaker/latest/dg/whatis.html
@@ Amazon Q Developer|https://docs.aws.amazon.com/amazonq/latest/qdeveloper-ug/what-is.html
@@ Amazon Q Business|https://docs.aws.amazon.com/amazonq/latest/qbusiness-ug/what-is.html
## APIs de dados
**API Gateway** com Lambda: throttling e planos de uso protegem o backend, cache reduz chamadas repetidas e versões (stages) evitam quebrar consumidores.
@@ Throttling no API Gateway|https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html`,
  links: [['CTAS no Athena', 'https://docs.aws.amazon.com/athena/latest/ug/ctas.html'], ['Glue DataBrew', 'https://docs.aws.amazon.com/databrew/latest/dg/what-is.html']],
  cartoes: [
    ['O que é CTAS no Athena?', 'CREATE TABLE AS SELECT: cria tabela a partir de uma consulta e pode converter formato e particionar.'],
    ['Como limitar o dado lido por equipe no Athena?', 'Com workgroups e seus limites.'],
    ['Ferramenta visual e sem código para limpar dados?', 'AWS Glue DataBrew.'],
    ['Onde declarar bibliotecas Python do MWAA?', 'No requirements.txt, no bucket do ambiente.'],
    ['Para que servem bootstrap actions no EMR?', 'Instalar e configurar software antes de o cluster processar.'],
    ['O que é zero-ETL?', 'Replicação gerenciada de uma fonte para o Redshift sem pipeline próprio.']
  ],
  quiz: [
    ['Uma analista sem experiência em programação precisa limpar datas e nomes e repetir o processo toda semana. O que indicar?', ['AWS Glue DataBrew com uma receita agendada'], ['Um job PySpark agendado em um cluster EMR', 'Uma aplicação Flink', 'Funções Lambda em Java'], 'O DataBrew é visual, guarda as etapas em uma receita e permite agendar.'],
    ['Como converter uma tabela CSV do Athena para Parquet particionado usando apenas SQL?', ['Usar CREATE TABLE AS SELECT (CTAS)'], ['Usar MSCK REPAIR TABLE', 'Criar uma view comum', 'Alterar o workgroup'], 'O CTAS grava os resultados em novo formato e com partições. View não grava dados.'],
    ['Um DAG enviado ao bucket do MWAA não aparece na interface. Qual é o primeiro passo adequado?', ['Verificar os logs de processamento de DAGs no CloudWatch'], ['Excluir o ambiente e recriá-lo com uma classe maior', 'Aumentar a retenção do bucket', 'Migrar o fluxo para o Glue'], 'Erros de importação e de dependência aparecem nesses logs.']
  ]
});

M({
  id: '3.2', dom: 3, titulo: 'Analisar dados com serviços da AWS', conferido: '2026-12-25', horas: 5,
  hab: ['Visualizar com DataBrew e QuickSight', 'Verificar e limpar dados', 'SQL e views no Redshift e Athena', 'Notebooks do Athena com Spark', 'Provisionado e serverless', 'Agregação, média móvel, agrupamento e pivot'],
  aula: `## Da tabela ao gráfico
O **Amazon QuickSight** (hoje parte do Amazon Quick) é o serviço de BI. Ele pode consultar a fonte a cada abertura ou importar os dados para o **SPICE**, um motor em memória.
Um painel aberto por 300 pessoas de manhã, com dados que mudam uma vez ao dia, é caso de SPICE: rápido e sem 300 consultas no banco. Um painel que precisa do dado deste minuto usa consulta direta.
## A média móvel
Vendas diárias sobem e descem. A diretora quer a tendência. Uma **média móvel** de 7 dias suaviza a curva. Em SQL, isso é uma **window function**:
    AVG(total) OVER (ORDER BY dia
      ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)
O GROUP BY **reduz** linhas. A window function **mantém** todas e acrescenta o cálculo ao lado. Essa diferença cai na prova.
## View comum ou materializada?
A view comum guarda só a consulta e recalcula sempre. A **materializada** guarda o resultado e responde rápido, mas precisa de atualização.`,
  ex: { p: 'Você tem vendas com as colunas mes, regiao e valor. Como obter uma linha por mês e uma coluna por região?', r: 'Isso é pivot. No Redshift, use PIVOT. No Athena, use agregação condicional: SUM(CASE WHEN regiao = \'Sul\' THEN valor END) AS sul, repetindo para cada região, com GROUP BY mes.' },
  apostila: `## QuickSight
O nome atual é **Quick Sight**, dentro do **AWS Quick**. A prova e materiais antigos podem usar QuickSight.
| Conceito | Significado |
| SPICE | Dados importados em memória, com atualização agendada |
| Direct query | Consulta a fonte a cada uso |
| Row-level security | Cada pessoa vê só suas linhas |
| Column-level security | Restringe colunas |
| ML Insights | Detecção de anomalias e previsão |
Para ler um Redshift privado, configure uma conexão de VPC. Para o S3, libere os buckets nas permissões do QuickSight.
@@ AWS Quick|https://docs.aws.amazon.com/quick/latest/userguide/what-is.html
@@ SPICE|https://docs.aws.amazon.com/quick/latest/userguide/spice.html
@@ Segurança por linha|https://docs.aws.amazon.com/quick/latest/userguide/restrict-access-to-a-data-set-using-row-level-security.html
@@ Segurança por coluna|https://docs.aws.amazon.com/quick/latest/userguide/restrict-access-to-a-data-set-using-column-level-security.html
@@ Conexão de VPC|https://docs.aws.amazon.com/quick/latest/userguide/configuring-vpc-connections.html
## SQL que cai
| Técnica | Para quê |
| GROUP BY e HAVING | Agrupar e filtrar grupos |
| Window functions | Ranking, acumulado e média móvel |
| ROW_NUMBER | Manter a linha mais recente de cada chave |
| PIVOT | Linhas viram colunas |
| CTE (WITH) | Organizar consultas longas |
WHERE filtra **antes** de agrupar. HAVING filtra **depois**.
@@ PIVOT no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/r_FROM_clause-pivot-unpivot-examples.html
## Remover duplicatas
Numere com ROW_NUMBER() OVER (PARTITION BY id ORDER BY atualizado_em DESC) e fique com o número 1.
## Views
| Tipo | Guarda resultado? | Onde |
| Comum | Não | Athena e Redshift |
| Materializada | Sim, com refresh | Redshift |
| Materializada do Glue Data Catalog | Sim, em Iceberg, com atualização incremental | Criada com Spark no Glue ou EMR, lida no Athena |
@@ No Redshift|https://docs.aws.amazon.com/redshift/latest/dg/materialized-view-overview.html
@@ No Glue Data Catalog|https://docs.aws.amazon.com/glue/latest/dg/materialized-views.html
@@ Leitura no Athena|https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg-gdc-mv.html
## Limpeza e verificação
- **Athena**: contagens e verificação por SQL.
- **DataBrew**: perfil dos dados e limpeza visual.
- **SageMaker Data Wrangler**: preparação para ML, hoje dentro do SageMaker Canvas.
- **Lambda**: validação de arquivos pequenos na chegada.
- **Jupyter**: exploração em Python.
**Athena para Apache Spark** oferece notebooks com PySpark, sem gerenciar cluster.
@@ Data Wrangler|https://docs.aws.amazon.com/sagemaker/latest/dg/canvas-data-prep.html
@@ Athena para Spark|https://docs.aws.amazon.com/athena/latest/ug/notebooks-spark.html
## Provisionado ou serverless
| | Provisionado | Serverless |
| Melhor para | Carga constante e previsível | Carga variável ou esporádica |
| Operação | Você dimensiona | A AWS dimensiona |
| Custo | Paga pela capacidade | Paga pelo uso |
| Controle | Maior | Menor |
> Poucas consultas por semana sobre S3: Athena. Muitas consultas complexas o dia todo: Redshift.`,
  links: [['SPICE no QuickSight', 'https://docs.aws.amazon.com/quick/latest/userguide/spice.html'], ['Views materializadas no Redshift', 'https://docs.aws.amazon.com/redshift/latest/dg/materialized-view-overview.html']],
  cartoes: [
    ['O que é o SPICE?', 'Motor em memória do QuickSight que guarda dados importados.'],
    ['GROUP BY ou window function mantém todas as linhas?', 'A window function.'],
    ['WHERE ou HAVING filtra grupos já agregados?', 'HAVING.'],
    ['Como ficar só com o registro mais recente por chave?', 'ROW_NUMBER com PARTITION BY na chave e ordem decrescente de data.'],
    ['Como fazer cada gerente ver só sua região no QuickSight?', 'Row-level security.'],
    ['Notebooks PySpark sem cluster, dentro do Athena?', 'Amazon Athena for Apache Spark.']
  ],
  quiz: [
    ['Um painel do QuickSight, com dados atualizados uma vez ao dia, sobrecarrega o Redshift quando centenas de pessoas o abrem. O que fazer?', ['Importar os dados para o SPICE com atualização diária'], ['Usar direct query com mais filtros em cada visualização', 'Criar um painel para cada pessoa', 'Mover os dados para o Glacier'], 'O SPICE responde da memória e o Redshift é consultado só na atualização.'],
    ['Qual recurso de SQL calcula o total acumulado por dia sem reduzir o número de linhas?', ['Window function com SUM e OVER'], ['GROUP BY com HAVING', 'UNION ALL', 'SELECT DISTINCT'], 'A cláusula OVER calcula sobre um conjunto de linhas e mantém cada uma delas.'],
    ['Uma equipe faz cerca de dez consultas SQL por mês sobre Parquet no S3. Qual opção tem o melhor custo?', ['Amazon Athena'], ['Cluster Redshift provisionado sempre ligado', 'Cluster EMR permanente com Presto', 'RDS com réplicas de leitura'], 'Uso esporádico combina com cobrança por consulta, sem capacidade parada.']
  ]
});

M({
  id: '3.3', dom: 3, titulo: 'Manter e monitorar pipelines', conferido: '2026-12-25', horas: 6,
  hab: ['Extrair logs para auditoria', 'Logging e monitoramento', 'Alertas', 'Problemas de desempenho', 'CloudTrail', 'Manter pipelines Glue e EMR', 'CloudWatch Logs', 'Analisar logs com Athena, OpenSearch e Logs Insights'],
  aula: `## Duas perguntas diferentes
"O job está lento?" é pergunta para o **CloudWatch**. "Quem apagou a tabela?" é pergunta para o **CloudTrail**. Um acompanha o **funcionamento**, o outro acompanha **ações na conta**. Muitas questões só testam essa separação.
## Investigando um job lento
O job do Glue levava 20 minutos e agora leva 2 horas.
- Primeiro, as **métricas do job** e a **Spark UI**. Uma única tarefa demora muito mais que as outras? É **skew**.
- Todas demoram e há milhares de tarefas curtas? São **arquivos pequenos**.
- A memória do driver sobe até o limite? Alguém listou arquivos demais ou usou collect.
- Nada disso? Veja se o **volume** cresceu e se as partições estão sendo filtradas.
Repare no método: a evidência vem antes da mudança.
## Alarme que ninguém ignora
Um alarme bom exige ação. Crie um **metric filter** que conta "ERROR" nos logs, ligue a um **alarme** e envie ao **SNS**. Se o alarme toca todo dia sem motivo, ajuste o limite, ou a equipe vai parar de olhar.`,
  ex: { p: 'O arquivo diário não chegou, e nenhum erro foi registrado, porque nada rodou. Como detectar isso?', r: 'Monitore a ausência. Publique uma métrica quando o arquivo chega e crie um alarme que trate dados ausentes como problema (treat missing data as breaching). Outra opção é uma verificação agendada pelo EventBridge que confirma a existência do arquivo no S3.' },
  apostila: `## Quem responde o quê
| Pergunta | Serviço |
| Como está o desempenho? | CloudWatch Metrics |
| O que o aplicativo escreveu? | CloudWatch Logs |
| Quem chamou qual API? | CloudTrail |
| Como a configuração mudou? | AWS Config |
| Como ver tudo em painéis? | CloudWatch Dashboards ou Managed Grafana |
@@ CloudTrail|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html
@@ AWS Config|https://docs.aws.amazon.com/config/latest/developerguide/WhatIsConfig.html
@@ Managed Grafana|https://docs.aws.amazon.com/grafana/latest/userguide/what-is-Amazon-Managed-Service-Grafana.html
## CloudWatch
- **Metric filter** transforma texto do log em métrica.
- **Alarme** aciona SNS, Auto Scaling ou Lambda.
- **Logs Insights** consulta logs com linguagem própria, SQL ou PPL.
- Metric filters e subscription filters só funcionam em grupos de log da classe Standard.
- **Subscription filter** envia logs em tempo real para Kinesis, Firehose, Lambda ou OpenSearch.
- Defina a **retenção**: o padrão é guardar para sempre.
@@ Metric filters|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/MonitoringLogData.html
@@ Ações de alarme|https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/alarm-actions.html
@@ Dados ausentes|https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/alarms-and-missing-data.html
@@ Logs Insights|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/AnalyzingLogData.html
@@ Subscription filters|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/SubscriptionFilters.html
@@ Retenção|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/Working-with-log-groups-and-streams.html
## Onde analisar logs
| Situação | Ferramenta |
| Investigação rápida no CloudWatch | Logs Insights |
| Logs no S3, SQL esporádico | Athena |
| Busca textual e painéis quase em tempo real | OpenSearch Service |
| Volume enorme com processamento próprio | EMR |
## Redshift
- **EXPLAIN** mostra o plano. **DS_BCAST_INNER** ou **DS_DIST_BOTH** indicam muita movimentação de dados.
- **SYS_QUERY_HISTORY** mostra o histórico.
- **ANALYZE** atualiza estatísticas. **VACUUM** reordena e recupera espaço.
- O **audit logging** registra conexões e consultas, e envia ao S3 ou ao CloudWatch. Não vem ativado. No Serverless, vai só para o CloudWatch.
- O Redshift também roda ANALYZE e VACUUM DELETE sozinho em segundo plano.
@@ Plano de consulta|https://docs.aws.amazon.com/redshift/latest/dg/c_data_redistribution.html
@@ SYS_QUERY_HISTORY|https://docs.aws.amazon.com/redshift/latest/dg/SYS_QUERY_HISTORY.html
@@ ANALYZE|https://docs.aws.amazon.com/redshift/latest/dg/t_Analyzing_tables.html
@@ Audit logging|https://docs.aws.amazon.com/redshift/latest/mgmt/db-auditing.html
## Glue
| Sintoma | Causa provável | Ação |
| Memória do driver no limite | Muitos arquivos pequenos | groupFiles (automático acima de 50 mil arquivos), compactar |
| Uma tarefa muito longa | Skew | Salting, AQE |
| Memória do executor no limite | Partições grandes | Mais partições ou worker maior |
| Reprocessa tudo | Bookmark desligado ou sem job.commit | Ativar e confirmar |
@@ Falta de memória|https://docs.aws.amazon.com/glue/latest/dg/monitor-profile-debug-oom-abnormalities.html
@@ Tarefas lentas e skew|https://docs.aws.amazon.com/glue/latest/dg/monitor-profile-debug-straggler.html
@@ groupFiles|https://docs.aws.amazon.com/glue/latest/dg/grouping-input-files.html
## EMR
Envie os logs ao S3, porque o cluster pode terminar. Use a Spark UI e as métricas do CloudWatch, como YARNMemoryAvailablePercentage.
@@ Logs do EMR|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-plan-debugging.html
@@ Métricas do EMR|https://docs.aws.amazon.com/emr/latest/ManagementGuide/UsingEMR_ViewingMetrics.html
## Kinesis
| Métrica | Significa |
| IteratorAgeMilliseconds | Consumidor atrasado |
| WriteProvisionedThroughputExceeded | Falta capacidade ou há hot shard |
| ReadProvisionedThroughputExceeded | Leitores disputando vazão |
> CloudWatch cuida de saúde e desempenho. CloudTrail cuida de autoria. Config cuida de configuração.
@@ Métricas do Kinesis|https://docs.aws.amazon.com/streams/latest/dev/monitoring-with-cloudwatch.html`,
  links: [['CloudWatch Logs Insights', 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/AnalyzingLogData.html'], ['Monitorar jobs do Glue', 'https://docs.aws.amazon.com/glue/latest/dg/monitor-glue.html']],
  cartoes: [
    ['Quem apagou o bucket? Qual serviço responde?', 'AWS CloudTrail.'],
    ['Como gerar uma métrica a partir de texto do log?', 'Com um metric filter no CloudWatch Logs.'],
    ['Como enviar logs em tempo real para outro serviço?', 'Com um subscription filter.'],
    ['O que faz o ANALYZE no Redshift?', 'Atualiza as estatísticas usadas pelo planejador.'],
    ['Uma tarefa do Spark demora muito mais que as outras. O que é?', 'Data skew.'],
    ['Retenção padrão do CloudWatch Logs?', 'Sem expiração. Defina um prazo para controlar o custo.'],
    ['Memória do driver do Glue no limite: causa comum?', 'Excesso de arquivos pequenos para listar.']
  ],
  quiz: [
    ['Uma tabela do Glue Data Catalog foi excluída. Como descobrir qual identidade fez isso?', ['Consultar os eventos no AWS CloudTrail'], ['Ver as métricas do CloudWatch', 'Rodar um novo crawler', 'Consultar o AWS Budgets'], 'O CloudTrail registra a chamada de API, a identidade e o horário.'],
    ['Como receber um alerta quando a palavra "ERROR" aparecer mais de 10 vezes em 5 minutos nos logs?', ['Metric filter com alarme do CloudWatch e SNS'], ['Lifecycle do S3 com SQS', 'Crawler agendado com DataBrew', 'Trilha do CloudTrail com regra do AWS Config'], 'O filtro conta as ocorrências, o alarme compara com o limite e o SNS avisa.'],
    ['O EXPLAIN de uma consulta no Redshift mostra DS_BCAST_INNER em uma tabela grande. O que isso indica?', ['Dados sendo copiados entre os nós, sugerindo rever a distribuição'], ['Uso correto da sort key, com blocos descartados antes da leitura', 'Falta de permissão na tabela', 'Consulta respondida pelo cache'], 'O broadcast de uma tabela grande custa caro. Uma distribution key na coluna do join pode evitá-lo.']
  ]
});

M({
  id: '3.4', dom: 3, titulo: 'Garantir a qualidade dos dados', conferido: '2026-12-25', horas: 4,
  hab: ['Checagens durante o processamento', 'Regras de qualidade no DataBrew', 'Investigar consistência', 'Técnicas de amostragem', 'Tratar data skew'],
  aula: `## O painel errado é pior que o painel fora do ar
Quando o painel cai, todos percebem. Quando ele mostra um número errado, alguém decide com base nele. Qualidade é impedir que o dado ruim chegue em silêncio.
## Uma portaria no pipeline
Antes de gravar na área confiável, o job confere: o id está preenchido? É único? O valor é positivo? O arquivo tem mais ou menos o volume de sempre?
No Glue, essas regras são escritas em **DQDL**:
    Rules = [ IsComplete "order_id",
              IsUnique "order_id",
              ColumnValues "valor" > 0 ]
Se falhar, há duas saídas. Pare o pipeline quando o erro compromete tudo. Ou separe as linhas ruins em uma área de **quarentena** e siga com as boas.
## O garçom sobrecarregado
Dez garçons, e uma mesa com 80 clientes. Nove descansam e um corre. Isso é **data skew**: uma chave concentra os dados. Contratar mais garçons não ajuda. Dividir a mesa ajuda, e é isso que o **salting** faz, ao acrescentar um sufixo à chave.`,
  ex: { p: 'Você quer estimar a qualidade de uma base com 95% de vendas on-line e 5% em loja. Uma amostra aleatória de 100 linhas basta?', r: 'Provavelmente não: a amostra pode trazer poucas vendas em loja. Use amostragem estratificada, que sorteia dentro de cada grupo e garante representação dos dois canais.' },
  apostila: `## Dimensões de qualidade
| Dimensão | Pergunta |
| Completude | Há campos vazios? |
| Unicidade | Há duplicatas? |
| Validade | O valor segue o formato? |
| Consistência | Os sistemas concordam? |
| Acurácia | O valor corresponde à realidade? |
| Atualidade | O dado chegou no prazo? |
## Ferramentas
| Ferramenta | Uso |
| Glue Data Quality | Regras em DQDL no catálogo ou no job, com recomendação automática |
| Glue DataBrew | Perfil dos dados e regras de forma visual |
| Deequ | Biblioteca aberta para Spark, base do Glue Data Quality |
| Lambda ou Athena | Checagens simples sob medida |
## Glue Data Quality
- Regras comuns: IsComplete, IsUnique, ColumnValues, RowCount, Completeness.
- Recomenda regras a partir dos dados.
- Resultados vão ao CloudWatch e ao EventBridge, para alertar.
- No job, o padrão é **continuar** mesmo com regras reprovadas. Você pode fazê-lo falhar antes ou depois de gravar, ou marcar as linhas com problema.
- Também detecta anomalias com ML.
@@ Visão geral|https://docs.aws.amazon.com/glue/latest/dg/glue-data-quality.html
@@ Regras DQDL|https://docs.aws.amazon.com/glue/latest/dg/dqdl.html
@@ No job do Glue|https://docs.aws.amazon.com/glue/latest/dg/tutorial-data-quality.html
@@ Alertas|https://docs.aws.amazon.com/glue/latest/dg/data-quality-alerts.html
## DataBrew
- **Profile job** traz estatísticas, valores ausentes, distribuição e valores atípicos.
- **Ruleset** define regras, verificadas no profile job.
@@ Profile jobs|https://docs.aws.amazon.com/databrew/latest/dg/jobs.profile.html
@@ Estatísticas do perfil|https://docs.aws.amazon.com/databrew/latest/dg/profile.configuration.html
@@ Rulesets|https://docs.aws.amazon.com/databrew/latest/dg/profile.data-quality-rules.html
## Consistência
Compare contagens e somas entre origem e destino. O **DMS data validation** compara linhas após a migração.
@@ Validação do DMS|https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Validating.html
## Amostragem
| Técnica | Como funciona |
| Aleatória simples | Todos têm a mesma chance |
| Estratificada | Sorteia dentro de cada grupo |
| Sistemática | Um a cada N registros |
| Por conglomerado | Sorteia grupos inteiros |
## Data skew
| Onde | Solução |
| Spark | Salting, broadcast join, Adaptive Query Execution |
| Redshift | Outra DISTKEY, ou EVEN. Ver skew_rows em SVV_TABLE_INFO |
| Kinesis | Partition key de maior cardinalidade |
| DynamoDB | Write sharding |
> Aumentar o cluster não corrige skew, porque uma única tarefa continua com a maior parte dos dados.
@@ SVV_TABLE_INFO|https://docs.aws.amazon.com/redshift/latest/dg/r_SVV_TABLE_INFO.html`,
  links: [['Glue Data Quality', 'https://docs.aws.amazon.com/glue/latest/dg/glue-data-quality.html'], ['Regras no DataBrew', 'https://docs.aws.amazon.com/databrew/latest/dg/profile.data-quality-rules.html']],
  cartoes: [
    ['Linguagem de regras do Glue Data Quality?', 'DQDL (Data Quality Definition Language).'],
    ['Regra DQDL que verifica campo sem vazios?', 'IsComplete.'],
    ['O que faz um profile job do DataBrew?', 'Gera estatísticas, valores ausentes, distribuição e atípicos.'],
    ['Amostragem que garante grupos pequenos representados?', 'Estratificada.'],
    ['O que é salting?', 'Acrescentar um sufixo à chave para espalhar dados concentrados.'],
    ['Onde ver skew de tabelas no Redshift?', 'Coluna skew_rows em SVV_TABLE_INFO.']
  ],
  quiz: [
    ['Um job do Glue deve verificar se order_id não é nulo nem repetido antes de gravar, com pouco código. O que usar?', ['AWS Glue Data Quality com regras DQDL'], ['Amazon Macie com um job de descoberta', 'AWS Config com regras gerenciadas', 'CloudTrail com eventos de dados'], 'IsComplete e IsUnique atendem ao pedido dentro do próprio job.'],
    ['Um job Spark tem 199 tarefas rápidas e uma que leva uma hora, em um join por country. O que ajuda mais?', ['Aplicar salting na chave concentrada'], ['Dobrar o número de workers e manter a chave', 'Aumentar a retenção dos logs', 'Converter a saída para CSV'], 'O problema é skew. Mais workers não dividem a chave que concentra os dados.'],
    ['Como saber rapidamente a porcentagem de nulos e os valores atípicos de cada coluna, sem código?', ['Executar um profile job no DataBrew'], ['Executar VACUUM no Redshift', 'Criar uma partition projection', 'Ativar o S3 Versioning'], 'O perfil do DataBrew calcula essas estatísticas por coluna.']
  ]
});
