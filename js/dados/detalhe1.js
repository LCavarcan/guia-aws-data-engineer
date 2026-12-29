// Teoria detalhada: um item para cada habilidade do guia oficial da prova (Domínio 1).
// I(numero oficial, titulo, texto). O progresso é salvo pelo número oficial.
G.itens = {};
const I = (n, t, x) => { G.itens[n] = { n, t, x }; };

I('1.1.1', 'Ler dados de fontes de streaming', T`Um **stream** é uma fila longa e ordenada de eventos que nunca termina. Quem grava é o produtor, quem lê é o consumidor, e a leitura **não apaga** nada: o dado some só quando a retenção acaba. Por isso vários consumidores podem ler o mesmo evento, cada um com sua posição. É a grande diferença para uma fila como o SQS.
O Kinesis divide o stream em **shards**, e cada shard é uma pista com capacidade fixa. Quase toda questão de leitura é sobre dividir bem essa pista.
**Kinesis Data Streams** tem dois modos de leitura:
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
**DMS** também é fonte de streaming: no modo CDC, ele lê o log do banco e publica cada mudança no Kinesis ou no Kafka.
**Caso resolvido**: um stream com 4 shards tem três aplicações no modo compartilhado. Cada shard entrega 2 MB/s, então cada aplicação fica com cerca de 0,67 MB/s por shard. As três também dividem as 5 leituras por segundo. Uma quarta aplicação atrasaria todas. Com enhanced fan-out, cada uma recebe 2 MB/s só seus, com atraso médio de cerca de 70 ms, em vez de 200 ms ou mais. O limite é de 20 consumidores registrados por stream, ou 50 no modo On-demand Advantage.
**Como saber se o consumidor está atrasado?**
| Serviço | Métrica |
| Kinesis | GetRecords.IteratorAgeMilliseconds |
| Lambda lendo stream | IteratorAge |
| Kafka | Consumer lag, a distância entre o último offset e o lido |
Se o valor **cresce sem parar**, o consumidor não dá conta: aumente o paralelismo ou acelere o código. Se ele chegar perto da retenção, você vai **perder dados**.
> Vários consumidores e um deles atrasando os outros: enhanced fan-out. Menor esforço para gravar no S3: Data Firehose.
@@ Enhanced fan-out|https://docs.aws.amazon.com/streams/latest/dev/enhanced-consumers.html
@@ Streaming ingestion no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/materialized-view-streaming-ingestion.html`);

I('1.1.2', 'Ler dados de fontes em lote', T`Ler em lote é buscar um conjunto que já está pronto: os arquivos de ontem, a tabela inteira, o relatório do mês. A pergunta que decide a ferramenta é **onde o dado está e quanto a origem aguenta**. Uma leitura pesada em um banco de produção pode deixar o site lento.
| Fonte | Como ler | Detalhe que cai |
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
**A Lambda** serve para lotes pequenos, como tratar um arquivo assim que ele chega. **O EMR** lê o S3 pelo EMRFS e bancos por JDBC, como o Spark do Glue.
**DynamoDB sem afetar a aplicação**: o Export to S3 lê do backup contínuo, então exige **PITR** ativo (recuperação para um ponto no tempo) e não gasta RCU. Ele aceita exportação completa ou incremental.
**Caso resolvido**: uma tabela de pedidos com 500 milhões de linhas está em um PostgreSQL de produção, e o Glue estoura a memória ao ler.
- A causa: sem configuração, o Spark abre **uma** conexão e põe tudo em um executor.
- A correção: hashfield igual a id e hashpartitions igual a 20. O Glue passa a abrir 20 leituras, cada uma com uma fatia.
- O cuidado: 20 conexões pesam no banco. Leia de uma **réplica de leitura**.
- Nos dias seguintes, não releia tudo: use bookmark pelo id ou CDC com o DMS, se linhas antigas mudam.
> Banco de origem que continua recebendo gravações durante a migração pede full load + CDC.
@@ Tarefas do DMS|https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Tasks.html
@@ Leitura JDBC em paralelo|https://docs.aws.amazon.com/glue/latest/dg/run-jdbc-parallel-read-job.html
@@ Export do DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/S3DataExport.HowItWorks.html`);

I('1.1.3', 'Configurar a ingestão em lote', T`Um lote precisa responder a três perguntas: **o que já processei, o que é novo e o que acontece se eu rodar de novo?** As opções abaixo existem para responder a elas sem você escrever esse controle à mão.
**Job bookmark** do Glue: três condições para funcionar.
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
**Uma execução com bookmark, passo a passo**
- Dia 1: a pasta tem os arquivos A e B. O job lê os dois, e o job.commit grava essa posição.
- Dia 2: chega C. O job lê **só C**.
- Dia 3: alguém corrige e regrava B. A data de modificação mudou, então o job lê **B de novo**. Se ele só acrescenta linhas, B fica duplicado no destino.
- A saída: gravar com MERGE pela chave ou sobrescrever a partição de B.
O reset do bookmark também **não limpa o destino**. Antes de reprocessar, apague ou sobrescreva o que foi gravado.
| Modo do bookmark | Efeito |
| Enable | Lê o novo e avança a posição |
| Disable (padrão) | Lê tudo, sempre |
| Pause | Lê o novo, mas não avança a posição |
**Outros parâmetros do job**
- **Timeout**: o padrão é de 480 minutos no Glue 5.0 ou mais novo e de 2.880 nas versões anteriores. Um job travado custa até lá, então defina um valor próximo do normal.
- **Max retries**: repete o job se ele falhar. Só é seguro se a gravação for idempotente.
- **Agrupamento**: o Glue já agrupa sozinho quando há mais de 50.000 arquivos de entrada. Abaixo disso, ligue groupFiles.
@@ Job bookmarks|https://docs.aws.amazon.com/glue/latest/dg/monitor-continuations.html`);

I('1.1.4', 'Consumir APIs de dados', T`Uma API é um balcão com regras: você pede do jeito que ela aceita, na quantidade que ela permite. Diferente de um banco, você não controla a velocidade nem o formato.
Ler de uma API envolve quatro problemas que a prova explora:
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
**Extração incremental, passo a passo**
- Leia no DynamoDB ou no Parameter Store a data da última extração.
- Peça à API só o que mudou desde então, por exemplo com updated_since.
- Siga o token de página até ele vir vazio.
- Grave cada resposta **como veio** no S3, em bruto/api/data=2026-07-01/.
- Só no fim, grave a nova data. Se o processo cair antes, a próxima execução repete o período, sem buraco.
**Por que guardar o bruto?** Se a regra de transformação estiver errada, você refaz a partir do S3. Sem ele, teria de chamar a API de novo, e talvez ela nem devolva mais o dado antigo.
| Status HTTP | Significa | Faça |
| 200 | Deu certo | Siga |
| 400 | Pedido malformado | Corrija o código |
| 401 e 403 | Sem autenticação ou sem permissão | Renove o token, confira o acesso |
| 429 | Chamadas demais | Espere e repita |
| 500 a 599 | Falha do lado deles | Repita com espera crescente |
**A extração demora demais para uma Lambda?** Divida por página ou por período com o **Map** do Step Functions, com concorrência limitada para respeitar a API. Também dá para usar um **Glue Python shell** ou uma task do ECS.
**Token que expira**: guarde a credencial no Secrets Manager e renove o token no início da execução, ou deixe a conexão do EventBridge cuidar do OAuth.
> Pegadinha: list_objects_v2 devolve no máximo 1.000 objetos por chamada. Sem paginação, o código funciona no teste e perde dados em produção.
@@ API destinations|https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-api-destinations.html
@@ Chamar APIs no Step Functions|https://docs.aws.amazon.com/step-functions/latest/dg/call-https-apis.html`);

I('1.1.5', 'Configurar agendas para jobs e crawlers', T`Agendar é dizer **quando** algo começa. Parece simples, mas o enunciado costuma esconder um detalhe: fuso horário, dependência entre jobs ou o que fazer quando a execução atrasa.
| Agendador | Escolha quando |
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
**Ler uma expressão cron**
| Campo | Min | Hora | Dia do mês | Mês | Dia da semana | Ano |
| Todo dia às 6h | 0 | 6 | * | * | ? | * |
| Dia 1 de cada mês, 8h | 0 | 8 | 1 | * | ? | * |
| Segunda a sexta, 18h | 0 | 18 | ? | * | MON-FRI | * |
| A cada 15 minutos | 0/15 | * | * | * | ? | * |
**Caso resolvido**: o relatório precisa sair às 7h de Brasília, que está em UTC-3.
- Em uma regra antiga do EventBridge ou em um trigger do Glue: 7h + 3 = **10h UTC**, ou seja, cron(0 10 * * ? *).
- No **EventBridge Scheduler**: cron(0 7 * * ? *) com o fuso America/Sao_Paulo.
A AWS trata as **regras agendadas** do EventBridge como legado e recomenda o Scheduler para agendas novas.
**Crawler também tem agenda**, mas rodar de hora em hora sem dado novo é desperdício. Melhor: o job do Glue termina e um trigger condicional inicia o crawler, ou o próprio job atualiza o catálogo.
**Duas execuções ao mesmo tempo**: se o job demora mais que o intervalo, a segunda começa antes de a primeira acabar. Mantenha Max concurrency do Glue em 1 ou, no Airflow, max_active_runs igual a 1.
> Agendar em horário fixo um job que depende de outro é frágil. Se o primeiro atrasar, o segundo lê dados incompletos. Prefira dependência ou evento.
@@ Tipos de agenda|https://docs.aws.amazon.com/scheduler/latest/UserGuide/schedule-types.html
@@ Agendas do Glue|https://docs.aws.amazon.com/glue/latest/dg/monitor-data-warehouse-schedule.html
@@ Regras agendadas (legado)|https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-scheduled-rule-pattern.html`);

I('1.1.6', 'Configurar gatilhos por evento', T`Em vez de perguntar a cada cinco minutos "chegou arquivo?", o sistema **avisa** quando chega. Isso reduz o atraso e acaba com execuções vazias. É a arquitetura orientada a eventos.
Um arquivo chegou no S3. Há dois caminhos:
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
**Passo a passo do S3 com EventBridge**
- Ligue o EventBridge nas propriedades do bucket. É uma chave só: ele passa a enviar **todos** os eventos.
- Crie uma regra que filtre bucket, prefixo e tipo:
    {
      "source": ["aws.s3"],
      "detail-type": ["Object Created"],
      "detail": {
        "bucket": { "name": ["dados"] },
        "object": { "key": [{ "prefix": "entrada/" }], "size": [{ "numeric": [">", 0] }] }
      }
    }
- Escolha o alvo, como uma máquina do Step Functions. Cada regra aceita até **5 alvos**.
- Dê à regra uma role que possa iniciar esse alvo, e uma DLQ para o que não for entregue.
**Eventos podem repetir e chegar fora de ordem.** As notificações do S3 são entregues **pelo menos uma vez**. Se processar o mesmo arquivo duas vezes causa dano, registre a chave e a versão do objeto em uma tabela do DynamoDB, com gravação condicional.
| Preciso de | Escolha |
| Chamar uma Lambda com o caminho mais simples | S3 Event Notifications |
| Iniciar Step Functions, ou filtrar por tamanho | EventBridge |
| Avisar três sistemas com notificações do S3 | S3 para SNS, com uma fila SQS por sistema |
| Enviar para uma fila FIFO | EventBridge |
@@ Notificações do S3|https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html
@@ S3 com EventBridge|https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventBridge.html`);

I('1.1.7', 'Chamar uma Lambda a partir do Kinesis', T`A Lambda não fica "escutando" o stream. Existe um intermediário da AWS que lê os shards, monta lotes e chama a sua função. Entender esse intermediário resolve quase todas as questões do tema.
O **event source mapping** (ESM) busca os registros e chama a função. A Lambda não é chamada pelo Kinesis: é o ESM que lê, com a **execution role** da função.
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
**O lote com um registro ruim**: chega um lote de 100, e o registro 60 tem um JSON quebrado.
| Configuração | O que acontece |
| Padrão | O lote inteiro falha e se repete até expirar. O shard **para** |
| Com Bisect | O lote é dividido ao meio até isolar o registro 60 |
| Com ReportBatchItemFailures | Os 59 primeiros são aceitos, e a repetição começa no 60 |
| Com MaximumRetryAttempts e OnFailure | Depois das tentativas, a falha vai para o destino e o shard **segue** |
O conjunto recomendado é usar os três últimos juntos. E a função precisa ser **idempotente**, porque registros podem ser entregues mais de uma vez.
**IteratorAge subindo, em ordem de tentativa**
- A função dá erro? Corrija antes de tudo, porque a repetição segura o shard.
- A função é lenta? Mais memória, ou gravação em lote no destino.
- Está rápida e ainda assim atrasa? Aumente **ParallelizationFactor**.
- Nada bastou? Mais shards.
- Outros consumidores disputam o shard? Enhanced fan-out.
O destino **S3** guarda também o registro completo da chamada que falhou. SQS e SNS recebem só os metadados, e você precisa buscar o dado no stream antes que ele expire.
> O conteúdo chega em **base64**. O destino SQS ou SNS recebe só os metadados da falha, não o registro.
@@ Lambda com Kinesis|https://docs.aws.amazon.com/lambda/latest/dg/with-kinesis.html
@@ Parâmetros|https://docs.aws.amazon.com/lambda/latest/dg/services-kinesis-parameters.html`);

I('1.1.8', 'Criar listas de IPs permitidos', T`Uma **allowlist** é a lista de quem pode entrar. Comece sempre desenhando a seta: **quem inicia** a conexão e **quem recebe**. Quem recebe é que mantém a lista. Quem inicia precisa de um endereço previsível para constar nela.
O sentido da conexão define a solução:
| Situação | O que fazer |
| Fonte externa só aceita IPs conhecidos | Sair por **NAT gateway com Elastic IP** e informar esse IP |
| Seu banco na AWS deve aceitar só uma origem | Regra de entrada no **security group** |
| Uma API Gateway deve aceitar só alguns IPs | **Resource policy** com aws:SourceIp, ou WAF |
| Um bucket deve aceitar só alguns IPs | Bucket policy com aws:SourceIp |
| Acesso vem por VPC endpoint | aws:SourceVpce ou aws:VpcSourceIp, porque aws:SourceIp **não vale** ali |
**Lambda ou Glue com IP fixo**: coloque a função ou a conexão em **sub-redes privadas** e aponte a rota 0.0.0.0/0 para o NAT gateway. Colocar a Lambda em sub-rede pública não dá a ela IP público, e ela fica sem internet.
**Serviço gerenciado da AWS se conectando ao seu banco**: a AWS publica as faixas no arquivo **ip-ranges.json**, com serviço e região. O Firehose, por exemplo, tem faixas fixas por região para alcançar um Redshift público.
**Prefix list gerenciada**: agrupa vários CIDRs com um nome. Você a usa em security groups e tabelas de rota, e atualiza em um só lugar.
**Caso resolvido**: um fornecedor libera o banco dele só para um IP. Seu job do Glue precisa ler esse banco.
- Crie um **Elastic IP** e um NAT gateway em sub-rede pública.
- Coloque a conexão do Glue em uma sub-rede **privada**.
- Na tabela de rotas dessa sub-rede, mande 0.0.0.0/0 para o NAT.
- Informe o Elastic IP ao fornecedor.
- Confira o security group do Glue: a saída para a porta do banco deve estar liberada.
Com um NAT por zona, são **vários** IPs. Informe todos, senão o job falha só de vez em quando, dependendo da zona.
**Bucket que só aceita o escritório**
    {
      "Effect": "Deny", "Principal": "*", "Action": "s3:*",
      "Resource": ["arn:aws:s3:::dados", "arn:aws:s3:::dados/*"],
      "Condition": { "NotIpAddress": { "aws:SourceIp": "203.0.113.0/24" } }
    }
Cuidado: esse Deny também bloqueia o Athena, o Glue e qualquer acesso que não venha desse IP. Em ambientes de dados, limitar por **VPC endpoint** ou por **organização** costuma funcionar melhor.
**IP não é identidade.** A lista reduz a exposição, mas a autenticação continua necessária.
> Security group só tem regras de **permitir**. Para **bloquear** um IP específico, use network ACL ou WAF.
@@ Prefix lists|https://docs.aws.amazon.com/vpc/latest/userguide/managed-prefix-lists.html
@@ Internet para Lambda em VPC|https://docs.aws.amazon.com/lambda/latest/dg/configuration-vpc-internet.html`);

I('1.1.9', 'Lidar com throttling e limites', T`**Throttling** é o serviço dizendo "devagar". Não é um defeito: ele protege a todos de um cliente exagerado. A resposta tem duas partes: **reagir** bem agora (esperar e repetir) e **corrigir** a causa (distribuir melhor ou aumentar a capacidade).
| Serviço | Erro | O que fazer |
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
**Partição quente, passo a passo**: uma tabela do DynamoDB usa a **data** como partition key. Todas as gravações de hoje caem na mesma partição.
- O sintoma: throttling com a tabela usando 10% da capacidade total.
- A causa: a partição só aceita 1.000 WCU, não importa quanto a tabela tenha.
- A correção de verdade: uma chave com muitos valores, como o id do pedido.
- Se precisa mesmo da data: **write sharding**, com chaves como 2026-07-01#0 até 2026-07-01#9. A leitura consulta as dez e junta.
**Aumentar a capacidade não resolve uma chave ruim.** O mesmo vale para o Kinesis: dobrar shards não ajuda se todos os registros têm a mesma partition key.
| Modo do DynamoDB | Quando |
| On-demand | Tráfego novo, irregular ou imprevisível |
| Provisionado com auto scaling | Tráfego estável, que sobe e desce devagar |
| Provisionado sem auto scaling | Carga fixa e conhecida |
O auto scaling leva alguns minutos para reagir. Um pico repentino ainda sofre throttling, e a repetição com espera cobre esse intervalo.
**Uma fila como amortecedor**: em vez de gravar direto, publique no **SQS** e deixe um consumidor gravar no ritmo que o banco aguenta. O pico vira espera, e não erro.
> Erro em **uma** chave: mude a chave. Erro em **todas**: aumente a capacidade.
@@ Capacidade do DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/provisioned-capacity-mode.html
@@ Chaves de partição|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html
@@ Desempenho do S3|https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html`);

I('1.1.10', 'Fan-in e fan-out em streaming', T`Pense em um rio: **fan-in** são os afluentes que chegam, **fan-out** são os canais que saem. No fan-in, o risco é todos caírem na mesma pista. No fan-out, é um consumidor lento atrapalhar os outros.
**Fan-in**: muitas origens em um destino. **Fan-out**: uma origem para muitos destinos.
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
**Caso resolvido**: cada pedido precisa ir para cobrança, estoque e análise. A cobrança cai de vez em quando.
- Se o site chama os três diretamente, a queda da cobrança derruba o pedido.
- Com um tópico **SNS** e uma fila **SQS** para cada sistema, a mensagem da cobrança espera na fila dela.
- O estoque e a análise nem percebem. Quando a cobrança volta, ela lê o que acumulou.
| Pergunta | Kinesis | SNS com SQS | EventBridge |
| Guarda para reler? | Sim | Não depois de lido | Com archive |
| Mantém a ordem? | Por shard | Só em FIFO | Não |
| Filtra por conteúdo? | O consumidor filtra | Sim | Sim, com mais recursos |
| Bom para | Volume alto e contínuo | Tarefas entre sistemas | Eventos de negócio e da AWS |
**Escolher a partition key**
- **Boa**: id do sensor, id do usuário. Muitos valores, com tráfego parecido.
- **Ruim**: país, status ou data. Poucos valores, e um deles domina.
- **Aleatória**: distribui muito bem, mas **perde a ordem** entre eventos do mesmo sensor.
No modo **on-demand**, o Kinesis ajusta os shards sozinho. Mesmo assim, uma chave quente continua sendo problema.
> Dois mapas mentais: ordem pede a mesma chave, distribuição pede muitas chaves.
@@ Resharding|https://docs.aws.amazon.com/streams/latest/dev/kinesis-using-sdk-java-resharding.html
@@ Fan-out com SNS|https://docs.aws.amazon.com/sns/latest/dg/sns-sqs-as-subscriber.html`);

I('1.1.11', 'Reprocessar dados (replayability)', T`Toda transformação tem bugs que só aparecem semanas depois. Um pipeline **reproduzível** permite corrigir o código e refazer o passado. Um que não é obriga você a conviver com o dado errado.
Replay é voltar no tempo e processar de novo, por causa de um bug, de um consumidor novo ou de uma falha.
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
**Caso resolvido**: na sexta, você descobre que desde terça o imposto está sendo calculado errado.
- **Pare** o consumidor ou o job, para não criar mais erro.
- Corrija o código e registre a nova versão.
- Releia desde terça: iterador AT_TIMESTAMP no Kinesis, offset no Kafka ou as pastas da data no S3.
- Grave **sobrescrevendo** as partições de terça a sexta. Acrescentar criaria duplicatas.
- Compare os totais antes e depois e só então libere para os usuários.
**Idempotente ou não?**
| Gravação | Rodar duas vezes |
| INSERT simples | Duplica |
| Acrescentar arquivos na pasta | Duplica |
| MERGE pela chave | Mesmo resultado |
| Sobrescrever a partição | Mesmo resultado |
| UPDATE saldo = saldo + 10 | Soma duas vezes |
| PutItem com a mesma chave | Mesmo resultado |
**Ao repetir do archive do EventBridge**, os eventos podem voltar em ordem diferente da original. E o replay do Kafka ou do Kinesis passa também por **tudo o que o consumidor faz**: se ele envia e-mail, os clientes recebem de novo. Separe os efeitos externos do cálculo.
> Se a questão pede reler dados de três dias atrás e a retenção está no padrão de 24 horas, a resposta inclui **aumentar a retenção antes**. Ela não recupera o que já expirou.
@@ Retenção no Kinesis|https://docs.aws.amazon.com/streams/latest/dev/kinesis-extended-retention.html
@@ Archive e replay|https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-archive.html`);

I('1.1.12', 'Transações com e sem estado', T`A pergunta para separar os dois: **para tratar este registro, preciso lembrar de algum outro?** Se não, é stateless. Se sim, é stateful, e alguém precisa guardar essa memória.
**Stateless**: cada registro contém tudo o que é preciso. Converter moeda, validar campo e mudar formato são exemplos. Escala fácil, porque qualquer worker serve.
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
**Caso resolvido**: "avise se um cartão fizer mais de 5 compras em 2 minutos".
- Precisa lembrar as compras anteriores: é **stateful**.
- A janela é **deslizante**, porque os 2 minutos podem começar a qualquer momento. Com janelas fixas, 3 compras no fim de uma e 3 no começo da outra passariam despercebidas.
- A chave é o cartão, para que os eventos dele cheguem ao mesmo lugar.
- A ferramenta natural é o **Managed Service for Apache Flink**.
| Requisito | Tipo |
| Converter Celsius em Fahrenheit | Stateless |
| Remover campos com CPF | Stateless |
| Contar cliques por página a cada minuto | Stateful |
| Descartar eventos repetidos | Stateful |
| Juntar pedido com pagamento que chega depois | Stateful |
**Se a máquina cai?** No stateless, outra assume e repete o registro. No stateful, a memória se perderia. Por isso o Flink grava **checkpoints** periódicos e, ao voltar, retoma do último. Um **savepoint** é um checkpoint que você dispara, útil antes de atualizar a aplicação.
**A janela da Lambda** guarda até 1 MB de estado por shard e dura no máximo 15 minutos. Passou disso, use Flink.
**Transações no DynamoDB**: o limite também é de 4 MB no total, e cada item custa o dobro de capacidade, porque há uma etapa de preparo e outra de confirmação.
@@ Janelas na Lambda|https://docs.aws.amazon.com/lambda/latest/dg/services-kinesis-windows.html
@@ Transações no DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html`);

I('1.2.1', 'Otimizar o uso de contêineres', T`Um **contêiner** empacota o código com tudo de que ele precisa, e roda igual no seu computador e na nuvem. Em dados, ele é útil quando a Lambda é pequena demais e um cluster Spark é grande demais: um script em Python que roda por três horas, por exemplo.
O **orquestrador** (ECS ou EKS) decide onde cada contêiner roda, reinicia o que caiu e ajusta a quantidade.
| Decisão | Opções |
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
**Caso resolvido**: uma task do ECS falha com "CannotPullContainerError". Outra inicia, mas recebe Access Denied no S3.
- A primeira não conseguiu **baixar a imagem**: confira a **task execution role** e a rota até o ECR.
- A segunda já está rodando, e quem falha é o **seu código**: confira a **task role**.
**Escolher o tamanho certo**
| Sinal no Container Insights | O que fazer |
| CPU em 15%, memória em 20% | Reduzir. Você paga pelo reservado, não pelo usado |
| CPU sempre em 100% | Mais CPU por task, ou mais tasks |
| Contêiner reiniciando com OOMKilled | Aumentar o limite de memória ou corrigir vazamento |
| Fila crescendo com CPU baixa | O gargalo é a espera. Mais tasks, escaladas pela fila |
**ECS, EKS, Batch ou Lambda?**
| Situação | Escolha |
| A empresa já usa Kubernetes | EKS |
| Quer contêiner com o mínimo de conceitos novos | ECS com Fargate |
| Milhares de jobs em lote, com fila e prioridade | AWS Batch |
| Tarefa curta, acionada por evento | Lambda |
> Lote tolerante a interrupção e menor custo: Spot. Sem gerenciar servidores: Fargate. Milhares de jobs em fila com dependências: AWS Batch.
@@ Roles do ECS|https://docs.aws.amazon.com/AmazonECS/latest/developerguide/security-ecs-iam-role-overview.html
@@ EMR on EKS|https://docs.aws.amazon.com/emr/latest/EMR-on-EKS-DevelopmentGuide/emr-eks.html`);

I('1.2.2', 'Conectar a fontes por JDBC e ODBC', T`Toda ferramenta que fala com um banco precisa de um **driver**, um tradutor entre ela e o protocolo do banco. JDBC e ODBC são os dois padrões de tradutor. O problema raramente é o driver: quase sempre é rede, credencial ou excesso de conexões.
**JDBC** é o padrão do mundo Java, usado pelo Spark e pelo Glue. **ODBC** é o padrão de ferramentas de BI e programas para desktop. Os dois mantêm uma **conexão aberta**.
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
**Diagnóstico em ordem, quando a conexão falha**
- **DNS**: o nome do banco resolve de dentro da VPC?
- **Rota**: a sub-rede alcança o banco? Outra VPC exige peering ou Transit Gateway.
- **Security group**: o do banco aceita a porta vinda do grupo do Glue?
- **Credencial**: o segredo está atualizado depois da última rotação?
- **Permissão no banco**: o usuário pode fazer SELECT nessa tabela?
Os três primeiros dão **timeout**. Os dois últimos dão uma mensagem de acesso negado.
**Data API na prática**
    import boto3, time
    rd = boto3.client("redshift-data")
    q = rd.execute_statement(WorkgroupName="guia", Database="dev",
                             Sql="SELECT count(*) FROM vendas")
    while rd.describe_statement(Id=q["Id"])["Status"] not in ("FINISHED", "FAILED", "ABORTED"):
        time.sleep(1)
    print(rd.get_statement_result(Id=q["Id"])["Records"])
Em produção, evite esse laço dentro da Lambda, porque você paga pela espera. Use o **Step Functions** para aguardar, ou receba um evento do EventBridge no fim.
**Conexão aberta ou API?** Uma ferramenta de BI, que faz muitas consultas seguidas, aproveita JDBC ou ODBC. Uma função que roda uma consulta por hora fica melhor com a Data API.
@@ Glue em VPC|https://docs.aws.amazon.com/glue/latest/dg/setup-vpc-for-glue-access.html
@@ RDS Proxy|https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html
@@ Redshift Data API|https://docs.aws.amazon.com/redshift/latest/mgmt/data-api.html`);

I('1.2.3', 'Integrar dados de várias fontes', T`Integrar é fazer com que "cliente" signifique a mesma coisa em todos os sistemas. A parte técnica, de copiar dados, é a mais fácil. A difícil é casar chaves, tipos e definições.
| Abordagem | Como | Quando |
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
**Caso resolvido**: vendas da loja física (CSV no S3), do site (Aurora MySQL) e do Salesforce, em um painel atualizado todo dia.
- CSV: já está no S3, na camada **bruta**.
- Aurora: **zero-ETL** para o Redshift, ou DMS para o S3.
- Salesforce: **AppFlow** agendado para o S3.
- Job do Glue: padroniza datas em UTC, converte moedas e casa clientes por CPF ou e-mail. Grava Parquet na camada **limpa**.
- Redshift ou Athena: agrega na camada **pronta**, e o QuickSight lê dali.
**Federada ou copiada?**
| | Consulta federada | Copiar para o S3 ou Redshift |
| Dado | Sempre atual | Atual até a última carga |
| Peso na origem | A cada consulta | Só na carga |
| Desempenho | Limitado pela origem | Alto, com colunas e partições |
| Trabalho | Quase nenhum | Pipeline para manter |
Na federada do Athena, uma **Lambda** faz a ponte com a origem. Consultas grandes e frequentes ficam lentas e podem sobrecarregar o banco.
**Qual fonte vence?** Se o endereço do cliente difere entre sistemas, defina uma regra, como "vale o mais recente" ou "vale o do CRM". O registro único que resulta disso se chama **golden record**.
> Join de uma tabela do RDS com arquivos do S3, uma vez por mês e com menor esforço: consulta federada no Athena.
@@ ResolveChoice|https://docs.aws.amazon.com/glue/latest/dg/aws-glue-api-crawler-pyspark-transforms-ResolveChoice.html
@@ Relationalize|https://docs.aws.amazon.com/glue/latest/dg/aws-glue-api-crawler-pyspark-transforms-Relationalize.html`);

I('1.2.4', 'Reduzir custos do processamento', T`Custo de processamento é uma multiplicação: **quanto você lê, por quanto tempo, a que preço por hora**. Reduzir o primeiro costuma reduzir os outros dois, por isso vem primeiro.
Pergunte nesta ordem: dá para ler menos, rodar menos tempo ou pagar menos por hora?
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
**Uma conta no Athena**: a tabela tem 1 TB em CSV e 365 partições por dia. A consulta usa 3 de 30 colunas, em um dia só.
| Mudança | Lê cerca de |
| CSV sem partição | 1 TB |
| CSV com filtro de partição | 2,7 GB (1 TB / 365) |
| Parquet com partição, 3 de 30 colunas | 0,27 GB ou menos, porque ainda comprime |
A mesma resposta custa milhares de vezes menos, sem trocar de serviço.
**Uma conta no Glue**: 10 workers G.1X por 30 minutos são 10 x 0,5 = **5 DPU-horas**. Se 20 workers terminam em 15 minutos, são as mesmas 5, com resposta mais cedo. Se terminam em 25, são 8,3, e você pagou mais por quase nada.
**Glue Flex, quando não usar**: ele roda em capacidade ociosa, então o início e a duração **variam**. Não serve para prazos apertados. Exige Glue 3.0 ou mais novo, com workers G.1X ou G.2X.
**Desligue o que ninguém usa**
- Cluster EMR: configure o **encerramento automático** por ociosidade.
- Notebooks e sessões interativas do Glue: defina o tempo ocioso.
- Redshift provisionado de testes: pause à noite.
- Endpoint de desenvolvimento esquecido: apague.
> Primeiro corrija o formato e as partições. Só depois discuta máquina e desconto.
> A conta do Glue é DPU x tempo. Dobrar os workers e cair pela metade do tempo custa o mesmo. Dobrar e não cair significa skew ou arquivo indivisível.
@@ Flex no Glue|https://docs.aws.amazon.com/glue/latest/dg/add-job.html
@@ Spot no EMR|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-plan-instances-guidelines.html`);

I('1.2.5', 'Escolher e usar o serviço de transformação', T`Todos estes serviços transformam dados. O que muda é **quanto você controla e quanto você administra**. A escolha certa é a mais simples que dá conta do volume, do tempo e das ferramentas que a equipe já usa.
**Glue: workers**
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
**Decida em cinco perguntas**
- O dado já está no Redshift? Transforme com **SQL** ali mesmo.
- O arquivo é pequeno e o trabalho é rápido? **Lambda**.
- Precisa de Spark, sem administrar nada? **Glue**.
- Já existe código Hive, HBase ou Trino, ou é preciso ajustar o cluster? **EMR**.
- É contínuo, com janelas de tempo? **Flink**.
**Os três tipos de nó do EMR**
| Nó | Papel | Spot? |
| Primary | Coordena o cluster | Não: se cair, o cluster para |
| Core | Processa e guarda HDFS | Com cautela |
| Task | Só processa | Sim, é o ideal |
**Três formas de ter EMR**: em **EC2** (controle total), em **EKS** (aproveita o cluster Kubernetes) e **Serverless** (só envia o job).
**Glue maior ainda**: existem também G.12X e G.16X, para cargas muito grandes, e os tipos R para uso intenso de memória. Antes de subir o tamanho, veja se o problema não é **skew**: uma máquina maior só adia o erro.
**ETL ou ELT?** No **ETL**, o dado é transformado antes de chegar ao destino. No **ELT**, é carregado como veio e transformado dentro do warehouse. O ELT aproveita a força do Redshift e mantém o original disponível.
> Código Spark ou Hive já existente, com controle do cluster: EMR. Spark sem gerenciar nada: Glue ou EMR Serverless.
@@ Workers do Glue|https://docs.aws.amazon.com/glue/latest/dg/worker-types.html
@@ MERGE no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/r_MERGE.html`);

I('1.2.6', 'Converter entre formatos', T`O formato decide quanto cada consulta lê, e isso define custo e velocidade. CSV e JSON são fáceis para pessoas. Parquet e ORC são feitos para máquinas de análise.
**Por que Parquet lê menos**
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
**Comparar os formatos**
| Formato | Organização | Schema junto? | Bom para |
| CSV | Linha, texto | Não | Troca simples com pessoas e sistemas |
| JSON | Linha, texto | Parcial, nomes em cada registro | APIs, dados aninhados |
| Avro | Linha, binário | Sim | Streaming, Kafka, schema que evolui |
| Parquet | Coluna, binário | Sim | Análise no Athena, Spark e Redshift |
| ORC | Coluna, binário | Sim | Análise, comum com Hive |
**Por que não usar Parquet em tudo?** Porque gravar um registro por vez nele é ineficiente: ele precisa juntar muitas linhas para montar as colunas. Eventos chegam bem em Avro ou JSON e viram Parquet depois, em lote.
**Compressão**
| Codec | Perfil |
| Snappy | Rápido, comprime razoavelmente. Padrão comum com Parquet |
| Gzip | Comprime mais, gasta mais CPU |
| Zstd | Boa compressão com boa velocidade |
| Bzip2 | Comprime muito, bem lento. Divisível em texto |
**Converter no Glue**
    dados = glueContext.create_dynamic_frame.from_catalog(
        database="guia", table_name="vendas_csv", transformation_ctx="leitura")
    glueContext.write_dynamic_frame.from_options(
        frame=dados, connection_type="s3", format="parquet",
        connection_options={"path": "s3://bucket/vendas_pq/", "partitionKeys": ["ano", "mes"]},
        transformation_ctx="gravacao")
**Tamanho do arquivo**: mire em 128 MB ou mais. Particionar por uma coluna com milhares de valores, como cliente, produz milhares de arquivos minúsculos e anula o ganho.
> Arquivo CSV com gzip não é divisível: um arquivo de 10 GB vira uma única tarefa. Parquet com Snappy é divisível por row group.
@@ Conversão no Firehose|https://docs.aws.amazon.com/firehose/latest/dev/record-format-conversion.html
@@ SerDes do Athena|https://docs.aws.amazon.com/athena/latest/ug/supported-serdes.html`);

I('1.2.7', 'Diagnosticar falhas e lentidão', T`Investigar é reduzir possibilidades. Antes de mexer em memória ou workers, responda: **falhou ou só ficou lento? Sempre ou desde quando? Todas as tarefas ou uma só?** Cada resposta elimina metade das causas.
| Sintoma | Causa | Correção |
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
**Caso resolvido**: um job que levava 20 minutos passou a levar 2 horas, sem mudança no código.
- **Mudou o volume?** Compare os registros lidos. O dobro de dados não explica seis vezes o tempo.
- **Mudou a distribuição?** Na Spark UI, 199 tarefas terminam em 10 segundos e uma leva 1h50. É **skew**.
- **Qual chave?** Conte as linhas por cliente. O cliente "0", usado para vendas sem cadastro, tem 60% delas.
- **Correção**: separe o cliente "0" e trate à parte, já que ele nem encontra par no join. Se fosse um cliente real, use salting ou AQE.
**Driver ou executor?** O **driver** planeja e recebe o que você traz com collect(). O **executor** processa. O erro de memória no driver não melhora com mais workers.
| Falha de permissão ou de dado? | Pista |
| Falha sempre, logo no início | Permissão, rede ou parâmetro |
| Falha no meio, no mesmo arquivo | Dado corrompido ou tipo inesperado |
| Falha às vezes | Throttling, Spot, limite de conexões |
| Falha só em produção | Volume, ou uma role diferente |
**Dado ruim não deve derrubar tudo**: desvie as linhas inválidas para uma pasta de **quarentena**, conte quantas foram e pare só se passarem de um limite, como 1%.
@@ Depurar memória no Glue|https://docs.aws.amazon.com/glue/latest/dg/monitor-profile-debug-oom-abnormalities.html
@@ Erros no Athena|https://docs.aws.amazon.com/athena/latest/ug/troubleshooting-athena.html`);

I('1.2.8', 'Criar APIs para disponibilizar dados', T`Uma API entrega dados sem expor o banco. Quem consome não precisa saber se por trás há Redshift, DynamoDB ou S3, e você pode trocar um pelo outro sem avisar ninguém.
| Necessidade | Serviço |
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
**Combine a API com o armazenamento**
| Consulta | Por trás da API |
| "Dados do cliente 123", em milissegundos | DynamoDB |
| "Total de vendas por região este ano" | Tabela agregada no Redshift, com cache |
| "Exporte 2 GB de pedidos" | Athena grava no S3, e a API devolve uma URL |
Athena e Redshift não foram feitos para responder a milhares de pedidos pequenos por segundo. Calcule antes e sirva pelo DynamoDB.
**Caso resolvido**: um parceiro pede um relatório que leva 4 minutos.
- POST /relatorios: a API inicia o Step Functions e devolve **202** com um id.
- O fluxo roda a consulta no Athena, e o resultado fica no S3.
- GET /relatorios/id: devolve "em andamento" ou uma **URL pré-assinada** que vale 15 minutos.
**Respostas grandes** esbarram em dois tetos: **10 MB** no API Gateway e 6 MB na resposta síncrona da Lambda. A URL pré-assinada evita os dois, porque o download sai direto do S3.
**REST ou HTTP API?** A HTTP API é mais barata e já valida JWT. Escolha a REST API quando precisar de **cache, planos de uso com API key, validação do pedido, WAF** ou endpoint privado. Na HTTP API, o tempo máximo da integração é de 30 segundos.
> API key identifica e mede. Quem autentica é IAM, Cognito ou um authorizer.
@@ REST ou HTTP API|https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-vs-rest.html
@@ URL pré-assinada|https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html
@@ Limites da REST API|https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-execution-service-limits-table.html`);

I('1.2.9', 'Volume, velocidade e variedade', T`Os três Vs servem para **ler o enunciado**. Antes de olhar as alternativas, anote: quanto dado, com que pressa e em que formato. As três respostas já eliminam boa parte das opções.
| V | Pergunta | Muda a escolha de |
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
**Três enunciados traduzidos**
| Enunciado | Volume | Velocidade | Variedade | Caminho |
| "2 TB de logs por dia, análise na manhã seguinte" | Alto | Lote | Semiestruturado | S3, Glue, Athena |
| "Milhares de sensores, alerta em segundos" | Médio | Tempo real | Semiestruturado | Kinesis, Flink, SNS |
| "Contratos em PDF, extrair o valor" | Baixo | Lote | Não estruturado | S3, Textract, DynamoDB |
**Ordens de grandeza**
- Até alguns MB por arquivo: Lambda resolve.
- De GB a alguns TB: Glue.
- Dezenas de TB, todos os dias: EMR, ou Glue bem ajustado.
- Consulta repetida sobre TB: Redshift.
São pontos de partida, não regras. O tempo disponível pesa tanto quanto o tamanho.
**Semiestruturado no Redshift**: o tipo **SUPER** guarda JSON e permite navegar com ponto:
    SELECT dados.cliente.cidade, count(*)
    FROM eventos GROUP BY 1;
**Volume por segundo**: converta para comparar com os limites. 86,4 GB por dia são 86.400 MB em 86.400 segundos, ou **1 MB/s** em média: um shard do Kinesis. Mas o pico costuma ser várias vezes a média, e é ele que define a capacidade.
> "Near real time" não é "real time". Se minutos bastam, a solução mais simples vence.
@@ Dados semiestruturados no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/super-overview.html`);

I('1.2.10', 'Usar LLMs no processamento de dados', T`Um **LLM** é um modelo que entende e gera texto. Em um pipeline, ele faz o que uma regra não consegue: ler um comentário e dizer se é reclamação, ou achar o valor em um contrato sem formato fixo. É mais caro e menos previsível que uma regra, então use onde a regra falha.
**Onde um LLM ajuda no pipeline**: classificar textos, extrair campos de documentos, resumir, traduzir e gerar descrições de tabelas.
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
**Caso resolvido**: classificar comentários de clientes em elogio, reclamação ou dúvida.
- O Glue remove duplicados e **mascara** nomes e telefones.
- Ele grava no S3 um arquivo **JSONL**, com um pedido por linha.
- O **batch inference** do Bedrock processa e grava as respostas no S3.
- Uma etapa **valida**: a resposta é uma das três categorias? O que não for vai para revisão.
- O resultado entra na tabela, com o nome do modelo e a versão do prompt.
**Precisa mesmo de LLM?**
| Tarefa | Mais simples |
| Achar CPF ou e-mail | Expressão regular, Macie |
| Sentimento e entidades comuns | Comprehend |
| Ler formulário digitalizado | Textract |
| Categorias próprias, texto ambíguo, resumo | LLM no Bedrock |
**RAG em quatro passos**: dividir os documentos em trechos, transformar cada trecho em um vetor (**embedding**), buscar os trechos parecidos com a pergunta e enviá-los ao modelo junto com ela. O Knowledge Bases faz os quatro.
**Alucinação**: o modelo pode inventar com segurança. Para dados, peça que ele responda "não encontrado", compare com uma amostra conferida por pessoas e acompanhe a taxa de acerto.
> Classificar 2 milhões de comentários por semana ao menor custo: batch inference com entrada e saída no S3.
@@ Batch inference|https://docs.aws.amazon.com/bedrock/latest/userguide/batch-inference.html
@@ Bedrock no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/machine-learning-br.html`);

I('1.3.1', 'Montar fluxos com serviços de orquestração', T`Orquestrar é cuidar da **ordem, da espera e da falha**: o que roda depois do quê, quando seguir e o que fazer se algo quebrar. O orquestrador não processa dados. Ele manda os outros processarem e acompanha.
**Três formas de integrar no Step Functions**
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
**Um estado do Step Functions que inicia um job e trata falhas**
    "Transformar": {
      "Type": "Task",
      "Resource": "arn:aws:states:::glue:startJobRun.sync",
      "Parameters": { "JobName": "guia-vendas" },
      "Retry": [{ "ErrorEquals": ["Glue.ConcurrentRunsExceededException"],
                  "IntervalSeconds": 60, "MaxAttempts": 3, "BackoffRate": 2 }],
      "Catch": [{ "ErrorEquals": ["States.ALL"], "Next": "Avisar" }],
      "Next": "Validar"
    }
Lendo: inicia o job e **espera** (.sync). Se já houver outra execução, tenta de novo após 60, 120 e 240 segundos. Qualquer outro erro vai para o estado Avisar. Sem o .sync, o fluxo passaria para Validar com o job ainda rodando.
**Tipos de estado**
| Estado | Faz |
| Task | Chama um serviço |
| Choice | Desvia conforme uma condição |
| Parallel | Roda ramos diferentes ao mesmo tempo |
| Map | Repete os mesmos passos para cada item |
| Wait | Espera um tempo ou uma data |
| Pass, Succeed, Fail | Monta dados, encerra com sucesso ou erro |
**Escolher o orquestrador**
| Situação | Escolha |
| Serviços da AWS, serverless, pouca operação | Step Functions |
| DAGs do Airflow já existentes, ou sistemas fora da AWS | MWAA |
| Só jobs e crawlers do Glue | Glue workflow |
| Só reagir a um evento ou a um horário | EventBridge |
O limite de dados entre estados é de **256 KiB**. No modo provisionado, o MWAA mantém um ambiente ligado e cobrado o tempo todo, enquanto o Step Functions cobra pelo uso. Há também o MWAA Serverless, que dispensa esse ambiente.
@@ Padrões de integração|https://docs.aws.amazon.com/step-functions/latest/dg/connect-to-resource.html
@@ Workflows do Glue|https://docs.aws.amazon.com/glue/latest/dg/workflows_overview.html`);

I('1.3.2', 'Projetar para desempenho e tolerância a falhas', T`Em sistemas grandes, algo está sempre falhando: uma rede oscila, uma máquina cai, um arquivo vem quebrado. Projetar bem é decidir **antes** o que acontece em cada caso, para que uma falha pequena não vire uma parada geral.
| Qualidade | Significa | Na prática |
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
**Reforçar um pipeline frágil, passo a passo**
| Antes | Problema | Depois |
| S3 chama a Lambda direto | Pico derruba, erro se perde | S3, SQS com DLQ, Lambda |
| Lambda grava com INSERT | Repetição duplica | Gravação condicional ou MERGE |
| Um arquivo ruim para o lote | Todos esperam | Quarentena e aviso |
| Redshift em uma zona | Zona cai, relatório para | Multi-AZ, ou restaurar de snapshot |
| Ninguém percebe a falha | Descoberta pelo usuário | Alarme e verificação de atualidade |
**Traduzir RTO e RPO**
- "Podemos perder no máximo 1 hora de dados": **RPO** de 1 hora. O backup ou a cópia precisa ocorrer ao menos a cada hora.
- "O sistema precisa voltar em 15 minutos": **RTO** de 15 minutos. Restaurar um backup de terabytes não dá tempo: pense em warm standby.
Escolha a estratégia **mais barata que atende aos dois**. Ativo-ativo atende a tudo, mas é a resposta errada se o enunciado aceita horas.
**Desacoplar** é a ideia por trás de quase tudo: uma fila ou um stream no meio deixa cada lado falhar, escalar e ser atualizado sem o outro.
**Multi-AZ não é backup.** Um DELETE errado é copiado para todas as zonas na mesma hora. Contra erro humano, a proteção é versionamento, PITR ou snapshot.
> "Falhou uma mensagem, e as outras devem continuar": DLQ.
@@ Estratégias de recuperação|https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
@@ DLQ no SQS|https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html`);

I('1.3.3', 'Implementar e manter fluxos serverless', T`Um fluxo serverless não tem servidor para cuidar, mas tem **limites, versões, permissões e custos** para acompanhar. Manter é saber mudar sem interromper e descobrir rápido onde falhou.
**Escolher Standard ou Express**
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
**Fazer a conta: Standard ou Express?** O Standard cobra por transição de estado. Um fluxo com 10 estados, executado 1 milhão de vezes por dia, gera 10 milhões de transições diárias. Se cada execução dura poucos segundos e repetir não causa dano, o Express sai muito mais barato. Já um ETL que roda uma vez por dia por duas horas só cabe no **Standard**, porque o Express termina em **5 minutos**.
**Combinar os dois**: um Standard cuida do fluxo do dia e chama um Express para cada lote de eventos curtos.
**Caso resolvido**: um fluxo falhou no passo 8 de 10, por falta de uma permissão.
- Veja no histórico qual estado falhou e com que erro.
- Corrija a role.
- Use o **redrive**: ele recomeça do passo 8, sem refazer duas horas de Glue. Vale para execuções Standard dos últimos **14 dias**.
**Limites que surpreendem**
| Limite | Valor | Saída |
| Histórico de uma execução Standard | 25.000 eventos | Distributed Map, ou dividir em execuções filhas |
| Dados entre estados | 256 KiB | Passar o caminho no S3 |
| Duração do Standard | 1 ano | |
| Duração do Express | 5 minutos | Standard |
**Espera humana**: com .waitForTaskToken, o fluxo pausa até alguém aprovar, sem cobrar pelo tempo parado. Defina um **timeout**, ou ele pode esperar por meses.
@@ Tipos de fluxo|https://docs.aws.amazon.com/step-functions/latest/dg/choosing-workflow-type.html
@@ Distributed Map|https://docs.aws.amazon.com/step-functions/latest/dg/state-map-distributed.html
@@ Redrive|https://docs.aws.amazon.com/step-functions/latest/dg/redrive-executions.html
@@ Limites do Step Functions|https://docs.aws.amazon.com/step-functions/latest/dg/service-quotas.html`);

I('1.3.4', 'Enviar alertas com SNS e SQS', T`**SNS empurra, SQS guarda.** O SNS é um alto-falante: fala uma vez, para todos os inscritos. O SQS é uma caixa de correio: a mensagem espera até alguém buscar. Por isso os dois combinam tão bem.
**SNS**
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
**A vida de uma mensagem no SQS**
- O consumidor recebe a mensagem. Ela **não é apagada**, só fica invisível (30 segundos por padrão, até 12 horas).
- Deu certo: o consumidor a exclui.
- Falhou ou demorou demais: ela reaparece, e outro tenta.
- Passou de maxReceiveCount: vai para a **DLQ**.
Uma mensagem fica na fila por 4 dias, se nada mudar, e por no máximo **14 dias**. O tamanho vai até 1 MiB. Para algo maior, grave no S3 e envie o caminho.
**Bom alerta e mau alerta**
| Mau | Bom |
| "Erro no job" | Nome do job, horário, erro e link para o log |
| Um e-mail por tentativa | Um aviso quando as tentativas acabam |
| Avisa a todos | Avisa quem pode agir |
| Só avisa quando falha | Avisa também quando **não rodou** |
O último caso é traiçoeiro: se a agenda foi desligada, não há falha, e ninguém é avisado. Crie um alarme sobre a **ausência** de dados, tratando dado ausente como problema (treat missing data as breaching).
**Uma regra para jobs do Glue que falham**: EventBridge com o evento Glue Job State Change, estados FAILED e TIMEOUT, alvo SNS. Um **input transformer** monta um texto legível a partir do JSON.
**Permissão**: o tópico precisa de uma política que permita events.amazonaws.com publicar.
> Vários sistemas, cada um no seu ritmo, sem perder mensagem: SNS com uma fila SQS por sistema.
@@ Filtros do SNS|https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html
@@ SQS com Lambda|https://docs.aws.amazon.com/lambda/latest/dg/services-sqs-configure.html
@@ Limites das mensagens do SQS|https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html`);

I('1.4.1', 'Otimizar código de ingestão e transformação', T`Código rápido em dados quase nunca vem de um truque de programação. Vem de **mover e ler menos dados**. Um filtro no lugar certo rende mais que qualquer ajuste fino.
**Spark, do maior para o menor ganho**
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
**Antes e depois no PySpark**
    # Antes: le tudo, junta tudo, filtra no fim
    r = vendas.join(clientes, "id_cliente").filter("ano = 2026").select("regiao", "valor")
    # Depois: filtra e recorta antes, e envia a tabela pequena a todos
    from pyspark.sql.functions import broadcast
    v = vendas.filter("ano = 2026").select("id_cliente", "valor")
    c = clientes.select("id_cliente", "regiao")
    r = v.join(broadcast(c), "id_cliente")
O otimizador do Spark já adianta alguns filtros sozinho, mas não quando há UDF ou cache no meio. Escrever na ordem certa deixa a intenção clara e evita surpresas.
**repartition ou coalesce?**
| | repartition(n) | coalesce(n) |
| Faz shuffle? | Sim | Não |
| Pode aumentar? | Sim | Não, só diminuir |
| Use para | Equilibrar partições ou separar por coluna | Gravar menos arquivos no fim |
**Quantas partições?** 100 GB em tarefas de cerca de 128 MB dão 800 partições. Com o padrão de 200 no shuffle, cada uma teria 500 MB e poderia transbordar para o disco (**spill**). O AQE ajuda a juntar as pequenas, mas parte de um número que você define.
**Python na Lambda**: crie o cliente boto3 **fora** do handler, para reaproveitar entre chamadas:
    import boto3
    s3 = boto3.client("s3")      # uma vez por ambiente
    def handler(event, context):
        return s3.list_objects_v2(Bucket=event["bucket"], MaxKeys=5)["KeyCount"]
> Meça antes de mudar. Otimizar a etapa que leva 2% do tempo não muda nada.
@@ Desempenho no Athena|https://docs.aws.amazon.com/athena/latest/ug/performance-tuning.html
@@ Boas práticas do Glue para Spark|https://docs.aws.amazon.com/prescriptive-guidance/latest/tuning-aws-glue-for-apache-spark/introduction.html`);

I('1.4.2', 'Configurar concorrência e desempenho da Lambda', T`No modo comum, cada ambiente da Lambda atende **uma chamada por vez**. Se chegam 50 ao mesmo tempo, são 50 ambientes. **Concorrência** é esse número, e ele é dividido entre todas as funções da conta na região.
**Concorrência = chamadas por segundo x duração média em segundos.** Com 100 chamadas por segundo de 0,5 s, são 50 execuções simultâneas.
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
**Caso resolvido**: a função de relatórios recebe um pico e a de pagamentos começa a falhar com 429.
- As duas dividem a mesma cota de 1.000. Os relatórios consumiram tudo.
- Dê **reserved concurrency** de 200 a pagamentos: essa parte fica garantida.
- Dê também um teto a relatórios, para ela não invadir o resto.
- O reservado sai do total: com 200 reservados, as funções sem reserva dividem 800.
**Conta de memória**: a cobrança é memória vezes tempo.
| Memória | Duração | GB-segundos |
| 512 MB | 8 s | 4,0 |
| 1.024 MB | 3,5 s | 3,5 |
| 2.048 MB | 3 s | 6,0 |
A de 1.024 MB é mais rápida **e** mais barata que a de 512. A de 2.048 quase não acelera. O **Lambda Power Tuning** faz esse teste por você.
**O que é um cold start?** Na primeira chamada, a Lambda prepara o ambiente, baixa o código e roda o que está fora do handler. As seguintes reaproveitam tudo. Importa para uma API que precisa responder rápido. Para um lote noturno, tanto faz.
**SnapStart** guarda uma foto do ambiente já iniciado. Funciona com Java 11, Python 3.12, .NET 8 e versões mais novas.
**Velocidade de subida**: cada função ganha até 1.000 ambientes a cada 10 segundos. Um salto maior que isso ainda pode receber 429.
@@ Concorrência|https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html
@@ Memória e CPU|https://docs.aws.amazon.com/lambda/latest/dg/configuration-memory.html
@@ SnapStart|https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html`);

I('1.4.3', 'Linguagens e frameworks', T`A linguagem importa menos do que parece. SQL e Python cobrem a maior parte do trabalho e da prova. O que você precisa reconhecer é **qual serviço aceita qual linguagem** e ler trechos curtos de código.
| Linguagem | Papel em dados na AWS |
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
**A mesma pergunta em SQL e em PySpark**: total por região, só acima de 1.000.
    -- SQL
    SELECT regiao, SUM(valor) AS total
    FROM vendas WHERE ano = 2026
    GROUP BY regiao HAVING SUM(valor) > 1000
    ORDER BY total DESC;
    # PySpark
    (vendas.filter("ano = 2026").groupBy("regiao")
           .agg(F.sum("valor").alias("total"))
           .filter("total > 1000").orderBy(F.desc("total")))
Repare: o **WHERE** filtra linhas antes de agrupar, e o **HAVING** filtra grupos depois.
**Escolher a linguagem**
| Situação | Escolha |
| Transformar dados que já estão em tabelas | SQL |
| Regras complexas, APIs, bibliotecas | Python |
| Lógica linha a linha pesada no Spark | Scala, porque evita a ida e volta das UDFs |
| Aplicação de streaming com estado | Java, SQL ou Python no Flink |
| Automatizar comandos da AWS | Bash ou PowerShell |
**Erros de Python que aparecem em pipelines**
- Lista como valor padrão de parâmetro: ela é **compartilhada** entre chamadas.
- except vazio: esconde o erro, e o dado some em silêncio.
- Data sem fuso: compare sempre em UTC.
- Dinheiro em float: 0,1 + 0,2 não dá exatamente 0,3. Use Decimal.
**Dependência extra no Glue**: informe em --additional-python-modules ou envie um arquivo .whl pelo S3.
@@ Imagens de contêiner|https://docs.aws.amazon.com/lambda/latest/dg/images-create.html
@@ Glue Python shell|https://docs.aws.amazon.com/glue/latest/dg/add-job-python.html`);

I('1.4.4', 'Boas práticas de engenharia de software', T`Pipeline é software, mas com uma diferença: além do código, o **dado** também muda sem avisar. As boas práticas precisam cobrir os dois.
**Controle de versão**: código, SQL, DAGs, regras de qualidade e infraestrutura no Git. Mudanças entram por **pull request** com revisão. Jobs do Glue podem sincronizar com GitHub, GitLab, Bitbucket ou CodeCommit.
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
**Um teste unitário de verdade**
    # regra.py
    def limpar(linhas):
        vistos, saida = set(), []
        for l in linhas:
            if l["valor"] is None or l["pedido"] in vistos:
                continue
            vistos.add(l["pedido"])
            saida.append(l)
        return saida
    # test_regra.py
    def test_remove_nulo_e_repetido():
        entrada = [{"pedido": 1, "valor": 10}, {"pedido": 1, "valor": 10},
                   {"pedido": 2, "valor": None}]
        assert limpar(entrada) == [{"pedido": 1, "valor": 10}]
Ele roda em milissegundos, sem AWS e sem custo. Teste também o que costuma quebrar: lista vazia, coluna que falta, acento e data inválida.
**O que monitorar em cada execução**
| Sinal | Pergunta |
| Linhas lidas e gravadas | O volume é parecido com o de ontem? |
| Linhas rejeitadas | A qualidade da origem caiu? |
| Duração | Está ficando mais lento? |
| Atualidade | De quando é o dado mais recente? |
**Fluxo de uma mudança**: branch, código com teste, pull request, revisão, testes automáticos, ambiente de teste, produção. Nada é editado direto no console de produção. Uma correção feita à mão some no próximo deploy.
**Documente a decisão**, não o óbvio. "Descartamos pedidos sem valor porque o sistema antigo os cria como rascunho" vale mais que "remove nulos".
> Segredo que já entrou no Git deve ser **trocado**. Apagar o commit não basta.
@@ Git no Glue|https://docs.aws.amazon.com/glue/latest/dg/edit-job-add-source-control-integration.html
@@ Embedded metric format|https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Embedded_Metric_Format.html`);

I('1.4.5', 'Publicar soluções de dados com IaC', T`Criar recursos clicando no console funciona uma vez. Na terceira vez, em outra conta, ninguém lembra das opções marcadas. Com **IaC**, o arquivo **é** a documentação: você relê, compara, revisa e recria igual.
O modelo é **declarativo**: você descreve o resultado ("quero um bucket com versionamento"), e o CloudFormation descobre a ordem e os comandos.
Infraestrutura como código descreve os recursos em arquivos. Você ganha repetição, revisão e histórico.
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
**A vida de uma stack**
- Você envia o template, e ele cria uma **stack**, o conjunto de recursos.
- Muda o template e atualiza a stack: só o que mudou é tocado.
- Se um recurso falha, tudo **volta** ao estado anterior (rollback).
- Apaga a stack, e os recursos saem juntos, menos os protegidos.
**A mudança pode apagar dados?** Depende da propriedade:
| Tipo de atualização | Efeito | Exemplo |
| Sem interrupção | Muda no lugar | Tags |
| Com alguma interrupção | Reinicia o recurso | Classe de uma instância RDS |
| **Substituição** | Cria outro e **apaga o antigo** | Nome do bucket ou da tabela |
Por isso, revise o **change set** antes e use DeletionPolicy e UpdateReplacePolicy em tudo o que guarda dados.
**Caso resolvido**: a mesma solução em teste e em produção, com tamanhos diferentes.
- Um **parâmetro** Ambiente recebe teste ou prod.
- Uma **condição** cria a réplica só em prod.
- Um **mapping** define 2 workers em teste e 20 em prod.
- O mesmo template gera as duas stacks. O que funcionou em teste é o que vai para produção.
**CAPABILITY_IAM**: se o template cria roles, o CloudFormation exige essa confirmação explícita. Esquecê-la é um erro comum em pipelines.
> Apagar uma stack com um bucket que tem objetos **falha**, porque o CloudFormation não esvazia o bucket.
@@ Anatomia do template|https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/template-anatomy.html
@@ DeletionPolicy|https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-attribute-deletionpolicy.html`);

I('1.4.6', 'Empacotar e publicar com AWS SAM', T`Declarar uma Lambda no CloudFormation puro exige a função, a role, a permissão e o gatilho, um por um. O **SAM** resume isso em um bloco e ainda traz ferramentas para testar no seu computador.
O SAM é uma extensão do CloudFormation para serverless. A linha **Transform: AWS::Serverless-2016-10-31** faz a sintaxe curta virar recursos completos.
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
**Do zero à nuvem**
- sam init: cria a pasta com um exemplo.
- Escreva o código em src/ e um evento de teste em events/fila.json.
- sam build: instala as dependências em um pacote.
- sam local invoke Valida -e events/fila.json: testa na sua máquina.
- sam deploy --guided: pergunta nome, região e permissões, e publica.
- sam logs --tail: acompanha o que acontece.
- Nas próximas vezes, bastam sam build e sam deploy.
**O que acontece no deploy?** O SAM envia o código para um bucket do S3, transforma a sintaxe curta em CloudFormation e cria um change set. Por isso tudo o que vale para o CloudFormation continua valendo: stack, rollback e DeletionPolicy.
**Um fluxo de dados completo no SAM**
| Peça | Recurso |
| Fila de entrada | AWS::SQS::Queue |
| Validação | AWS::Serverless::Function com evento SQS |
| Orquestração | AWS::Serverless::StateMachine |
| Controle | AWS::Serverless::SimpleTable |
| Job do Glue | AWS::Glue::Job, CloudFormation comum no mesmo arquivo |
A seção **Globals** evita repetir runtime, memória e timeout em cada função.
**SimpleTable** só tem chave primária. Precisa de sort key, índice ou TTL? Use AWS::DynamoDB::Table.
> "Testar a função localmente antes de publicar" é a frase que aponta para o SAM.
@@ Especificação do SAM|https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/sam-specification.html
@@ Publicação gradual|https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/automating-updates-to-serverless-apps.html`);

I('1.4.7', 'Usar e montar armazenamento na Lambda', T`Uma função é descartável: o ambiente pode sumir entre duas chamadas. Então a pergunta é: **quem mais precisa deste arquivo, e por quanto tempo?** Só esta execução: /tmp. Todas as funções, sempre: EFS ou S3.
| Opção | Tamanho | Persiste? | Compartilha? | Use para |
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
**Caso resolvido**: uma função extrai arquivos ZIP de 3 GB e falha com "No space left on device".
- O /tmp padrão tem **512 MB**. Aumente o ephemeral storage, até 10.240 MB.
- Some o ZIP **e** o conteúdo extraído: 3 GB de ZIP podem virar 9 GB.
- Apague os arquivos no fim, porque o próximo uso do mesmo ambiente encontra o disco cheio.
- Passa de 10 GB? Processe o ZIP em partes a partir do S3, use EFS, ou leve para o Glue ou o ECS.
**Memória ou disco?** Ler o arquivo inteiro com read() ocupa **memória**, não /tmp. Para um arquivo grande, leia em pedaços:
    corpo = s3.get_object(Bucket=b, Key=k)["Body"]
    for linha in corpo.iter_lines():
        processa(linha)
**Se a montagem do EFS falha**
| Sintoma | Causa provável |
| Timeout ao iniciar | Security group sem a porta 2049, ou zona sem mount target |
| Permission denied | Usuário do access point sem acesso à pasta |
| Access denied | Falta elasticfilesystem:ClientMount na role |
**Layer ou imagem?** A layer é boa para uma biblioteca usada por várias funções. A imagem de contêiner é boa quando o total passa de 250 MB. Atualizar uma layer cria uma **nova versão**: cada função continua na antiga até você mudar.
> Várias funções lendo o mesmo modelo de 5 GB: EFS. Arquivo de 3 GB baixado e descartado: /tmp ampliado.
@@ EFS na Lambda|https://docs.aws.amazon.com/lambda/latest/dg/configuration-filesystem-efs.html
@@ Armazenamento temporário|https://docs.aws.amazon.com/lambda/latest/dg/configuration-ephemeral-storage.html`);

I('1.4.8', 'IaC repetível: CloudFormation e CDK', T`Repetível quer dizer que criar pela décima vez dá o mesmo resultado que na primeira. Isso exige duas coisas: tudo descrito no código e **nenhuma mudança por fora**.
**Mudar com segurança**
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
**Caso resolvido**: alguém abriu uma porta no security group pelo console, para testar. O template não sabe disso.
- **Drift detection** compara o real com o template e mostra a diferença.
- A mudança era necessária? Coloque no template e atualize a stack.
- Não era? Desfaça à mão. A detecção **só mostra**, não corrige.
- Para evitar de novo, tire a permissão de editar em produção: só o pipeline publica.
**Caso resolvido**: a segurança exige um bucket de logs e uma regra do Config em 60 contas.
- Um **StackSet** com permissões gerenciadas pelo serviço, ligado ao Organizations.
- Implantação automática ativa: uma conta nova que entra na unidade recebe tudo sozinha.
**O que o CDK acrescenta?** Laços, condições e testes de uma linguagem de verdade:
    for area in ["vendas", "estoque", "rh"]:
        s3.Bucket(self, f"Dados-{area}", versioned=True,
                  removal_policy=RemovalPolicy.RETAIN)
E permissões mínimas em uma linha: bucket.grant_read(funcao) escreve a política por você.
**Escolher**
| Situação | Escolha |
| Equipe que prefere YAML simples | CloudFormation |
| Só Lambda, API e filas, com teste local | SAM |
| Muitos recursos parecidos, equipe de programação | CDK |
| Várias nuvens | Terraform, que não é da AWS |
Escreva valores que mudam, como nomes e tamanhos, em **parâmetros ou contexto**. Conta e região fixas no template são a causa mais comum de "só funciona aqui".
> SAM: foco em serverless e teste local. CDK: linguagem de programação. CloudFormation: base das duas.
@@ StackSets|https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/what-is-cfnstacksets.html
@@ Constructs do CDK|https://docs.aws.amazon.com/cdk/v2/guide/constructs.html`);

I('1.4.9', 'CI/CD para pipelines de dados', T`Sem CI/CD, publicar é um evento tenso, feito à mão e à noite. Com ele, cada mudança passa pelo **mesmo caminho**, com os mesmos testes, várias vezes por semana. Mudanças pequenas são fáceis de entender e de desfazer.
| Etapa | O que acontece | Ferramenta |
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
**Um pipeline para um job do Glue, passo a passo**
- Você faz merge na branch principal. O **CodePipeline** começa.
- **CodeBuild** roda os testes unitários. Falhou, parou.
- CloudFormation publica em uma conta de **teste**.
- Um teste de integração roda o job com um arquivo pequeno e confere a contagem de linhas.
- Uma pessoa **aprova**.
- CloudFormation publica em **produção**.
- Um alarme acompanha a primeira execução.
**Canary ou blue/green?** Para uma Lambda, Canary10Percent5Minutes manda 10% das chamadas para a versão nova por 5 minutos. Se o alarme disparar, tudo volta. Para um job diário, não há tráfego a dividir. Rode a versão nova **em paralelo**, gravando em outra tabela, e compare.
**Mudar o schema sem quebrar ninguém**: renomear a coluna cli para cliente.
| Passo | O que muda |
| 1 | Criar cliente e preencher as duas |
| 2 | Migrar cada leitor para cliente |
| 3 | Confirmar que ninguém lê cli |
| 4 | Remover cli |
Renomear de uma vez quebraria todos os painéis no mesmo minuto.
**Segredos no pipeline**: o CodeBuild busca no Secrets Manager ou no Parameter Store, pela role. Nada de senha no buildspec.yml. Um segredo impresso no log também vazou.
@@ CodePipeline|https://docs.aws.amazon.com/codepipeline/latest/userguide/concepts.html
@@ buildspec|https://docs.aws.amazon.com/codebuild/latest/userguide/build-spec-ref.html`);

I('1.4.10', 'Computação distribuída', T`Se uma pessoa conta um baralho em 52 segundos, quatro contam em cerca de 13, mais o tempo de somar os resultados. Computação distribuída é isso: **dividir, processar em paralelo e juntar**. O trabalho difícil está em juntar.
Dividir um trabalho entre várias máquinas que cooperam.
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
**Uma soma por região em 3 máquinas**
- Cada máquina lê sua parte e soma por região: a primeira tem Sul 10 e Norte 5, a segunda Sul 7, a terceira Norte 8.
- **Shuffle**: todos os subtotais do Sul vão para uma máquina, e os do Norte, para outra.
- Cada uma soma os subtotais: Sul 17, Norte 13.
Somar **antes** de enviar reduziu o tráfego a poucos números. O Spark faz isso com sum e count. Já a mediana exige ver todos os valores juntos e custa bem mais.
**Por que o shuffle é caro?** Ele grava em disco, passa pela rede e espera a máquina mais lenta. Um stage só termina quando a **última** tarefa termina. É por isso que uma partição grande demais atrasa tudo.
**Contas rápidas**
| Pergunta | Conta |
| Quantas tarefas ao mesmo tempo? | Executores x núcleos. 10 x 4 = 40 |
| 400 partições levam quantas rodadas? | 400 / 40 = 10 |
| Dobrar os workers ajuda se há 40 partições? | Não. Com 80 núcleos, 40 ficam parados |
**Quando não distribuir**: dados que cabem em uma máquina. Coordenar custa segundos, e um arquivo de 50 MB termina antes em uma Lambda.
**Se uma máquina cai?** O Spark conhece a **linhagem**, a receita de cada partição, e refaz só o que se perdeu.
@@ Arquitetura do Redshift|https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html
@@ Consistência no DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html`);

I('1.4.11', 'Estruturas de dados e algoritmos', T`A prova não pede que você programe uma árvore. Ela pede que você reconheça **qual estrutura explica o comportamento** de um serviço: por que uma busca por chave é imediata e outra lê a tabela inteira.
| Estrutura | Ideia | Onde aparece |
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
**Onde cada ideia aparece na AWS**
| Comportamento | Estrutura por trás |
| GetItem do DynamoDB é rápido em qualquer tamanho | Hash da partition key |
| Query com intervalo de datas na sort key é rápida | Itens **ordenados** dentro da partição |
| Índice do PostgreSQL acelera igual e intervalo | Árvore B |
| Redshift pula blocos com filtro de data | Mínimo e máximo por bloco (zone map) |
| Airflow recusa dependência circular | DAG, grafo sem ciclos |
**Hash ou árvore?** O hash responde "**é igual a**" muito rápido, mas não sabe responder "**está entre**", porque espalha valores vizinhos. A árvore responde às duas perguntas.
**Sinta a diferença com 1 milhão de linhas**
| Algoritmo | Passos aproximados |
| Hash, O(1) | 1 |
| Busca binária, O(log n) | 20 |
| Scan, O(n) | 1.000.000 |
| Todos com todos, O(n²) | 1.000.000.000.000 |
**Subir uma hierarquia com SQL**
    WITH RECURSIVE chefia (id, nome, id_pai, nivel) AS (
      SELECT id, nome, id_pai, 1 FROM pessoas WHERE id = 42
      UNION ALL
      SELECT p.id, p.nome, p.id_pai, c.nivel + 1
      FROM pessoas p JOIN chefia c ON p.id = c.id_pai
    )
    SELECT * FROM chefia;
Começa na pessoa 42 e sobe de chefe em chefe até não haver mais id_pai. Se houver um ciclo nos dados, a consulta não termina sozinha: limite pelo nível.
> Relações com muitos saltos, como "amigos de amigos": Amazon Neptune.
@@ Plano de consulta no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/c-the-query-plan.html
@@ Amazon Neptune|https://docs.aws.amazon.com/neptune/latest/userguide/intro.html`);
