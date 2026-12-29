// Teoria detalhada: um item para cada habilidade do guia oficial da prova (Domínio 1).
// I(numero oficial, titulo, texto). O progresso é salvo pelo número oficial.
G.itens = {};
const I = (n, t, x) => { G.itens[n] = { n, t, x }; };

I('1.1.1', 'Ler dados de fontes de streaming', T`**Kinesis Data Streams** tem dois modos de leitura:
| | Compartilhado (GetRecords) | Enhanced fan-out (SubscribeToShard) |
| Vazão | 2 MB/s por shard, divididos entre todos | 2 MB/s por shard para cada consumidor |
| Modelo | O consumidor busca (pull) | O Kinesis empurra (push, HTTP/2) |
| Limite | 5 leituras por segundo por shard | Número de consumidores registrados por stream |
| Custo | Incluído no stream | Cobrado à parte |
- **KCL** (Kinesis Client Library) divide os shards entre os workers e grava o ponto de leitura (**checkpoint**) em uma tabela do **DynamoDB**. Se essa tabela sofrer throttling, o consumidor atrasa.
- **KPL** (Producer Library) agrupa registros pequenos em um só (aggregation) e aumenta a vazão. Quem lê precisa desagregar, e a KCL já faz isso.
- **Ponto de início** da leitura: TRIM_HORIZON (mais antigo), LATEST (só novos), AT_TIMESTAMP, AT_SEQUENCE_NUMBER e AFTER_SEQUENCE_NUMBER.
**DynamoDB Streams** guarda 24 horas. Você escolhe o que gravar: KEYS_ONLY, NEW_IMAGE, OLD_IMAGE ou NEW_AND_OLD_IMAGES. Para comparar antes e depois, use a última. Para retenção maior ou mais consumidores, ative o Kinesis Data Streams for DynamoDB.
**MSK**: o consumidor lê partições de um tópico e guarda sua posição (**offset**) no grupo de consumidores. Cada partição atende um consumidor por grupo, então mais consumidores que partições deixa gente parada.
**Glue streaming** e **Spark no EMR** leem em micro-lotes e guardam o progresso em um **checkpoint no S3**. Apagar esse checkpoint faz o job reler ou perder a posição.
**Redshift streaming ingestion** cria uma view materializada direto sobre o stream, sem passar pelo S3:
    CREATE EXTERNAL SCHEMA kds FROM KINESIS IAM_ROLE default;
    CREATE MATERIALIZED VIEW cliques AUTO REFRESH YES AS
    SELECT approximate_arrival_timestamp, JSON_PARSE(kinesis_data) AS dados FROM kds."meu-stream";
> Vários consumidores e um deles atrasando os outros: enhanced fan-out. Menor esforço para gravar no S3: Data Firehose.
@@ Enhanced fan-out|https://docs.aws.amazon.com/streams/latest/dev/enhanced-consumers.html
@@ Streaming ingestion no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/materialized-view-streaming-ingestion.html`);

I('1.1.2', 'Ler dados de fontes em lote', T`| Fonte | Como ler | Detalhe que cai |
| S3 | Glue, EMR, Athena, COPY | Partições e formato definem o custo |
| Banco relacional | Glue por JDBC ou DMS | JDBC lê por uma conexão só, a menos que você paralelize |
| DynamoDB | Export to S3 ou conector do Glue | O conector consome RCU, o export não |
| SaaS | AppFlow | Agenda, evento ou sob demanda |
| Redshift | UNLOAD ou conector do Glue | O conector usa o S3 como área temporária |
**DMS** tem três tipos de tarefa:
- **Full load**: copia tudo uma vez.
- **CDC only**: só as mudanças, lidas do log de transações do banco. Exige que o log esteja ativo na origem (binlog no MySQL, supplemental logging no Oracle, replicação lógica no PostgreSQL).
- **Full load + CDC**: copia tudo e depois mantém sincronizado. É a resposta para migrar com pouca parada.
Com destino S3, o DMS grava CSV ou Parquet e pode acrescentar a coluna **Op** com I, U ou D (insert, update, delete).
**LOBs no DMS**: o modo limitado (limited LOB) é rápido, mas **trunca** o que passar do tamanho definido. O modo completo (full LOB) não trunca e é mais lento.
**JDBC em paralelo no Glue**: informe hashfield (ou hashexpression) e hashpartitions. Sem isso, uma tabela enorme é lida por um único executor e estoura a memória.
**AppFlow** filtra, mascara e valida campos antes de gravar, e usa PrivateLink com os aplicativos compatíveis.
@@ Tarefas do DMS|https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Tasks.html
@@ Leitura JDBC em paralelo|https://docs.aws.amazon.com/glue/latest/dg/run-jdbc-parallel-read-job.html`);

I('1.1.3', 'Configurar a ingestão em lote', T`**Job bookmark** do Glue: três condições para funcionar.
- A opção job-bookmark-enable no job.
- Um **transformation_ctx** em cada leitura.
- **job.init** no começo e **job.commit** no fim.
| Fonte | O que o bookmark acompanha |
| S3 | Data de modificação dos arquivos |
| JDBC | Uma ou mais colunas que só crescem (ou só diminuem), como o id |
> Em JDBC, o bookmark não percebe linhas **antigas que foram alteradas**, só chaves novas. Para capturar UPDATE e DELETE, use CDC com o DMS.
Para reprocessar, **reinicie** o bookmark (reset) ou volte até uma execução anterior (rewind).
**Carga completa ou incremental**
| | Completa | Incremental |
| Quando | Tabela pequena, sem coluna de controle | Tabela grande com data de alteração ou CDC |
| Risco | Custo e tempo crescem com a tabela | Perder dados atrasados |
Guarde uma **marca d'água** (a última data processada) e releia uma pequena janela anterior a ela, para pegar atrasados. Como isso repete linhas, grave com MERGE.
**Opções que mudam o resultado**
- **groupFiles** e **groupSize**: juntam arquivos pequenos na leitura.
- **Job concurrency**: por padrão, o job do Glue aceita uma execução por vez. Uma segunda falha com ConcurrentRunsExceededException.
- **Particionamento de saída**: grave por data de evento, não só por data de chegada, se as consultas filtram pelo evento.
- **COPY**: um comando só com vários arquivos é melhor que vários COPY para a mesma tabela, que ficam em fila.
@@ Job bookmarks|https://docs.aws.amazon.com/glue/latest/dg/monitor-continuations.html`);

I('1.1.4', 'Consumir APIs de dados', T`Ler de uma API envolve quatro problemas que a prova explora:
| Problema | Solução |
| Resposta em páginas | Seguir o token da próxima página até acabar |
| Limite de chamadas (HTTP 429) | Backoff exponencial com jitter, respeitando Retry-After |
| Credencial | Secrets Manager, nunca no código |
| Falha no meio | Gravar o bruto no S3 e guardar o último ponto lido |
**Onde rodar a chamada**
- **Lambda** com EventBridge Scheduler: chamadas curtas e periódicas.
- **Step Functions** com HTTP Task: chama a API sem código, usando uma **conexão do EventBridge** para a autenticação.
- **AppFlow**: quando o SaaS já tem conector.
- **EventBridge API destinations**: caminho contrário, para **enviar** eventos a uma API externa com limite de taxa.
**Repetir ou não?** Repita erros 429 e 5xx, que são temporários. Não repita 400, 401 ou 403: o pedido está errado e vai falhar de novo.
Exemplo de paginação com boto3, que já traz o recurso pronto:
    paginador = boto3.client("glue").get_paginator("get_partitions")
    for pagina in paginador.paginate(DatabaseName="guia", TableName="vendas"):
        for p in pagina["Partitions"]:
            print(p["Values"])
> Pegadinha: list_objects_v2 devolve no máximo 1.000 objetos por chamada. Sem paginação, o código funciona no teste e perde dados em produção.
@@ API destinations|https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-api-destinations.html
@@ Chamar APIs no Step Functions|https://docs.aws.amazon.com/step-functions/latest/dg/call-https-apis.html`);

I('1.1.5', 'Configurar agendas para jobs e crawlers', T`| Agendador | Escolha quando |
| EventBridge Scheduler | Qualquer alvo da AWS, com fuso horário e execução única |
| Trigger do Glue | O fluxo só tem jobs e crawlers do Glue |
| MWAA (Airflow) | Há muitas dependências entre tarefas |
| Consulta agendada do Redshift | É só SQL no warehouse |
**Expressões**
- **rate(1 hour)**: intervalo fixo.
- **cron(0 6 * * ? *)**: minutos, horas, dia do mês, mês, dia da semana e ano. São **seis campos**, um a mais que o cron do Linux.
- **at(2026-12-31T23:00:00)**: uma única vez, só no Scheduler.
- Dia do mês e dia da semana não podem ser definidos ao mesmo tempo: um deles leva **?**.
- 8h em dias úteis: cron(0 8 ? * MON-FRI *).
**Fuso horário**: regras do EventBridge e agendas do Glue usam **UTC**. O EventBridge Scheduler aceita fuso, como America/Sao_Paulo, e trata o horário de verão.
**Scheduler por dentro**: janela flexível espalha as execuções, a política de retry define tentativas e idade máxima, e uma **DLQ** no SQS guarda o que não foi entregue.
**No Airflow**, cuidado com dois parâmetros:
- **catchup**: se verdadeiro, executa todos os períodos perdidos desde start_date.
- O DAG roda ao **fim** do intervalo: a execução diária do dia 1 começa quando o dia 1 termina.
> Agendar em horário fixo um job que depende de outro é frágil. Se o primeiro atrasar, o segundo lê dados incompletos. Prefira dependência ou evento.
@@ Tipos de agenda|https://docs.aws.amazon.com/scheduler/latest/UserGuide/schedule-types.html
@@ Agendas do Glue|https://docs.aws.amazon.com/glue/latest/dg/monitor-data-warehouse-schedule.html`);

I('1.1.6', 'Configurar gatilhos por evento', T`Um arquivo chegou no S3. Há dois caminhos:
| | S3 Event Notifications | S3 com EventBridge |
| Destinos | Lambda, SQS, SNS | Mais de 20 tipos de alvo, incluindo Step Functions e workflows do Glue |
| Filtro | Prefixo e sufixo | Também tamanho, metadados e outros campos |
| Vários destinos para o mesmo evento | Não, regras com filtros sobrepostos são recusadas | Sim |
| Arquivar e reproduzir | Não | Sim, com archive e replay |
**O que esquecem de configurar**
- A **política do destino**: a Lambda, a fila ou o tópico precisa permitir que o S3 o chame.
- **Recursão**: gravar no mesmo prefixo que dispara a função cria um laço infinito. Use outro bucket ou prefixo.
- FIFO não é aceito como destino direto das notificações do S3.
**Padrão de evento** no EventBridge, para um job do Glue que falhou:
    {
      "source": ["aws.glue"],
      "detail-type": ["Glue Job State Change"],
      "detail": { "state": ["FAILED", "TIMEOUT"] }
    }
**Muitos arquivos por minuto?** Coloque uma fila **SQS** entre o S3 e o consumidor. Ela absorve o pico, permite processar em lotes e manda para a DLQ o que falhar.
**Esperar um conjunto completo**: se o produtor envia 50 arquivos, dispare pelo arquivo final, como _SUCCESS ou um manifesto, e não por cada arquivo.
@@ Notificações do S3|https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html
@@ S3 com EventBridge|https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventBridge.html`);

I('1.1.7', 'Chamar uma Lambda a partir do Kinesis', T`O **event source mapping** (ESM) busca os registros e chama a função. A Lambda não é chamada pelo Kinesis: é o ESM que lê, com a **execution role** da função.
| Parâmetro | Efeito |
| BatchSize | Até 10.000 registros por chamada |
| MaximumBatchingWindowInSeconds | Espera até 300 s para encher o lote |
| ParallelizationFactor | De 1 a 10 lotes simultâneos por shard, mantendo a ordem por partition key |
| BisectBatchOnFunctionError | Divide o lote ao meio para isolar o registro ruim |
| MaximumRetryAttempts | O padrão repete até o registro expirar |
| MaximumRecordAgeInSeconds | Descarta registros velhos |
| DestinationConfig (OnFailure) | Envia dados da falha para SQS, SNS, S3 ou Kafka |
| TumblingWindowInSeconds | Agregação com estado, em janelas de até 15 minutos |
**ReportBatchItemFailures**: a função informa qual registro falhou, e só dali em diante há repetição.
    def handler(event, context):
        for r in event["Records"]:
            try:
                processa(r)
            except Exception:
                return {"batchItemFailures": [{"itemIdentifier": r["kinesis"]["sequenceNumber"]}]}
        return {"batchItemFailures": []}
**Conta da concorrência**: shards x ParallelizationFactor. Com 10 shards e fator 5, são até 50 execuções simultâneas.
**Diferença para o SQS**: no SQS não há ordem (fora do FIFO), a falha volta para a fila e a DLQ é configurada **na fila**. No Kinesis, a falha segura o shard e o destino de falhas fica **no ESM**.
> O conteúdo chega em **base64**. O destino SQS ou SNS recebe só os metadados da falha, não o registro.
@@ Lambda com Kinesis|https://docs.aws.amazon.com/lambda/latest/dg/with-kinesis.html
@@ Parâmetros|https://docs.aws.amazon.com/lambda/latest/dg/services-kinesis-parameters.html`);

I('1.1.8', 'Criar listas de IPs permitidos', T`O sentido da conexão define a solução:
| Situação | O que fazer |
| Fonte externa só aceita IPs conhecidos | Sair por **NAT gateway com Elastic IP** e informar esse IP |
| Seu banco na AWS deve aceitar só uma origem | Regra de entrada no **security group** |
| Uma API Gateway deve aceitar só alguns IPs | **Resource policy** com aws:SourceIp, ou WAF |
| Um bucket deve aceitar só alguns IPs | Bucket policy com aws:SourceIp |
| Acesso vem por VPC endpoint | aws:SourceVpce ou aws:VpcSourceIp, porque aws:SourceIp **não vale** ali |
**Lambda ou Glue com IP fixo**: coloque a função ou a conexão em **sub-redes privadas** e aponte a rota 0.0.0.0/0 para o NAT gateway. Colocar a Lambda em sub-rede pública não dá a ela IP público, e ela fica sem internet.
**Serviço gerenciado da AWS se conectando ao seu banco**: a AWS publica as faixas no arquivo **ip-ranges.json**, com serviço e região. O Firehose, por exemplo, tem faixas fixas por região para alcançar um Redshift público.
**Prefix list gerenciada**: agrupa vários CIDRs com um nome. Você a usa em security groups e tabelas de rota, e atualiza em um só lugar.
> Security group só tem regras de **permitir**. Para **bloquear** um IP específico, use network ACL ou WAF.
@@ Prefix lists|https://docs.aws.amazon.com/vpc/latest/userguide/managed-prefix-lists.html
@@ Internet para Lambda em VPC|https://docs.aws.amazon.com/lambda/latest/dg/configuration-vpc-internet.html`);

I('1.1.9', 'Lidar com throttling e limites', T`| Serviço | Erro | O que fazer |
| DynamoDB | ProvisionedThroughputExceededException | Melhorar a chave, on-demand, auto scaling, DAX para leitura |
| Kinesis | ProvisionedThroughputExceededException | Mais shards, chave mais variada, KPL, on-demand |
| RDS | too many connections | RDS Proxy, limitar a concorrência da Lambda, réplica de leitura |
| S3 | 503 Slow Down | Espalhar por prefixos e repetir |
| Lambda | TooManyRequestsException (429) | Aumentar a cota ou usar fila |
| Glue, Athena | ThrottlingException | Backoff e menos chamadas simultâneas |
**Números que valem decorar**
- DynamoDB: **1 WCU** grava 1 KB por segundo. **1 RCU** lê 4 KB com consistência forte, ou 8 KB com consistência eventual. Transações custam o dobro.
- Cada partição do DynamoDB aguenta **3.000 RCU e 1.000 WCU**. É por isso que uma chave quente sofre throttling mesmo com capacidade sobrando na tabela.
- S3: ao menos **3.500 gravações e 11.000 leituras por segundo por prefixo**.
**Conta típica**: gravar 100 itens de 2,5 KB por segundo exige 100 x 3 = **300 WCU**, porque o tamanho arredonda para cima. Ler 100 itens de 6 KB com consistência eventual exige 100 x 2 / 2 = **100 RCU**.
**Backoff com jitter**: espere 1, 2, 4, 8 segundos, somando um valor aleatório. Sem o aleatório, todos os clientes repetem juntos e derrubam o serviço de novo.
**BatchWriteItem e PutRecords** podem ter **sucesso parcial**. Verifique UnprocessedItems e FailedRecordCount e reenvie só o que falhou.
@@ Capacidade do DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/provisioned-capacity-mode.html
@@ Chaves de partição|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html
@@ Desempenho do S3|https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html`);

I('1.1.10', 'Fan-in e fan-out em streaming', T`**Fan-in**: muitas origens em um destino. **Fan-out**: uma origem para muitos destinos.
| Necessidade | Solução |
| Milhares de sensores em um stream | Kinesis ou MSK, com id do sensor como partition key |
| Vários aplicativos lendo o mesmo stream com baixa latência | Enhanced fan-out |
| O mesmo evento para sistemas diferentes | SNS com uma fila SQS para cada |
| Roteamento por conteúdo | EventBridge, ou filtro de assinatura do SNS |
| Um stream gravado em S3 e em OpenSearch | Dois streams do Firehose lendo o mesmo Kinesis |
**Partition key no fan-in**: a chave passa por um hash MD5 que escolhe o shard. Registros da mesma chave ficam no mesmo shard e **em ordem**. A ordem vale por shard, nunca para o stream inteiro.
**Mudar o número de shards**
- **Split** divide um shard quente. **Merge** junta dois frios e economiza.
- **UpdateShardCount** faz isso de forma uniforme.
- Depois do resharding, termine de ler os shards **pais** antes dos filhos, para manter a ordem. A KCL faz isso sozinha.
**Conta de shards**: divida a entrada por 1 MB/s, os registros por 1.000/s e a saída por 2 MB/s, e use o **maior**. Exemplo: 5 MB/s, 3.000 registros/s e três consumidores compartilhados. São 5, 3 e (15 / 2) = 8. Precisa de **8 shards**, ou 5 com enhanced fan-out.
**No MSK**, a unidade é a partição. Dá para aumentar, mas não diminuir, e aumentar muda para onde cada chave vai.
@@ Resharding|https://docs.aws.amazon.com/streams/latest/dev/kinesis-using-sdk-java-resharding.html
@@ Fan-out com SNS|https://docs.aws.amazon.com/sns/latest/dg/sns-sqs-as-subscriber.html`);

I('1.1.11', 'Reprocessar dados (replayability)', T`Replay é voltar no tempo e processar de novo, por causa de um bug, de um consumidor novo ou de uma falha.
| Serviço | Dá para reler? | Como |
| Kinesis Data Streams | Sim, dentro da retenção (até 365 dias) | Novo iterador AT_TIMESTAMP |
| MSK | Sim, dentro da retenção do tópico | Voltar o offset do grupo |
| DynamoDB Streams | Até 24 horas | Novo iterador |
| EventBridge | Sim, com archive | Replay por período |
| SQS | Não, após excluir a mensagem | Só redrive da DLQ |
| Data Firehose | Não guarda para reler | Releia do S3 ou da origem |
| SNS padrão | Não | SNS FIFO tem arquivo e replay |
**Três ingredientes de um pipeline que pode ser repetido**
- **Dado bruto imutável** no S3, antes de qualquer transformação.
- **Processamento idempotente**: sobrescrever a partição inteira, ou MERGE pela chave.
- **Código versionado**, para saber qual versão gerou cada resultado.
**Entregas**
| Garantia | Significado |
| At-most-once | Pode perder, nunca repete |
| At-least-once | Não perde, pode repetir. É a mais comum |
| Exactly-once | Sem perda nem repetição, exige apoio do destino |
No Flink, os **checkpoints** dão exactly-once dentro da aplicação. No destino, isso ainda depende de gravação transacional ou idempotente.
> Se a questão pede reler dados de três dias atrás e a retenção está no padrão de 24 horas, a resposta inclui **aumentar a retenção antes**. Ela não recupera o que já expirou.
@@ Retenção no Kinesis|https://docs.aws.amazon.com/streams/latest/dev/kinesis-extended-retention.html
@@ Archive e replay|https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-archive.html`);

I('1.1.12', 'Transações com e sem estado', T`**Stateless**: cada registro contém tudo o que é preciso. Converter moeda, validar campo e mudar formato são exemplos. Escala fácil, porque qualquer worker serve.
**Stateful**: o resultado depende do que veio antes. Somas por janela, sessões, deduplicação e joins entre streams são exemplos. Precisa guardar o estado e recuperá-lo após uma falha.
| Onde guardar o estado | Quando |
| Managed Service for Apache Flink | Estado grande e contínuo, com checkpoints automáticos |
| Spark Structured Streaming | Já usa Glue ou EMR, checkpoint no S3 |
| DynamoDB | Lambda que precisa lembrar algo entre chamadas |
| Tumbling window da Lambda | Agregação simples por shard |
**Tipos de janela**
| Janela | Comportamento | Exemplo |
| Tumbling | Tamanho fixo, sem sobreposição | Vendas a cada 5 minutos |
| Sliding | Desliza e se sobrepõe | Média dos últimos 10 minutos, a cada minuto |
| Session | Fecha após um tempo sem atividade | Visita de um usuário ao site |
**Tempo do evento ou do processamento?** O evento ocorreu às 10:00 e chegou às 10:07. Para um resultado correto, agrupe pelo **event time**. O **watermark** diz até quando esperar atrasados: um valor alto traz mais precisão e mais demora.
**Transações em banco** seguem **ACID**: atomicidade, consistência, isolamento e durabilidade. No DynamoDB, TransactWriteItems grava até 100 itens com tudo ou nada.
@@ Janelas na Lambda|https://docs.aws.amazon.com/lambda/latest/dg/services-kinesis-windows.html
@@ Transações no DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html`);

I('1.2.1', 'Otimizar o uso de contêineres', T`| Decisão | Opções |
| Orquestrador | ECS (mais simples) ou EKS (Kubernetes) |
| Onde roda | Fargate (sem servidores) ou EC2 (mais controle, GPU, reservas) |
| Compra | On-Demand, Savings Plans ou **Spot** |
**No ECS**
- **Task definition** descreve imagem, CPU, memória e roles. **Task** é a execução. **Service** mantém N tasks no ar.
- **Task role**: o que o seu código pode acessar. **Task execution role**: o que o ECS precisa para baixar a imagem e gravar logs. A prova troca as duas.
- **Capacity provider** com Fargate Spot barateia lotes que podem ser interrompidos.
**No EKS**
- **Requests** reservam recursos, e **limits** definem o teto. Estourar a memória encerra o contêiner (OOMKilled). Estourar a CPU só o deixa lento.
- **HPA** muda a quantidade de pods. **VPA** muda o tamanho deles. **Karpenter** ou Cluster Autoscaler mudam a quantidade de nós.
- Permissões da AWS por pod: IRSA ou EKS Pod Identity.
**EMR on EKS** roda Spark no cluster que a empresa já tem, com isolamento por **virtual cluster** ligado a um namespace.
**Para melhorar o desempenho**
- Meça com **Container Insights** antes de aumentar.
- Use imagens pequenas, guardadas no **ECR** da mesma região.
- Processadores **Graviton** costumam ter melhor custo por desempenho.
- Escale pela **fila** (mensagens por task) e não só pela CPU.
> Lote tolerante a interrupção e menor custo: Spot. Sem gerenciar servidores: Fargate. Milhares de jobs em fila com dependências: AWS Batch.
@@ Roles do ECS|https://docs.aws.amazon.com/AmazonECS/latest/developerguide/security-ecs-iam-role-overview.html
@@ EMR on EKS|https://docs.aws.amazon.com/emr/latest/EMR-on-EKS-DevelopmentGuide/emr-eks.html`);

I('1.2.2', 'Conectar a fontes por JDBC e ODBC', T`**JDBC** é o padrão do mundo Java, usado pelo Spark e pelo Glue. **ODBC** é o padrão de ferramentas de BI e programas para desktop. Os dois mantêm uma **conexão aberta**.
**O que uma conexão do Glue precisa**
- URL, como jdbc:postgresql://servidor:5432/banco.
- Credencial no Secrets Manager.
- **VPC, sub-rede e security group**. O Glue cria interfaces de rede ali e usa IPs da sub-rede. Sub-rede pequena pode ficar sem IPs.
- Regra de entrada **autorreferenciada** no security group, para os workers conversarem.
- **Rota para o S3**: gateway endpoint ou NAT.
| Erro | Causa comum |
| Connection timed out | Security group, rota ou NACL |
| Access denied for user | Usuário ou senha |
| Could not find S3 endpoint or NAT gateway | Falta a rota para o S3 |
| No suitable driver | Falta o arquivo do driver no job |
**Lambda e banco relacional**: cada execução abre uma conexão. Com 500 execuções, o banco cai. O **RDS Proxy** mantém um pool e reaproveita conexões, e também reduz o tempo de failover.
**Redshift Data API**: assíncrona, por HTTPS, sem driver, sem VPC e sem conexão aberta. Você chama ExecuteStatement, recebe um id e busca o resultado depois. É a melhor opção para Lambda e Step Functions.
**Athena** também tem drivers JDBC e ODBC, para usar em ferramentas de BI.
@@ Glue em VPC|https://docs.aws.amazon.com/glue/latest/dg/setup-vpc-for-glue-access.html
@@ RDS Proxy|https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html
@@ Redshift Data API|https://docs.aws.amazon.com/redshift/latest/mgmt/data-api.html`);

I('1.2.3', 'Integrar dados de várias fontes', T`| Abordagem | Como | Quando |
| ETL para o S3 | Glue ou EMR leem tudo e gravam tabelas únicas | Uso frequente e regras complexas |
| Consulta federada | Athena ou Redshift consultam na origem | Uso eventual, dado sempre atual |
| Zero-ETL | A AWS replica para o Redshift | Análise quase em tempo real sem pipeline |
| CDC | DMS envia mudanças | Banco transacional para data lake |
**Problemas reais ao juntar fontes**
- **Chaves diferentes**: um sistema usa CPF, outro usa e-mail. Crie uma tabela de correspondência ou use o **FindMatches** do Glue, que casa registros parecidos com ML. O **AWS Entity Resolution** é o serviço dedicado a isso.
- **Tipos diferentes**: a mesma coluna é texto em um arquivo e número em outro. No Glue, o DynamicFrame cria um tipo **choice**, e o ResolveChoice decide:
| Ação | Resultado |
| cast:long | Converte, e o que não converter vira nulo |
| make_cols | Cria uma coluna para cada tipo |
| make_struct | Guarda os dois em uma estrutura |
| project:long | Mantém só valores de um tipo |
- **Estruturas aninhadas**: **Relationalize** transforma JSON aninhado em tabelas planas ligadas por chave.
- **Fusos e formatos de data**: padronize tudo em UTC.
**Camadas do data lake**: bruto (como veio), limpo (tipado, sem duplicatas) e pronto para consumo (agregado, por assunto). Também aparecem como bronze, prata e ouro.
> Join de uma tabela do RDS com arquivos do S3, uma vez por mês e com menor esforço: consulta federada no Athena.
@@ ResolveChoice|https://docs.aws.amazon.com/glue/latest/dg/aws-glue-api-crawler-pyspark-transforms-ResolveChoice.html
@@ Relationalize|https://docs.aws.amazon.com/glue/latest/dg/aws-glue-api-crawler-pyspark-transforms-Relationalize.html`);

I('1.2.4', 'Reduzir custos do processamento', T`Pergunte nesta ordem: dá para ler menos, rodar menos tempo ou pagar menos por hora?
**Ler menos**
- Parquet com compressão e partições no filtro.
- Processar só o novo, com bookmark ou CDC.
**Pagar menos pela mesma hora**
| Serviço | Alavanca |
| Glue | **Flex** para jobs sem pressa, Auto Scaling, worker do tamanho certo |
| EMR | **Spot** em nós task, Graviton, encerrar o cluster ao fim (transiente) |
| Lambda | Ajustar a memória com Power Tuning, arquitetura arm64 |
| Redshift provisionado | Nós reservados para uso constante, pausar fora do horário |
| Redshift Serverless | Limite de RPU-horas |
| Athena | Limite por workgroup, reuso de resultados |
| EC2, Fargate e Lambda | Savings Plans |
**Spot no EMR**: a AWS avisa **2 minutos** antes de retomar a máquina. Perder um nó **task** só repete tarefas. Perder um nó **core** pode perder blocos do HDFS. **Instance fleets** aceitam vários tipos de instância e misturam On-Demand e Spot.
**Cluster EMR transiente ou permanente?** Transiente: liga, roda os steps e desliga, com dados no S3. Permanente: só vale para uso o dia todo.
**Custos escondidos**
- **NAT gateway** cobra por GB. Para o S3, use o **gateway endpoint**, sem custo.
- Tráfego entre regiões e entre AZs.
- Logs do CloudWatch sem retenção definida.
- Crawler que relê tudo a cada execução.
> A conta do Glue é DPU x tempo. Dobrar os workers e cair pela metade do tempo custa o mesmo. Dobrar e não cair significa skew ou arquivo indivisível.
@@ Flex no Glue|https://docs.aws.amazon.com/glue/latest/dg/add-job.html
@@ Spot no EMR|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-plan-instances-guidelines.html`);

I('1.2.5', 'Escolher e usar o serviço de transformação', T`**Glue: workers**
| Tipo | Uso |
| G.1X | 1 DPU (4 vCPU, 16 GB). Padrão para ETL |
| G.2X | 2 DPU. Joins e agregações maiores |
| G.4X e G.8X | Cargas pesadas, com muito shuffle |
| R (memória) | Mais memória por vCPU |
| G.025X | Streaming de baixo volume |
**DynamicFrame ou DataFrame?** O DynamicFrame aceita tipos misturados e usa bookmark. O DataFrame do Spark é mais rápido para SQL e joins. É comum ler com um e converter com toDF().
**EMR: partes que caem**
- **EMRFS** usa o S3 como armazenamento e deixa os dados sobreviverem ao cluster. **HDFS** fica nos discos e some com o cluster.
- **Bootstrap action** instala programas. **Step** envia trabalho. **Configurações** (como spark-defaults) ajustam aplicações.
| Aplicação | Para quê |
| Spark | ETL e ML em memória |
| Hive | SQL em lote |
| Trino e Presto | SQL interativo |
| HBase | Chave e valor de baixa latência |
| Flink | Streaming |
**Redshift (ELT)**: carregue em tabela de staging e transforme com SQL. Para upsert:
    MERGE INTO clientes USING staging s ON clientes.id = s.id
    WHEN MATCHED THEN UPDATE SET nome = s.nome
    WHEN NOT MATCHED THEN INSERT VALUES (s.id, s.nome);
**Lambda**: arquivos pequenos e transformação leve. Também transforma registros **dentro do Firehose**, devolvendo cada um como Ok, Dropped ou ProcessingFailed.
> Código Spark ou Hive já existente, com controle do cluster: EMR. Spark sem gerenciar nada: Glue ou EMR Serverless.
@@ Workers do Glue|https://docs.aws.amazon.com/glue/latest/dg/worker-types.html
@@ MERGE no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/r_MERGE.html`);

I('1.2.6', 'Converter entre formatos', T`**Por que Parquet lê menos**
- Guarda por **coluna**: a consulta abre só as que precisa.
- Divide em **row groups**, com mínimo e máximo de cada coluna. O motor pula grupos que não têm o valor procurado (**predicate pushdown**).
- Dados ordenados pela coluna do filtro deixam essas estatísticas mais úteis.
**Quatro formas de converter**
| Situação | Ferramenta |
| Dados já no S3, uma vez só | CTAS no Athena |
| Pipeline recorrente com regras | Job do Glue |
| Stream em JSON chegando | **Record format conversion** do Data Firehose |
| Dados no Redshift | UNLOAD com FORMAT AS PARQUET |
**No Firehose**, três detalhes:
- A entrada precisa ser **JSON**. Se for CSV, uma Lambda converte antes.
- O **schema vem de uma tabela do Glue Data Catalog**.
- O **dynamic partitioning** separa em pastas por um campo do registro, como cliente.
**CTAS**
    CREATE TABLE vendas_pq
    WITH (format = 'PARQUET', write_compression = 'SNAPPY',
          external_location = 's3://bucket/vendas_pq/', partitioned_by = ARRAY['dia'])
    AS SELECT pedido, valor, dia FROM vendas_csv;
**CSV no Athena**: o LazySimpleSerDe é o padrão. Se há vírgulas dentro de aspas, use o **OpenCSVSerDe**. O mais seguro é declarar as colunas como texto e converter com CAST na consulta.
**JSON no Athena**: um objeto por linha. JSON formatado em várias linhas não é lido direito.
> Arquivo CSV com gzip não é divisível: um arquivo de 10 GB vira uma única tarefa. Parquet com Snappy é divisível por row group.
@@ Conversão no Firehose|https://docs.aws.amazon.com/firehose/latest/dev/record-format-conversion.html
@@ SerDes do Athena|https://docs.aws.amazon.com/athena/latest/ug/supported-serdes.html`);

I('1.2.7', 'Diagnosticar falhas e lentidão', T`| Sintoma | Causa | Correção |
| Glue: OutOfMemory no **driver** | Muitos arquivos, ou collect() trazendo tudo | groupFiles, evitar collect |
| Glue ou EMR: OutOfMemory no **executor** | Partição grande ou skew | Mais partições, worker maior, salting |
| No space left on device | Shuffle maior que o disco | Mais workers, worker com mais disco, menos shuffle |
| Uma tarefa leva 100 vezes mais que a mediana | **Skew** | Salting, AQE, broadcast |
| Todas lentas | Falta de recurso ou arquivos indivisíveis | Mais workers, outro formato |
| Lambda: Task timed out | Timeout curto ou rede sem saída | Aumentar, conferir VPC |
| Athena: HIVE_BAD_DATA | Tipo da tabela diferente do arquivo | Corrigir schema |
| Athena: HIVE_PARTITION_SCHEMA_MISMATCH | Partição com schema diferente da tabela | Atualizar partições pelo crawler |
| Athena: Query exhausted resources | Consulta grande demais | Filtrar, reduzir ORDER BY e joins |
| S3: AccessDenied em objeto existente | Falta s3:GetObject **ou kms:Decrypt** | Conferir as duas políticas |
**Onde olhar no Glue**: métricas do job, **Spark UI**, logs de erro no CloudWatch e a aba de **job run insights**, que aponta a linha provável do erro.
**Ler a Spark UI**: em Stages, compare a tarefa **mediana** com a **máxima**. Diferença grande é skew. Valores altos em Spill indicam falta de memória.
**Salting**
    from pyspark.sql import functions as F
    grande = grande.withColumn("sal", (F.rand() * 10).cast("int"))
    pequena = pequena.crossJoin(spark.range(10).withColumnRenamed("id", "sal"))
    r = grande.join(pequena, ["cliente", "sal"])
A chave quente passa a ocupar 10 tarefas em vez de uma.
@@ Depurar memória no Glue|https://docs.aws.amazon.com/glue/latest/dg/monitor-profile-debug-oom-abnormalities.html
@@ Erros no Athena|https://docs.aws.amazon.com/athena/latest/ug/troubleshooting-athena.html`);

I('1.2.8', 'Criar APIs para disponibilizar dados', T`| Necessidade | Serviço |
| API REST com cache, chaves e planos de uso | API Gateway **REST API** |
| API simples e mais barata | API Gateway **HTTP API** |
| Comunicação nos dois sentidos | API Gateway **WebSocket** |
| O cliente escolhe os campos | **AppSync** (GraphQL) |
| SQL no Redshift por HTTPS | Redshift Data API |
| Uma função com endereço próprio | Lambda function URL |
**O limite que derruba projetos**: uma integração síncrona do API Gateway tem tempo máximo, de **29 segundos** por padrão. Uma consulta longa não cabe. Use o padrão assíncrono:
- O cliente pede e recebe um id.
- O Step Functions ou o Athena processa e grava no S3.
- O cliente consulta o estado e recebe uma **URL pré-assinada** para baixar.
**URL pré-assinada do S3**: dá acesso temporário a um objeto, com as permissões de quem a gerou. Resolve também respostas grandes, já que a resposta da Lambda síncrona tem limite de 6 MB.
**Proteger e controlar**
| Recurso | Função |
| Autorização por IAM | Clientes dentro da AWS |
| Cognito user pool | Usuários de aplicativos |
| Lambda authorizer | Token ou regra própria |
| API key com usage plan | Medir e limitar cada cliente. **Não é autenticação** |
| Throttling | Taxa e rajada, devolve 429 |
| Cache | Menos chamadas ao backend, só em REST API |
@@ REST ou HTTP API|https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-vs-rest.html
@@ URL pré-assinada|https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html`);

I('1.2.9', 'Volume, velocidade e variedade', T`| V | Pergunta | Muda a escolha de |
| Volume | Quantos GB, TB ou PB? | Lambda, Glue, EMR, particionamento |
| Velocidade | Lote, quase em tempo real ou tempo real? | S3 com agenda, Firehose, Kinesis com Flink |
| Variedade | Que estrutura? | Banco relacional, DynamoDB, S3 |
Alguns textos somam **veracidade** (confiança no dado) e **valor**.
**Tipos de dado**
| Tipo | Exemplo | Onde costuma ficar |
| Estruturado | Tabela com colunas fixas | RDS, Redshift, Parquet |
| Semiestruturado | JSON, XML, log | DynamoDB, S3, OpenSearch, SUPER no Redshift |
| Não estruturado | Imagem, áudio, PDF | S3 |
**Tirar estrutura do que não tem**
| Conteúdo | Serviço |
| Documento digitalizado, formulário | Textract |
| Texto livre: sentimento, entidades | Comprehend |
| Áudio | Transcribe |
| Imagem e vídeo | Rekognition |
| Casos variados, com instrução em texto | Bedrock |
**Schema on write ou on read?** O warehouse exige o schema **antes** de gravar e garante a qualidade na entrada. O data lake grava primeiro e aplica o schema **na leitura**, com flexibilidade e risco de bagunça.
**Traduzir velocidade do enunciado**
- "Real time", "milliseconds": Kinesis Data Streams com Lambda ou Flink.
- "Near real time", "within minutes": Data Firehose ou micro-lotes.
- "Daily", "overnight": lote com Glue ou EMR.
@@ Dados semiestruturados no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/super-overview.html`);

I('1.2.10', 'Usar LLMs no processamento de dados', T`**Onde um LLM ajuda no pipeline**: classificar textos, extrair campos de documentos, resumir, traduzir e gerar descrições de tabelas.
**Formas de usar o Amazon Bedrock**
| Forma | Quando |
| InvokeModel ou Converse | Uma chamada por vez, resposta na hora |
| **Batch inference** | Milhares de registros no S3, sem pressa e com preço menor nos modelos compatíveis |
| Knowledge Bases | Responder com base nos seus documentos (RAG) |
| Guardrails | Filtrar conteúdo e mascarar dados pessoais |
**SQL com LLM**: o Redshift ML cria um modelo externo do Bedrock e o chama como função:
    CREATE EXTERNAL MODEL resumo
    FUNCTION f_resumo
    IAM_ROLE default
    MODEL_TYPE BEDROCK
    SETTINGS (MODEL_ID 'id-do-modelo', PROMPT 'Classifique o sentimento em uma palavra:');
**Cuidados de engenharia**
- **Limites de taxa**: controle a concorrência com SQS ou com o Map do Step Functions, e repita com backoff.
- **Saída imprevisível**: peça JSON, valide o schema e mande o que falhar para uma quarentena.
- **Custo por token**: envie só o trecho necessário e guarde respostas repetidas.
- **Dados pessoais**: remova ou mascare antes.
- **Reprodutibilidade**: registre modelo, versão e prompt junto do resultado. Temperatura baixa reduz a variação.
**RAG ou fine-tuning?** RAG quando a informação muda ou precisa de fonte. Fine-tuning quando o que falta é estilo ou comportamento.
> Classificar 2 milhões de comentários por semana ao menor custo: batch inference com entrada e saída no S3.
@@ Batch inference|https://docs.aws.amazon.com/bedrock/latest/userguide/batch-inference.html
@@ Bedrock no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/machine-learning-br.html`);

I('1.3.1', 'Montar fluxos com serviços de orquestração', T`**Três formas de integrar no Step Functions**
| Padrão | Comportamento |
| Request response | Chama e segue na hora |
| Run a job (.sync) | Espera o trabalho terminar |
| Wait for callback (.waitForTaskToken) | Pausa até alguém devolver o token |
Nem todo serviço aceita os três. Fluxos **Express** não aceitam .sync nem callback.
**Fluxo de dados entre estados**: InputPath escolhe a entrada, Parameters monta o pedido, ResultSelector recorta a resposta, ResultPath decide onde guardá-la e OutputPath filtra a saída. Para arquivos grandes, passe o **endereço no S3**, porque o conteúdo entre estados é limitado.
**Conceitos do Airflow**
| Termo | Significado |
| DAG | O fluxo |
| Operator | Uma tarefa pronta, como GlueJobOperator |
| Sensor | Espera uma condição, como um arquivo no S3 |
| XCom | Passa valores pequenos entre tarefas |
| Connection | Guarda credenciais, que podem vir do Secrets Manager |
| Pool | Limita quantas tarefas usam um recurso |
    carga = GlueJobOperator(task_id="carga", job_name="guia-vendas")
    testes = AthenaOperator(task_id="testes", query="SELECT 1", database="guia", output_location="s3://b/r/")
    carga >> testes
**Glue workflow**: trigger inicial, condicionais (ANY ou ALL) e **run properties** para passar valores entre jobs.
**Lambda não é orquestradora**: encadear funções esconde falhas e paga pela espera. Use Step Functions.
@@ Padrões de integração|https://docs.aws.amazon.com/step-functions/latest/dg/connect-to-resource.html
@@ Workflows do Glue|https://docs.aws.amazon.com/glue/latest/dg/workflows_overview.html`);

I('1.3.2', 'Projetar para desempenho e tolerância a falhas', T`| Qualidade | Significa | Na prática |
| Disponibilidade | Continua no ar | Várias AZs, serviços gerenciados |
| Escalabilidade | Aguenta mais carga | Auto scaling, particionamento, serverless |
| Resiliência | Recupera-se | Retry, DLQ, checkpoints |
| Tolerância a falhas | Nem percebe a falha | Redundância ativa |
**Falha temporária ou definitiva?**
- Temporária (rede, throttling): **retry com backoff**.
- Definitiva (arquivo corrompido, schema errado): **não repita**. Desvie para DLQ ou quarentena, avise e siga com o resto.
**DLQ do SQS**: maxReceiveCount define quantas tentativas antes de mover. Depois de corrigir, use o **redrive** para devolver à fila. Em filas standard, a retenção da DLQ deve ser maior que a da fila principal, porque o prazo conta desde o envio original.
**Gravação atômica no S3**: quem lê não pode ver metade dos arquivos. Opções:
- Gravar em pasta temporária e trocar o ponteiro da partição no catálogo.
- Usar **Iceberg**, em que o commit só aparece quando está completo.
**RTO e RPO**
| Sigla | Pergunta |
| RPO | Quanto dado posso perder? |
| RTO | Quanto tempo posso ficar parado? |
**Estratégias entre regiões**
| Estratégia | Custo | RTO |
| Backup e restauração | Menor | Horas |
| Pilot light | Baixo | Dezenas de minutos |
| Warm standby | Médio | Minutos |
| Ativo-ativo | Maior | Quase zero |
@@ Estratégias de recuperação|https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
@@ DLQ no SQS|https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html`);

I('1.3.3', 'Implementar e manter fluxos serverless', T`**Escolher Standard ou Express**
| | Standard | Express |
| Garantia | Execução única do fluxo (exactly-once) | Pelo menos uma vez (assíncrono) |
| Cobrança | Por transição de estado | Por execuções, duração e memória |
| Histórico | No console | Só no CloudWatch Logs, se ativado |
| Bom para | ETL, aprovações | Alto volume de eventos curtos |
**Map para processar muitos itens**
| | Inline | Distributed |
| Itens | Lista dentro do fluxo | Milhões, lidos do S3 |
| Concorrência | Até 40 iterações | Até 10.000 execuções filhas |
| Falhas | Uma falha derruba o estado | Aceita percentual tolerado |
**Manter sem quebrar**
- **Versões e aliases** da máquina de estados permitem liberar para uma parte das execuções.
- **Redrive** retoma uma execução Standard que falhou **a partir do ponto da falha**, sem refazer o que deu certo.
- Execuções em andamento continuam na definição antiga após uma atualização.
- Ative o **X-Ray** para ver onde o tempo é gasto.
**Arquitetura clássica**: S3 recebe o arquivo, EventBridge inicia o Step Functions, a Lambda valida, o Glue transforma com .sync, um crawler ou o próprio job atualiza o catálogo e o SNS avisa em caso de falha.
**Erros comuns de permissão**: a role da máquina de estados precisa iniciar **e consultar** o job. No .sync de alguns serviços, precisa também gerenciar uma regra do EventBridge.
@@ Tipos de fluxo|https://docs.aws.amazon.com/step-functions/latest/dg/choosing-workflow-type.html
@@ Distributed Map|https://docs.aws.amazon.com/step-functions/latest/dg/state-map-distributed.html
@@ Redrive|https://docs.aws.amazon.com/step-functions/latest/dg/redrive-executions.html`);

I('1.3.4', 'Enviar alertas com SNS e SQS', T`**SNS**
- Assinantes: e-mail, SMS, HTTP(S), Lambda, SQS, Firehose e celular.
- **Filtro de assinatura**: cada assinante recebe só o que interessa, por atributo ou pelo corpo da mensagem.
- Assinatura por e-mail precisa ser **confirmada** pela pessoa. Sem isso, nada chega.
- **Raw message delivery** entrega só a mensagem, sem o envelope do SNS.
**SQS**
| | Standard | FIFO |
| Ordem | Melhor esforço | Garantida por MessageGroupId |
| Duplicatas | Possíveis | Evitadas em janela de 5 minutos |
| Vazão | Quase ilimitada | Menor, com modo de alta vazão |
| Nome | Livre | Termina em .fifo |
- **Long polling** (WaitTimeSeconds até 20) reduz chamadas vazias e custo.
- **Delay queue** atrasa a entrega em até 15 minutos.
- **Visibility timeout**: com Lambda, a AWS recomenda ao menos **6 vezes** o timeout da função.
**Alerta de um pipeline**
| Origem | Caminho |
| Job do Glue falhou | EventBridge e SNS |
| Métrica passou do limite | Alarme do CloudWatch e SNS |
| Estado falhou no Step Functions | Catch que publica no SNS |
| Lambda assíncrona falhou | Destino OnFailure para SNS ou SQS |
**Tópico cifrado**: se o SNS usa uma chave KMS, o serviço que publica (CloudWatch, EventBridge ou S3) precisa de permissão na **key policy**. A chave aws/sns não permite isso, então use uma gerenciada por você.
> Vários sistemas, cada um no seu ritmo, sem perder mensagem: SNS com uma fila SQS por sistema.
@@ Filtros do SNS|https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html
@@ SQS com Lambda|https://docs.aws.amazon.com/lambda/latest/dg/services-sqs-configure.html`);

I('1.4.1', 'Otimizar código de ingestão e transformação', T`**Spark, do maior para o menor ganho**
- **Ler menos**: filtrar partições e selecionar colunas logo no início.
- **Evitar shuffle**: broadcast na tabela pequena, agregar antes do join.
- **Acertar o número de partições**: tarefas entre dezenas e poucas centenas de MB. O parâmetro spark.sql.shuffle.partitions vale **200** por padrão.
- **Evitar UDF em Python**: cada linha viaja entre a JVM e o Python. Use funções nativas do Spark ou, se não der, pandas UDF.
- **Não usar collect()** em dados grandes.
- **Cache** só quando o mesmo DataFrame é usado mais de uma vez.
| Transformação | Tipo | Shuffle? |
| filter, select, map | Narrow | Não |
| groupBy, join, distinct, orderBy | Wide | Sim |
**Adaptive Query Execution (AQE)** ajusta o plano durante a execução: junta partições pequenas, troca o tipo de join e divide partições com skew. Vem ativo desde o Spark 3.2.
**Python**
- Leia arquivos grandes em pedaços ou como stream, sem carregar tudo na memória.
- Trabalho que espera rede (I/O): **threads** ou asyncio. Trabalho de CPU: **multiprocessing**.
- Grave em lote (BatchWriteItem, PutRecords, COPY), nunca linha a linha.
**SQL**
- Filtre pela coluna sem função: data >= '2026-01-01' usa partição ou sort key. YEAR(data) = 2026 costuma impedir isso.
- **approx_distinct** no Athena e APPROXIMATE COUNT(DISTINCT) no Redshift trocam um pequeno erro por muito menos memória.
- No Athena, coloque a tabela **maior à esquerda** do join.
- ORDER BY global é caro. Use com LIMIT.
@@ Desempenho no Athena|https://docs.aws.amazon.com/athena/latest/ug/performance-tuning.html
@@ Boas práticas do Glue para Spark|https://docs.aws.amazon.com/prescriptive-guidance/latest/tuning-aws-glue-for-apache-spark/introduction.html`);

I('1.4.2', 'Configurar concorrência e desempenho da Lambda', T`**Concorrência = chamadas por segundo x duração média em segundos.** Com 100 chamadas por segundo de 0,5 s, são 50 execuções simultâneas.
| | Reserved | Provisioned |
| O que faz | Separa uma parte da cota só para a função | Mantém ambientes prontos |
| Também limita? | Sim, é o teto da função | Não |
| Evita cold start? | Não | Sim |
| Custo extra | Não | Sim |
- A cota padrão é de **1.000 execuções simultâneas por região e conta**, e pode ser aumentada.
- Reserved igual a **zero** desliga a função. Útil para parar um laço infinito.
- Provisioned é configurada em uma **versão ou alias**, não em $LATEST.
**O que acontece no limite**
| Chamada | Comportamento |
| Síncrona | Erro 429 para quem chamou |
| Assíncrona | A Lambda repete por até 6 horas |
| SQS | A mensagem volta para a fila |
| Kinesis | O shard espera |
**Memória e CPU crescem juntas**: com **1.769 MB**, a função tem o equivalente a 1 vCPU. Mais memória pode até **baratear**, se o tempo cair mais que a memória subir.
**Reduzir cold start**: pacote menor, menos dependências, clientes criados fora do handler, provisioned concurrency, ou **SnapStart** nas linguagens compatíveis.
**Proteger um banco**: reserved concurrency baixa, mais RDS Proxy. Com SQS, use a **maximum concurrency** do event source mapping, que não desperdiça tentativas.
**Chamadas assíncronas** têm 2 novas tentativas por padrão. Depois disso, o evento vai para o destino de falha ou a DLQ, ou se perde.
@@ Concorrência|https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html
@@ Memória e CPU|https://docs.aws.amazon.com/lambda/latest/dg/configuration-memory.html`);

I('1.4.3', 'Linguagens e frameworks', T`| Linguagem | Papel em dados na AWS |
| Python | Glue, Lambda, Airflow, boto3, PySpark |
| SQL | Athena, Redshift, Spark SQL, Flink SQL |
| Scala | Spark nativo no Glue e no EMR |
| Java | Flink, Kafka, KCL e KPL |
| R | Estatística, no EMR e em notebooks |
| Bash | Automação com AWS CLI, bootstrap actions |
| PowerShell | Automação em Windows |
**O que rodar em cada serviço**
| Serviço | Aceita |
| Glue (Spark) | Python e Scala |
| Glue Python shell | Python, em 0,0625 ou 1 DPU |
| Lambda | Python, Node.js, Java, .NET, Ruby, outros por runtime próprio ou contêiner |
| EMR | Tudo o que o ecossistema Hadoop aceita |
**Bibliotecas que aparecem**
- **AWS SDK for pandas** (awswrangler): lê e grava S3, Athena, Glue e Redshift com pandas.
- **PySpark**: API do Spark em Python. DataFrames têm desempenho parecido em Python e Scala, porque o plano roda na JVM. A diferença aparece nas UDFs.
- **Ray** e **Dask**: Python distribuído sem Spark.
**Lambda em Python**: bibliotecas vão no pacote, em uma **layer** (até 5 por função) ou em **imagem de contêiner de até 10 GB**. O pacote descompactado, somando layers, vai até 250 MB. pandas com muitas dependências costuma pedir a imagem.
**Bash útil**
    set -euo pipefail
    aws s3 sync ./saida s3://bucket/entrada/ --exclude "*" --include "*.csv"
O **set -euo pipefail** faz o script parar no primeiro erro, em vez de seguir com dados pela metade.
@@ Imagens de contêiner|https://docs.aws.amazon.com/lambda/latest/dg/images-create.html
@@ Glue Python shell|https://docs.aws.amazon.com/glue/latest/dg/add-job-python.html`);

I('1.4.4', 'Boas práticas de engenharia de software', T`**Controle de versão**: código, SQL, DAGs, regras de qualidade e infraestrutura no Git. Mudanças entram por **pull request** com revisão. Jobs do Glue podem sincronizar com GitHub, GitLab, Bitbucket ou CodeCommit.
**Testes em pipelines**
| Tipo | O que verifica | Exemplo |
| Unitário | Uma função, sem AWS | A regra de limpeza com 5 linhas |
| Integração | Serviços juntos | O job lê do S3 e grava no catálogo de teste |
| De dados | O conteúdo | Sem nulos, chave única |
| Ponta a ponta | O fluxo todo | Arquivo entra, tabela atualiza |
| Regressão | Resultado antigo igual ao novo | Comparar totais antes e depois |
Separe a **regra** do **acesso aos dados**. Uma função que recebe e devolve um DataFrame pode ser testada sem AWS.
**Logs estruturados** em JSON, com id da execução:
    {"nivel":"INFO","execucao":"jr_123","etapa":"limpeza","lidas":60085,"gravadas":59880}
Assim o Logs Insights filtra por campo, e você segue um lote de ponta a ponta.
**Métricas próprias**: com o **Embedded Metric Format**, um log em JSON vira métrica do CloudWatch sem chamada extra.
**Configuração fora do código**: Parameter Store para parâmetros, Secrets Manager para senhas e variáveis de ambiente por estágio (dev, teste, produção).
**Ambientes separados**: de preferência em contas diferentes, com dados mascarados fora da produção.
> Segredo que já entrou no Git deve ser **trocado**. Apagar o commit não basta.
@@ Git no Glue|https://docs.aws.amazon.com/glue/latest/dg/edit-job-add-source-control-integration.html
@@ Embedded metric format|https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Embedded_Metric_Format.html`);

I('1.4.5', 'Publicar soluções de dados com IaC', T`Infraestrutura como código descreve os recursos em arquivos. Você ganha repetição, revisão e histórico.
**Partes de um template do CloudFormation**
| Seção | Para quê |
| Resources | Os recursos. **Única obrigatória** |
| Parameters | Valores informados na hora, como o ambiente |
| Mappings | Tabelas fixas, por exemplo por região |
| Conditions | Criar algo só em produção |
| Outputs | Valores para mostrar ou exportar |
    Resources:
      BancoGlue:
        Type: AWS::Glue::Database
        Properties:
          CatalogId: !Ref AWS::AccountId
          DatabaseInput:
            Name: vendas
      Dados:
        Type: AWS::S3::Bucket
        DeletionPolicy: Retain
**DeletionPolicy** protege dados quando a stack é apagada: **Retain** mantém e **Snapshot** tira uma cópia (RDS, Redshift, EBS e outros).
**UpdateReplacePolicy** faz o mesmo quando uma mudança obriga a **substituir** o recurso.
**Funções**: !Ref devolve o valor de um parâmetro ou o id de um recurso. !GetAtt devolve um atributo, como o ARN. !Sub monta textos.
**Segredos no template**: use referência dinâmica ao Secrets Manager, no formato {{resolve:secretsmanager:nome}}. Nunca escreva a senha.
> Apagar uma stack com um bucket que tem objetos **falha**, porque o CloudFormation não esvazia o bucket.
@@ Anatomia do template|https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/template-anatomy.html
@@ DeletionPolicy|https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-attribute-deletionpolicy.html`);

I('1.4.6', 'Empacotar e publicar com AWS SAM', T`O SAM é uma extensão do CloudFormation para serverless. A linha **Transform: AWS::Serverless-2016-10-31** faz a sintaxe curta virar recursos completos.
    Transform: AWS::Serverless-2016-10-31
    Resources:
      Valida:
        Type: AWS::Serverless::Function
        Properties:
          CodeUri: src/
          Handler: app.handler
          Runtime: python3.13
          Policies:
            - DynamoDBCrudPolicy:
                TableName: !Ref Pedidos
          Events:
            Fila:
              Type: SQS
              Properties:
                Queue: !GetAtt Entrada.Arn
      Pedidos:
        Type: AWS::Serverless::SimpleTable
      Entrada:
        Type: AWS::SQS::Queue
| Recurso do SAM | Cria |
| AWS::Serverless::Function | Lambda, role e gatilhos |
| AWS::Serverless::StateMachine | Step Functions |
| AWS::Serverless::SimpleTable | Tabela DynamoDB só com chave primária |
| AWS::Serverless::Api e HttpApi | API Gateway |
**Comandos**
| Comando | O que faz |
| sam init | Cria o projeto |
| sam build | Instala dependências e prepara o pacote |
| sam local invoke | Roda a função no computador, com Docker |
| sam local start-api | Sobe a API localmente |
| sam deploy --guided | Publica e guarda as respostas em samconfig.toml |
| sam sync --watch | Envia mudanças rápido, só para desenvolvimento |
| sam logs --tail | Acompanha os logs |
**Policy templates** (como S3ReadPolicy) dão permissões curtas, limitadas a um recurso.
**Publicação gradual**: com AutoPublishAlias e DeploymentPreference, o SAM usa o CodeDeploy (Canary, Linear ou AllAtOnce) e volta atrás se um alarme disparar.
@@ Especificação do SAM|https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/sam-specification.html
@@ Publicação gradual|https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/automating-updates-to-serverless-apps.html`);

I('1.4.7', 'Usar e montar armazenamento na Lambda', T`| Opção | Tamanho | Persiste? | Compartilha? | Use para |
| **/tmp** | 512 MB a 10 GB | Só enquanto o ambiente existe | Não | Arquivo temporário |
| **Layer** | Entra nos 250 MB do pacote | Sim, somente leitura | Sim | Bibliotecas |
| **EFS** | Cresce sozinho | Sim | Sim, entre funções, EC2 e contêineres | Modelos, bibliotecas grandes |
| **S3** pelo SDK | Ilimitado | Sim | Sim | Entrada e saída de dados |
**Montar um EFS, passo a passo**
- A função precisa estar em uma **VPC** com acesso aos **mount targets** do EFS.
- Crie um **EFS access point**, que define usuário, grupo e pasta raiz.
- Informe o caminho local, que precisa começar com **/mnt/**.
- O security group do EFS deve aceitar a porta **2049** (NFS) vinda da função.
- A role precisa de elasticfilesystem:ClientMount e, para gravar, ClientWrite.
**Consequência da VPC**: a função perde o acesso direto à internet. Para chegar ao S3, use um gateway endpoint. Para APIs externas, um NAT gateway.
**Reuso do /tmp**: um ambiente aquecido encontra os arquivos da chamada anterior. Isso serve de cache, mas pode **encher o disco** ou misturar dados. Apague o que não for reutilizar.
**O S3 Files** é a opção nova que monta um bucket como sistema de arquivos. A função usa ele **ou** o EFS, não os dois.
> Várias funções lendo o mesmo modelo de 5 GB: EFS. Arquivo de 3 GB baixado e descartado: /tmp ampliado.
@@ EFS na Lambda|https://docs.aws.amazon.com/lambda/latest/dg/configuration-filesystem-efs.html
@@ Armazenamento temporário|https://docs.aws.amazon.com/lambda/latest/dg/configuration-ephemeral-storage.html`);

I('1.4.8', 'IaC repetível: CloudFormation e CDK', T`**Mudar com segurança**
| Recurso | Para quê |
| **Change set** | Ver o que será criado, alterado ou **substituído** antes de aplicar |
| **Drift detection** | Achar mudanças feitas à mão, fora do template |
| **Stack policy** | Impedir a alteração de recursos críticos |
| **Termination protection** | Impedir a exclusão da stack |
| Rollback | Volta ao estado anterior se algo falhar |
**Repetir em muitos lugares**
- **StackSets**: a mesma stack em várias contas e regiões. É a resposta para "deploy em todas as contas da organização".
- **Nested stacks**: partes reutilizáveis dentro de uma stack maior.
- **Exports e ImportValue**: uma stack usa valores de outra.
**AWS CDK**: você escreve em Python, TypeScript, Java, C# ou Go, e ele gera CloudFormation.
| Nível | O que é |
| L1 (Cfn...) | Cópia direta do recurso |
| L2 | Com padrões seguros e métodos como grant_read |
| L3 | Padrões prontos com vários recursos |
    bucket = s3.Bucket(self, "Dados", versioned=True)
    funcao = _lambda.Function(self, "Valida", runtime=_lambda.Runtime.PYTHON_3_13,
        handler="app.handler", code=_lambda.Code.from_asset("src"))
    bucket.grant_read(funcao)
| Comando | O que faz |
| cdk bootstrap | Prepara a conta e a região, uma vez |
| cdk synth | Gera o template |
| cdk diff | Compara com o que está no ar |
| cdk deploy | Publica |
> SAM: foco em serverless e teste local. CDK: linguagem de programação. CloudFormation: base das duas.
@@ StackSets|https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/what-is-cfnstacksets.html
@@ Constructs do CDK|https://docs.aws.amazon.com/cdk/v2/guide/constructs.html`);

I('1.4.9', 'CI/CD para pipelines de dados', T`| Etapa | O que acontece | Ferramenta |
| Origem | Um commit inicia o processo | GitHub, GitLab, CodeCommit |
| Build | Instala, empacota, testes unitários | CodeBuild |
| Teste | Publica em ambiente de teste e roda integração | CodeBuild, CloudFormation |
| Aprovação | Uma pessoa libera | Ação manual do CodePipeline |
| Produção | Publica gradualmente | CloudFormation, CodeDeploy |
**Integração contínua**: juntar e testar mudanças pequenas o tempo todo. **Entrega contínua** (delivery): sempre pronto para publicar, com aprovação. **Implantação contínua** (deployment): vai para produção sozinho.
**buildspec.yml** diz ao CodeBuild o que fazer:
    version: 0.2
    phases:
      install:
        commands: [pip install -r requirements.txt]
      build:
        commands:
          - pytest
          - sam build
          - sam package --s3-bucket artefatos --output-template-file saida.yaml
    artifacts:
      files: [saida.yaml]
**Estratégias de publicação**
| Estratégia | Como |
| All-at-once | Troca tudo de uma vez |
| Canary | Uma pequena parte primeiro, depois o resto |
| Linear | Aumenta em passos iguais |
| Blue/green | Dois ambientes, e o tráfego troca de lado |
**Particularidades de dados**
- **Voltar o código não volta os dados.** Tenha versões da tabela (Iceberg) ou dado bruto para refazer.
- Mude o schema em passos compatíveis: acrescente a coluna, adapte leitores e só depois remova a antiga.
- Publique DAGs do MWAA copiando para a pasta do **S3** no pipeline.
@@ CodePipeline|https://docs.aws.amazon.com/codepipeline/latest/userguide/concepts.html
@@ buildspec|https://docs.aws.amazon.com/codebuild/latest/userguide/build-spec-ref.html`);

I('1.4.10', 'Computação distribuída', T`Dividir um trabalho entre várias máquinas que cooperam.
**Vocabulário do Spark**
| Termo | O que é |
| Driver | Planeja e coordena |
| Executor | Processa e guarda dados em memória |
| Partição | Pedaço dos dados. Uma partição vira uma tarefa |
| Job | Disparado por uma ação, como write ou count |
| Stage | Grupo de tarefas sem shuffle no meio |
| Task | A menor unidade, em um núcleo |
**Lazy evaluation**: transformações só montam o plano. Nada roda até uma **ação**. Por isso o erro pode aparecer longe da linha culpada.
**Escalar**
| | Vertical | Horizontal |
| Como | Máquina maior | Mais máquinas |
| Limite | O maior tamanho existente | Coordenação e rede |
| Exemplo | G.1X para G.2X | 10 para 20 workers |
**Lei de Amdahl**: a parte que não pode ser dividida limita o ganho. Se 20% do trabalho é sequencial, nem infinitas máquinas passam de 5 vezes.
**MPP no Redshift**: o nó **leader** planeja e junta. Os nós **compute** têm **slices**, que processam em paralelo. A distribuição das linhas entre slices define se o join precisa mover dados.
**Localidade**: levar o cálculo até o dado (HDFS) economiza rede. Com S3, computação e armazenamento ficam separados, o que permite desligar o cluster.
**Teorema CAP**: com falha de rede, um sistema distribuído escolhe entre consistência e disponibilidade. No DynamoDB, a leitura **eventual** é mais barata, e a **forte** custa o dobro e não existe em GSI. O S3 tem consistência **forte** de leitura após gravação.
@@ Arquitetura do Redshift|https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html
@@ Consistência no DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html`);

I('1.4.11', 'Estruturas de dados e algoritmos', T`| Estrutura | Ideia | Onde aparece |
| Lista | Sequência ordenada | Lotes de registros |
| Pilha | Último a entrar, primeiro a sair (LIFO) | Desfazer, percorrer em profundidade |
| Fila | Primeiro a entrar, primeiro a sair (FIFO) | SQS, percorrer em largura |
| Hash | Acesso direto pela chave | Partition key, hash join |
| Árvore | Hierarquia, um pai por nó | Índice B-tree, pastas, categorias |
| Grafo | Nós ligados por arestas | Redes sociais, fraude, rotas, linhagem |
| Heap | Maior ou menor no topo | Top N, prioridade |
**Custo dos algoritmos (Big O)**
| Notação | Nome | Exemplo |
| O(1) | Constante | Busca em hash |
| O(log n) | Logarítmica | Busca em B-tree, busca binária |
| O(n) | Linear | Scan da tabela |
| O(n log n) | | Ordenação |
| O(n²) | Quadrática | Comparar todos com todos (nested loop) |
**Grafo e árvore**: toda árvore é um grafo sem ciclos em que cada nó tem um pai. Um **DAG** permite vários pais, mas nenhum ciclo. É por isso que pipelines são DAGs: um ciclo nunca terminaria.
**Percorrer**: **BFS** (largura) acha o caminho mais curto em grafos sem peso. **DFS** (profundidade) ajuda a achar ciclos. A **ordenação topológica** define a ordem de execução das tarefas de um DAG.
**Algoritmos de join**
| Join | Como | Quando |
| Hash join | Monta um hash com a menor | Igualdade, o mais comum |
| Merge join | Percorre as duas já ordenadas | No Redshift, com DISTKEY e SORTKEY iguais à chave do join |
| Nested loop | Compara tudo | Sinal de alerta: pode faltar a condição do join |
**Hierarquia em SQL**: uma tabela com id e id_pai é uma árvore. Percorra com **WITH RECURSIVE**, aceito no Redshift e no Athena.
> Relações com muitos saltos, como "amigos de amigos": Amazon Neptune.
@@ Plano de consulta no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/c-the-query-plan.html
@@ Amazon Neptune|https://docs.aws.amazon.com/neptune/latest/userguide/intro.html`);
