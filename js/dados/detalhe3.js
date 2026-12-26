// Teoria detalhada: habilidades oficiais do Domínio 3.
I('3.1.1', 'Orquestrar pipelines com MWAA e Step Functions', T`**Como o MWAA é montado**
| Peça | Onde fica |
| DAGs | Pasta dags/ em um bucket **versionado** do S3 |
| Bibliotecas | requirements.txt no mesmo bucket |
| Plugins | plugins.zip |
| Preparação do ambiente | Startup script |
| Workers | Fargate, com auto scaling entre um mínimo e um máximo |
| Rede | Duas sub-redes **privadas**, em AZs diferentes |
| Interface | Pública ou privada, com acesso por IAM |
A **execution role** do ambiente precisa de permissão para tudo o que os DAGs fazem.
**Um DAG completo**
    from airflow import DAG
    from airflow.providers.amazon.aws.operators.glue import GlueJobOperator
    from airflow.providers.amazon.aws.sensors.s3 import S3KeySensor
    from datetime import datetime, timedelta
    with DAG("vendas", start_date=datetime(2026, 1, 1), schedule="0 6 * * *", catchup=False,
             default_args={"retries": 2, "retry_delay": timedelta(minutes=5)}) as dag:
        espera = S3KeySensor(task_id="espera", bucket_name="b", bucket_key="entrada/{{ ds }}/_SUCCESS",
                             mode="reschedule", timeout=3600)
        carga = GlueJobOperator(task_id="carga", job_name="guia-vendas")
        espera >> carga
**mode="reschedule"** libera o worker enquanto o sensor espera. No modo poke, o worker fica ocupado, e vários sensores travam o ambiente. Operadores **deferrable** fazem o mesmo com menos custo.
| Requisito do enunciado | Escolha |
| Já existem DAGs | MWAA |
| Sem servidores e visual | Step Functions |
| Aprovação humana | Step Functions com callback |
| Dependências entre centenas de tarefas, backfill | MWAA |
| Pagar só pelo uso | Step Functions ou MWAA Serverless |
@@ Ambiente do MWAA|https://docs.aws.amazon.com/mwaa/latest/userguide/create-environment.html
@@ DAGs no MWAA|https://docs.aws.amazon.com/mwaa/latest/userguide/configuring-dag-folder.html`);

I('3.1.2', 'Diagnosticar fluxos gerenciados', T`**MWAA: cinco grupos de log no CloudWatch**
| Log | Mostra |
| DAG processing | Erro de sintaxe ou de importação |
| Scheduler | Por que nada foi agendado |
| Task | O erro da tarefa |
| Worker | Saúde e falta de recurso |
| Webserver | Acesso à interface |
| Sintoma | Causa provável |
| Ambiente preso em creating | Rede: sem NAT ou endpoints, security group sem autorreferência |
| DAG não aparece | Erro de importação, arquivo fora de dags/ |
| ModuleNotFoundError | Falta em requirements.txt, ou versão em conflito |
| Tarefas em queued | Todos os slots ocupados, limite de workers ou de pool |
| Tarefa morre sem log | Worker sem memória |
| AccessDenied na tarefa | Execution role do ambiente |
Mudar o requirements.txt exige **atualizar o ambiente** para a nova versão do arquivo. Teste antes com o executor local do MWAA (aws-mwaa-local-runner ou imagens equivalentes).
**Step Functions**
| Erro | Significa |
| States.TaskFailed | A tarefa falhou |
| States.Timeout | Passou do TimeoutSeconds |
| States.Permissions | Role sem permissão |
| States.DataLimitExceeded | Conteúdo grande demais entre estados. Passe o endereço no S3. Também **não é capturado** por States.ALL |
| States.Runtime | Erro na definição, como caminho inexistente. **Não é capturado** por States.ALL |
Sem **TimeoutSeconds**, um callback que nunca volta deixa a execução parada por até um ano. O **heartbeat** detecta isso antes.
**Glue workflows**: veja o grafo da execução e retome dos nós que falharam (**resume**). Um trigger condicional só dispara se **todos** os jobs observados foram iniciados pelo mesmo workflow.
@@ Problemas no MWAA|https://docs.aws.amazon.com/mwaa/latest/userguide/troubleshooting.html
@@ Erros no Step Functions|https://docs.aws.amazon.com/step-functions/latest/dg/concepts-error-handling.html`);

I('3.1.3', 'Chamar a AWS pelo código (SDK)', T`**Ordem em que o boto3 procura credenciais** (resumo): parâmetros no código, variáveis de ambiente, arquivos de perfil e, por fim, a **role** do serviço. Na AWS, não configure nada: a role já funciona.
**Cliente ou resource?** O client cobre toda a API. O resource é mais curto, existe para poucos serviços e não recebe novidades.
**Iniciar e esperar**
    import boto3, time
    athena = boto3.client("athena")
    q = athena.start_query_execution(
        QueryString="SELECT count(*) FROM vendas",
        QueryExecutionContext={"Database": "guia"},
        WorkGroup="guia")["QueryExecutionId"]
    while True:
        r = athena.get_query_execution(QueryExecutionId=q)["QueryExecution"]["Status"]
        if r["State"] in ("SUCCEEDED", "FAILED", "CANCELLED"):
            break
        time.sleep(2)
Athena, Glue, EMR e Redshift Data API são **assíncronos**: a chamada volta na hora, com um id. Achar que terminou é um erro clássico.
| Recurso do SDK | Resolve |
| Paginator | Resultados em várias páginas |
| Waiter | Esperar um estado, como bucket_exists |
| Config(retries) | Modos legacy, standard e adaptive |
| ClientToken | Repetir sem criar em dobro |
**Tratar o erro certo**
    from botocore.exceptions import ClientError
    try:
        glue.start_job_run(JobName="vendas")
    except ClientError as e:
        if e.response["Error"]["Code"] == "ConcurrentRunsExceededException":
            print("ja esta rodando")
        else:
            raise
**Acessar outra conta**: chame sts.assume_role e crie um cliente com as credenciais temporárias recebidas.
> Esperar dentro da Lambda paga pela espera. Prefira Step Functions com .sync ou um evento de término.
@@ Credenciais no boto3|https://docs.aws.amazon.com/boto3/latest/guide/credentials.html
@@ Retries no boto3|https://docs.aws.amazon.com/boto3/latest/guide/retries.html`);

I('3.1.4', 'Processar com EMR, Redshift e Glue', T`**EMR**
| Recurso | Para quê |
| Steps | Fila de trabalhos no cluster |
| Managed scaling | Cresce e encolhe entre limites que você define |
| Instance fleets | Vários tipos de instância, On-Demand e Spot |
| EMR Studio | Notebooks |
| EMR Serverless | Só enviar o job, com **capacidade pré-inicializada** opcional |
| Security configuration | Criptografia, Kerberos, Lake Formation |
    aws emr add-steps --cluster-id j-123 --steps Type=Spark,Name=vendas,ActionOnFailure=CONTINUE,Args=[s3://b/job.py]
**ActionOnFailure**: CONTINUE segue, CANCEL_AND_WAIT cancela o resto e mantém o cluster, TERMINATE_CLUSTER encerra tudo.
**Redshift**
- **Stored procedure** em PL/pgSQL agrupa passos de ELT.
- **Consulta agendada** roda por EventBridge.
- **UDF** em SQL, ou **Lambda UDF** para lógica externa.
- **Redshift ML**: CREATE MODEL treina com SQL, usando o SageMaker AI.
- **SQL em S3**: tabelas externas, inclusive Iceberg.
**Glue**
| Tipo de job | Uso |
| Spark | ETL em lote |
| Spark streaming | Contínuo, em micro-lotes |
| Python shell | Tarefas pequenas |
| Visual (Studio) | Arrastar e ligar, gera código |
- **Interactive sessions** desenvolvem em notebook com Spark sob demanda, cobradas pelo tempo.
- **Execution class** Standard ou Flex.
- **Parâmetros** chegam com getResolvedOptions.
- **Max concurrency**, **timeout** e **retries** ficam nas propriedades do job.
> O timeout padrão de um job do Glue é longo. Defina um menor, para um job travado não gerar conta alta.
@@ Steps do EMR|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-work-with-steps.html
@@ Stored procedures|https://docs.aws.amazon.com/redshift/latest/dg/stored-procedure-overview.html`);

I('3.1.5', 'Manter APIs de dados', T`Criar a API é o começo. Manter significa mudar sem quebrar quem usa.
**Versões**
| Técnica | Exemplo |
| No caminho | /v1/vendas e /v2/vendas |
| Stage do API Gateway | dev, teste, prod |
| Canary release | 10% do tráfego na versão nova |
| Alias da Lambda | O alias prod aponta para a versão 12 |
Mudança **compatível**: campo novo opcional. Mudança que **quebra**: remover, renomear ou trocar o tipo. Para essa, crie outra versão e avise o prazo da antiga.
**No API Gateway, alteração não publicada não vale.** É preciso criar um **deployment** no stage. É a causa de "mudei e nada aconteceu".
**Ler os erros**
| Código | Origem provável |
| 400 | Pedido malformado, validação |
| 403 | Autorização, WAF ou API key |
| 429 | Throttling ou cota do plano de uso |
| 502 | A Lambda respondeu em formato inválido |
| 504 | O backend passou do tempo |
**Medir**
| Métrica | Mostra |
| Latency | Tempo total |
| IntegrationLatency | Só o backend. Se as duas são altas, o problema é o backend |
| 4XXError e 5XXError | Erro do cliente, ou do servidor |
| CacheHitCount | O cache está servindo? |
**Paginação da sua API**: devolva um limite e um cursor. No DynamoDB, use LastEvaluatedKey como cursor. Em SQL, WHERE id > ultimo é melhor que OFFSET, que relê tudo.
**Dados mudam, cache não sabe**: defina um TTL compatível com a frequência de atualização, ou invalide após a carga.
@@ Implantações|https://docs.aws.amazon.com/apigateway/latest/developerguide/how-to-deploy-api.html
@@ Métricas|https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-metrics-and-dimensions.html`);

I('3.1.6', 'Preparar dados: DataBrew e Unified Studio', T`**Glue DataBrew**
| Termo | O que é |
| Dataset | A fonte: S3, Glue Data Catalog, Redshift e outras |
| Project | Tela interativa com uma **amostra** |
| Recipe | Passos de limpeza, com versões |
| Recipe job | Aplica a receita aos dados **todos** e grava no S3 ou em outro destino |
| Profile job | Estatísticas e qualidade |
| Ruleset | Regras de qualidade, avaliadas no profile job |
São mais de 250 transformações prontas: preencher nulos, dividir colunas, padronizar datas, tratar valores atípicos, codificar categorias e mascarar dados pessoais. A receita publicada pode ser reaproveitada em outro dataset e usada como passo no Glue Studio.
**Agendar**: o recipe job tem agenda própria e também entra no Step Functions com .sync.
**SageMaker Unified Studio**
| Ferramenta | Para quê |
| Query editor | SQL no Athena e no Redshift |
| Visual ETL | Fluxos do Glue por arrastar |
| Notebooks | Python e Spark, com Glue ou EMR |
| Workflows | Orquestração com Airflow |
| Catalog | Achar e assinar dados |
O trabalho acontece dentro de um **projeto**, que traz permissões e computação prontas.
**Qual escolher?**
| Quem prepara | Ferramenta |
| Analista sem código | DataBrew |
| Engenheiro que prefere visual | Glue Studio |
| Cientista de dados preparando ML | Data Wrangler (SageMaker Canvas) |
| Equipe que mistura tudo | Unified Studio |
> A amostra do projeto pode não ter o caso ruim. Rode o profile job com os dados completos antes de confiar na receita.
@@ DataBrew|https://docs.aws.amazon.com/databrew/latest/dg/what-is.html
@@ Unified Studio|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/what-is-sagemaker-unified-studio.html`);

I('3.1.7', 'Consultar dados com Athena', T`**Tipos de comando**
| Comando | Faz | Cobra leitura? |
| CREATE EXTERNAL TABLE, ALTER, MSCK | Mexe no catálogo | Não |
| SELECT | Lê | Sim |
| CTAS | Cria tabela com dados novos | Sim |
| INSERT INTO | Acrescenta arquivos | Sim |
| UNLOAD | Exporta em Parquet, ORC, Avro ou JSON | Sim |
| MERGE, UPDATE, DELETE | Só em tabelas **Iceberg** | Sim |
| EXPLAIN | Mostra o plano | Não |
| EXPLAIN ANALYZE | Executa e mede | Sim |
**Resultados** vão para o S3 em CSV, no local definido pelo workgroup ou pela consulta. Sem esse local, ou sem permissão nele, a consulta falha.
**Workgroup**
| Controle | Ação |
| Limite por consulta | **Cancela** a consulta |
| Limite do workgroup | **Avisa** pelo SNS |
| Override client-side settings | Obriga local e criptografia dos resultados |
| Versão do motor | Fixa ou automática |
**Prepared statement** e parâmetros evitam SQL injection e repetem consultas:
    PREPARE por_regiao FROM SELECT sum(valor) FROM vendas WHERE regiao = ?;
    EXECUTE por_regiao USING 'Sul';
**JSON e listas**
    SELECT json_extract_scalar(corpo, '$.cliente.id') AS cliente FROM eventos;
    SELECT pedido, item FROM pedidos CROSS JOIN UNNEST(itens) AS t(item);
**Capacity reservations**: capacidade dedicada, medida em DPU, para prioridade e custo previsível.
**Cota de consultas simultâneas**: muitas ao mesmo tempo ficam em fila. Peça aumento, espalhe no tempo ou use capacidade reservada.
> LIMIT **não garante** que menos dados sejam lidos e cobrados. Filtro de partição e escolha de colunas, sim.
@@ Workgroups|https://docs.aws.amazon.com/athena/latest/ug/workgroups-manage-queries-control-costs.html
@@ Prepared statements|https://docs.aws.amazon.com/athena/latest/ug/querying-with-prepared-statements.html`);

I('3.1.8', 'Automatizar com Lambda', T`**Três formas de chamar**
| Forma | Quem usa | Repetição em erro |
| Síncrona | API Gateway, SDK, Step Functions | Quem chamou decide |
| Assíncrona | S3, SNS, EventBridge | A Lambda tenta mais 2 vezes |
| Event source mapping | SQS, Kinesis, DynamoDB Streams, MSK | Depende da fonte |
**Tarefas típicas em dados**
- Validar um arquivo na chegada.
- Iniciar um job do Glue ou um COPY pela Data API.
- Acrescentar uma partição no catálogo.
- Transformar registros no Firehose.
- Corrigir uma configuração apontada pelo AWS Config.
    import boto3, os, urllib.parse
    glue = boto3.client("glue")
    def handler(event, context):
        for r in event["Records"]:
            chave = urllib.parse.unquote_plus(r["s3"]["object"]["key"])
            glue.start_job_run(JobName=os.environ["JOB"], Arguments={"--ARQUIVO": chave})
O nome do objeto chega **codificado**: "minhas vendas.csv" vira "minhas+vendas.csv". Sem unquote_plus, a função não acha o arquivo.
**Quando não usar**: processamento de horas, arquivo maior que a memória ou o /tmp, ou join de tabelas grandes. Passe para Glue, EMR ou Batch.
**Versões e aliases**: uma versão é imutável. O alias aponta para uma versão e pode dividir o tráfego entre duas.
**Idempotência**: o S3 e o modo assíncrono podem entregar o mesmo evento duas vezes. Grave o id processado no DynamoDB com **gravação condicional** e ignore repetidos.
> Dentro de uma VPC, a Lambda perde a saída direta para a internet e para APIs públicas da AWS. Precisa de NAT ou de VPC endpoints.
@@ Formas de chamar|https://docs.aws.amazon.com/lambda/latest/dg/lambda-invocation.html
@@ Erros na chamada assíncrona|https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-error-handling.html`);

I('3.1.9', 'Gerenciar eventos e agendas', T`**Três partes do EventBridge**
| Parte | Função |
| Event bus e regras | Recebe eventos e os encaminha pelo padrão |
| Scheduler | Dispara por horário |
| Pipes | Liga **uma** origem a **um** destino, com filtro e enriquecimento |
**Tipos de barramento**: default (eventos da AWS), personalizado (os seus) e de parceiros (SaaS).
**Padrões de evento avançados**
    {
      "source": ["aws.s3"],
      "detail-type": ["Object Created"],
      "detail": {
        "bucket": { "name": ["dados"] },
        "object": { "key": [{ "prefix": "entrada/" }], "size": [{ "numeric": [">", 0] }] }
      }
    }
Campos diferentes combinam com **E**. Valores na mesma lista combinam com **OU**.
**Input transformer** recorta o evento e monta o texto que o alvo recebe, como um e-mail legível.
**Enviar um evento próprio**
    aws events put-events --entries '[{"Source":"loja.carga","DetailType":"CargaConcluida","Detail":"{\"tabela\":\"vendas\"}"}]'
**Se a entrega falhar**: o EventBridge repete por até **24 horas** e depois descarta. Configure uma **DLQ** no alvo.
**Pipes** substitui a Lambda que só repassava dados: lê de SQS, Kinesis, DynamoDB Streams ou Kafka, filtra, chama uma Lambda para enriquecer e entrega.
**Entre contas**: a **resource policy** do barramento de destino precisa aceitar a origem.
| Regra não dispara? | Verifique |
| Padrão | Teste com um evento de exemplo no console |
| Permissão | O alvo aceita o EventBridge? |
| S3 | O envio ao EventBridge foi ativado no bucket? |
| Métricas | TriggeredRules e FailedInvocations |
@@ Padrões|https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-patterns.html
@@ Pipes|https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-pipes.html`);

I('3.2.1', 'Visualizar dados', T`**QuickSight (Quick Sight): o caminho**
| Etapa | Peça |
| Data source | Conexão: Athena, Redshift, S3, RDS, arquivo |
| Dataset | Tabela preparada, com joins e campos calculados |
| Analysis | Onde se montam os gráficos |
| Dashboard | Versão publicada, só leitura |
**SPICE ou direct query?**
| | SPICE | Direct query |
| Velocidade | Alta e estável | Depende da fonte |
| Atualidade | A da última atualização | Sempre atual |
| Custo na fonte | Só na atualização | A cada acesso |
Muita gente vendo o mesmo painel sobre o Athena: **SPICE**, para não pagar a leitura toda vez. O SPICE aceita atualização **incremental** em fontes SQL.
**Escolher o gráfico**
| Pergunta | Gráfico |
| Como evoluiu? | Linha |
| Quem é maior? | Barras |
| Qual a parte do todo? | Barras empilhadas, ou pizza com poucas fatias |
| Há relação entre dois números? | Dispersão |
| Como se distribui? | Histograma ou box plot |
| Onde se concentra? | Mapa ou heat map |
| Um número só | KPI |
**Segurança**: row-level security usa um dataset de regras (usuário ou grupo e valores permitidos). Para incorporar em um aplicativo com muitos usuários sem cadastro, há RLS por **tags**.
**Erro de permissão com Athena**: o QuickSight precisa de acesso ao Athena, ao bucket dos **dados** e ao bucket dos **resultados**. Com o Lake Formation, conceda a permissão ao usuário ou grupo do QuickSight.
**DataBrew** mostra gráficos do **perfil** dos dados: distribuição, nulos e correlação. Serve para conhecer o dado, não para um painel de negócio.
**Managed Grafana** é melhor para métricas de operação em tempo real.
@@ SPICE|https://docs.aws.amazon.com/quick/latest/userguide/spice.html`);

I('3.2.2', 'Verificar e limpar dados', T`**Consultas de verificação no Athena**
    SELECT count(*) AS linhas,
           count(DISTINCT pedido_id) AS pedidos,
           count_if(valor IS NULL) AS sem_valor,
           count_if(valor < 0) AS negativos,
           min(data_venda) AS inicio, max(data_venda) AS fim
    FROM vendas;
Se linhas é maior que pedidos, há duplicatas. O maior dia mostra se a carga de ontem chegou.
| Problema | Tratamento |
| Nulo | Excluir, preencher (média, mediana, valor fixo) ou marcar |
| Duplicata | ROW_NUMBER, dropDuplicates |
| Formato misturado | Padronizar data, maiúsculas, espaços |
| Valor atípico | Investigar antes de remover: pode ser real |
| Tipo errado | **TRY_CAST** devolve nulo em vez de falhar |
| Valor impossível | Quarentena |
    SELECT TRY_CAST(valor AS decimal(10,2)) AS valor,
           upper(trim(regiao)) AS regiao,
           COALESCE(cupom, 'SEM CUPOM') AS cupom
    FROM bruto;
**NULL não é igual a nada**, nem a outro NULL. Use IS NULL. count(coluna) ignora nulos, e count(*) não. AVG também ignora, o que muda a média.
| Ferramenta | Melhor uso |
| Lambda | Arquivo pequeno, na chegada |
| Athena | SQL sobre o S3 |
| DataBrew | Limpeza visual por analistas |
| Data Wrangler | Preparar atributos para ML |
| Notebook Jupyter | Explorar com Python |
| QuickSight | Ajustes leves no dataset |
| Glue | Limpeza recorrente em volume |
> Preserve o dado original. Limpe em outra camada, para poder refazer quando a regra mudar.
@@ Funções no Athena|https://docs.aws.amazon.com/athena/latest/ug/functions.html
@@ Data Wrangler|https://docs.aws.amazon.com/sagemaker/latest/dg/data-wrangler.html`);

I('3.2.3', 'SQL e views no Redshift e no Athena', T`**Tipos de join**
| Join | Devolve |
| INNER | Só o que casa |
| LEFT | Tudo da esquerda, com nulo onde não casa |
| FULL | Tudo dos dois lados |
| CROSS | Todas as combinações |
| LEFT ... WHERE direita.id IS NULL | O que **não** tem par (anti-join) |
**Armadilha**: filtrar a tabela da direita no WHERE transforma o LEFT em INNER. Ponha a condição no ON.
**Join que multiplica**: se a chave se repete dos dois lados, as somas ficam infladas. Agregue antes de juntar.
**Ordem lógica**: FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT. Por isso o WHERE não enxerga um apelido criado no SELECT.
**Diferenças entre os dois**
| | Athena | Redshift |
| Base | Trino | PostgreSQL adaptado |
| Listas | UNNEST | SUPER com PartiQL |
| JSON | json_extract_scalar | JSON_PARSE, SUPER |
| Filtrar janela | Subconsulta | **QUALIFY** |
| Contagem aproximada | approx_distinct | APPROXIMATE COUNT(DISTINCT) |
    SELECT * FROM vendas
    QUALIFY ROW_NUMBER() OVER (PARTITION BY pedido_id ORDER BY atualizado DESC) = 1;
**Views no Redshift**
| Tipo | Detalhe |
| Comum | Reexecuta sempre. Recriar a tabela base quebra a view |
| **Late binding** (WITH NO SCHEMA BINDING) | Não se prende à tabela. **Obrigatória para tabelas externas** do Spectrum |
| Materializada | Guarda o resultado |
**No Athena**, a view é só o SQL guardado no catálogo. Ela não reduz o dado lido. Para isso, use CTAS ou uma view materializada do Glue Data Catalog.
**Views e segurança**: no Redshift, quem consulta precisa de permissão na view, não na tabela base. Isso serve para expor só algumas colunas.
@@ CREATE VIEW no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/r_CREATE_VIEW.html
@@ QUALIFY|https://docs.aws.amazon.com/redshift/latest/dg/r_QUALIFY_clause.html
@@ Views no Athena|https://docs.aws.amazon.com/athena/latest/ug/views.html`);

I('3.2.4', 'Explorar dados com notebooks Spark no Athena', T`O **Athena para Apache Spark** roda PySpark em notebook, sem cluster e com início em segundos.
**Como começar**: crie um **workgroup com motor Apache Spark**. Ele é separado dos workgroups de SQL. O workgroup tem uma role própria, que precisa ler os dados e gravar os resultados.
**Mudou na AWS**: o notebook dentro do console do Athena usa a versão PySpark engine 3. A versão mais nova, com Spark 3.5, roda nos notebooks do SageMaker Unified Studio ou em clientes Spark Connect.
    df = spark.sql("SELECT * FROM guia.vendas WHERE mes = '2026-09'")
    df.printSchema()
    df.describe("valor").show()
    df.groupBy("regiao").agg({"valor": "avg"}).show()
**Cobrança**: por DPU-hora enquanto a sessão está ativa, e não por dado lido. Encerre a sessão, ou ajuste o tempo ocioso para encerrar sozinha.
| | Athena SQL | Athena Spark | Glue interactive session | EMR Studio |
| Linguagem | SQL | PySpark | PySpark e Scala | Várias |
| Cobrança | Dado lido | DPU-hora | DPU-hora | Cluster ou serverless |
| Melhor para | Consulta direta | Explorar com Python | Desenvolver jobs do Glue | Equipes que já usam EMR |
**Quando Spark vale a pena no lugar de SQL**
- Lógica em vários passos, com variáveis.
- Bibliotecas de Python e gráficos com matplotlib.
- Texto e estruturas aninhadas complexas.
- Testar algo que depois virará job do Glue.
**Passar para produção**: o notebook é para explorar. O código pronto vai para um job do Glue ou do EMR, com agenda, retry e alarme.
**Comparar com pandas**: o pandas carrega tudo na memória de uma máquina. Se uma amostra resolve, ele é mais simples.
> "Analisar interativamente com PySpark, sem gerenciar infraestrutura": Athena para Spark. "Criar um pipeline Spark recorrente": Glue.
@@ Athena para Spark|https://docs.aws.amazon.com/athena/latest/ug/notebooks-spark.html
@@ Começar|https://docs.aws.amazon.com/athena/latest/ug/notebooks-spark-getting-started.html`);

I('3.2.5', 'Provisionado ou serverless: as trocas', T`| Função | Provisionado | Serverless |
| Warehouse | Redshift em cluster | Redshift Serverless |
| Spark | EMR em EC2 | EMR Serverless, Glue |
| Kafka | MSK Provisioned | MSK Serverless |
| Stream | Kinesis provisionado | Kinesis on-demand |
| SQL no S3 | Athena com capacidade reservada | Athena por consulta |
| Banco relacional | RDS, Aurora provisionado | Aurora Serverless v2 |
| Chave e valor | DynamoDB provisionado | DynamoDB on-demand |
| Busca | Domínio do OpenSearch | OpenSearch Serverless |
**Redshift Serverless por dentro**
- **Namespace** guarda dados e usuários. **Workgroup** guarda computação e rede.
- Capacidade em **RPU**. A base define o ponto de partida, e o máximo limita o gasto.
- **Usage limits** registram, avisam ou desligam consultas ao atingir RPU-horas.
- Sem consultas, a computação não é cobrada. O armazenamento, sim.
**Conta para decidir**: serverless cobra mais por unidade, mas zero quando parado. Um cluster usado 24 horas por dia, com reserva, costuma custar menos. Usado 2 horas por dia, o serverless costuma ganhar.
**O que o serverless não dá**
- Escolha do tipo de máquina e ajuste do sistema.
- Alguns recursos e extensões.
- Latência sempre igual: pode haver partida a frio.
- Preço previsível sem limites configurados.
| Frase do enunciado | Aponta para |
| Unpredictable, spiky, intermittent | Serverless |
| Steady, predictable, 24/7 | Provisionado, com reserva |
| Least operational overhead | Serverless |
| Specific instance type, custom configuration | Provisionado |
@@ Comparação no Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/serverless-console-comparison.html
@@ Capacidade no DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/capacity-mode.html`);

I('3.2.6', 'Agregação, média móvel, agrupamento e pivot', T`Dados de exemplo: vendas por dia e região.
**Agrupar**
    SELECT regiao, sum(valor) AS total, avg(valor) AS media
    FROM vendas GROUP BY regiao HAVING sum(valor) > 10000;
**Vários níveis de uma vez**
| Cláusula | Resultado |
| GROUPING SETS ((a), (b)) | Só os grupos pedidos |
| ROLLUP (ano, mes) | Mês, subtotal por ano e total geral |
| CUBE (regiao, produto) | Todas as combinações |
**Média móvel de 7 dias**
    SELECT dia, total,
      avg(total) OVER (ORDER BY dia ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS media_7d
    FROM vendas_dia;
ROWS conta **linhas**, não dias. Se faltar um dia, a janela pega um dia a mais do passado. Gere um calendário completo e junte com LEFT JOIN antes.
**Funções de janela**
| Função | Devolve |
| ROW_NUMBER | 1, 2, 3, 4 (sem empate) |
| RANK | 1, 2, 2, 4 (pula) |
| DENSE_RANK | 1, 2, 2, 3 (não pula) |
| LAG e LEAD | Valor da linha anterior ou seguinte |
| SUM OVER com ORDER BY | Acumulado |
| NTILE(4) | Divide em quatro partes |
| FIRST_VALUE | Primeiro valor da janela |
Crescimento diário: total - LAG(total) OVER (ORDER BY dia).
**Pivot: linhas viram colunas**
    -- Redshift
    SELECT * FROM (SELECT regiao, mes, valor FROM vendas)
    PIVOT (sum(valor) FOR mes IN ('07', '08', '09'));
    -- Athena, que nao tem PIVOT
    SELECT regiao,
      sum(CASE WHEN mes = '07' THEN valor END) AS julho,
      sum(CASE WHEN mes = '08' THEN valor END) AS agosto
    FROM vendas GROUP BY regiao;
**Unpivot** faz o contrário. No Redshift existe UNPIVOT. No Athena, use CROSS JOIN UNNEST.
> GROUP BY **reduz** as linhas. Window function **mantém** todas e acrescenta uma coluna.
@@ Janelas no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/c_Window_functions.html
@@ PIVOT|https://docs.aws.amazon.com/redshift/latest/dg/r_FROM_clause-pivot-unpivot-examples.html`);

I('3.3.1', 'Extrair logs para auditoria', T`| Pergunta do auditor | Onde está | Como extrair |
| Quem apagou a tabela? | CloudTrail, eventos de gerenciamento | Trilha no S3 com Athena |
| Quem leu este arquivo? | CloudTrail, **eventos de dados** do S3 | Precisa estar ativado antes |
| Que consultas o usuário fez no Redshift? | Audit log, SYS_QUERY_HISTORY | Exportar para o S3 |
| Quem usou o Athena? | CloudTrail e histórico do workgroup | API do Athena |
| Quem recebeu acesso no Lake Formation? | CloudTrail | Athena |
| Que IPs acessaram o bucket? | S3 server access logs | Athena |
**Consultar o CloudTrail no Athena**
    SELECT eventtime, useridentity.arn, sourceipaddress, requestparameters
    FROM cloudtrail_logs
    WHERE eventname = 'DeleteTable' AND eventsource = 'glue.amazonaws.com'
      AND timestamp BETWEEN '2026/09/01' AND '2026/09/30'
    ORDER BY eventtime;
**Redshift: três logs de auditoria**
| Log | Conteúdo | Ativação |
| Connection log | Conexões e tentativas | Audit logging |
| User log | Mudanças em usuários | Audit logging |
| User activity log | Cada consulta | Audit logging **e** o parâmetro enable_user_activity_logging |
Esquecer esse parâmetro é uma pegadinha comum. Tabelas de sistema guardam poucos dias. Para auditoria, copie com UNLOAD ou envie ao S3.
**Exportar logs do CloudWatch**
| Forma | Uso |
| Export task | Cópia pontual para o S3, pode demorar até 12 horas |
| **Subscription filter** com Firehose | Contínuo, quase em tempo real |
**Valor de prova**: bucket separado, de preferência em **outra conta**, com Object Lock, validação de integridade e acesso mínimo.
@@ CloudTrail no Athena|https://docs.aws.amazon.com/athena/latest/ug/cloudtrail-logs.html
@@ Auditoria no Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/db-auditing.html`);

I('3.3.2', 'Implantar monitoramento para rastreabilidade', T`**Observabilidade em três partes**
| Parte | Responde | Serviço |
| Métricas | Quanto? Está normal? | CloudWatch Metrics |
| Logs | O que aconteceu? | CloudWatch Logs |
| Traces | Onde o tempo foi gasto? | X-Ray |
**Rastrear um lote de ponta a ponta**: gere um **id de execução** no início e leve-o por todas as etapas: nome do arquivo, logs, tabela de controle e uma coluna no destino. Com ele, você liga uma linha estranha ao arquivo de origem.
**Tabela de controle** (DynamoDB ou Redshift)
| execucao | etapa | inicio | fim | lidas | gravadas | rejeitadas | estado |
Se lidas for diferente de gravadas mais rejeitadas, algo se perdeu.
**O que monitorar em um pipeline**
| Sinal | Exemplo |
| Atualidade (freshness) | Horas desde a última carga |
| Volume | Linhas hoje contra a média |
| Falhas | Jobs com erro |
| Duração | Tempo acima do normal |
| Custo | DPU-horas |
**Em várias contas**: o CloudWatch **cross-account observability** mostra métricas e logs de várias contas em uma conta central.
**Métricas do Glue**: ative as métricas do job e a Spark UI. A **observability metrics** mostra skew, uso dos workers e classes de erro.
**CloudWatch agent**: necessário para memória e disco de EC2, que não vêm por padrão.
**AWS Config e CloudTrail** completam a auditoria com configuração e autoria.
> Um pipeline que não rodou não gera erro. Crie um alarme para a **ausência** de sucesso, tratando dados ausentes como violação.
@@ Observabilidade entre contas|https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch-Unified-Cross-Account.html
@@ Métricas de observabilidade do Glue|https://docs.aws.amazon.com/glue/latest/dg/monitor-observability.html`);

I('3.3.3', 'Alertar durante o monitoramento', T`**Anatomia de um alarme do CloudWatch**
| Campo | Significado |
| Period | Tamanho de cada ponto, como 60 s |
| Evaluation periods | Quantos pontos olhar |
| Datapoints to alarm | Quantos precisam estar ruins: "3 de 5" evita alarme por um pico |
| Threshold | O limite |
| Treat missing data | missing, notBreaching, breaching ou ignore |
Estados: **OK**, **ALARM** e **INSUFFICIENT_DATA**.
| Tipo | Uso |
| Estático | Limite fixo |
| **Anomaly detection** | Aprende a faixa normal, bom para dados com sazonalidade |
| **Composite** | Junta vários alarmes com E e OU, reduz ruído |
| Metric math | Calcula, como erros / total |
**Do problema ao aviso**
| Evento | Caminho |
| Job do Glue falhou ou demorou | EventBridge (**Glue Job State Change** e **Glue Job Run Status**) e SNS |
| Cluster EMR terminou com erro | EventBridge e SNS |
| Consulta do Athena falhou | EventBridge e SNS |
| Qualidade reprovada | EventBridge (Data Quality Evaluation Results Available) e SNS |
| Palavra ERROR no log | Metric filter, alarme e SNS |
| Fila crescendo | ApproximateAgeOfOldestMessage e alarme |
**Aviso de job lento**: o Glue tem **delay notification**, que gera um evento se a execução passar de N minutos.
**Destino do aviso**: SNS para e-mail e SMS, **Amazon Q Developer in chat applications** (antigo AWS Chatbot) para Slack e Teams, Lambda para corrigir sozinho.
**Boas mensagens** dizem o que falhou, desde quando, qual o impacto e onde está o log. Use o input transformer.
> Alerta que ninguém resolve vira ruído. Se não exige ação, ponha no painel.
@@ Alarmes|https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Alarms.html
@@ Eventos do Glue|https://docs.aws.amazon.com/glue/latest/dg/automating-awsglue-with-cloudwatch-events.html`);

I('3.3.4', 'Diagnosticar problemas de desempenho', T`**Método**: medir, achar o gargalo, mudar **uma** coisa e medir de novo.
**Redshift**
| Sintoma | Verifique | Ação |
| Consulta na fila | SYS_QUERY_HISTORY, queue_time | WLM, Concurrency Scaling |
| Muita rede no plano | EXPLAIN | Rever DISTKEY |
| Lê a tabela inteira | Sort key não usada | Filtrar pela sort key, sem função |
| Spill para disco | SYS_QUERY_DETAIL | Mais memória, menos colunas |
| Estatística velha | stats_off em SVV_TABLE_INFO | ANALYZE |
| Tabela desordenada | unsorted | VACUUM |
| Primeira execução lenta, segunda rápida | Compilação e **result cache** | Desligue o cache ao medir |
**Movimento de dados no EXPLAIN**
| Sinal | Custo de rede |
| DS_DIST_NONE, DS_DIST_ALL_NONE | Nenhum, ideal |
| DS_DIST_INNER | Redistribui a tabela interna |
| DS_BCAST_INNER | Copia a interna para todos os nós |
| DS_DIST_BOTH | Redistribui as duas, o pior |
O **Redshift Advisor** e o **ATO** (otimização automática de tabelas) sugerem ou aplicam chaves.
**Athena**: compare Data scanned, tempo em fila e execução. Muitos arquivos pequenos aumentam o planejamento.
**DynamoDB**: ThrottledRequests e **Contributor Insights**, que mostra as chaves mais acessadas.
**Kinesis**: IteratorAge subindo é consumidor lento. WriteProvisionedThroughputExceeded com média baixa é hot shard.
**RDS**: o **CloudWatch Database Insights**, que substitui a tela do Performance Insights, separa a carga por tipo de espera (CPU, disco, lock). Quando o banco espera lock, máquina maior não ajuda.
**OpenSearch**: JVMMemoryPressure alta pede shards menores ou mais memória. Prefira shards de 10 a 50 GB.
@@ Plano no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/c_data_redistribution.html
@@ Melhorar consultas|https://docs.aws.amazon.com/redshift/latest/dg/query-performance-improvement-opportunities.html`);

I('3.3.5', 'Rastrear chamadas com CloudTrail', T`**O que um evento contém**
| Campo | Responde |
| eventTime | Quando, em UTC |
| userIdentity | Quem: usuário, role ou serviço |
| eventSource e eventName | Qual serviço e ação |
| sourceIPAddress | De onde |
| requestParameters | Com quais parâmetros |
| errorCode | Se falhou, por quê |
| recipientAccountId | Em qual conta |
**Achar a pessoa por trás da role**: em AssumedRole, o nome da sessão aparece no fim do ARN. Procure o evento **AssumeRole** correspondente. O sourceIdentity mantém a identidade original entre roles encadeadas.
**Formas de consultar**
| Forma | Alcance |
| Event history | 90 dias, só gerenciamento, uma região por vez |
| Trilha no S3 com Athena | O prazo que você guardar |
| Trilha no CloudWatch Logs | Alertas quase em tempo real |
**Escolher eventos**: os **advanced event selectors** registram só o que interessa. Exemplo: eventos de dados de gravação em um único bucket. Isso controla o custo, porque eventos de dados são cobrados.
**Atraso**: a entrega leva, em média, cerca de **5 minutos**. Não serve para bloquear em tempo real.
**Reagir**: uma regra do EventBridge com detail-type "AWS API Call via CloudTrail" dispara quando alguém chama, por exemplo, PutBucketPolicy.
**Investigar AccessDenied**
    SELECT eventtime, eventsource, eventname, useridentity.arn, errormessage
    FROM cloudtrail_logs
    WHERE errorcode IN ('AccessDenied', 'UnauthorizedOperation', 'Client.UnauthorizedOperation')
    ORDER BY eventtime DESC LIMIT 50;
> A primeira cópia dos eventos de gerenciamento em uma trilha é gratuita. Você paga o S3, cópias extras, eventos de dados e Insights.
@@ Conteúdo do evento|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-record-contents.html
@@ Eventos de dados|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/logging-data-events-with-cloudtrail.html`);

I('3.3.6', 'Manter pipelines de Glue e EMR', T`**Glue: do erro à causa**
| Mensagem | Causa | Correção |
| Unable to locate credentials, AccessDenied | Role do job | Conferir S3, KMS e catálogo |
| VPC S3 endpoint validation failed | Sub-rede sem rota para o S3 | Gateway endpoint |
| Exceeded maximum concurrent capacity | Cota de DPU | Escalonar ou pedir aumento |
| Command failed with exit code 10 (ou 1) | Erro no script | Log de erro no CloudWatch |
| Container killed by YARN for exceeding memory | Partição grande | Mais partições, G.2X |
| AnalysisException: path does not exist | Origem vazia | Tratar ausência no código |
| Job conclui e grava zero linhas | Bookmark sem dados novos, ou filtro | Conferir contadores |
**Grupos de log do Glue**: /aws-glue/jobs/output, /aws-glue/jobs/error e, com log contínuo, /aws-glue/jobs/logs-v2.
**EMR**
| Sintoma | Causa | Ação |
| Cluster termina ao iniciar | Bootstrap action falhou | Ver logs do bootstrap no S3 |
| Falha de validação | Sem instâncias ou IPs | Outro tipo, instance fleets |
| Step falha | Código ou memória | stderr do step |
| Nó perdido | Spot retomado, disco cheio | Task em Spot, core em On-Demand |
| HDFS cheio | HDFSUtilization alta | Mais nós core, usar S3 |
| Aplicação esperando | YARN sem memória | Managed scaling |
Onde: em s3://bucket/logs/j-ID, há pastas de steps, containers e node. **Interfaces persistentes** guardam a Spark UI depois que o cluster termina.
**Manutenção de rotina**
- Atualizar versões do Glue e do EMR. Teste, porque o Spark muda de comportamento.
- Compactar arquivos e expirar snapshots.
- Rever alarmes, custos e permissões sem uso.
- Ensaiar o reprocessamento de um dia.
@@ Erros do Glue|https://docs.aws.amazon.com/glue/latest/dg/troubleshooting-glue.html
@@ Problemas no EMR|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-troubleshoot.html`);

I('3.3.7', 'Configurar e automatizar o CloudWatch Logs', T`**Hierarquia**: **log group** (configuração: retenção, chave, classe), **log stream** (uma origem, como um ambiente da Lambda) e **log event** (uma linha).
**O que ativar em cada serviço**
| Serviço | Como |
| Lambda | Automático, com permissão na role |
| Glue | Automático, com log contínuo opcional |
| Step Functions | Escolher nível: ALL, ERROR, FATAL ou OFF |
| API Gateway | Execution logs e access logs por stage |
| EMR | Agente ou S3 |
| EC2 | CloudWatch agent |
| MWAA | Ativar cada tipo de log |
| Redshift | Audit logging com destino CloudWatch |
**Permissão mínima para gravar**: logs:CreateLogGroup, logs:CreateLogStream e logs:PutLogEvents. Sem elas, a função roda e o log não aparece.
**Automatizar com IaC**
    LogsValida:
      Type: AWS::Logs::LogGroup
      Properties:
        LogGroupName: /aws/lambda/guia-valida
        RetentionInDays: 30
        KmsKeyId: !GetAtt Chave.Arn
Se a Lambda criar o grupo sozinha, ele nasce **sem prazo de retenção**. Para grupos que já existem, uma regra do EventBridge no evento CreateLogGroup pode chamar uma Lambda que define o prazo.
**Classes de log**
| Classe | Uso |
| Standard | Todos os recursos |
| Essentials (antes, Infrequent Access) | Ingestão mais barata, sem metric filters, subscription filters nem Live Tail |
A classe é definida na criação e não muda depois.
**Subscription filters**: até cinco por grupo. Materiais antigos citam dois. Para centralizar contas, use um destino em outra conta (Kinesis ou Firehose).
**Live Tail** mostra os logs chegando, útil durante um teste.
**Níveis**: a Lambda permite escolher formato JSON e filtrar por nível (INFO, ERROR) sem mudar o código.
@@ Classes de log|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CloudWatch_Logs_Log_Classes.html
@@ Subscription filters|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/SubscriptionFilters.html`);

I('3.3.8', 'Analisar logs com serviços da AWS', T`**CloudWatch Logs Insights**
    filter @message like /ERROR/
    | parse @message "arquivo=* " as arquivo
    | stats count(*) as erros by arquivo, bin(1h)
    | sort erros desc
    | limit 20
| Comando | Função |
| fields | Escolhe campos |
| filter | Filtra |
| parse | Extrai com padrão ou regex |
| stats ... by | Agrega |
| bin(5m) | Agrupa por tempo |
| pattern | Agrupa mensagens parecidas |
| dedup | Remove repetidos |
Cobra por GB lido, então reduza o período. Na Lambda, @duration, @maxMemoryUsed e @initDuration já vêm prontos.
**Athena**: logs no S3, com tabela e partições. Bom para meses de histórico.
**OpenSearch**: caminho comum é CloudWatch Logs ou aplicação, Firehose, OpenSearch e **OpenSearch Dashboards**.
| Camada do OpenSearch | Uso |
| Hot | Dados recentes, gravação e busca |
| UltraWarm | Só leitura, no S3, mais barata |
| Cold | Guardada, precisa ser anexada para consultar |
O **Index State Management** move e apaga índices por idade.
**EMR**: petabytes de logs, com Spark ou Hive. Vale quando há processamento próprio, não só busca.
**Logs do Spark**: o **event log** alimenta a Spark UI e o History Server. No Glue, informe uma pasta do S3 para guardá-lo.
| Necessidade | Ferramenta |
| Erro da última hora na Lambda | Logs Insights |
| Quem acessou o bucket em 2025 | Athena |
| Busca textual com painel ao vivo | OpenSearch |
| Cruzar 500 TB de logs | EMR |
@@ Sintaxe do Logs Insights|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax.html
@@ Index State Management|https://docs.aws.amazon.com/opensearch-service/latest/developerguide/ism.html`);

I('3.4.1', 'Checar a qualidade durante o processamento', T`**No Glue ETL**, a transformação **EvaluateDataQuality** avalia os dados na memória, antes de gravar:
    regras = """Rules = [ IsComplete "valor", IsUnique "pedido_id" ]"""
    resultado = EvaluateDataQuality().process_rows(
        frame=dados, ruleset=regras,
        publishing_options={"dataQualityEvaluationContext": "vendas",
                            "enableDataQualityCloudWatchMetrics": True,
                            "enableDataQualityResultsPublishing": True})
    linhas = resultado["rowLevelOutcomes"].toDF()
    boas = linhas.filter("DataQualityEvaluationResult = 'Passed'")
**rowLevelOutcomes** marca cada linha como aprovada ou reprovada. Regras sobre o conjunto, como RowCount, não têm resultado por linha.
**O que fazer com o reprovado**
| Estratégia | Quando |
| Parar o job | Dado crítico, como financeiro |
| Separar em quarentena e seguir | O caso mais comum |
| Marcar com uma coluna | O consumidor decide |
| Corrigir com regra conhecida | Padronização simples |
**Checagem de vazio em cada ferramenta**
| Onde | Como |
| Spark | df.filter(F.col("valor").isNull()) |
| Athena | count_if(valor IS NULL) |
| DQDL | IsComplete "valor" ou Completeness "valor" > 0.95 |
| DataBrew | Regra de valores ausentes |
| Redshift | NOT NULL na tabela, imposto na carga |
Texto vazio não é NULL. Um CSV com campo vazio pode chegar como ''. Verifique os dois.
**Onde verificar**: na **entrada** (formato e schema), na **transformação** (regras de negócio) e na **saída** (totais e unicidade). Quanto antes, mais barato o conserto.
@@ Qualidade no ETL|https://docs.aws.amazon.com/glue/latest/dg/tutorial-data-quality.html
@@ EvaluateDataQuality|https://docs.aws.amazon.com/glue/latest/dg/data-quality-gs-studio.html`);

I('3.4.2', 'Definir regras de qualidade', T`**DQDL, a linguagem do Glue Data Quality**
| Regra | Verifica |
| IsComplete "col" | Nenhum nulo |
| Completeness "col" > 0.95 | Ao menos 95% preenchido |
| IsUnique "col" | Sem repetição |
| IsPrimaryKey "col" | Única e completa |
| ColumnValues "uf" in ["SP", "RJ"] | Lista permitida |
| ColumnValues "email" matches ".+@.+" | Expressão regular |
| ColumnLength "cpf" = 11 | Tamanho |
| RowCount > 1000 | Volume mínimo |
| ColumnCorrelation "a" "b" > 0.8 | Relação entre colunas |
| ReferentialIntegrity "cliente" "clientes.id" = 1.0 | Todo cliente existe na outra tabela |
| DataFreshness "data" <= 24 hours | Atualidade |
| CustomSql "SELECT count(*) FROM primary WHERE valor < 0" = 0 | O que você quiser |
**Regras dinâmicas**: comparam com o passado, sem número fixo.
    Rules = [ RowCount > avg(last(10)) * 0.8 ]
**Analyzers** coletam estatísticas sem aprovar nem reprovar, e alimentam a **detecção de anomalias**.
**Regras compostas** usam and e or.
**No DataBrew**
- O **ruleset** fica ligado a um dataset e é avaliado no **profile job**.
- Cada regra tem uma condição e um **limite**, como "ao menos 98% das linhas".
- O resultado sai no relatório, no EventBridge e no console.
**Como começar**: rode a **recomendação automática**, revise e ajuste. A recomendação descreve os dados **como estão**, inclusive os erros.
**Como escolher limites**: pergunte à área de negócio o que é aceitável. Exigir 100% em um campo opcional só cria alarme falso.
@@ Referência DQDL|https://docs.aws.amazon.com/glue/latest/dg/dqdl.html
@@ Regras no DataBrew|https://docs.aws.amazon.com/databrew/latest/dg/profile.data-quality-rules.html`);

I('3.4.3', 'Investigar a consistência dos dados', T`Consistência é o mesmo fato aparecer **igual** em todos os lugares.
| Tipo | Exemplo de quebra |
| Entre sistemas | 1.000 vendas no app, 990 no warehouse |
| Entre colunas | Data de entrega antes da compra |
| Entre tabelas | Pedido de um cliente que não existe |
| No tempo | O total de ontem mudou hoje sem motivo |
| De formato | SP, São Paulo e sao paulo |
**Reconciliar em camadas, da mais barata para a mais cara**
- Contagem de linhas por dia.
- Soma de valores por dia.
- **Checksum** por grupo.
- Comparação linha a linha, só onde houve diferença.
    SELECT coalesce(o.dia, d.dia) AS dia, o.linhas AS origem, d.linhas AS destino
    FROM origem o FULL OUTER JOIN destino d ON o.dia = d.dia
    WHERE o.linhas IS DISTINCT FROM d.linhas;
**DataBrew na investigação**: o **data profile** mostra valores distintos, mais frequentes, atípicos e correlações. Ver três grafias de um estado na lista de frequentes é o jeito mais rápido de achar o problema.
**Regra de comparação no Glue**: **DatasetMatch** compara dois conjuntos, e **RowCountMatch** compara contagens.
**DMS**: a **validação de dados** compara origem e destino durante a migração e registra as diferenças em uma tabela de controle no destino.
| Causa comum | Pista |
| Fuso horário | Diferença só perto da meia-noite |
| Dados atrasados | O dia recente aumenta depois |
| Reprocessamento sem limpar | Exatamente o dobro |
| Arredondamento | Diferença de centavos. Use decimal, não float |
| Exclusões não replicadas | O destino tem a mais |
> Defina qual é a **fonte da verdade** de cada dado antes de corrigir. Sem isso, as equipes corrigem em sentidos opostos.
@@ Perfil no DataBrew|https://docs.aws.amazon.com/databrew/latest/dg/jobs.profile.html
@@ Validação no DMS|https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Validating.html`);

I('3.4.4', 'Técnicas de amostragem', T`Amostrar é estudar uma parte para concluir sobre o todo, com menos custo e tempo.
| Técnica | Vantagem | Risco |
| Aleatória simples | Sem viés, fácil | Pode perder grupos raros |
| Estratificada | Garante todos os grupos | Precisa conhecer os grupos |
| Sistemática (1 a cada N) | Simples em fluxo | Viés se houver ciclo no dado |
| Conglomerado | Barata: lê arquivos ou lojas inteiras | Grupos diferentes entre si distorcem |
| Primeiras N linhas | Rapidíssima | **Quase sempre enviesada**, porque os dados costumam vir ordenados |
| Reservatório | Amostra justa de um stream de tamanho desconhecido | Exige código |
**Como fazer**
    -- Athena: cada linha tem 10% de chance. Le tudo
    SELECT * FROM vendas TABLESAMPLE BERNOULLI (10);
    -- Athena: escolhe pedacos inteiros. Le menos
    SELECT * FROM vendas TABLESAMPLE SYSTEM (10);
    # Spark
    df.sample(fraction=0.1, seed=42)
    df.sampleBy("regiao", fractions={"Norte": 0.5, "Sul": 0.1}, seed=42)
**BERNOULLI ou SYSTEM?** O primeiro é mais justo, e o custo de leitura é o da tabela inteira. O segundo é mais barato e menos preciso.
**No DataBrew**, o projeto usa as primeiras N linhas ou uma amostra aleatória. O padrão é pequeno, de 500 linhas.
**No crawler**, o tamanho da amostra define quantos arquivos ler por pasta.
**Fixe a semente (seed)** para repetir o resultado.
**Quando não amostrar**: verificar **unicidade** e **integridade referencial**, procurar um registro específico ou fechar valores financeiros. Uma duplicata rara some na amostra.
> Fraude é 0,1% dos dados. Uma amostra simples quase não a mostra. Use a **estratificada**.
@@ SELECT no Athena|https://docs.aws.amazon.com/athena/latest/ug/select.html
@@ Amostras no DataBrew|https://docs.aws.amazon.com/databrew/latest/dg/projects.html`);

I('3.4.5', 'Tratar data skew', T`**Skew** é a distribuição desigual: uma partição com muito mais dados que as outras. O trabalho todo espera a mais lenta.
**Reconhecer**
| Onde | Sinal |
| Spark UI | Tarefa máxima muito acima da mediana |
| Métricas do Glue | Um executor ativo, os outros parados |
| Redshift | skew_rows alto em SVV_TABLE_INFO |
| Kinesis | Um shard no limite, média baixa |
| DynamoDB | Throttling com capacidade sobrando |
    SELECT cliente, count(*) AS n FROM vendas GROUP BY cliente ORDER BY n DESC LIMIT 10;
Essa consulta já mostra a chave culpada. Confira também os **nulos**: todos vão para a mesma partição.
**Soluções no Spark**
| Técnica | Quando |
| Filtrar nulos antes do join | A chave quente é NULL |
| **Broadcast join** | Uma tabela cabe na memória. Elimina o shuffle |
| **AQE skew join** | Primeira tentativa, sem mudar código |
| **Salting** | Join ou agregação com chave muito quente |
| Separar a chave quente | Uma ou duas chaves dominam |
| Agregação em duas etapas | groupBy com sal, depois sem |
    spark.conf.set("spark.sql.adaptive.enabled", "true")
    spark.conf.set("spark.sql.adaptive.skewJoin.enabled", "true")
    from pyspark.sql.functions import broadcast
    r = vendas.join(broadcast(lojas), "loja_id")
**No Redshift**: troque a DISTKEY por uma coluna com mais variedade, ou use EVEN. Skew de **processamento** pode existir com dados bem distribuídos, quando o filtro atinge um só slice.
**No Kinesis**: chave mais variada, ou dividir o shard quente. Se a ordem não importa, use chave aleatória.
**No DynamoDB**: sufixo na chave (cliente#1 a cliente#10). A leitura consulta os dez e junta.
**No S3 e Athena**: arquivos de tamanhos muito diferentes também desequilibram.
> Mais máquinas não resolvem skew. A tarefa grande continua em **uma** máquina.
@@ Skew no Glue|https://docs.aws.amazon.com/prescriptive-guidance/latest/tuning-aws-glue-for-apache-spark/optimize-shuffles.html
@@ Write sharding|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-sharding.html`);
