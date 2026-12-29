// Teoria detalhada: habilidades oficiais do Domínio 3.
I('3.1.1', 'Orquestrar pipelines com MWAA e Step Functions', T`Um pipeline é uma receita com ordem: não se assa o bolo antes de misturar a massa. O **orquestrador** é quem lê a receita, chama cada etapa na hora certa e decide o que fazer quando uma falha. Ele não processa os dados: manda o Glue, o EMR ou o Redshift processarem.
**Como o MWAA é montado**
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
**Lendo o DAG acima**
- schedule="0 6 * * *": todo dia às 6h, em **UTC** por padrão. São 3h em Brasília.
- catchup=False: se a data inicial é antiga, não executa todos os dias passados de uma vez.
- retries=2: falhou, tenta mais duas vezes, com 5 minutos de intervalo.
- {{ ds }}: a data da execução. É ela que permite reprocessar um dia antigo com o mesmo código.
- espera >> carga: a carga só começa depois do sensor.
**A mesma ideia no Step Functions**
    {
      "StartAt": "Carga",
      "States": {
        "Carga": {
          "Type": "Task",
          "Resource": "arn:aws:states:::glue:startJobRun.sync",
          "Parameters": { "JobName": "guia-vendas" },
          "Retry": [{ "ErrorEquals": ["States.ALL"], "IntervalSeconds": 60, "MaxAttempts": 2, "BackoffRate": 2 }],
          "Catch": [{ "ErrorEquals": ["States.ALL"], "Next": "Avisar" }],
          "End": true
        },
        "Avisar": { "Type": "Task", "Resource": "arn:aws:states:::sns:publish",
          "Parameters": { "TopicArn": "arn:aws:sns:us-east-1:111122223333:falhas", "Message": "Carga falhou" }, "End": true }
      }
    }
**Caso resolvido**: "a equipe tem 80 DAGs em servidores próprios e quer parar de cuidar deles". A resposta é **MWAA**: os DAGs são reaproveitados. Reescrever tudo no Step Functions funcionaria, mas não é o menor esforço.
**Backfill** é reprocessar datas passadas. No Airflow, é um recurso pronto. No Step Functions, você inicia uma execução por data, por exemplo com um estado Map.
@@ Ambiente do MWAA|https://docs.aws.amazon.com/mwaa/latest/userguide/create-environment.html
@@ DAGs no MWAA|https://docs.aws.amazon.com/mwaa/latest/userguide/configuring-dag-folder.html`);

I('3.1.2', 'Diagnosticar fluxos gerenciados', T`Diagnosticar é fazer perguntas em ordem, da mais barata para a mais cara: **a execução começou?** Em que etapa parou? Qual foi a mensagem? O que mudou desde a última vez que funcionou?
**MWAA: cinco grupos de log no CloudWatch**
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
**Caso resolvido no MWAA**: todas as tarefas ficam em queued, e nada falha.
- O scheduler está vivo? O log mostra que sim, ele agenda.
- Há workers livres? Dez sensores estão rodando no modo **poke** e ocupam todas as vagas.
- Eles esperam arquivos que dependem de tarefas que estão na fila. Ninguém avança.
- Correção: mode="reschedule" ou operador deferrable. Aumentar o número máximo de workers só adia o problema.
**Caso resolvido no Step Functions**: a tarefa do Glue aparece com sucesso em 2 segundos, e o passo seguinte falha por falta de dados.
- A integração foi chamada **sem .sync**: o Step Functions só pediu o início do job e seguiu.
- Troque para startJobRun**.sync**. A role da máquina de estados precisa de permissão para acompanhar o job.
**Onde olhar no Step Functions**
| Recurso | Mostra |
| Grafo da execução | A etapa que falhou, em vermelho |
| Entrada e saída do estado | O dado que chegou, e o que saiu |
| Histórico de eventos | Cada tentativa, com horário |
| CloudWatch Logs | Obrigatório para investigar o tipo **Express** |
**Falhou por um motivo passageiro?** Retry com backoff. **Falhou por dado ruim?** Repetir não ajuda: use Catch e desvie para a quarentena. **Falhou na última etapa?** Corrija a causa e use o **redrive**, que recomeça dali.
**Limite que surpreende**: uma execução Standard aceita **25.000 eventos** no histórico. Um laço longo estoura. Divida em execuções filhas ou use o Map distribuído.
@@ Problemas no MWAA|https://docs.aws.amazon.com/mwaa/latest/userguide/troubleshooting.html
@@ Erros no Step Functions|https://docs.aws.amazon.com/step-functions/latest/dg/concepts-error-handling.html`);

I('3.1.3', 'Chamar a AWS pelo código (SDK)', T`Tudo o que o console faz é uma chamada de API. O **SDK** deixa o seu código fazer as mesmas chamadas. Em Python, ele se chama **boto3**. O que muda em relação a uma função comum: a rede pode falhar, a resposta pode vir em partes e o trabalho pode continuar depois da resposta.
**Ordem em que o boto3 procura credenciais** (resumo): parâmetros no código, variáveis de ambiente, arquivos de perfil e, por fim, a **role** do serviço. Na AWS, não configure nada: a role já funciona.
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
**Paginação: o erro silencioso**. Muitas APIs devolvem um número limitado de itens. list_objects_v2 devolve até 1.000. Sem paginar, seu código processa os primeiros 1.000 arquivos, ignora o resto e **não dá erro**.
    s3 = boto3.client("s3")
    total = 0
    for pagina in s3.get_paginator("list_objects_v2").paginate(Bucket="dados", Prefix="vendas/"):
        for obj in pagina.get("Contents", []):
            total += obj["Size"]
**Repetição automática**. O SDK já repete erros passageiros, com espera crescente e um pouco de acaso (**jitter**), para os clientes não voltarem todos juntos. O modo padrão atual é **standard**, com 3 tentativas no total. Para mudar:
    from botocore.config import Config
    glue = boto3.client("glue", config=Config(retries={"mode": "standard", "max_attempts": 6}))
**Repetir ou não?**
| Erro | Repetir? |
| ThrottlingException, 5xx, timeout | Sim, com espera |
| AccessDenied | Não. Corrija a permissão |
| ValidationException | Não. Corrija o pedido |
| ResourceNotFound | Não, exceto se o recurso acabou de ser criado |
**Caso resolvido**: uma Lambda chama start_query_execution e lê o resultado na linha seguinte. Falha quase sempre.
- A consulta ainda está em QUEUED ou RUNNING.
- Em um script, espere em laço, como no exemplo.
- Em produção, deixe a espera com o **Step Functions**, ou reaja ao evento de término no EventBridge.
**Credenciais**: nunca escreva chaves no código. Quem lê o repositório passa a ter o acesso. Na Lambda, no Glue e no EC2, a role entrega credenciais temporárias sozinha.
> Esperar dentro da Lambda paga pela espera. Prefira Step Functions com .sync ou um evento de término.
@@ Credenciais no boto3|https://docs.aws.amazon.com/boto3/latest/guide/credentials.html
@@ Retries no boto3|https://docs.aws.amazon.com/boto3/latest/guide/retries.html`);

I('3.1.4', 'Processar com EMR, Redshift e Glue', T`Os três serviços processam grandes volumes, mas partem de lugares diferentes. O **Glue** esconde o cluster. O **EMR** entrega o cluster. O **Redshift** processa onde os dados do warehouse já estão.
**EMR**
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
**Escolher pelo enunciado**
| Situação | Serviço |
| ETL em Spark, sem cuidar de servidor | Glue |
| Código Spark, Hive, HBase ou Presto já pronto, com ajustes finos | EMR |
| Dados já no warehouse, transformação em SQL | Redshift |
| Spark sem cluster, mas com controle da versão e do tamanho | EMR Serverless |
**Caso resolvido**: à noite, um processo carrega, limpa e resume vendas dentro do Redshift. Hoje são 12 comandos rodados à mão.
    CREATE OR REPLACE PROCEDURE carga_diaria(p_dia date) AS $$
    BEGIN
      DELETE FROM resumo WHERE dia = p_dia;
      INSERT INTO resumo
      SELECT data, loja_id, sum(valor) FROM vendas WHERE data = p_dia GROUP BY 1, 2;
    END;
    $$ LANGUAGE plpgsql;
    CALL carga_diaria('2026-09-14');
- O DELETE antes do INSERT permite rodar o mesmo dia duas vezes sem duplicar.
- Uma agenda no query editor v2, ou o EventBridge com a **Data API**, faz a chamada.
**Data API do Redshift**: executa SQL por chamada HTTP, sem conexão aberta nem driver. É a forma indicada para a Lambda. Ela é assíncrona e devolve um id.
**Timeout do Glue**: sem um valor definido, são **2.880 minutos** (48 horas) até a versão 4.0 e **480 minutos** (8 horas) a partir da 5.0. O máximo é de 7 dias.
**Mudou na AWS**: as UDFs em **Python** do Redshift deixaram de ter suporte após 30/06/2026. Use UDF em SQL ou Lambda UDF.
**Cluster do EMR: fixo ou passageiro?** Para um job por noite, crie, processe e termine (**transient**), com os dados no S3. Para uso o dia todo, um cluster fixo evita o tempo de partida.
> O timeout padrão de um job do Glue é longo. Defina um menor, para um job travado não gerar conta alta.
@@ Steps do EMR|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-work-with-steps.html
@@ Stored procedures|https://docs.aws.amazon.com/redshift/latest/dg/stored-procedure-overview.html
@@ Propriedades de um job do Glue|https://docs.aws.amazon.com/glue/latest/dg/add-job.html
@@ Data API do Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/data-api.html`);

I('3.1.5', 'Manter APIs de dados', T`Uma API é um **contrato**: quem usa confia que o endereço, os campos e os erros continuarão iguais. Por dentro, você pode trocar o Athena pelo Redshift. Por fora, ninguém deve notar.
Criar a API é o começo. Manter significa mudar sem quebrar quem usa.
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
**Caso resolvido**: a API de vendas demora 9 segundos e, às vezes, devolve 504.
- Latency de 9 s e IntegrationLatency de 8,9 s: o problema está **atrás** da API.
- A Lambda consulta o Athena a cada pedido, e os dados mudam uma vez por dia.
- Primeira melhora: **cache** no stage, com TTL de uma hora. O segundo pedido igual volta em milissegundos.
- Segunda melhora: um job diário grava o resumo no **DynamoDB**, e a Lambda lê por chave.
- Para relatórios realmente longos: devolva um id e entregue o arquivo no S3 depois.
**Lançar uma versão sem susto**
- Publique a versão 13 da Lambda. O alias prod continua na 12.
- Mude o alias para enviar **10%** do tráfego para a 13.
- Observe os erros e a latência por algum tempo.
- Tudo bem? 100%. Deu erro? Volte o alias, sem novo deploy.
**Proteger quem está atrás**
| Recurso | Protege de |
| Throttling no stage | Pico geral |
| Plano de uso com API key | Um cliente que chama demais |
| Validação do pedido | Chamadas inválidas, barradas antes da Lambda |
| Cache | Pedidos repetidos |
**API key não é login.** Ela identifica o cliente para contar uso. Quem prova identidade é o IAM, o Cognito ou um authorizer.
**RDS atrás de uma Lambda**: cada execução abre uma conexão, e o banco se esgota em um pico. O **RDS Proxy** mantém um grupo de conexões e as reaproveita.
@@ Implantações|https://docs.aws.amazon.com/apigateway/latest/developerguide/how-to-deploy-api.html
@@ Métricas|https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-metrics-and-dimensions.html`);

I('3.1.6', 'Preparar dados: DataBrew e Unified Studio', T`Boa parte do tempo de um projeto de dados vai para a limpeza. Estas ferramentas existem para que **quem conhece o dado** limpe sem depender de quem programa. A lógica é igual em todas: experimentar em uma amostra, gravar os passos e aplicar ao conjunto inteiro.
**Glue DataBrew**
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
**Caso resolvido no DataBrew**: uma analista recebe um CSV por semana, com datas misturadas, estados escritos de três formas e CPF exposto.
- Cria o **dataset** apontando para a pasta do S3, com um padrão no nome para pegar os arquivos novos.
- Abre um **project**: a tela mostra 500 linhas e, no topo de cada coluna, a distribuição dos valores.
- Padroniza as datas, junta as grafias de estado e mascara o CPF. Cada clique vira um passo da **receita**.
- **Publica** a receita, que ganha o número 1.0.
- Cria um **recipe job** com agenda semanal e saída em Parquet.
- Um **profile job** com ruleset confere se restou algum estado fora da lista.
**Amostra**: 500 linhas por padrão, até 5.000. Se o problema está na linha 80 mil, você não o verá na tela. O job, sim, processa tudo.
**DataBrew ou Glue Studio?**
| | DataBrew | Glue Studio |
| Público | Analista | Engenharia |
| Interface | Parecida com uma planilha | Diagrama de etapas |
| Gera código? | Não, gera receita | Sim, PySpark ou Scala editável |
| Joins e várias fontes | Simples | Completo |
| Streaming | Não | Sim |
**Unified Studio na prática**: a administração cria um **projeto** para a área de vendas. As pessoas entram com o login corporativo e encontram, no mesmo lugar, SQL, notebooks, fluxos visuais e o catálogo. O ganho é não precisar pedir acesso serviço por serviço.
**Mudou na AWS**: o Data Wrangler, antes no SageMaker Studio Classic, faz parte do **SageMaker Canvas**.
> A amostra do projeto pode não ter o caso ruim. Rode o profile job com os dados completos antes de confiar na receita.
@@ DataBrew|https://docs.aws.amazon.com/databrew/latest/dg/what-is.html
@@ Unified Studio|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/what-is-sagemaker-unified-studio.html`);

I('3.1.7', 'Consultar dados com Athena', T`O Athena é um motor de consulta **sem banco**: os dados ficam no S3, e ele lê, responde e vai embora. Não há servidor, e a cobrança comum é pelo que foi **lido**. Por isso, escrever a consulta bem é também cuidar da conta.
**Tipos de comando**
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
**Caso resolvido**: a mesma pergunta, três contas. A tabela tem 1 TB em CSV.
| Consulta | Lê |
| SELECT * FROM vendas LIMIT 10, em CSV | Pode ler bem mais do que as 10 linhas |
| SELECT sum(valor) com filtro de um mês, CSV particionado | Cerca de 1/12 |
| A mesma, em Parquet particionado | Só a coluna valor daquele mês |
A conversão é um comando só:
    CREATE TABLE vendas_parquet
    WITH (format = 'PARQUET', partitioned_by = ARRAY['mes'],
          external_location = 's3://bucket/vendas_parquet/')
    AS SELECT pedido_id, valor, regiao, mes FROM vendas_csv;
- As colunas de partição vêm **por último** no SELECT.
- Um CTAS grava até **100 partições**. Para mais, complete com INSERT INTO em blocos.
**Reaproveitar resultados** (query result reuse): se a mesma consulta rodou há pouco, o Athena devolve o resultado guardado, sem ler de novo. O prazo padrão é de 60 minutos, e o máximo, de 7 dias. Bom para painéis.
**Erros comuns**
| Mensagem | Causa |
| No output location provided | Falta o local de resultados |
| Query exhausted resources at this scale factor | Join ou ORDER BY grande demais. Filtre antes, ponha a tabela maior à **esquerda** |
| HIVE_PARTITION_SCHEMA_MISMATCH | Partição com tipo diferente da tabela |
| TOO_MANY_OPEN_PARTITIONS | Passou de 100 partições em uma gravação |
**Separar equipes**: um workgroup para cada, com limite por consulta, local de resultado próprio e tags de custo. A política do IAM diz quem usa qual.
> LIMIT **não garante** que menos dados sejam lidos e cobrados. Filtro de partição e escolha de colunas, sim.
@@ Workgroups|https://docs.aws.amazon.com/athena/latest/ug/workgroups-manage-queries-control-costs.html
@@ Prepared statements|https://docs.aws.amazon.com/athena/latest/ug/querying-with-prepared-statements.html
@@ Reaproveitar resultados no Athena|https://docs.aws.amazon.com/athena/latest/ug/reusing-query-results.html
@@ Limites do CTAS|https://docs.aws.amazon.com/athena/latest/ug/ctas-considerations-limitations.html`);

I('3.1.8', 'Automatizar com Lambda', T`A Lambda é uma função que dorme até algo acontecer. Um arquivo chega, ela acorda, faz uma tarefa curta e volta a dormir. Em dados, ela raramente é o motor pesado. É a **cola** entre os serviços.
**Três formas de chamar**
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
**Caso resolvido**: arquivos chegam ao S3 e devem ser carregados no Redshift, sem duplicar.
- O S3 envia o evento para uma fila **SQS**, e não direto para a Lambda. Um pico vira fila, e nada se perde.
- A Lambda lê o lote, valida o nome e o tamanho.
- Grava a chave do arquivo no DynamoDB com a condição "não existe". Se já existe, ignora.
- Chama o COPY pela **Data API** e termina. Ela não espera a carga.
- O término da consulta gera um evento, que atualiza o estado.
- Mensagens que falham várias vezes vão para a **DLQ**, com alarme.
**O laço infinito**: a função é acionada por arquivos do bucket e grava **no mesmo** bucket. Cada saída dispara outra execução. Use outro bucket ou, no mínimo, prefixos diferentes para entrada e saída.
**Limites para decidir**
| Limite | Valor |
| Tempo | 30 minutos. Materiais antigos citam 15 |
| Memória | Até 10.240 MB, com CPU proporcional |
| /tmp | De 512 MB a 10.240 MB |
| Resposta síncrona | 6 MB |
| Evento assíncrono | 1 MB |
| Execuções simultâneas | 1.000 por região, com aumento a pedido |
**Assíncrona falhou?** A Lambda tenta mais duas vezes, com 1 e 2 minutos de espera. Depois, o evento é descartado, a menos que haja uma **DLQ** ou um **destino OnFailure**. O destino guarda também o erro, e por isso costuma ser melhor.
**Mais memória pode custar menos**: com o dobro de memória, a função também ganha CPU. Se terminar em menos da metade do tempo, sai mais barata.
> Dentro de uma VPC, a Lambda perde a saída direta para a internet e para APIs públicas da AWS. Precisa de NAT ou de VPC endpoints.
@@ Formas de chamar|https://docs.aws.amazon.com/lambda/latest/dg/lambda-invocation.html
@@ Erros na chamada assíncrona|https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-error-handling.html
@@ Limites da Lambda|https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html`);

I('3.1.9', 'Gerenciar eventos e agendas', T`Há dois jeitos de começar um trabalho: **pelo relógio** ("todo dia às 6h") e **pelo acontecimento** ("quando o arquivo chegar"). O EventBridge faz os dois. O erro clássico é usar o relógio para adivinhar quando algo aconteceu.
**Três partes do EventBridge**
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
**Caso resolvido**: o job roda às 6h, mas o parceiro às vezes entrega às 6h20. Nesses dias, o relatório sai vazio.
- Adiar para as 7h só torna o erro mais raro.
- Reaja à **chegada**: ative o EventBridge no bucket e crie a regra com o padrão acima.
- E se o arquivo não chegar? Uma agenda às 9h verifica se houve carga e **avisa**.
- O melhor desenho usa os dois: o evento dispara, e o relógio confere.
**Regra, Scheduler ou Pipes?**
| Necessidade | Use |
| Um evento, vários destinos | Regra |
| Horário com fuso, ou disparo único em uma data | Scheduler |
| Levar mensagens de uma fila a um destino, com filtro | Pipes |
| Aviso simples para muitos assinantes | SNS |
**Chegou o arquivo, mas ele está completo?** Quando são vários arquivos, combine um **arquivo de sinal**, como _SUCCESS, gravado por último. A regra observa só ele.
**Evento repetido e fora de ordem**: a entrega é de **ao menos uma vez**. O destino precisa aguentar repetição, com um id já processado ou uma gravação que substitui.
**Testar o padrão** evita horas de dúvida:
    aws events test-event-pattern --event-pattern file://padrao.json --event file://evento.json
**Guardar e repetir**: o **archive** do EventBridge guarda eventos, e o **replay** os envia de novo. Serve para reprocessar depois de corrigir um defeito no destino.
@@ Padrões|https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-patterns.html
@@ Pipes|https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-pipes.html
@@ Archive e replay|https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-archive.html`);

I('3.2.1', 'Visualizar dados', T`Um painel existe para responder a uma pergunta e provocar uma decisão. Antes do gráfico, defina **quem olha, com que frequência e o que fará com o número**. Isso decide também a tecnologia: atualização por hora pede uma coisa, por segundo pede outra.
**QuickSight (Quick Sight): o caminho**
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
**Caso resolvido**: 300 gerentes abrem o painel de vendas toda manhã. Ele lê o Athena direto e está lento e caro.
- Cada abertura gera consultas novas sobre os mesmos dados.
- Importe para o **SPICE** e agende a atualização para depois da carga, ou dispare-a pela API no fim do pipeline.
- Use atualização **incremental** com janela de 7 dias, para reler só o recente.
- Ative **row-level security**: um dataset de regras com usuário e região.
- O custo no Athena cai de 300 leituras para uma por dia.
**Limites do SPICE**: até 2 bilhões de linhas ou 2 TB por dataset na edição Enterprise, e 25 milhões ou 25 GB na Standard. Acima disso, agregue antes ou use direct query. No direct query, um gráfico que leva mais de **2 minutos** falha.
**Exemplo do dataset de regras**
| UserName | regiao |
| ana | Sul |
| bruno | Sul,Norte |
| diretoria | (vazio: vê tudo) |
Quem **não aparece** na lista não vê nada. **Column-level security** esconde colunas, como salário.
**Qual ferramenta?**
| Necessidade | Escolha |
| Painel de negócio | QuickSight |
| CPU, filas, erros em tempo real | CloudWatch dashboards ou Managed Grafana |
| Busca em logs | OpenSearch Dashboards |
| Conhecer um dataset novo | DataBrew |
**Um bom painel** começa pelo número principal, mostra a comparação (mês anterior, meta) e só depois o detalhe. Eixo de barras começa em zero. Cor destaca, não decora.
@@ SPICE|https://docs.aws.amazon.com/quick/latest/userguide/spice.html
@@ Limites do SPICE e do direct query|https://docs.aws.amazon.com/quicksight/latest/user/data-source-limits.html
@@ Row-level security|https://docs.aws.amazon.com/quicksight/latest/user/restrict-access-to-a-data-set-using-row-level-security.html`);

I('3.2.2', 'Verificar e limpar dados', T`Limpar sem verificar é adivinhar. A ordem é: **medir** o problema, **decidir** a regra com quem conhece o negócio, **aplicar** e **medir de novo**. Assim você sabe o que mudou e consegue explicar.
**Consultas de verificação no Athena**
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
**Caso resolvido**: vendas com 10.000 linhas e 9.700 pedidos distintos.
- São duplicatas exatas ou versões do mesmo pedido? Olhe alguns casos:
    SELECT pedido_id, count(*) AS vezes, count(DISTINCT valor) AS valores
    FROM vendas GROUP BY pedido_id HAVING count(*) > 1 LIMIT 20;
- valores = 1: repetição da carga. valores = 2: o pedido foi **alterado**, e a versão certa é a mais nova.
- Guarde só a última de cada um:
    CREATE TABLE vendas_limpo AS
    SELECT pedido_id, valor, atualizado FROM (
      SELECT *, row_number() OVER (PARTITION BY pedido_id ORDER BY atualizado DESC) AS n
      FROM vendas) t
    WHERE n = 1;
- Confira: 9.700 linhas, e a soma mudou o quanto se esperava.
**Preencher nulos muda o resultado**. Idades 20, 30 e nulo:
| Tratamento | Média |
| Ignorar o nulo (AVG faz isso) | 25 |
| Trocar por zero | 16,7 |
| Trocar pela média | 25, mas com menos variação do que a real |
Zero significa "zero", não "não sei". Só use quando for verdade.
**Média ou mediana?** Salários 2, 3, 3, 4 e 100 mil: a média é 22,4 mil, e a mediana, 3 mil. Com valores extremos, a mediana representa melhor.
**Achar atípicos com um critério**: o **IQR** marca o que passa de 1,5 vez a distância entre o primeiro e o terceiro quartil. O **z-score** marca o que está a mais de 3 desvios da média. Os dois apontam candidatos, não culpados.
> Preserve o dado original. Limpe em outra camada, para poder refazer quando a regra mudar.
@@ Funções no Athena|https://docs.aws.amazon.com/athena/latest/ug/functions.html
@@ Data Wrangler|https://docs.aws.amazon.com/sagemaker/latest/dg/data-wrangler.html`);

I('3.2.3', 'SQL e views no Redshift e no Athena', T`SQL descreve **o que** você quer, e o motor decide **como** buscar. Quase todos os resultados errados vêm de três lugares: join que multiplica, filtro no lugar errado e nulo esquecido.
**Tipos de join**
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
**O join que multiplica, com números**: o pedido 1 vale 100 e tem 2 itens e 2 pagamentos.
- Juntando pedido, itens e pagamentos, saem 2 x 2 = **4 linhas**.
- sum(pedido.valor) dá **400**, e não 100.
- Correção: some itens e pagamentos **por pedido** em CTEs separadas, e só então junte.
    WITH pag AS (SELECT pedido_id, sum(valor) AS pago FROM pagamentos GROUP BY pedido_id)
    SELECT p.pedido_id, p.valor, coalesce(pag.pago, 0) AS pago
    FROM pedidos p LEFT JOIN pag ON pag.pedido_id = p.pedido_id;
**LEFT que vira INNER**
| Consulta | Clientes sem pedido em setembro |
| LEFT JOIN pedidos ... WHERE pedidos.mes = '09' | Somem: o nulo não passa no filtro |
| LEFT JOIN pedidos ON ... AND pedidos.mes = '09' | Continuam, com nulo |
**NOT IN com nulo**: se a lista tem um único NULL, NOT IN não devolve **nada**. Prefira NOT EXISTS.
**Qual tipo de view?**
| Necessidade | Escolha |
| Esconder complexidade ou colunas | View comum |
| Consultar tabela externa do Spectrum | Late binding |
| Trocar a tabela por outra sem quebrar a view | Late binding |
| Agregação pesada e repetida | Materializada |
| Resultado fixo de uma data | CTAS |
**Permissão na late binding**: ela é uma exceção à regra acima. Quem consulta precisa de permissão também nos **objetos de baixo**.
**Uma view na outra**: empilhar cinco views esconde o custo. O plano final pode ler a mesma tabela várias vezes. Confira com EXPLAIN.
@@ CREATE VIEW no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/r_CREATE_VIEW.html
@@ QUALIFY|https://docs.aws.amazon.com/redshift/latest/dg/r_QUALIFY_clause.html
@@ Views no Athena|https://docs.aws.amazon.com/athena/latest/ug/views.html`);

I('3.2.4', 'Explorar dados com notebooks Spark no Athena', T`SQL é ótimo para uma pergunta. Quando a análise vira uma **conversa** (carregar, olhar, transformar, desenhar, voltar atrás), um notebook ajuda: cada célula guarda um passo e o seu resultado.
O **Athena para Apache Spark** roda PySpark em notebook, sem cluster e com início em segundos.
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
**Como o Spark trabalha**: transformações são **preguiçosas**. filter, select e groupBy só montam o plano. Nada é lido até uma **ação**, como show, count ou write.
| Transformação (não executa) | Ação (executa) |
| filter, select, withColumn | show |
| groupBy, join | count |
| orderBy | write |
Por isso, um erro de caminho ou de dado pode aparecer só no show, várias células depois. E cada ação refaz o plano desde o início. Se você usa o mesmo DataFrame várias vezes, guarde-o com **df.cache()**.
**Caso resolvido**: uma cientista quer entender por que o valor médio caiu.
    from pyspark.sql import functions as F
    df = spark.table("guia.vendas").where("mes >= '2026-07'")
    por_mes = (df.groupBy("mes", "canal")
                 .agg(F.avg("valor").alias("media"), F.count("*").alias("n"))
                 .orderBy("mes", "canal"))
    por_mes.show()
- A média por canal não mudou. O que mudou foi a **proporção**: o canal com valor menor cresceu.
- Esse efeito (a média geral muda sem que os grupos mudem) só aparece ao separar os grupos.
**Cuidado com toPandas() e collect()**: eles trazem **tudo** para o driver. Agregue ou use limit antes.
**Conta da sessão**: 20 DPUs abertas por 2 horas são 40 DPU-horas, mesmo que você só tenha rodado 10 minutos de código. O tempo ocioso configurado corta isso.
**Erros de quem começa**: usar um workgroup de SQL, que não abre notebooks, e esquecer o acesso do **workgroup Spark** ao bucket e à chave KMS.
> "Analisar interativamente com PySpark, sem gerenciar infraestrutura": Athena para Spark. "Criar um pipeline Spark recorrente": Glue.
@@ Athena para Spark|https://docs.aws.amazon.com/athena/latest/ug/notebooks-spark.html
@@ Começar|https://docs.aws.amazon.com/athena/latest/ug/notebooks-spark-getting-started.html`);

I('3.2.5', 'Provisionado ou serverless: as trocas', T`Provisionar é **alugar uma casa**: preço fixo, use ou não. Serverless é **hotel**: paga por noite, mais caro por noite, mas nada quando você está fora. A conta depende de quantas noites você dorme lá.
| Função | Provisionado | Serverless |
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
**A conta do ponto de equilíbrio**. Suponha que o cluster custe 1 por hora ligado, e o serverless equivalente, 1,5 por hora **em uso**.
| Uso por dia | Cluster 24 h | Serverless | Mais barato |
| 2 h | 24 | 3 | Serverless |
| 8 h | 24 | 12 | Serverless |
| 16 h | 24 | 24 | Empate |
| 24 h | 24 | 36 | Cluster |
Com reserva de 1 a 3 anos, o cluster fica mais barato, e o empate chega antes. O cluster também pode ser **pausado** fora do horário. Os números são inventados: o raciocínio é o que importa.
**Caso resolvido**: "relatórios só no fechamento do mês, por três dias, com pico imprevisível, e uma equipe pequena".
- Uso raro e variável, sem gente para administrar: **Redshift Serverless**.
- Defina um máximo de RPUs e um **limite de uso**, para um erro não virar uma conta alta.
**Ajustar o Redshift Serverless**: você pode fixar a capacidade **base** em RPUs ou definir um alvo de **preço e desempenho**, e deixar a AWS escalar conforme a carga.
**E no DynamoDB?**
| Tráfego | Modo |
| Novo, sem histórico | On-demand |
| Picos repentinos | On-demand |
| Estável ou com subida gradual | Provisionado com auto scaling |
| Estável por anos | Provisionado com capacidade reservada |
O auto scaling leva alguns minutos para reagir. Um salto de 10 vezes em segundos sofre throttling antes disso.
**Misturar é permitido**: um cluster fixo para o painel do dia a dia, e um workgroup serverless para cientistas, lendo os mesmos dados por **data sharing**.
@@ Comparação no Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/serverless-console-comparison.html
@@ Capacidade no DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/capacity-mode.html`);

I('3.2.6', 'Agregação, média móvel, agrupamento e pivot', T`Agregar é **resumir**: muitas linhas viram poucas. Janela é **comparar**: cada linha continua lá e ganha uma informação sobre as vizinhas. Saber qual dos dois a pergunta pede resolve metade das questões de SQL.
Dados de exemplo: vendas por dia e região.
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
**Dados pequenos, para acompanhar**
| dia | total | media_3d | acumulado | anterior |
| 1 | 10 | 10 | 10 | nulo |
| 2 | 20 | 15 | 30 | 10 |
| 3 | 30 | 20 | 60 | 20 |
| 4 | 40 | 30 | 100 | 30 |
- media_3d: AVG com ROWS BETWEEN 2 PRECEDING AND CURRENT ROW. No dia 4: (20 + 30 + 40) / 3 = 30.
- acumulado: SUM(total) OVER (ORDER BY dia).
- anterior: LAG(total) OVER (ORDER BY dia).
Os dois primeiros dias têm média de menos dias. Para um relatório honesto, esconda-os ou avise.
**Os três melhores produtos de cada região**
    SELECT regiao, produto, total FROM (
      SELECT regiao, produto, sum(valor) AS total,
             rank() OVER (PARTITION BY regiao ORDER BY sum(valor) DESC) AS pos
      FROM vendas GROUP BY regiao, produto) t
    WHERE pos <= 3;
LIMIT 3 não serve: daria três linhas no total, e não três por região.
**Participação no total**
    SELECT regiao, sum(valor) AS total,
           100.0 * sum(valor) / sum(sum(valor)) OVER () AS pct
    FROM vendas GROUP BY regiao;
O 100.0 com ponto evita a **divisão inteira**, que devolveria zero.
**Janela vazia, OVER ()**: considera todas as linhas. **PARTITION BY** reinicia a conta em cada grupo.
**Ler o ROLLUP**: linhas com mes nulo são o subtotal do ano, e com ano e mes nulos, o total geral. A função GROUPING() distingue esse nulo de um nulo real.
> GROUP BY **reduz** as linhas. Window function **mantém** todas e acrescenta uma coluna.
@@ Janelas no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/c_Window_functions.html
@@ PIVOT|https://docs.aws.amazon.com/redshift/latest/dg/r_FROM_clause-pivot-unpivot-examples.html`);

I('3.3.1', 'Extrair logs para auditoria', T`Auditoria é responder, meses depois, **quem fez o quê, quando e de onde**, com uma prova que ninguém possa ter alterado. O ponto difícil não é a consulta: é ter ligado o log certo **antes**.
| Pergunta do auditor | Onde está | Como extrair |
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
**Caso resolvido**: em 3 de outubro, o auditor pergunta quem leu salarios.csv em 14 de setembro.
- O Event history do CloudTrail não mostra: leitura de objeto é **evento de dados**.
- Há uma trilha com eventos de dados para esse bucket? Se sim, os arquivos estão no S3.
- Consulte no Athena, com filtro na partição de data:
    SELECT eventtime, useridentity.arn, sourceipaddress
    FROM cloudtrail_logs
    WHERE timestamp = '2026/09/14' AND eventname = 'GetObject'
      AND requestparameters LIKE '%salarios.csv%';
- Se a trilha não existia, os **server access logs** podem ajudar, mas a entrega deles não é garantida.
- Se nada estava ligado, a resposta honesta é que não dá para saber. Ligue agora.
**CloudTrail ou server access logs?**
| | Eventos de dados | Server access logs |
| Custo | Por evento | Só o armazenamento |
| Identidade | Detalhada, com role e sessão | Mais simples |
| Entrega | Em média, 5 minutos | Melhor esforço, pode atrasar horas |
| Reage em tempo real? | Sim, com EventBridge | Não |
**Mudou na AWS**: o **CloudTrail Lake** não aceita novos clientes desde 31/05/2026. Quem já usava continua. Para começar agora, use trilha no S3 com Athena. Questões ainda podem citá-lo.
**Redshift**: o audit logging vem **desligado**. O destino pode ser o S3 ou o CloudWatch Logs, que permite buscar e alarmar sem montar tabela.
@@ CloudTrail no Athena|https://docs.aws.amazon.com/athena/latest/ug/cloudtrail-logs.html
@@ Auditoria no Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/db-auditing.html
@@ CloudTrail Lake|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-lake.html
@@ Server access logs|https://docs.aws.amazon.com/AmazonS3/latest/userguide/ServerLogs.html`);

I('3.3.2', 'Implantar monitoramento para rastreabilidade', T`Monitorar diz **que** algo está errado. Rastrear diz **onde** e **por quê**. Um pipeline sem rastro obriga a investigar cada etapa a cada incidente. Com um id que acompanha o lote, a investigação vira uma busca.
**Observabilidade em três partes**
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
**Caso resolvido**: o total de vendas de ontem está 2% menor.
- A tabela de controle mostra a execução abc-123:
| etapa | lidas | gravadas | rejeitadas |
| ingestao | 50.000 | 50.000 | 0 |
| limpeza | 50.000 | 48.950 | 1.000 |
| carga | 48.950 | 48.950 | 0 |
- Na limpeza, 48.950 + 1.000 = 49.950. **Faltam 50 linhas** sem explicação.
- Busque abc-123 nos logs da limpeza: um filtro novo descarta linhas sem contar.
- As 1.000 rejeitadas estão na quarentena, com o motivo.
**Log que ajuda a máquina**: escreva em JSON, com os mesmos campos sempre.
    import json, logging
    logging.getLogger().setLevel(logging.INFO)
    def registrar(execucao, etapa, **dados):
        logging.info(json.dumps({"execucao": execucao, "etapa": etapa, **dados}))
    registrar("abc-123", "limpeza", lidas=50000, gravadas=48950, rejeitadas=1000)
Depois, o Logs Insights filtra por execucao sem expressão regular.
**Métrica própria**: o **embedded metric format** transforma um log em JSON em métrica, sem chamar PutMetricData.
**Quanto tempo a métrica dura?**
| Período do ponto | Guardado por |
| Menos de 60 s | 3 horas |
| 1 minuto | 15 dias |
| 5 minutos | 63 dias |
| 1 hora | 15 meses |
O CloudWatch resume os pontos antigos. Para comparar minuto a minuto com o ano passado, exporte.
**Não registre** senhas nem dados pessoais. O CloudWatch Logs tem **data protection**, que mascara padrões como e-mail e cartão.
> Um pipeline que não rodou não gera erro. Crie um alarme para a **ausência** de sucesso, tratando dados ausentes como violação.
@@ Observabilidade entre contas|https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch-Unified-Cross-Account.html
@@ Métricas de observabilidade do Glue|https://docs.aws.amazon.com/glue/latest/dg/monitor-observability.html
@@ Retenção das métricas|https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/cloudwatch_concepts.html`);

I('3.3.3', 'Alertar durante o monitoramento', T`Um bom alerta chega **antes** do cliente reclamar, para a **pessoa certa**, com informação suficiente para agir. Um alerta ruim toca toda noite até alguém silenciá-lo, e então o verdadeiro passa despercebido.
**Anatomia de um alarme do CloudWatch**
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
**Caso resolvido**: "avise se o job diário não terminar com sucesso até as 7h".
- Um evento de falha cobre o job que **quebrou**. Não cobre o que **nem começou**.
- No fim do job, publique a métrica CargaOk = 1.
- Crie o alarme: soma menor que 1 no período de um dia, com dados ausentes tratados como **breaching**.
- Mais simples, se a hora importa: uma agenda às 7h chama uma Lambda, que consulta a tabela de controle e avisa.
**"3 de 5" na prática**, com limite de 80%:
| Pontos de 1 minuto | Alarme? |
| 70, 95, 70, 72, 71 | Não: só 1 ruim |
| 85, 90, 70, 88, 75 | Sim: 3 ruins em 5 |
**Como tratar dados ausentes**
| Situação | Opção |
| Erros de uma função pouco usada: sem dado é bom | notBreaching |
| Sinal de vida de um pipeline: sem dado é ruim | breaching |
| Métrica com falhas de envio | ignore, que mantém o estado |
**Uma regra para falhas do Glue**
    {
      "source": ["aws.glue"],
      "detail-type": ["Glue Job State Change"],
      "detail": { "state": ["FAILED", "TIMEOUT"], "jobName": [{ "prefix": "prod-" }] }
    }
**O e-mail do SNS não chega?** A assinatura precisa ser **confirmada** pelo link recebido. Verifique também se a política do tópico aceita events.amazonaws.com e, com tópico criptografado, se a chave KMS aceita o serviço.
**Detecção de anomalias** treina com até duas semanas de dados e entende padrões por hora, dia e semana. Boa para volume de linhas, que cai todo domingo.
> Alerta que ninguém resolve vira ruído. Se não exige ação, ponha no painel.
@@ Alarmes|https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Alarms.html
@@ Eventos do Glue|https://docs.aws.amazon.com/glue/latest/dg/automating-awsglue-with-cloudwatch-events.html
@@ Detecção de anomalias|https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Anomaly_Detection.html`);

I('3.3.4', 'Diagnosticar problemas de desempenho', T`Lentidão tem três origens: **esperar** (fila, lock), **ler demais** (sem filtro, sem partição) ou **mover demais** (shuffle, rede). Descobrir qual delas domina vale mais que qualquer ajuste feito por palpite.
**Método**: medir, achar o gargalo, mudar **uma** coisa e medir de novo.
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
**Caso resolvido no Redshift**: um relatório passou de 20 segundos para 6 minutos.
- SYS_QUERY_HISTORY: queue_time de 5 segundos. Não é fila.
- EXPLAIN: aparece **DS_BCAST_INNER** em clientes, que antes era pequena.
- SVV_TABLE_INFO: clientes cresceu de 50 mil para 40 milhões de linhas, com stats_off de 90.
- O planejador achava que ela ainda era pequena e a copiava para todos os nós.
- **ANALYZE** corrige o plano. Definir a mesma DISTKEY nas duas tabelas elimina o movimento.
**Consultas para começar**
    SELECT query_id, elapsed_time/1000000.0 AS seg, queue_time/1000000.0 AS fila, query_text
    FROM sys_query_history
    WHERE start_time > dateadd(hour, -24, getdate())
    ORDER BY elapsed_time DESC LIMIT 10;
    SELECT "table", size, tbl_rows, skew_rows, unsorted, stats_off
    FROM svv_table_info ORDER BY size DESC LIMIT 20;
**Regras de monitoramento (QMR)**: até 25 por fila, com ação de registrar, mudar de fila ou **cancelar**. Exemplo: cancelar SELECT com mais de 1 bilhão de linhas em nested loop. Elas não interrompem COPY nem manutenção.
**Caso resolvido no Glue**: 20 minutos viraram 2 horas, com o mesmo volume.
| Pista | Significa |
| O número de arquivos foi de 200 para 90 mil | Arquivos pequenos. Agrupe ou compacte |
| Uma tarefa de 1h50, as outras de 1 minuto | Skew |
| Muito tempo antes da primeira tarefa | Listagem de partições. Filtre no catálogo |
| Spill alto | Pouca memória por partição |
**Meça certo**: rode mais de uma vez, com o cache de resultados desligado (SET enable_result_cache_for_session TO off), e compare com o mesmo volume.
@@ Plano no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/c_data_redistribution.html
@@ Melhorar consultas|https://docs.aws.amazon.com/redshift/latest/dg/query-performance-improvement-opportunities.html
@@ Query monitoring rules|https://docs.aws.amazon.com/redshift/latest/dg/cm-c-wlm-query-monitoring-rules.html`);

I('3.3.5', 'Rastrear chamadas com CloudTrail', T`O CloudTrail é a **câmera de segurança** da conta: grava cada chamada de API, com autor, hora e endereço. Ele não impede nada. Serve para investigar depois e, junto com o EventBridge, para reagir em minutos.
**O que um evento contém**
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
**Ler um evento de verdade**
    {
      "eventTime": "2026-09-14T03:12:07Z",
      "eventSource": "glue.amazonaws.com",
      "eventName": "DeleteTable",
      "userIdentity": {
        "type": "AssumedRole",
        "arn": "arn:aws:sts::111122223333:assumed-role/Engenharia/marina"
      },
      "sourceIPAddress": "203.0.113.10",
      "requestParameters": { "databaseName": "guia", "name": "vendas" }
    }
- **Quem**: a role Engenharia, na sessão marina.
- **Quando**: 03:12 em UTC, ou 00:12 em Brasília.
- **O quê**: apagou a tabela vendas do catálogo guia.
- Se sourceIPAddress fosse um nome como cloudformation.amazonaws.com, um **serviço** teria agido em nome de alguém.
**Tipos de evento**
| Tipo | Exemplo | Vem ligado? |
| Gerenciamento | Criar bucket, mudar política | Sim, no Event history |
| Dados | GetObject, Invoke, GetItem | Não, e é cobrado |
| Atividade de rede | Chamadas por VPC endpoint | Não |
| Insights | Volume anormal de chamadas | Não |
**Caso resolvido**: "seja avisado quando alguém tornar um bucket público". Crie uma regra no EventBridge para PutBucketPolicy, PutBucketAcl e DeleteBucketPublicAccessBlock, com alvo no SNS. Para **impedir**, use o Block Public Access na conta e uma SCP.
**Trilha bem feita**: todas as regiões, organização inteira, bucket em uma conta separada, **validação de integridade** ligada e KMS. A validação gera arquivos de resumo assinados, que provam se um log foi alterado ou apagado.
**Mudou na AWS**: o CloudTrail Lake está fechado para novos clientes desde 31/05/2026.
> A primeira cópia dos eventos de gerenciamento em uma trilha é gratuita. Você paga o S3, cópias extras, eventos de dados e Insights.
@@ Conteúdo do evento|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-record-contents.html
@@ Eventos de dados|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/logging-data-events-with-cloudtrail.html`);

I('3.3.6', 'Manter pipelines de Glue e EMR', T`Um pipeline não fica pronto: ele envelhece. Os dados crescem, as versões vencem, as permissões mudam. Manter é ter um **roteiro** para quando quebra e uma **rotina** para que quebre menos.
**Glue: do erro à causa**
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
**Caso resolvido**: o job de vendas falhou às 3h, com "Container killed by YARN for exceeding memory limits".
- Veja o histórico: funcionou por meses. O que mudou? O volume dobrou na Black Friday.
- Spark UI: uma tarefa leu 12 GB, e as outras, 200 MB. É **skew**, não só volume.
- Remédio imediato: rodar com workers G.2X, para entregar o relatório.
- Correção: tratar a chave concentrada, com AQE ou salting.
- Prevenção: alarme de duração e de skew nas métricas de observabilidade.
**Reprocessar com segurança**
| Pergunta | Por quê |
| O job é idempotente? | Se só acrescenta, rodar de novo **duplica** |
| O bookmark avançou? | Se sim, os arquivos não serão relidos. Volte o bookmark ou rode com ele desligado |
| Quem já leu o dado errado? | Avise os consumidores |
**Idempotente no Spark**: grave por partição, com substituição só do que mudou.
    spark.conf.set("spark.sql.sources.partitionOverwriteMode", "dynamic")
    df.write.mode("overwrite").partitionBy("dia").parquet("s3://bucket/vendas/")
Sem o modo dynamic, o overwrite apaga **todas** as partições da pasta.
**Timeout e retries juntos**: um job que travou não é repetido quando atinge o timeout. Defina um alarme para ele.
**EMR: onde procurar primeiro**
- O cluster nem subiu: motivo no estado do cluster, depois os logs de bootstrap.
- O step falhou: stderr do step, no S3. Eles chegam com alguns minutos de atraso.
- O Spark falhou por dentro: logs do container do executor.
Se o cluster foi criado **sem** local de logs, eles somem com ele. Configure sempre.
@@ Erros do Glue|https://docs.aws.amazon.com/glue/latest/dg/troubleshooting-glue.html
@@ Problemas no EMR|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-troubleshoot.html`);

I('3.3.7', 'Configurar e automatizar o CloudWatch Logs', T`Log é o diário do sistema. Por padrão, a AWS escreve muito, guarda **para sempre** e cobra por isso. Configurar é decidir o que escrever, por quanto tempo guardar e quem é avisado.
**Hierarquia**: **log group** (configuração: retenção, chave, classe), **log stream** (uma origem, como um ambiente da Lambda) e **log event** (uma linha).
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
**Transformar uma palavra em alarme**, passo a passo
- A Lambda escreve "ERROR arquivo invalido".
- Um **metric filter** no grupo procura ERROR e soma 1 em uma métrica.
- Um **alarme** observa: 1 ou mais em 5 minutos.
- O **SNS** avisa a equipe.
    aws logs put-metric-filter --log-group-name /aws/lambda/guia-valida \
      --filter-name erros --filter-pattern "ERROR" \
      --metric-transformations metricName=Erros,metricNamespace=Guia,metricValue=1,defaultValue=0
O filtro vale só para logs **novos**. Ele não conta o passado.
**Metric filter ou subscription filter?**
| | Metric filter | Subscription filter |
| Gera | Um número | Os próprios registros |
| Destino | Métrica do CloudWatch | Lambda, Kinesis, Firehose, OpenSearch |
| Serve para | Alarmar | Processar, guardar, centralizar |
**Caso resolvido**: a conta do CloudWatch Logs triplicou.
- Descubra o grupo: a métrica **IncomingBytes** por log group mostra quem grava mais.
- Era uma Lambda com nível DEBUG em produção. Suba para INFO.
- Defina retenção de 30 dias.
- Precisa guardar por anos? Envie ao S3 com Firehose e deixe só o recente no CloudWatch.
O custo maior costuma ser a **ingestão**, e não a guarda. Reduzir a retenção ajuda pouco se o volume que entra continua alto.
**Criptografia**: os logs já são cifrados. Use uma chave KMS própria quando precisar controlar quem lê. A política da chave deve aceitar o serviço **logs** da região.
@@ Classes de log|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CloudWatch_Logs_Log_Classes.html
@@ Subscription filters|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/SubscriptionFilters.html`);

I('3.3.8', 'Analisar logs com serviços da AWS', T`Um log isolado conta um episódio. Milhões deles contam um padrão. A ferramenta depende de três coisas: **quanto** log, **onde** ele está e **quão rápido** você precisa da resposta.
**CloudWatch Logs Insights**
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
**Caso resolvido com Logs Insights**: a Lambda de carga estoura o tempo em alguns casos.
    filter @type = "REPORT"
    | stats max(@duration) as pior, pct(@duration, 95) as p95, avg(@duration) as media,
            max(@maxMemoryUsed / 1000000) as mem_mb by bin(1h)
    | sort pior desc
- A média é de 2 s, o p95 é de 3 s e o pior caso é de 900 s. Não é lentidão geral: são **poucos casos** ruins.
- Filtre pelo requestId de um deles e leia a sequência de mensagens.
- São sempre arquivos acima de 1 GB. Mande esses para o Glue.
**Média esconde, percentil revela.** p95 de 3 s significa que 95% das chamadas levaram até 3 s.
**Caso resolvido com Athena**: gasto por usuário nos logs de acesso, um ano de dados.
- Os logs estão no S3, em texto. Crie a tabela com **partition projection** por data.
- Se a consulta for frequente, converta para Parquet com CTAS.
**Conta para comparar**: 10 TB de logs, consultados uma vez por mês.
| Opção | Custo que pesa |
| Logs Insights | Por GB lido, mais a guarda no CloudWatch |
| S3 com Athena | Guarda barata, e leitura só quando usa |
| OpenSearch | Cluster ligado o mês inteiro |
Para uso raro, S3 com Athena. Para quem busca o dia todo, OpenSearch.
**Limites do Logs Insights**: a consulta para após **60 minutos**, e o resultado fica disponível por 7 dias. Além da linguagem própria, ele aceita **SQL** e PPL.
**OpenSearch: vida de um índice** com uma política do ISM: hoje, hot. Após 7 dias, UltraWarm. Após 60, cold. Após 365, apagar. Ninguém precisa lembrar.
@@ Sintaxe do Logs Insights|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax.html
@@ Index State Management|https://docs.aws.amazon.com/opensearch-service/latest/developerguide/ism.html
@@ Logs Insights|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/AnalyzingLogData.html`);

I('3.4.1', 'Checar a qualidade durante o processamento', T`Um erro barrado na entrada custa minutos. O mesmo erro descoberto pela diretoria custa confiança. Checar **durante** o processamento é colocar uma porta entre as etapas, por onde só passa o que foi conferido.
**No Glue ETL**, a transformação **EvaluateDataQuality** avalia os dados na memória, antes de gravar:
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
**Caso resolvido, do começo ao fim**: 100.000 vendas chegam, e 300 estão sem valor.
- O job lê e avalia as regras **antes** de gravar.
- As 99.700 boas vão para a tabela limpa.
- As 300 vão para s3://bucket/quarentena/, com o motivo e o id da execução.
- 0,3% está abaixo do limite de 1%: o job segue, com um aviso.
- Se fossem 40.000, algo estaria quebrado na origem: o job **para**, e o painel mantém os dados de ontem.
    total = linhas.count()
    ruins = linhas.filter("DataQualityEvaluationResult = 'Failed'")
    n = ruins.count()
    ruins.write.mode("append").parquet("s3://bucket/quarentena/vendas/")
    if total == 0 or n / total > 0.01:
        raise Exception("qualidade abaixo do limite")
Perceba o total == 0: uma origem **vazia** passa em quase todas as regras por linha. Verifique o volume sempre.
**Dado velho ou dado errado?** Parar o pipeline deixa o painel com os números de ontem. Para a maioria dos casos, é melhor que números errados de hoje. Combine isso antes com quem usa e mostre a data da última atualização.
**Gravar, auditar e publicar**: grave em uma área temporária, avalie e só então torne visível. No Iceberg, um **branch** da tabela permite fazer isso sem copiar os dados. No Redshift, use staging e uma transação.
**Quarentena não é lixeira.** Alguém precisa olhar, corrigir e reenviar. Acompanhe quantas linhas estão lá e há quanto tempo.
**No Data Catalog**: as mesmas regras podem ser avaliadas em uma tabela já gravada, por agenda, sem job de ETL. É útil para tabelas que você recebe prontas.
@@ Qualidade no ETL|https://docs.aws.amazon.com/glue/latest/dg/tutorial-data-quality.html
@@ EvaluateDataQuality|https://docs.aws.amazon.com/glue/latest/dg/data-quality-gs-studio.html`);

I('3.4.2', 'Definir regras de qualidade', T`"Dados de qualidade" não quer dizer nada até virar uma **frase que se possa testar**. "O valor da venda nunca é vazio nem negativo" é uma regra. "Os dados devem ser bons" é um desejo.
**DQDL, a linguagem do Glue Data Quality**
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
**Seis perguntas que geram regras**
| Dimensão | Pergunta | Regra |
| Completude | Falta algo? | Completeness "cpf" > 0.98 |
| Unicidade | Há repetição? | IsPrimaryKey "pedido_id" |
| Validade | O formato está certo? | ColumnValues "uf" matches "[A-Z]{2}" |
| Precisão | O valor é possível? | ColumnValues "valor" between 0 and 100000 |
| Consistência | Combina com os outros? | ReferentialIntegrity |
| Atualidade | Chegou a tempo? | DataFreshness |
**Caso resolvido**: escreva as regras de uma tabela de vendas.
    Rules = [
        RowCount > avg(last(7)) * 0.7,
        IsPrimaryKey "pedido_id",
        Completeness "cliente_id" > 0.99,
        ColumnValues "valor" > 0,
        ColumnValues "status" in ["PAGO", "PENDENTE", "CANCELADO"],
        (ColumnValues "status" != "PAGO") or (IsComplete "data_pagamento")
    ]
A última regra é **composta**. Por padrão, cada parte é avaliada no conjunto inteiro, e não linha a linha. No Glue ETL, a opção compositeRuleEvaluation.method = ROW muda isso. Para a regra valer só nas linhas pagas, é mais claro usar um filtro:
    IsComplete "data_pagamento" where "status = 'PAGO'"
**Número fixo ou dinâmico?** RowCount > 1000 funciona hoje e fica inútil quando o negócio cresce. avg(last(7)) acompanha. Nas primeiras execuções ainda não há histórico, então confira o resultado de perto.
**Severidade**: separe em dois grupos. As **críticas** param o pipeline: chave duplicada, tabela vazia. As de **aviso** só notificam: 3% sem telefone. Se tudo é crítico, as pessoas passam a ignorar.
**Cuide das regras como código**: guarde no Git, revise as mudanças e anote o motivo de cada limite.
@@ Referência DQDL|https://docs.aws.amazon.com/glue/latest/dg/dqdl.html
@@ Regras no DataBrew|https://docs.aws.amazon.com/databrew/latest/dg/profile.data-quality-rules.html`);

I('3.4.3', 'Investigar a consistência dos dados', T`Cada sistema pode estar certo sozinho e, juntos, discordarem. Investigar a consistência é **comparar**, do total para o detalhe, até achar o ponto em que os números se separam.
Consistência é o mesmo fato aparecer **igual** em todos os lugares.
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
**Caso resolvido**: o app diz 1.000 vendas no dia 14, e o warehouse, 990.
- Compare por **hora**: tudo igual, menos das 21h às 24h.
- 21h em Brasília é meia-noite em **UTC**. As 10 vendas estão no dia 15 do warehouse.
- Confirme: a soma dos dias 14 e 15 é igual nos dois.
- Correção: converter para o fuso do negócio antes de extrair a data.
    -- Athena
    SELECT date(ts AT TIME ZONE 'America/Sao_Paulo') AS dia, count(*) AS n
    FROM vendas GROUP BY 1;
    -- Redshift
    SELECT trunc(convert_timezone('UTC', 'America/Sao_Paulo', ts)) AS dia, count(*) AS n
    FROM vendas GROUP BY 1;
**Quais linhas faltam?** Quando a contagem difere, ache os ids:
    SELECT pedido_id FROM origem
    EXCEPT
    SELECT pedido_id FROM destino;
Rode também ao contrário. A contagem pode ser igual com 10 faltando e 10 sobrando.
**Contagem igual não basta**
| Teste | Pega |
| Contagem | Linhas a mais ou a menos |
| Soma | Valores alterados |
| Checksum por dia | Qualquer mudança, em qualquer coluna |
| Linha a linha | Exatamente qual |
**Roteiro no DataBrew**
- Rode o profile com o dataset **completo**, porque o padrão pode usar só uma amostra.
- Veja valores distintos, nulos, mínimos e máximos de cada coluna.
- Compare com o perfil do mês passado: o que mudou?
- Transforme o que achou em **regras**, para que o próximo caso seja pego sozinho.
**DMS**: as divergências ficam em uma tabela de controle no destino, com nome iniciado por awsdms_validation_failures. A validação exige chave primária ou índice único.
> Defina qual é a **fonte da verdade** de cada dado antes de corrigir. Sem isso, as equipes corrigem em sentidos opostos.
@@ Perfil no DataBrew|https://docs.aws.amazon.com/databrew/latest/dg/jobs.profile.html
@@ Validação no DMS|https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Validating.html`);

I('3.4.4', 'Técnicas de amostragem', T`Para saber se a sopa está salgada, basta uma colher, desde que a panela tenha sido **mexida**. Amostrar é tirar a colher certa. Se os dados estão ordenados e você pega só o começo, provou apenas a superfície.
Amostrar é estudar uma parte para concluir sobre o todo, com menos custo e tempo.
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
**Caso resolvido**: estimar a taxa de devolução, em 100 milhões de vendas de quatro regiões. O Norte tem 1% delas.
| Amostra de 10.000 | Vendas do Norte |
| Aleatória simples | Cerca de 100. Pouco para concluir |
| Estratificada, 2.500 por região | 2.500 |
Na estratificada por igual, o Norte pesa mais do que deveria no **total**. Para calcular a taxa geral, dê a cada região o seu **peso real**:
| Região | Peso real | Taxa na amostra |
| Norte | 1% | 8% |
| Outras | 99% | 2% |
Taxa geral = 0,01 x 8 + 0,99 x 2 = **2,06%**. A média simples entre as taxas daria um número errado.
**Quanto é suficiente?** O erro cai com a **raiz** do tamanho da amostra. Para reduzir o erro à metade, é preciso 4 vezes mais dados. Para uma proporção perto de 50%, 1.000 linhas dão uma margem de cerca de 3 pontos, e 10.000, de cerca de 1 ponto. O tamanho do total quase não importa.
**Amostra repetível sem semente**: use um hash do id. A mesma pessoa entra sempre, em qualquer tabela.
    -- Athena: cerca de 10% dos clientes, sempre os mesmos
    SELECT * FROM vendas
    WHERE mod(from_big_endian_64(xxhash64(to_utf8(cast(cliente_id AS varchar)))), 10) = 0;
Isso também mantém os **joins** inteiros. Sortear linhas separadas de clientes e de pedidos deixaria quase nenhum par.
**Economizar de verdade no Athena**: BERNOULLI lê tudo. Para gastar menos, use SYSTEM, filtre uma **partição** ou crie uma tabela de amostra com CTAS e trabalhe nela.
> Fraude é 0,1% dos dados. Uma amostra simples quase não a mostra. Use a **estratificada**.
@@ SELECT no Athena|https://docs.aws.amazon.com/athena/latest/ug/select.html
@@ Amostras no DataBrew|https://docs.aws.amazon.com/databrew/latest/dg/projects.html`);

I('3.4.5', 'Tratar data skew', T`Imagine dez caixas de supermercado abertos, com todos os clientes na fila de um só. Abrir mais vinte não ajuda. É preciso **redistribuir a fila**. Skew é isso, e por isso a solução está na chave, não no número de máquinas.
**Skew** é a distribuição desigual: uma partição com muito mais dados que as outras. O trabalho todo espera a mais lenta.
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
**Salting com números**: a chave "loja 1" tem 90 milhões de linhas, e as outras 99 têm 100 mil cada.
| | Sem sal | Com 10 sais |
| Maior partição | 90 milhões | 9 milhões |
| Tempo da maior tarefa | 90 minutos | 9 minutos |
**Agregação em duas etapas**
    from pyspark.sql import functions as F
    parcial = (vendas.withColumn("sal", (F.rand() * 10).cast("int"))
                     .groupBy("loja_id", "sal").agg(F.sum("valor").alias("s")))
    final = parcial.groupBy("loja_id").agg(F.sum("s").alias("total"))
Soma, contagem, mínimo e máximo podem ser juntados assim. **Média não**: guarde soma e contagem e divida no fim.
**Join com sal**: o lado grande ganha um sal aleatório de 0 a 9. O lado pequeno é **repetido** 10 vezes, uma para cada sal. A junção usa loja_id **e** sal. Sem a repetição, linhas se perdem.
**Caso resolvido**: um join com 30% de cliente_id nulo está lento.
- Todos os nulos caem na mesma partição, e nulo **nunca** casa com nada.
- Em INNER, filtre-os antes: o resultado não muda.
- Em LEFT, separe as linhas nulas, faça o join com as demais e una de volta.
**Ordem das tentativas**
- Olhar a chave e tratar os nulos.
- Broadcast, se um lado é pequeno. O Spark faz sozinho até 10 MB, por padrão.
- AQE, ligado por padrão no Spark 3.2 ou mais novo.
- Salting, que exige mudar o código.
**No Redshift, veja o skew**
    SELECT "table", diststyle, skew_rows FROM svv_table_info
    WHERE skew_rows > 4 ORDER BY skew_rows DESC;
skew_rows de 4 significa que o slice mais cheio tem 4 vezes as linhas do mais vazio.
> Mais máquinas não resolvem skew. A tarefa grande continua em **uma** máquina.
@@ Skew no Glue|https://docs.aws.amazon.com/prescriptive-guidance/latest/tuning-aws-glue-for-apache-spark/optimize-shuffles.html
@@ Write sharding|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-sharding.html
@@ SVV_TABLE_INFO|https://docs.aws.amazon.com/redshift/latest/dg/r_SVV_TABLE_INFO.html`);
