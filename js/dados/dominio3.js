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
    ['O que é zero-ETL?', 'Replicação gerenciada de uma fonte para o Redshift sem pipeline próprio.'],
    ['Sensores do Airflow ocupam todos os workers. O que fazer?', 'Usar mode="reschedule" ou operadores deferrable.'],
    ['O job do Glue aparece como concluído em 2 segundos no Step Functions. O que falta?', 'O .sync na integração, para esperar o fim do job.'],
    ['list_objects_v2 devolveu só 1.000 objetos. Por quê?', 'É o máximo por página. Use um paginator.'],
    ['Como a Lambda executa SQL no Redshift sem manter conexão?', 'Com a Redshift Data API, que é assíncrona.'],
    ['Qual é o timeout padrão de um job do Glue 5.0 ou mais novo?', '480 minutos. Até a versão 4.0, 2.880 minutos.'],
    ['Latency e IntegrationLatency altas na API: onde está o problema?', 'No backend, atrás do API Gateway.'],
    ['Quantas partições um CTAS do Athena grava?', 'Até 100. Para mais, complete com INSERT INTO.'],
    ['O que causa um laço infinito entre S3 e Lambda?', 'Gravar a saída no mesmo local que dispara a função.'],
    ['Um parceiro atrasa o arquivo às vezes. Agenda ou evento?', 'Evento na chegada, mais uma agenda que confere e avisa se faltou.']
  ],
  quiz: [
    ['Uma analista sem experiência em programação precisa limpar datas e nomes e repetir o processo toda semana. O que indicar?', ['AWS Glue DataBrew com uma receita agendada'], ['Um job PySpark agendado em um cluster EMR', 'Uma aplicação Flink', 'Funções Lambda em Java'], 'O DataBrew é visual, guarda as etapas em uma receita e permite agendar.'],
    ['Como converter uma tabela CSV do Athena para Parquet particionado usando apenas SQL?', ['Usar CREATE TABLE AS SELECT (CTAS)'], ['Usar MSCK REPAIR TABLE', 'Criar uma view comum', 'Alterar o workgroup'], 'O CTAS grava os resultados em novo formato e com partições. View não grava dados.'],
    ['Um DAG enviado ao bucket do MWAA não aparece na interface. Qual é o primeiro passo adequado?', ['Verificar os logs de processamento de DAGs no CloudWatch'], ['Excluir o ambiente e recriá-lo com uma classe maior', 'Aumentar a retenção do bucket', 'Migrar o fluxo para o Glue'], 'Erros de importação e de dependência aparecem nesses logs.'],
    ['Trinta analistas abrem um relatório que executa a mesma consulta no Athena, no mesmo workgroup. Os dados no S3 mudam só uma vez por dia, mas cada abertura lê 400 GB. Como reduzir o custo com a MENOR mudança?', ['Ativar a reutilização de resultados de consultas'], ['Definir um limite de 100 GB por consulta no workgroup', 'Copiar os dados para um cluster Redshift provisionado', 'Criar um workgroup separado para cada analista'], 'Com a reutilização, o Athena devolve o resultado guardado de uma consulta igual do mesmo workgroup, dentro da idade máxima definida, sem ler os dados de novo. Um limite de 100 GB cancelaria o relatório. Um cluster provisionado traz custo fixo e carga de dados. Workgroups separados impediriam o reaproveitamento entre os analistas.'],
    ['Uma equipe usa CTAS no Athena para converter dois anos de dados em Parquet, com uma partição por dia. A consulta falha com HIVE_TOO_MANY_OPEN_PARTITIONS. Como concluir a conversão usando só o Athena?', ['Usar CTAS para até 100 partições e INSERT INTO para as demais'], ['Aumentar o limite de dados lidos no workgroup', 'Executar MSCK REPAIR TABLE antes do CTAS', 'Trocar a saída de Parquet para CSV e manter as mesmas partições'], 'Cada CTAS ou INSERT INTO grava no máximo 100 partições, então a conversão é feita em blocos. O limite de dados lidos é outro controle e não muda o de partições. O MSCK REPAIR TABLE registra partições que já existem, sem gravar dados. Em CSV, o limite de partições é o mesmo.'],
    ['Uma DAG nova no Amazon MWAA falha ao importar uma biblioteca Python que não vem com o Airflow. A biblioteca é pública e será usada por várias DAGs. Qual é a forma recomendada de instalá-la?', ['Incluí-la no requirements.txt do ambiente, no S3'], ['Conectar-se por SSH aos workers e usar pip install', 'Colar o código da biblioteca no início de cada DAG', 'Aumentar o número máximo de workers do ambiente'], 'O MWAA instala as dependências Python listadas no requirements.txt, guardado no bucket do ambiente. O serviço é gerenciado e não dá acesso por SSH aos workers. Colar o código em cada DAG dificulta atualizações e quebra com dependências maiores. Mais workers executam mais tarefas, todas com o mesmo erro de importação.'],
    ['Uma analista precisa executar toda noite uma única instrução SQL que atualiza uma tabela resumo no Redshift. A equipe não tem orquestrador e não quer escrever código além do SQL. Qual é a opção MAIS simples?', ['Agendar a consulta no Redshift query editor v2'], ['Criar um ambiente do Amazon MWAA com uma DAG', 'Criar um job Spark no AWS Glue com um trigger', 'Manter uma instância EC2 com psql e cron'], 'O query editor v2 agenda instruções SQL sem outro código. O MWAA atende fluxos com muitas tarefas e dependências, e o ambiente tem custo mesmo parado. O job do Glue exigiria código e configuração de conexão. Uma instância EC2 é mais um servidor para manter.'],
    ['Um site interno recebe o nome de uma cidade digitado pelo usuário e o concatena em uma consulta do Athena, por meio do SDK. A revisão de segurança apontou risco de SQL injection. Qual mudança corrige o problema?', ['Enviar o valor como parâmetro de execução da consulta'], ['Colocar o valor entre aspas simples antes de concatenar', 'Ativar a criptografia dos resultados no workgroup', 'Trocar a consulta por uma view com o mesmo texto'], 'Com parâmetros de execução, a consulta usa pontos de interrogação e o valor é tratado como dado, não como parte do SQL. Só colocar aspas não basta, porque o usuário pode digitar uma aspa e sair do texto. A criptografia protege os resultados guardados. Uma view não recebe o valor digitado, e a concatenação continuaria.'],
    ['Um script em Python usa list_objects_v2 para listar um prefixo do S3 com 25.000 arquivos e processar cada um. O script termina sem erro, mas só 1.000 arquivos são processados. Qual é a correção?', ['Usar um paginator para percorrer todas as páginas'], ['Aumentar o parâmetro MaxKeys para 25.000', 'Repetir a mesma chamada 25 vezes seguidas', 'Aumentar o timeout do cliente do SDK'], 'Cada resposta traz até 1.000 objetos. O paginator usa o token de continuação para buscar as páginas seguintes. O MaxKeys só pode diminuir esse número, nunca passar de 1.000. Repetir a chamada sem o token devolve sempre a primeira página. O timeout não influi, pois a chamada termina normalmente.'],
    ['Uma tabela do Redshift precisa ser exportada para o data lake no S3. As consultas no Athena vão ler poucas colunas e filtrar por mês. Quais DUAS opções do comando UNLOAD tornam essas consultas mais baratas?', ['FORMAT AS PARQUET', 'PARTITION BY com a coluna de mês'], ['HEADER com os nomes das colunas', 'PARALLEL OFF para gerar um só arquivo', 'ADDQUOTES em todos os campos'], 'O Parquet permite ler só as colunas usadas, e o PARTITION BY cria pastas por mês, que o Athena pode ignorar quando ficam fora do filtro. O HEADER acrescenta uma linha de títulos em arquivos de texto. O PARALLEL OFF grava em série e deixa a exportação mais lenta. O ADDQUOTES põe aspas no texto e aumenta o arquivo.']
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
    ['Notebooks PySpark sem cluster, dentro do Athena?', 'Amazon Athena for Apache Spark.'],
    ['Usuário fora do dataset de regras de RLS do QuickSight vê o quê?', 'Nada.'],
    ['Muitos usuários abrem o mesmo painel sobre o Athena. Como reduzir custo?', 'Importar para o SPICE, com atualização incremental.'],
    ['Filtrar a tabela da direita no WHERE de um LEFT JOIN causa o quê?', 'Vira um INNER JOIN. Ponha a condição no ON.'],
    ['NOT IN com um NULL na lista devolve o quê?', 'Nenhuma linha. Prefira NOT EXISTS.'],
    ['Que tipo de view o Redshift exige sobre tabela externa?', 'Late binding, com WITH NO SCHEMA BINDING.'],
    ['AVG conta os nulos?', 'Não, ignora. Trocar nulo por zero muda a média.'],
    ['No Spark, quando os dados são lidos de fato?', 'Só em uma ação, como show, count ou write.'],
    ['Média móvel com ROWS e um dia faltando: qual é o problema?', 'ROWS conta linhas, não dias. Complete o calendário antes.'],
    ['ROLLUP (ano, mes) devolve o quê?', 'O mês, o subtotal por ano e o total geral.']
  ],
  quiz: [
    ['Um painel do QuickSight, com dados atualizados uma vez ao dia, sobrecarrega o Redshift quando centenas de pessoas o abrem. O que fazer?', ['Importar os dados para o SPICE com atualização diária'], ['Usar direct query com mais filtros em cada visualização', 'Criar um painel para cada pessoa', 'Mover os dados para o Glacier'], 'O SPICE responde da memória e o Redshift é consultado só na atualização.'],
    ['Qual recurso de SQL calcula o total acumulado por dia sem reduzir o número de linhas?', ['Window function com SUM e OVER'], ['GROUP BY com HAVING', 'UNION ALL', 'SELECT DISTINCT'], 'A cláusula OVER calcula sobre um conjunto de linhas e mantém cada uma delas.'],
    ['Uma equipe faz cerca de dez consultas SQL por mês sobre Parquet no S3. Qual opção tem o melhor custo?', ['Amazon Athena'], ['Cluster Redshift provisionado sempre ligado', 'Cluster EMR permanente com Presto', 'RDS com réplicas de leitura'], 'Uso esporádico combina com cobrança por consulta, sem capacidade parada.'],
    ['Um conjunto de dados do QuickSight em SPICE tem 500 milhões de linhas vindas do Redshift. A atualização completa leva horas, embora só os pedidos dos últimos 3 dias mudem. Como atualizar o painel com mais frequência?', ['Configurar a atualização incremental com janela de 3 dias'], ['Agendar a atualização completa para cada hora', 'Dividir o painel em um conjunto de dados por visual', 'Exportar a tabela inteira para CSV antes de importar'], 'A atualização incremental consulta e substitui só os dados dentro da janela escolhida, com base em uma coluna de data. A completa leva horas e não caberia em um intervalo de uma hora. Dividir por visual multiplica as importações dos mesmos dados. O CSV acrescenta uma etapa e ainda carrega tudo.'],
    ['Uma tabela no Redshift tem uma linha por loja e mês, com o valor vendido. O diretor quer um relatório com uma linha por loja e uma coluna para cada mês. Qual recurso do SQL faz essa transformação?', ['PIVOT com SUM do valor vendido'], ['UNPIVOT com SUM do valor vendido', 'UNION ALL com uma consulta por mês', 'ROW_NUMBER com partição por mês'], 'O PIVOT transforma valores de linhas, como os meses, em colunas, aplicando uma agregação. O UNPIVOT faz o contrário: leva colunas para linhas. O UNION ALL empilha linhas e não cria colunas. O ROW_NUMBER só numera as linhas de cada grupo.'],
    ['Uma tabela tem exatamente uma linha por dia, sem datas faltando. Um analista precisa mostrar, em cada dia, a média das vendas daquele dia e dos 6 anteriores. Qual expressão calcula isso?', ['AVG(vendas) OVER (ORDER BY dia ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)'], ['AVG(vendas) OVER (PARTITION BY dia ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)', 'AVG(vendas) OVER (ORDER BY dia ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)', 'AVG(vendas) OVER (ORDER BY dia ROWS BETWEEN 7 PRECEDING AND 1 PRECEDING)'], 'A janela vai de 6 linhas antes até a atual, o que soma 7 dias. Com PARTITION BY dia, cada grupo tem uma só linha e a média seria a própria venda. UNBOUNDED PRECEDING calcula a média desde o começo da tabela. De 7 a 1 PRECEDING são 7 dias, mas sem o dia atual.'],
    ['Uma equipe quer criar no Redshift uma view que una uma tabela local com uma tabela externa do Spectrum. O comando CREATE VIEW falha. O que deve ser acrescentado?', ['WITH NO SCHEMA BINDING no fim do comando'], ['DISTSTYLE ALL na definição da view', 'AUTO REFRESH YES depois do nome da view', 'ENCODE ZSTD nas colunas da tabela externa'], 'Views com tabelas externas precisam ser do tipo late-binding, que só verifica os objetos quando é consultada. A distribuição se define em tabelas e views materializadas, porque uma view comum não guarda dados. O AUTO REFRESH também é de views materializadas. O ENCODE define a compressão das colunas de tabelas locais.'],
    ['Um relatório soma o valor dos pedidos depois de um join com a tabela de pagamentos. O total fica maior que o real, porque alguns pedidos foram pagos em várias parcelas. Qual é a melhor correção?', ['Agregar os pagamentos por pedido antes do join'], ['Trocar o INNER JOIN por um LEFT JOIN', 'Usar SUM(DISTINCT valor) no resultado do join', 'Aplicar LIMIT no resultado do join'], 'Cada parcela repete a linha do pedido, e o valor é somado várias vezes. Com os pagamentos já agregados, há no máximo uma linha por pedido. O LEFT JOIN mantém a repetição e ainda inclui pedidos sem pagamento. O SUM(DISTINCT) erra quando dois pedidos têm o mesmo valor. O LIMIT corta linhas ao acaso.'],
    ['Um data warehouse no Redshift recebe consultas pesadas 24 horas por dia, com uso estável e previsível pelos próximos 3 anos. A empresa quer o menor custo de computação. Qual opção é a MAIS indicada?', ['Cluster provisionado com nós reservados'], ['Redshift Serverless com capacidade base alta', 'Cluster provisionado sob demanda, sem reserva', 'Um cluster novo, criado e apagado a cada consulta'], 'Para uso constante e previsível, o compromisso dos nós reservados dá desconto sobre o preço sob demanda. O Serverless compensa quando há períodos sem uso, o que não acontece aqui. Sob demanda sem reserva paga o preço cheio. Criar e apagar clusters soma tempo de espera a cada consulta em uma carga que nunca para.'],
    ['Uma tabela CSV no Athena tem uma coluna de texto com valores como 10.5, vazio e N/D. A consulta que converte a coluna para número falha. O relatório deve seguir, usando zero no lugar dos valores inválidos. Quais DUAS funções, juntas, resolvem?', ['TRY_CAST para converter sem interromper a consulta', 'COALESCE para trocar os nulos por zero'], ['CAST para converter todos os valores', 'COUNT para contar os valores inválidos', 'CONCAT para juntar zero ao valor'], 'O TRY_CAST devolve nulo quando a conversão falha, e o COALESCE troca esse nulo por zero. O CAST é o que causa a falha, pois interrompe a consulta no primeiro valor inválido. O COUNT só conta. O CONCAT junta textos e não corrige o que não é número.']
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
    ['Memória do driver do Glue no limite: causa comum?', 'Excesso de arquivos pequenos para listar.'],
    ['Quem leu um objeto do S3? O que precisa estar ligado?', 'Eventos de dados do CloudTrail. Eles não vêm ativados.'],
    ['Qual parâmetro grava as consultas no audit log do Redshift?', 'enable_user_activity_logging.'],
    ['Alarme para um job que nem começou: como tratar dados ausentes?', 'Como breaching.'],
    ['O CloudTrail Lake aceita novos clientes?', 'Não, desde 31/05/2026. Use trilha no S3 com Athena.'],
    ['DS_BCAST_INNER em uma tabela que cresceu: primeira ação?', 'Rodar ANALYZE e rever a DISTKEY.'],
    ['Metric filter ou subscription filter para enviar os registros?', 'Subscription filter. O metric filter só gera um número.'],
    ['Overwrite no Spark apagou todas as partições. O que faltou?', 'partitionOverwriteMode em dynamic.'],
    ['Por que olhar o p95, e não só a média?', 'A média esconde poucos casos muito lentos.']
  ],
  quiz: [
    ['Uma tabela do Glue Data Catalog foi excluída. Como descobrir qual identidade fez isso?', ['Consultar os eventos no AWS CloudTrail'], ['Ver as métricas do CloudWatch', 'Rodar um novo crawler', 'Consultar o AWS Budgets'], 'O CloudTrail registra a chamada de API, a identidade e o horário.'],
    ['Como receber um alerta quando a palavra "ERROR" aparecer mais de 10 vezes em 5 minutos nos logs?', ['Metric filter com alarme do CloudWatch e SNS'], ['Lifecycle do S3 com SQS', 'Crawler agendado com DataBrew', 'Trilha do CloudTrail com regra do AWS Config'], 'O filtro conta as ocorrências, o alarme compara com o limite e o SNS avisa.'],
    ['O EXPLAIN de uma consulta no Redshift mostra DS_BCAST_INNER em uma tabela grande. O que isso indica?', ['Dados sendo copiados entre os nós, sugerindo rever a distribuição'], ['Uso correto da sort key, com blocos descartados antes da leitura', 'Falta de permissão na tabela', 'Consulta respondida pelo cache'], 'O broadcast de uma tabela grande custa caro. Uma distribution key na coluna do join pode evitá-lo.'],
    ['Clientes relatam erros intermitentes em um pipeline com 12 funções Lambda. Um engenheiro precisa procurar agora, nos logs de todas elas, as mensagens com um ID de pedido e contar os erros por função. Qual é a forma MAIS rápida?', ['Consultar os grupos de logs com o CloudWatch Logs Insights'], ['Exportar os logs para o S3 e criar tabelas no Athena', 'Criar um metric filter para o ID em cada grupo de logs', 'Procurar o ID no histórico de eventos do CloudTrail'], 'O Logs Insights consulta vários grupos de logs de uma vez, com filtros e agregações, sem preparar nada. Exportar e criar tabelas funciona, mas demora mais. Um metric filter só conta eventos que chegam depois da sua criação. O CloudTrail registra chamadas de API, não as mensagens escritas pelas funções.'],
    ['O volume de registros ingeridos varia muito: é alto em dias úteis, baixo à noite e nos fins de semana. Um alarme com valor fixo dispara sem necessidade ou deixa passar quedas reais. Como melhorar o alarme com POUCO esforço?', ['Usar a detecção de anomalias do CloudWatch na métrica'], ['Aumentar o valor fixo até que o alarme pare de disparar', 'Desligar o alarme à noite e nos fins de semana', 'Criar um painel e pedir que alguém o acompanhe'], 'A detecção de anomalias aprende o padrão da métrica, inclusive por hora e dia da semana, e compara com a faixa esperada. Ajustar o valor fixo troca alarmes falsos por falhas não percebidas, ou o contrário. Desligar o alarme deixa períodos sem proteção. Um painel depende de alguém olhar o tempo todo.'],
    ['No Redshift provisionado, consultas mal escritas de alguns usuários rodam por horas e prejudicam os demais. A empresa quer cancelar automaticamente, na fila desses usuários, consultas que passem de 30 minutos. O que configurar?', ['Uma query monitoring rule com ação abort no WLM'], ['Um alarme do CloudWatch no uso de CPU do cluster', 'Uma execução diária de VACUUM e ANALYZE', 'Uma sort key nova em cada tabela consultada'], 'As regras de monitoramento do WLM avaliam métricas, como o tempo de execução, e podem registrar, mudar de fila ou cancelar a consulta. Um alarme avisa sobre o cluster, sem cancelar nada. VACUUM e ANALYZE melhoram a organização e as estatísticas, sem limitar o tempo. Uma sort key pode ajudar algumas consultas, mas não impede as mal escritas.'],
    ['Uma equipe trocou um fluxo do Step Functions de Standard para Express. Agora, quando uma execução falha, não há histórico para investigar. Como recuperar essa visibilidade e manter o tipo Express?', ['Ativar o registro de logs do fluxo no CloudWatch Logs'], ['Consultar os eventos de gerenciamento no CloudTrail', 'Aumentar o tempo máximo de execução do fluxo', 'Adicionar um estado Wait depois de cada tarefa'], 'Fluxos Express não guardam o histórico no Step Functions, então é preciso enviar os logs ao CloudWatch, escolhendo o nível de detalhe. O CloudTrail mostra quem chamou a API, sem o passo a passo de cada execução. O limite de 5 minutos do Express não pode ser aumentado e nada tem a ver com histórico. O Wait só atrasa o fluxo.'],
    ['Um job Spark do AWS Glue ficou três vezes mais lento desde a semana passada. O engenheiro quer ver a linha do tempo de cada stage, o plano de execução e como as tarefas se distribuem entre os executores. O que usar?', ['A interface do Spark (Spark UI) do job no Glue'], ['Os eventos de dados do S3 no CloudTrail', 'O histórico de versões da tabela no Data Catalog', 'O relatório de custos do AWS Cost Explorer'], 'A Spark UI mostra stages, tarefas, o DAG e os planos físico e lógico, o que permite achar shuffle excessivo ou skew. Os eventos do CloudTrail registram acessos a objetos. O Data Catalog guarda versões do schema. O Cost Explorer mostra que o custo subiu, sem dizer em qual etapa.'],
    ['Um cluster transitório do Amazon EMR é criado toda noite por um script e encerrado ao fim dos steps. Quando um step falha, o cluster já não existe de manhã e os logs não são encontrados. O que mudar?', ['Definir um local no S3 para os logs ao criar o cluster'], ['Aumentar o tamanho do disco dos nós core', 'Entrar por SSH no nó primary na manhã seguinte', 'Trocar os nós core por instâncias Spot de um tipo maior'], 'Com um local no S3 configurado, o EMR arquiva os logs, que continuam disponíveis depois do encerramento. Um disco maior também some com o nó. Não há como entrar por SSH em um cluster que já foi encerrado. Instâncias Spot reduzem custo e podem ser interrompidas, o que só traria mais falhas.'],
    ['Uma Lambda consome uma fila SQS. A equipe suspeita de que a função não acompanha o ritmo de chegada por falta de concorrência. Quais DUAS métricas do CloudWatch ajudam a confirmar isso?', ['ApproximateAgeOfOldestMessage da fila', 'Throttles da função'], ['BucketSizeBytes do bucket de saída', 'SentMessageSize da fila', 'DeadLetterErrors da função'], 'A idade da mensagem mais antiga cresce quando a fila acumula atraso, e Throttles mostra chamadas recusadas por falta de concorrência. O tamanho do bucket e o tamanho das mensagens não indicam atraso. DeadLetterErrors conta falhas ao enviar eventos para uma dead-letter queue.']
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
    ['Onde ver skew de tabelas no Redshift?', 'Coluna skew_rows em SVV_TABLE_INFO.'],
    ['Qual regra pega uma origem que chegou vazia?', 'RowCount. Regras por linha passam em um conjunto vazio.'],
    ['Como criar um limite que acompanha o histórico no DQDL?', 'Com regra dinâmica, como RowCount > avg(last(7)) * 0.7.'],
    ['A diferença entre sistemas aparece só perto da meia-noite. Qual é a causa?', 'Fuso horário.'],
    ['Contagens iguais garantem dados iguais?', 'Não. Compare também somas, checksums e ids nos dois sentidos.'],
    ['Quantas linhas um projeto do DataBrew mostra por padrão?', '500, até o máximo de 5.000.'],
    ['TABLESAMPLE BERNOULLI reduz o custo no Athena?', 'Não, ele lê tudo. O SYSTEM lê menos.'],
    ['Para reduzir o erro da amostra à metade, quanto aumentar?', '4 vezes.'],
    ['Join lento com muitos nulos na chave. O que fazer?', 'Tratar os nulos à parte: eles caem na mesma partição e nunca casam.'],
    ['No join com salting, o que acontece com a tabela pequena?', 'É repetida uma vez para cada valor do sal.']
  ],
  quiz: [
    ['Um job do Glue deve verificar se order_id não é nulo nem repetido antes de gravar, com pouco código. O que usar?', ['AWS Glue Data Quality com regras DQDL'], ['Amazon Macie com um job de descoberta', 'AWS Config com regras gerenciadas', 'CloudTrail com eventos de dados'], 'IsComplete e IsUnique atendem ao pedido dentro do próprio job.'],
    ['Um job Spark tem 199 tarefas rápidas e uma que leva uma hora, em um join por country. O que ajuda mais?', ['Aplicar salting na chave concentrada'], ['Dobrar o número de workers e manter a chave', 'Aumentar a retenção dos logs', 'Converter a saída para CSV'], 'O problema é skew. Mais workers não dividem a chave que concentra os dados.'],
    ['Como saber rapidamente a porcentagem de nulos e os valores atípicos de cada coluna, sem código?', ['Executar um profile job no DataBrew'], ['Executar VACUUM no Redshift', 'Criar uma partition projection', 'Ativar o S3 Versioning'], 'O perfil do DataBrew calcula essas estatísticas por coluna.'],
    ['Um painel mostrou números corretos, porém de três dias atrás, porque a origem parou de enviar dados e o job continuou terminando com sucesso. Qual regra do Glue Data Quality detectaria o problema?', ['DataFreshness na coluna de data do pedido'], ['IsComplete na coluna de data do pedido', 'ColumnExists para a coluna de data do pedido', 'IsUnique na coluna de número do pedido'], 'A regra DataFreshness verifica se as datas estão dentro de um prazo, como as últimas 24 horas. O IsComplete só confirma que não há nulos, e datas antigas passam. O ColumnExists confirma que a coluna existe. O IsUnique procura números repetidos. As três dariam certo com dados velhos.'],
    ['Uma tabela recebe por dia um volume que cresce mês a mês. A regra RowCount > 1000000 do Glue Data Quality já não percebe cargas pela metade. A equipe quer comparar cada carga com as anteriores, sem ajustar números. O que usar em um job do Glue?', ['Uma regra dinâmica, como RowCount > avg(last(7)) * 0.8'], ['Uma regra fixa nova, como RowCount > 2000000', 'Uma regra Completeness igual a 1.0 em cada coluna', 'Um job bookmark para comparar as execuções'], 'A função last() traz os valores das execuções anteriores, então o limite acompanha o crescimento. Um número fixo maior ficaria defasado de novo em pouco tempo. O Completeness mede preenchimento, e uma carga pela metade pode estar toda preenchida. O bookmark controla quais dados já foram lidos, sem avaliar volume.'],
    ['Uma equipe herdou uma tabela com 90 colunas no Glue Data Catalog e nenhuma documentação. Ela quer um primeiro conjunto de regras de qualidade para revisar, sem escrever tudo do zero. Qual é o caminho MAIS rápido?', ['Gerar recomendações de regras no Glue Data Quality'], ['Ler a tabela linha a linha em uma planilha', 'Ativar o AWS Config para a tabela do catálogo', 'Copiar as regras de outra tabela da empresa e ativá-las'], 'O Glue Data Quality analisa os dados e recomenda regras em DQDL, que a equipe revisa e ajusta. Ler tudo em uma planilha é inviável nesse tamanho. O AWS Config avalia a configuração de recursos, não o conteúdo dos dados. Regras de outra tabela não refletem estas colunas.'],
    ['Um job do Glue avalia regras de qualidade antes de publicar uma tabela usada pela diretoria. Se as regras falharem, os dados não podem chegar à tabela, e a equipe deve receber um e-mail. Quais DUAS configurações atendem?', ['Fazer o job falhar sem carregar os dados no destino', 'Criar uma regra do EventBridge que envie o resultado FAILED ao SNS'], ['Carregar os dados e revisar o resultado no dia seguinte', 'Ativar o versionamento no bucket do script do job', 'Aumentar o número de tentativas do job'], 'A opção de falhar sem carregar protege a tabela, e o evento do resultado da avaliação aciona o SNS, que envia o e-mail. Carregar primeiro expõe a diretoria a dados ruins. O versionamento do script guarda versões do código. Tentar de novo com os mesmos dados repete a mesma falha.'],
    ['Uma tabela tem 100 milhões de transações, e só 0,1% são fraudes. Uma equipe quer uma amostra pequena para validar regras, mas precisa que as fraudes estejam representadas em cada região. Qual técnica usar?', ['Amostragem estratificada por região e tipo de transação'], ['Amostragem aleatória simples de 1.000 linhas', 'As primeiras 1.000 linhas da tabela', 'Amostragem sistemática, uma linha a cada 100.000'], 'A amostragem estratificada separa os dados em grupos e sorteia dentro de cada um, garantindo os grupos raros. Em 1.000 linhas sorteadas ao acaso, o esperado é cerca de uma fraude. As primeiras linhas refletem a ordem de gravação. A sistemática também segue a proporção original e deixaria regiões sem fraudes.'],
    ['Em um LEFT JOIN no Spark, 40% das linhas da tabela de acessos têm customer_id nulo. Uma única tarefa recebe todas elas e leva 50 vezes mais que as outras. Os acessos sem cliente devem continuar no resultado. Qual é a melhor solução?', ['Separar as linhas nulas, fazer o join das demais e unir tudo no fim'], ['Trocar o LEFT JOIN por um INNER JOIN com a mesma chave', 'Preencher os nulos com zero antes do join e filtrar o zero no fim', 'Aumentar a memória de todos os executores do job'], 'Linhas com chave nula nunca encontram par, então podem pular o join e voltar com UNION ALL, com nulos nas colunas do cliente. O INNER JOIN descartaria esses acessos. Trocar os nulos por zero mantém todas as linhas em uma só chave, e filtrar o zero no fim apagaria esses acessos. Mais memória evita falhas, mas a tarefa continua sozinha com 40% dos dados.'],
    ['Relatórios mostram pedidos cujo cliente não existe na tabela de clientes. A equipe quer que o job do Glue meça, a cada carga, a porcentagem de pedidos com cliente válido e falhe abaixo de 99%. Qual regra usar?', ['ReferentialIntegrity entre customer_id e a tabela de clientes'], ['Uniqueness em customer_id na tabela de pedidos', 'Completeness em customer_id na tabela de pedidos', 'RowCountMatch entre a tabela de pedidos e a tabela de clientes'], 'O ReferentialIntegrity mede quanto dos valores de uma coluna existe na tabela de referência e aceita um limite, como >= 0.99. O Uniqueness não serve, porque um cliente pode ter vários pedidos. O Completeness só confirma que o campo está preenchido, mesmo com um código que não existe. O RowCountMatch compara quantidades de linhas, que são naturalmente diferentes.']
  ]
});
