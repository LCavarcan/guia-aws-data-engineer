// Teoria detalhada: habilidades oficiais do Domínio 2.
I('2.1.1', 'Escolher armazenamento por custo e desempenho', T`Quatro perguntas decidem quase todas as questões:
- **Como o dado é lido?** Por chave, por SQL com joins, por varredura analítica ou por busca de texto.
- **Qual a latência aceita?** Microssegundos, milissegundos, segundos ou minutos.
- **O uso é constante ou variável?** Provisionado ou serverless.
- **Quanto tempo fica guardado?** Define a classe de armazenamento.
| Latência | Opções |
| Microssegundos | DAX, ElastiCache, MemoryDB (leitura) |
| Milissegundos de um dígito | DynamoDB, Aurora com índice |
| Segundos | Redshift, Athena, OpenSearch para busca |
| Minutos a horas | Glacier Flexible e Deep Archive |
**Comparações clássicas**
| Dúvida | Decisão |
| Athena ou Redshift | Uso esporádico sobre S3, ou BI constante com joins complexos |
| RDS ou Aurora | Aurora escala leitura melhor: até 15 réplicas e armazenamento em três AZs |
| RDS ou DynamoDB | Relações e transações SQL, ou acesso por chave em escala enorme |
| Kinesis ou MSK | Integração simples com a AWS, ou compatibilidade com Kafka |
| ElastiCache ou MemoryDB | Cache de outro banco, ou banco principal em memória com durabilidade |
**Streams também armazenam**: Kinesis e MSK retêm dados por um prazo. Não substituem um banco, porque não há consulta por atributo.
**Lake Formation não armazena**: ele controla o acesso aos dados que estão no S3.
**Custo no Redshift**: em nós RA3, você paga a computação e o armazenamento gerenciado em separado. Dado pouco usado pode ficar no S3 e ser lido com o Spectrum.
> Palavras do enunciado: "ad hoc" sugere Athena, "single-digit millisecond" sugere DynamoDB, "complex joins" e "data warehouse" sugerem Redshift.
@@ Escolher banco de dados|https://docs.aws.amazon.com/databases-on-aws-how-to-choose/
@@ Nós do Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/working-with-clusters.html`);

I('2.1.2', 'Configurar o armazenamento para cada padrão de acesso', T`**Redshift**
| Configuração | Para qual padrão |
| DISTKEY na coluna do join | Fato e dimensão grandes ficam juntos, sem mover dados |
| DISTSTYLE ALL | Dimensão pequena usada em todos os joins |
| SORTKEY na data | Consultas por período pulam blocos (**zone maps**) |
| Compound sort key | Filtros que usam a **primeira** coluna da chave |
Uma tabela tem **uma** DISTKEY. Boa candidata: muita variedade, valores bem distribuídos e uso em joins. Evite a coluna de data como DISTKEY, porque consultas por um dia usariam um único slice.
**WLM do Redshift**
- **Automático**: a AWS decide memória e concorrência. Você define a prioridade.
- **Manual**: filas com memória e slots fixos.
- **Short query acceleration** passa consultas curtas na frente.
- **Query monitoring rules** cancelam ou registram consultas abusivas.
- **Concurrency Scaling** cria clusters extras na fila configurada, em picos de leitura e escrita.
**DynamoDB**
| Pergunta da aplicação | Configuração |
| Pedidos de um cliente por data | PK cliente, SK data |
| Pedidos por status | GSI com PK status e SK data |
| Leitura forte por outra ordenação | LSI |
| Só alguns itens interessam | **Índice esparso**: GSI sobre atributo que só existe neles |
O GSI aceita só leitura **eventual**. Com um LSI, cada valor da partition key fica limitado a **10 GB**.
**RDS**: gp3 para uso geral, io2 para muita operação por segundo, réplicas para leitura e índices nas colunas do filtro.
**Lake Formation**: registre o local e organize por banco, com LF-Tags por sensibilidade e área.
**EMR**: HDFS para dados temporários de alta vazão, S3 para o que precisa durar.
@@ Escolher a sort key|https://docs.aws.amazon.com/redshift/latest/dg/c_best-practices-sort-key.html
@@ Índices secundários|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/SecondaryIndexes.html
@@ WLM automático|https://docs.aws.amazon.com/redshift/latest/dg/automatic-wlm.html`);

I('2.1.3', 'Aplicar cada serviço ao caso certo', T`| Caso | Serviço | Por quê |
| Sessão de usuário e ranking de jogo | MemoryDB ou ElastiCache | Estruturas prontas, como sorted set |
| Chave e valor em memória **sem perder dados** | MemoryDB | Log transacional em várias AZs |
| Busca semântica junto de dados relacionais | Aurora PostgreSQL com pgvector | SQL e vetores no mesmo lugar |
| Busca por texto e por vetor (híbrida) | OpenSearch | Os dois índices juntos |
| Detecção de fraude por relações | Neptune | Percorre muitos saltos |
| Catálogo com campos variáveis | DynamoDB ou DocumentDB | Schema flexível |
| Séries de sensores com consultas por tempo | Timestream for InfluxDB, ou DynamoDB com data na sort key | Janela de tempo. O Timestream for LiveAnalytics não aceita novos clientes |
| Relatórios de anos de vendas | Redshift | Coluna e MPP |
**pgvector no Aurora, na prática**
    CREATE EXTENSION vector;
    CREATE TABLE produtos (id bigint PRIMARY KEY, nome text, emb vector(1024));
    CREATE INDEX ON produtos USING hnsw (emb vector_cosine_ops) WITH (m = 16, ef_construction = 64);
    SELECT nome FROM produtos ORDER BY emb <=> '[0.1, 0.2, ...]' LIMIT 5;
| Operador | Distância |
| <-> | Euclidiana (L2) |
| <=> | Cosseno |
| <#> | Produto interno negativo |
O índice só é usado se o **operador combinar com a classe** com que ele foi criado. O número de dimensões deve ser igual ao do modelo de embedding.
**Redis ou Valkey?** O Valkey é a continuação aberta do Redis, aceita no ElastiCache e no MemoryDB.
> "Fast key/value", "in-memory" e "durable" juntos no enunciado: MemoryDB. Sem "durable": ElastiCache.
@@ MemoryDB|https://docs.aws.amazon.com/memorydb/latest/devguide/what-is-memorydb.html
@@ pgvector no Aurora|https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/AuroraPostgreSQL.VectorDB.html`);

I('2.1.4', 'Integrar ferramentas de migração', T`| O que move | Serviço | Detalhe |
| Arquivos enviados por parceiros (SFTP, FTPS, FTP, AS2) | **Transfer Family** | O parceiro não muda nada do lado dele |
| Arquivos de servidores próprios para S3, EFS ou FSx | **DataSync** | Agente local, agenda, verificação de integridade |
| Banco de dados | **DMS** | Full load e CDC |
| Schema de outro banco | **SCT** ou DMS Schema Conversion | Converte tabelas e código |
| Acesso contínuo a arquivos locais com cópia no S3 | **Storage Gateway** | Uso híbrido, não uma migração única |
| Kafka para MSK | **MSK Replicator** ou MirrorMaker | Mantém tópicos sincronizados |
**Transfer Family por dentro**
- Autenticação por chave SSH no próprio serviço, Active Directory ou **provedor próprio** (Lambda ou API Gateway).
- Cada usuário tem uma **IAM role** e uma pasta inicial. O **logical directory** esconde o caminho real do bucket.
- **Managed workflows** rodam depois do envio: copiar, etiquetar, descriptografar PGP ou chamar uma Lambda.
- Os **conectores** SFTP fazem o contrário: a AWS busca ou envia arquivos ao servidor do parceiro.
- FTP sem criptografia só é aceito **dentro da VPC**.
**DataSync**: transfere só o que mudou, limita a banda, preserva metadados e pode sair por Direct Connect ou VPN.
**Quanto tempo leva pela rede?** 10 TB por um link de 1 Gbps com 80% de uso: 80.000 gigabits / 0,8 = 100.000 s, cerca de **28 horas**. Quando a conta dá semanas ou meses, considere transferência física.
> Parceiros já usam SFTP e não podem mudar: Transfer Family. Servidor NFS próprio, cópia periódica: DataSync.
@@ Transfer Family|https://docs.aws.amazon.com/transfer/latest/userguide/what-is-aws-transfer-family.html
@@ DataSync|https://docs.aws.amazon.com/datasync/latest/userguide/what-is-datasync.html`);

I('2.1.5', 'Acesso remoto no Redshift', T`**Spectrum: ler o S3 sem carregar**
    CREATE EXTERNAL SCHEMA lago
    FROM DATA CATALOG DATABASE 'guia' IAM_ROLE default;
    SELECT v.regiao, sum(v.valor)
    FROM lago.vendas v JOIN dim_regiao d ON d.nome = v.regiao
    WHERE v.mes = '2026-09' GROUP BY 1;
- Cobra pelos dados lidos no S3, então partição e Parquet importam. No Redshift Serverless, o custo entra nas RPUs.
- O cluster e o bucket precisam estar na **mesma região**.
- Bom para histórico antigo, enquanto os dados recentes ficam no Redshift.
**Consulta federada: ler RDS e Aurora ao vivo**
    CREATE EXTERNAL SCHEMA app
    FROM POSTGRES DATABASE 'loja' SCHEMA 'public'
    URI 'servidor.rds.amazonaws.com'
    IAM_ROLE default SECRET_ARN 'arn:aws:secretsmanager:...';
- A credencial vem do **Secrets Manager**.
- Precisa de rota de rede até o banco.
- Para não pesar no banco de produção, aponte para uma **réplica de leitura**.
**View materializada**
| Opção | Efeito |
| AUTO REFRESH YES | O Redshift atualiza quando há folga |
| REFRESH MATERIALIZED VIEW | Atualização manual ou agendada |
| Incremental | Só processa o que mudou, quando o SQL permite |
| Automatic query rewriting | O otimizador usa a view mesmo que a consulta cite a tabela |
Também funciona sobre tabelas externas e federadas, e assim evita repetir leituras lentas.
| Preciso de | Use |
| Histórico no S3 | Spectrum |
| Dado do banco agora | Federada |
| Painel repetido e rápido | View materializada |
| Outro Redshift | Data sharing |
@@ Spectrum|https://docs.aws.amazon.com/redshift/latest/dg/c-using-spectrum.html
@@ Consulta federada|https://docs.aws.amazon.com/redshift/latest/dg/federated-overview.html
@@ Views materializadas|https://docs.aws.amazon.com/redshift/latest/dg/materialized-view-overview.html`);

I('2.1.6', 'Gerenciar locks', T`Um lock impede que duas operações se atrapalhem. O problema é quando ele dura demais.
**Redshift: três modos**
| Modo | Quem pede | Bloqueia |
| AccessShareLock | SELECT, UNLOAD | Só o exclusivo |
| ShareRowExclusiveLock | INSERT, UPDATE, DELETE, COPY | Outras gravações |
| AccessExclusiveLock | ALTER, DROP, TRUNCATE, LOCK | Tudo, até leitura |
**Diagnosticar e resolver**
    SELECT * FROM svv_transactions WHERE granted = 'f';
    SELECT pg_terminate_backend(12345);
Causa mais comum: alguém abriu uma transação com **BEGIN** e esqueceu do COMMIT.
**Lock explícito**, para evitar deadlock entre cargas:
    BEGIN;
    LOCK TABLE vendas;
    DELETE FROM vendas USING staging WHERE vendas.id = staging.id;
    INSERT INTO vendas SELECT * FROM staging;
    COMMIT;
**Isolamento no Redshift**: o nível **snapshot** permite mais gravações ao mesmo tempo. O **serializable** é mais rígido e pode dar o erro 1023, "Serializable isolation violation". A saída é repetir a transação ou bloquear as tabelas na mesma ordem.
**RDS e Aurora (PostgreSQL e MySQL)** travam **linhas**, não a tabela toda, nas gravações comuns.
- **SELECT ... FOR UPDATE** reserva as linhas lidas.
- **Deadlock**: duas transações esperam uma pela outra. O banco cancela uma delas. Evite acessando tabelas sempre na mesma ordem.
- **CloudWatch Database Insights** (antes, Performance Insights) e pg_stat_activity mostram quem espera quem.
**DynamoDB não trava**. Use **optimistic locking**: um número de versão e gravação condicional, que falha se alguém mudou antes.
**Lake Formation e Iceberg**: gravações simultâneas usam controle otimista. Um commit que conflita falha e é repetido.
@@ LOCK no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/r_LOCK.html
@@ Isolamento|https://docs.aws.amazon.com/redshift/latest/dg/c_serial_isolation.html
@@ Gravação condicional|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/WorkingWithItems.html`);

I('2.1.7', 'Gerenciar formatos abertos de tabela', T`**Como o Iceberg funciona**: arquivos de dados, mais **manifests** (lista de arquivos com estatísticas), mais **snapshots** (versões da tabela), mais um arquivo de metadados que o **catálogo** aponta. Um commit troca esse ponteiro de forma atômica.
**O que você ganha**
| Recurso | Exemplo no Athena |
| UPDATE, DELETE, MERGE | MERGE INTO t USING s ON ... |
| Time travel | SELECT * FROM t FOR TIMESTAMP AS OF TIMESTAMP '2026-09-01 00:00:00 UTC' |
| Versão específica | SELECT * FROM t FOR VERSION AS OF 123 |
| Partição oculta | PARTITIONED BY (day(data)) |
| Mudar a partição sem regravar | Evolução de partição |
**Hidden partitioning**: quem consulta filtra pela data normal, e o Iceberg descobre a partição. Não é preciso criar nem filtrar uma coluna "dia".
    CREATE TABLE vendas_ice (id bigint, data timestamp, valor decimal(10,2))
    PARTITIONED BY (day(data))
    LOCATION 's3://bucket/vendas_ice/'
    TBLPROPERTIES ('table_type' = 'ICEBERG');
**Duas formas de gravar mudanças**
| | Copy-on-write | Merge-on-read |
| Gravação | Regrava o arquivo inteiro, lenta | Grava só a diferença, rápida |
| Leitura | Rápida | Junta na hora, mais lenta |
| Bom para | Muita leitura, poucas mudanças | Muitas mudanças, como CDC |
O Athena grava em merge-on-read.
**Manutenção obrigatória**
| Tarefa | Athena | Por quê |
| Compactar | OPTIMIZE t REWRITE DATA USING BIN_PACK | Junta arquivos pequenos |
| Expirar snapshots | VACUUM t | Libera espaço e apaga arquivos órfãos |
O **Glue Data Catalog** pode fazer compactação, retenção de snapshots e limpeza de órfãos sozinho. O **S3 Tables** já traz isso pronto.
| Formato | Destaque |
| Iceberg | Mais integrado na AWS e em vários motores |
| Hudi | Upserts e ingestão incremental |
| Delta Lake | Origem no Databricks |
@@ Iceberg no Athena|https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg.html
@@ Otimizadores do Glue|https://docs.aws.amazon.com/glue/latest/dg/table-optimizers.html
@@ S3 Tables|https://docs.aws.amazon.com/AmazonS3/latest/userguide/s3-tables.html`);

I('2.1.8', 'Tipos de índice vetorial', T`Achar os vetores mais próximos comparando com todos (**k-NN exato**) é preciso e lento. Os índices fazem busca **aproximada** (ANN): perdem um pouco de precisão (**recall**) e ganham velocidade.
| | HNSW | IVF |
| Estrutura | Grafo em camadas | Grupos (listas) com um centro |
| Busca | Desce das camadas altas até os vizinhos | Olha só os grupos mais próximos |
| Memória | Maior | Menor |
| Construção | Mais lenta | Mais rápida |
| Dados novos | Lida bem com inserções | Perde qualidade se os dados mudam. Recrie o índice |
| Precisa de dados antes? | Não | Sim, para calcular os centros |
**Parâmetros no pgvector**
| Índice | Parâmetro | Aumentar significa |
| HNSW | m | Mais ligações por nó: mais precisão e memória |
| HNSW | ef_construction | Construção mais lenta, índice melhor |
| HNSW | hnsw.ef_search | Busca mais precisa e lenta |
| IVFFlat | lists | Mais grupos, menores |
| IVFFlat | ivfflat.probes | Mais grupos visitados: mais precisão, mais lentidão |
**Flat** (sem índice) serve para poucos vetores, quando a precisão precisa ser total.
**Quantização** guarda os números com menos bits: reduz memória e perde um pouco de precisão.
**Medidas de distância**
| Medida | Uso |
| Cosseno | Textos: compara direção, ignora tamanho |
| Euclidiana (L2) | Distância direta |
| Produto interno | Vetores já normalizados |
> Precisão alta com baixa latência e memória disponível: HNSW. Memória limitada e conjunto estável: IVF.
@@ Índices do pgvector|https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/AuroraPostgreSQL.VectorDB.html
@@ k-NN no OpenSearch|https://docs.aws.amazon.com/opensearch-service/latest/developerguide/knn.html`);

I('2.2.1', 'Usar catálogos para consumir dados', T`O catálogo responde: onde está, em que formato, com quais colunas e em quais partições. Os **dados ficam no S3**. O catálogo só guarda a descrição.
**Quem lê o Glue Data Catalog**
| Consumidor | Como |
| Athena | Direto, é o catálogo padrão |
| Redshift | Schema externo (Spectrum) ou catálogo montado automaticamente |
| EMR | Opção de usar o Glue como metastore do Hive e do Spark |
| Glue ETL | from_catalog |
| QuickSight | Por meio do Athena |
    dados = glueContext.create_dynamic_frame.from_catalog(
        database="guia", table_name="vendas",
        push_down_predicate="mes >= '2026-08'",
        transformation_ctx="dados")
**push_down_predicate** ou **catalogPartitionPredicate**? O primeiro lista todas as partições e descarta as que não servem. O segundo filtra **no servidor**, usando índices de partição, e é melhor com milhões de partições.
**Vantagem prática**: se os arquivos mudarem de pasta, você altera a tabela uma vez, e nenhum consumidor muda.
**Catálogo de outra conta**: compartilhe pelo Lake Formation e crie um **resource link**, que funciona como um atalho local para a tabela da outra conta.
**Permissão em dobro**: para consultar, a pessoa precisa de acesso ao **catálogo** e aos **dados**. Com o Lake Formation, as credenciais do S3 são entregues pelo serviço, e a pessoa não precisa de s3:GetObject.
> Apagar uma tabela **externa** no Athena não apaga os arquivos do S3. Em uma tabela Iceberg do Athena, o DROP TABLE apaga também os dados.
@@ Partições no ETL|https://docs.aws.amazon.com/glue/latest/dg/aws-glue-programming-etl-partitions.html
@@ Resource links|https://docs.aws.amazon.com/lake-formation/latest/dg/resource-links-about.html`);

I('2.2.2', 'Montar um catálogo técnico', T`**O que uma tabela do catálogo guarda**
| Campo | Exemplo |
| Location | s3://bucket/vendas/ |
| Colunas e tipos | pedido_id bigint |
| Chaves de partição | mes |
| Input e output format | Classe que lê o Parquet |
| SerDe | Biblioteca que interpreta cada linha |
| Propriedades | classification, table_type |
**Três formas de criar**: crawler, DDL no Athena ou API e IaC. Com schema conhecido, DDL ou IaC são mais previsíveis e baratos que um crawler.
    CREATE EXTERNAL TABLE eventos (id string, tipo string)
    PARTITIONED BY (dia string)
    STORED AS PARQUET
    LOCATION 's3://bucket/eventos/';
**Hive metastore**
| | Hive metastore próprio | Glue Data Catalog |
| Onde | MySQL no nó primário ou RDS externo | Serverless |
| Sobrevive ao cluster? | Só se for externo | Sim |
| Vários motores | Com trabalho | Sim |
Por padrão, o metastore do EMR fica **no disco do nó primário** e some com o cluster. As saídas são um banco externo no RDS ou Aurora, ou o Glue Data Catalog. "Menor esforço" aponta para o Glue.
**Versões**: cada alteração cria uma nova versão da tabela, que pode ser comparada e recuperada.
**Estatísticas de coluna**: o Glue calcula valores distintos, mínimos e máximos. Athena e Redshift Spectrum usam isso para planejar joins melhores.
**Proteger**: a **resource policy** do catálogo e a criptografia dos metadados com KMS são configuradas para a conta e a região inteiras.
@@ Data Catalog|https://docs.aws.amazon.com/glue/latest/dg/catalog-and-crawler.html
@@ Metastore no EMR|https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-metastore-external-hive.html`);

I('2.2.3', 'Descobrir schemas com crawlers', T`**Ordem dos classifiers**: primeiro os seus, na ordem definida, depois os nativos (Avro, ORC, Parquet, JSON, CSV e outros). O primeiro com certeza de 100% vence.
| Classifier próprio | Exemplo |
| Grok | Log com formato particular |
| JSON path | Lista dentro de um campo |
| XML | Etiqueta que marca a linha |
| CSV | Separador ou cabeçalho incomum |
**Configurações que mudam o resultado**
| Opção | Efeito |
| Crawl all folders | Relê tudo |
| Crawl new folders only | Só pastas novas, mais rápido e barato |
| Crawl based on events | Lê do SQS só o que mudou no S3 |
| Table level | Em que nível de pasta uma tabela começa |
| Single schema for each path | Junta schemas compatíveis em uma tabela |
| Sample size | Quantos arquivos ler por pasta |
| Exclude patterns | Ignorar caminhos, como *.tmp |
**Quando o schema muda**
| UpdateBehavior | O que faz |
| UPDATE_IN_DATABASE | Altera a tabela |
| LOG | Só registra |
**Quando o objeto some**
| DeleteBehavior | O que faz |
| DELETE_FROM_DATABASE | Remove a tabela |
| DEPRECATE_IN_DATABASE | Marca como obsoleta |
| LOG | Só registra |
No modo só pastas novas, o crawler precisa usar LOG nos dois.
| Problema | Causa |
| Dezenas de tabelas em vez de uma | Schemas diferentes entre pastas, ou arquivos soltos misturados |
| Coluna virou string | Um valor não numérico na amostra |
| Nomes col0, col1 | CSV com todas as colunas em texto, em que o cabeçalho não se distingue |
| Tabela sem dados no Athena | Location apontando para um arquivo em vez da pasta |
> Se você já sabe o schema, um crawler é custo desnecessário. Se a origem é desconhecida ou muda, ele se paga.
@@ Como funcionam|https://docs.aws.amazon.com/glue/latest/dg/add-crawler.html
@@ Mudanças de schema|https://docs.aws.amazon.com/glue/latest/dg/crawler-schema-changes-prevent.html`);

I('2.2.4', 'Sincronizar partições', T`Um arquivo em uma pasta nova **não aparece** até a partição existir no catálogo. Essa é a causa de "a consulta não mostra os dados de hoje".
**Estilo Hive ou não**
| Pasta | MSCK REPAIR funciona? |
| s3://b/vendas/dia=2026-09-01/ | Sim |
| s3://b/vendas/2026/09/01/ | Não. Use ADD PARTITION ou projection |
    ALTER TABLE eventos ADD IF NOT EXISTS
      PARTITION (dia = '2026-09-01') LOCATION 's3://bucket/eventos/2026/09/01/';
**MSCK REPAIR TABLE** só **acrescenta**. Não remove partições cujas pastas foram apagadas. Para isso, use ALTER TABLE DROP PARTITION.
**Partition projection**: o Athena **calcula** as partições em vez de consultar o catálogo.
    TBLPROPERTIES (
      'projection.enabled' = 'true',
      'projection.dia.type' = 'date',
      'projection.dia.range' = '2024-01-01,NOW',
      'projection.dia.format' = 'yyyy-MM-dd',
      'storage.location.template' = 's3://bucket/eventos/${'$'}{dia}/'
    )
**Tipos de projeção**
| Tipo | Para |
| date | Datas com intervalo |
| integer | Números em sequência |
| enum | Lista pequena de valores |
| injected | Valor informado no filtro, como um id |
Atenção: **só o Athena** entende projection. Redshift Spectrum, Glue e EMR ignoram e continuam precisando das partições no catálogo.
**No próprio ETL**: o job do Glue pode gravar os dados e criar as partições na mesma execução, com enableUpdateCatalog. É a forma mais direta e dispensa o crawler.
**Iceberg** não precisa disso: as partições ficam nos metadados da tabela.
@@ Partition projection|https://docs.aws.amazon.com/athena/latest/ug/partition-projection.html
@@ MSCK REPAIR TABLE|https://docs.aws.amazon.com/athena/latest/ug/msck-repair-table.html`);

I('2.2.5', 'Criar conexões de origem e destino', T`Uma **conexão do Glue** guarda como chegar a uma fonte, para crawlers, jobs e editores reutilizarem.
| Tipo | Para |
| JDBC | RDS, Aurora, Redshift e bancos próprios |
| Conectores nativos | Snowflake, BigQuery, Salesforce, SAP e outros |
| Kafka e MSK | Streaming |
| MongoDB e DocumentDB | Documentos |
| Network | Só configura a rede, por exemplo para S3 por uma VPC |
| Marketplace ou próprio | Fontes sem conector pronto |
**Checklist quando o teste de conexão falha**
- O **security group** do banco aceita a porta vinda do security group do Glue?
- O security group do Glue tem a **regra autorreferenciada**, com todas as portas TCP?
- A sub-rede tem **rota para o S3** e, se usar Secrets Manager ou KMS, para eles também (interface endpoint ou NAT)?
- A sub-rede tem **IPs livres**?
- A **role** tem as permissões do AWSGlueServiceRole e pode ler o segredo?
- O banco exige **SSL**? Ative na conexão.
**Uma conexão usa uma sub-rede.** Se a AZ dela falhar, o job falha. Jobs aceitam mais de uma conexão, o que permite indicar alternativas.
**Banco em outra VPC ou no data center**: VPC peering, Transit Gateway, VPN ou Direct Connect. O DNS também precisa resolver o nome do servidor.
**Crawler em JDBC**: informe o caminho como banco/schema/%. Ele cataloga **estruturas**, sem copiar dados.
**Gravar no destino**: para o Redshift, o Glue grava no S3 temporário e executa COPY. Por isso, precisa de **TempDir** e de uma role no Redshift que leia esse bucket.
@@ Conexões|https://docs.aws.amazon.com/glue/latest/dg/glue-connections.html
@@ Conexões com Redshift|https://docs.aws.amazon.com/glue/latest/dg/aws-glue-programming-etl-connect-redshift-home.html`);

I('2.2.6', 'Criar catálogos de negócio', T`| | Catálogo técnico | Catálogo de negócio |
| Serviço | Glue Data Catalog | SageMaker Catalog |
| Pergunta | Onde está e qual o tipo? | O que significa e quem é o dono? |
| Público | Engenharia, motores de consulta | Analistas, áreas de negócio |
| Exemplo | tb_vd_01.vl decimal(10,2) | "Valor da venda, sem frete, em reais" |
O SageMaker Catalog aproveita o que está no Glue Data Catalog e no Redshift, e acrescenta contexto.
**Peças**
| Peça | Função |
| Glossário de negócio | Termos oficiais, com definição e relações |
| Formulário de metadados | Campos obrigatórios, como dono e classificação |
| Ativo (asset) | Tabela, painel ou modelo descrito |
| Data product | Conjunto de ativos entregue junto |
| Inventário | Ativos do projeto ainda não publicados |
| Assinatura | Pedido de acesso com justificativa |
**Fluxo de publicação**
- Uma **data source** importa os metadados do Glue ou do Redshift, por agenda.
- O sistema sugere nomes e descrições com IA, e uma pessoa **revisa e aceita**.
- O produtor associa termos do glossário e publica.
- O consumidor busca, encontra e pede a assinatura.
- O dono aprova, e o acesso é concedido no Lake Formation ou no Redshift.
**Também mostra**: linhagem, resultados de qualidade e histórico do ativo.
> "Analistas não encontram os dados", "definições diferentes entre áreas" ou "pedir acesso com aprovação": SageMaker Catalog. Só "o Athena precisa do schema": Glue Data Catalog.
@@ SageMaker Catalog|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/working-with-business-catalog.html`);

I('2.3.1', 'Carregar e descarregar entre S3 e Redshift', T`**COPY com as opções que caem**
    COPY vendas FROM 's3://bucket/vendas/2026-09'
    IAM_ROLE default
    FORMAT AS CSV IGNOREHEADER 1 GZIP
    DATEFORMAT 'auto' MAXERROR 10 REGION 'us-east-1';
| Opção | Para quê |
| MANIFEST | Lista exata de arquivos, com mandatory para falhar se faltar algum |
| MAXERROR n | Tolera até n linhas ruins |
| NOLOAD | Testa sem carregar |
| COMPUPDATE | Analisa a compressão em tabela vazia |
| STATUPDATE | Atualiza estatísticas |
| JSON 'auto' ou jsonpaths | Liga campos do JSON às colunas |
| TRUNCATECOLUMNS | Corta textos longos em vez de falhar |
| ACCEPTINVCHARS | Troca caracteres UTF-8 inválidos |
O 's3://bucket/vendas/2026-09' é um **prefixo**: carrega também 2026-09-antigo.csv. Use manifest para ter certeza.
**Rodar o mesmo COPY duas vezes duplica as linhas.** O Redshift aceita declarar chave primária, mas **não a impõe**.
**UNLOAD**
    UNLOAD ('SELECT * FROM vendas WHERE ano = 2025')
    TO 's3://bucket/arquivo/' IAM_ROLE default
    FORMAT AS PARQUET PARTITION BY (mes) MAXFILESIZE 256 MB;
- Grava em paralelo, um ou mais arquivos por slice. **PARALLEL OFF** grava em sequência.
- Se já houver arquivos, falha. **ALLOWOVERWRITE** sobrescreve os de mesmo nome, e **CLEANPATH** apaga a pasta antes.
- Aspas dentro da consulta são dobradas: WHERE uf = ''SP''.
**Outra região ou conta**: COPY aceita REGION para CSV e JSON. Entre contas, use **encadeamento de roles** (duas roles separadas por vírgula) ou bucket policy.
| Diagnóstico | Tabela |
| Erros de carga | SYS_LOAD_ERROR_DETAIL |
| Histórico de carga | SYS_LOAD_HISTORY |
@@ COPY|https://docs.aws.amazon.com/redshift/latest/dg/r_COPY.html
@@ UNLOAD|https://docs.aws.amazon.com/redshift/latest/dg/r_UNLOAD.html`);

I('2.3.2', 'Mudar a classe com S3 Lifecycle', T`As transições só **descem**: de Standard para classes mais frias, nunca o contrário. Para voltar, copie ou restaure o objeto.
| Classe | Mínimo cobrado | Leitura |
| Standard | Nenhum | Imediata |
| Intelligent-Tiering | Nenhum | Imediata nas camadas automáticas |
| Standard-IA e One Zone-IA | 30 dias | Imediata, com taxa por GB |
| Glacier Instant Retrieval | 90 dias | Imediata, com taxa maior |
| Glacier Flexible Retrieval | 90 dias | Minutos a 12 horas |
| Glacier Deep Archive | 180 dias | Até 12 ou 48 horas |
**Tempo de restauração**
| Opção | Flexible Retrieval | Deep Archive |
| Expedited | 1 a 5 minutos | Não há |
| Standard | 3 a 5 horas | Até 12 horas |
| Bulk | 5 a 12 horas | Até 48 horas |
**Regras de prazo**: para ir a Standard-IA ou One Zone-IA, o objeto precisa ter ao menos **30 dias** em Standard.
**Intelligent-Tiering**: cobra uma pequena taxa de monitoramento por objeto e não cobra leitura. Move sozinho após 30 dias sem acesso para a camada infrequente e após 90 para a de arquivo instantâneo. Objetos abaixo de 128 KB não são monitorados e ficam na camada frequente.
**Custo que surpreende**: cada transição é cobrada **por objeto**. Milhões de arquivos pequenos podem custar mais para mover do que economizam. Compacte antes.
**Antes de criar a regra**, ative a **Storage Class Analysis** ou veja o **S3 Storage Lens** para descobrir a idade em que o acesso cai.
> Auditoria uma vez por ano, com espera aceita de 12 horas: Deep Archive. Leitura rara, mas em milissegundos: Glacier Instant Retrieval.
@@ Transições|https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-transition-general-considerations.html
@@ Opções de restauração|https://docs.aws.amazon.com/AmazonS3/latest/userguide/restoring-objects-retrieval-options.html`);

I('2.3.3', 'Expirar dados com S3 Lifecycle', T`    {
      "Rules": [{
        "ID": "logs",
        "Status": "Enabled",
        "Filter": { "And": { "Prefix": "logs/", "Tags": [{ "Key": "tipo", "Value": "debug" }] } },
        "Expiration": { "Days": 365 },
        "NoncurrentVersionExpiration": { "NoncurrentDays": 30, "NewerNoncurrentVersions": 3 },
        "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 }
      }]
    }
**O que Expiration faz em cada caso**
| Bucket | Resultado |
| Sem versionamento | Apaga de vez |
| Com versionamento | Cria um **delete marker**. A versão antiga continua cobrada |
| Com Object Lock no prazo | A versão protegida não é apagada |
Por isso, em bucket versionado, combine com **NoncurrentVersionExpiration**. O **ExpiredObjectDeleteMarker** limpa marcadores que ficaram sozinhos.
**Detalhes de comportamento**
- A idade conta a partir da **criação do objeto**, não do último acesso.
- As regras rodam uma vez por dia, e a remoção é assíncrona. Você deixa de pagar quando o objeto se torna elegível à expiração, mesmo que ele ainda apareça.
- Com regras em conflito, **expirar vence transicionar**.
- Uma regra nova vale também para objetos **antigos**.
**Expirar por data do dado**: o lifecycle não lê o conteúdo. Use prefixo por data ou tags.
**Comparar com outros serviços**
| Serviço | Como expira |
| S3 | Lifecycle |
| DynamoDB | TTL |
| CloudWatch Logs | Retenção do grupo |
| Kinesis | Retenção do stream |
| Redshift | DELETE agendado, ou apagar a tabela do mês |
| Iceberg | DELETE mais expiração de snapshots |
> Não aplique lifecycle nos arquivos de dados de uma tabela **Iceberg**. Os metadados continuariam apontando para arquivos que não existem mais.
@@ Expirar objetos|https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-expire-general-considerations.html
@@ Elementos da regra|https://docs.aws.amazon.com/AmazonS3/latest/userguide/intro-lifecycle-rules.html`);

I('2.3.4', 'Versionamento do S3 e TTL do DynamoDB', T`**Versionamento do S3**
| Estado | Significado |
| Unversioned | Padrão |
| Enabled | Cada gravação cria uma versão |
| Suspended | Para de criar, mas mantém as que existem |
Depois de ativado, só pode ser **suspenso**, nunca desativado.
| Ação | Resultado |
| DELETE sem versionId | Cria delete marker, reversível |
| DELETE com versionId | Apaga aquela versão para sempre |
| GET sem versionId | Devolve a mais nova, ou 404 se for marker |
Objetos que já existiam ficam com versão **null**. **MFA Delete** só pode ser ativado pelo usuário root, pela CLI ou API.
**TTL do DynamoDB**
- O atributo precisa ser do tipo **Number**, em **segundos** desde 1970. Em milissegundos ou texto, nada expira.
- A remoção leva, em geral, alguns dias. Até lá, o item **ainda aparece** nas leituras. Filtre:
    aws dynamodb query --table-name sessoes \
      --key-condition-expression "usuario = :u" \
      --filter-expression "expira_em > :agora" \
      --expression-attribute-values '{":u":{"S":"u1"},":agora":{"N":"1790000000"}}'
- Não consome capacidade de gravação da tabela. Em global tables, a exclusão replicada consome na outra região.
- Também remove dos índices.
- A exclusão aparece no **DynamoDB Streams**, com userIdentity do tipo Service e principalId dynamodb.amazonaws.com.
**Arquivar antes de sumir**: TTL, DynamoDB Streams, Lambda com filtro nesse userIdentity (ou Firehose) e S3. É um padrão que a prova gosta.
> "Apagar itens de sessão após 24 horas, sem custo adicional": TTL. Um job com Scan e DeleteItem funciona, mas gasta leitura e gravação.
@@ Versionamento|https://docs.aws.amazon.com/AmazonS3/latest/userguide/versioning-workflows.html
@@ TTL|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html
@@ TTL e Streams|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/time-to-live-ttl-streams.html`);

I('2.3.5', 'Excluir dados por exigência legal ou de negócio', T`Leis como a **LGPD** e o **GDPR** dão à pessoa o direito de pedir a exclusão. O desafio é achar **todas** as cópias.
**Roteiro**
- **Localizar**: catálogo com classificação, Macie e uma tabela que ligue a pessoa aos lugares onde ela aparece.
- **Apagar** em cada sistema.
- **Tratar versões, réplicas, backups e exportações**.
- **Provar**: registrar quem pediu, quando e o que foi feito.
| Onde | Como apagar uma pessoa |
| Parquet comum no S3 | Regravar os arquivos sem as linhas |
| Iceberg | DELETE, depois **OPTIMIZE e expirar snapshots**. Antes disso, o dado ainda existe |
| S3 versionado | Apagar cada versão |
| Redshift | DELETE, e VACUUM DELETE para remover do disco |
| DynamoDB | DeleteItem. Backups e PITR mantêm até o prazo acabar |
| Kinesis | Esperar a retenção |
**Crypto-shredding**: cifre os dados de cada pessoa com uma chave própria. Apagar a chave torna tudo ilegível, inclusive em backups. Criar uma chave KMS por pessoa fica caro, então o comum é guardar **chaves de dados** cifradas em uma tabela e apagar a linha.
**O contrário: impedir a exclusão**
| Exigência | Recurso |
| Guardar por 7 anos, ninguém pode apagar | Object Lock em modo **compliance** |
| Guardar enquanto durar um processo | **Legal hold**, sem prazo |
| Backups imutáveis | AWS Backup **Vault Lock** |
**Pseudonimização** ajuda: se as tabelas de análise só têm um token, apagar a linha do cofre desliga a pessoa de todas elas.
> Conflito entre apagar e reter: a obrigação legal de guardar costuma prevalecer para aquele dado. A decisão é da área jurídica, não da engenharia.
@@ Object Lock|https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html
@@ Vault Lock|https://docs.aws.amazon.com/aws-backup/latest/devguide/vault-lock.html
@@ DELETE no Iceberg|https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg-updating-iceberg-table-data.html`);

I('2.3.6', 'Proteger com resiliência e disponibilidade', T`**Durabilidade** é não perder. **Disponibilidade** é conseguir acessar. O S3 é projetado para 99,999999999% de durabilidade em todas as classes, mas o **One Zone-IA** fica em uma única AZ e se perde com ela.
| Serviço | Contra a queda de uma AZ | Contra a queda da região |
| S3 | Automático | Replicação CRR |
| RDS | Multi-AZ | Réplica ou snapshot em outra região |
| Aurora | Seis cópias em três AZs | Aurora Global Database |
| DynamoDB | Automático | Global tables |
| Redshift | Multi-AZ em RA3, ou relocation | Cópia de snapshots |
| OpenSearch | Domínio Multi-AZ com réplicas | Snapshot ou replicação entre clusters |
| MSK | Brokers em várias AZs, fator de replicação 3 | MSK Replicator |
| EBS | Snapshot | Copiar o snapshot |
**Replicação do S3**
- Vale para objetos **novos**. Para os antigos, use **S3 Batch Replication**.
- Delete markers só são replicados se você ativar. Exclusão de versão específica **não** é replicada, o que protege contra apagamento malicioso.
- **Replication Time Control** replica 99,9% dos objetos em até 15 minutos.
- Com SSE-KMS, é preciso ativar a opção e informar a chave de destino.
**Backup do Redshift**: snapshots automáticos guardados por 1 a 35 dias. Os manuais ficam até você apagar. É possível restaurar **uma única tabela**.
**PITR**: RDS, Aurora e DynamoDB voltam a um instante, sempre criando um banco ou tabela **nova**. A aplicação precisa ser apontada para ela.
**Backup não testado não é backup.** O AWS Backup tem testes de restauração agendados.
> "RPO de segundos em outra região" para banco relacional: Aurora Global Database. "Menor custo, RTO de horas": copiar snapshots.
@@ Replicação no S3|https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication.html
@@ Multi-AZ no Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/managing-cluster-multi-az.html
@@ Aurora Global Database|https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database.html`);

I('2.4.1', 'Projetar schemas no Redshift, DynamoDB e Lake Formation', T`**Redshift**
    CREATE TABLE fato_vendas (
      venda_id   bigint NOT NULL,
      cliente_id bigint NOT NULL ENCODE az64,
      data_id    date   NOT NULL,
      valor      decimal(12,2) ENCODE az64
    )
    DISTKEY (cliente_id) COMPOUND SORTKEY (data_id, cliente_id);
- Use o **menor tipo** que serve. VARCHAR(65535) para tudo gasta memória nas consultas.
- Chaves primárias e estrangeiras são **informativas**: ajudam o otimizador, mas não são validadas. Declarar uma chave falsa pode gerar resultado errado.
- **SUPER** guarda JSON, consultado com PartiQL: SELECT dados.cliente.nome FROM eventos.
**DynamoDB: tabela única (single-table)**. Entidades diferentes na mesma tabela, com chaves genéricas:
| PK | SK | Atributos |
| CLIENTE#7 | PERFIL | nome, email |
| CLIENTE#7 | PEDIDO#2026-09-01#88 | valor, status |
| CLIENTE#7 | PEDIDO#2026-09-14#93 | valor, status |
Uma Query com PK = CLIENTE#7 traz tudo. Com SK começando por PEDIDO#2026-09, só os de setembro.
- **Muitos para muitos**: grave a relação e use um GSI com as chaves **invertidas**.
- **Item grande**: divida em vários itens ou guarde no S3.
- Não há join. O que é lido junto deve ficar junto.
**Lake Formation**
| Decisão | Recomendação |
| Bancos | Por área ou camada, como vendas_limpo |
| Local registrado | Um prefixo por conjunto, com role própria |
| Sensibilidade | LF-Tag em **coluna**, como pii = sim |
| Linhas | Coluna que permita filtro, como pais |
Pense no controle ao modelar: se cada país só vê o seu, a coluna **pais** precisa existir.
@@ Boas práticas de tabela|https://docs.aws.amazon.com/redshift/latest/dg/c_designing-tables-best-practices.html
@@ Modelagem no DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/data-modeling.html`);

I('2.4.2', 'Lidar com mudanças nas características dos dados', T`| O que muda | Exemplo | Como tratar |
| Schema | Coluna nova, tipo diferente | Evolução compatível, Schema Registry, Iceberg |
| Volume | Dez vezes mais linhas | Rever partições, tamanho de arquivo, workers |
| Velocidade | De diário para contínuo | Stream ou micro-lote |
| Distribuição | Um cliente passou a ter 60% das linhas | Rever DISTKEY ou partition key, salting |
| Significado | "Ativo" mudou de definição | Glossário, versão da regra |
**Compatibilidade no Schema Registry**
| Modo | Garante |
| BACKWARD | Leitor **novo** lê dados antigos. É o mais recomendado |
| FORWARD | Leitor **antigo** lê dados novos |
| FULL | Os dois |
| NONE e DISABLED | Sem verificação, ou sem novas versões |
Os modos terminados em **_ALL** comparam com todas as versões, não só com a anterior.
Em BACKWARD, você pode **remover campos** e **acrescentar campos opcionais**. Atualize os consumidores **primeiro**.
**Dimensões que mudam (SCD)**
| Tipo | O que faz |
| 0 | Nunca muda |
| 1 | Sobrescreve, sem histórico |
| 2 | Nova linha com inicio, fim e atual |
| 3 | Coluna com o valor anterior |
**SCD 2 em dois passos**: fechar a linha atual (fim = hoje, atual = falso) e inserir a nova. No join com o fato, use a **vigência** na data da venda, não só a linha atual.
**Alterar tabelas no Redshift**: ALTER TABLE permite mudar DISTKEY, SORTKEY e codificação sem recriar. Com **AUTO**, o próprio Redshift ajusta conforme o uso.
**Detectar cedo**: o crawler em modo LOG avisa sem alterar, e a regra **SchemaMatch** ou **ColumnCount** do Glue Data Quality reprova.
@@ Compatibilidade|https://docs.aws.amazon.com/glue/latest/dg/schema-registry.html
@@ Otimização automática|https://docs.aws.amazon.com/redshift/latest/dg/t_Creating_tables.html`);

I('2.4.3', 'Converter schemas com SCT e DMS', T`| | AWS SCT | DMS Schema Conversion |
| Onde roda | Programa instalado no computador | No console do DMS, sem instalar |
| Converte | Tabelas, views, procedures, funções | Tabelas, views, procedures, funções |
| Extra | Mais origens, código de aplicação e data warehouses com **agentes de extração** | Integrado à migração |
**Relatório de avaliação**: antes de converter, mostra o que é automático e o que exige trabalho manual. É a resposta para "estimar o esforço da migração".
**Caminho completo de Oracle para Aurora PostgreSQL**
- Rodar a avaliação.
- Converter o schema com SCT ou DMS Schema Conversion.
- Corrigir à mão o que foi marcado.
- Aplicar no destino, **sem índices secundários nem chaves estrangeiras** durante a carga.
- DMS em **full load + CDC**.
- Criar índices e chaves, **validar** e virar a aplicação.
**O DMS cria só o básico** no destino: tabelas e chaves primárias. Índices secundários, procedures, triggers e valores padrão ficam por conta da conversão de schema.
| Migração | Precisa converter schema? |
| MySQL para Aurora MySQL | Não |
| PostgreSQL para RDS PostgreSQL | Não |
| Oracle para PostgreSQL | Sim |
| SQL Server para MySQL | Sim |
| Teradata para Redshift | Sim, com agentes do SCT |
**Desempenho do DMS**
- Tabelas em paralelo, e uma tabela grande dividida por partição ou intervalo.
- Instância de replicação maior, ou **DMS Serverless**.
- **CDCLatencySource** alta: a leitura da origem está lenta. **CDCLatencyTarget** alta: a gravação no destino está lenta.
**Table mapping** em JSON define quais tabelas entram e regras como renomear ou trocar para minúsculas.
@@ DMS Schema Conversion|https://docs.aws.amazon.com/dms/latest/userguide/CHAP_SchemaConversion.html
@@ AWS SCT|https://docs.aws.amazon.com/SchemaConversionTool/latest/userguide/CHAP_Welcome.html
@@ Boas práticas do DMS|https://docs.aws.amazon.com/dms/latest/userguide/CHAP_BestPractices.html`);

I('2.4.4', 'Estabelecer linhagem de dados', T`**Para que serve**
- **Análise de impacto**: se eu mudar esta coluna, quais painéis quebram?
- **Causa raiz**: o número está errado, de onde ele veio?
- **Auditoria**: provar a origem de um relatório.
| Ferramenta | Rastreia | Como captura |
| SageMaker Catalog | Tabelas, colunas e jobs | Automático em Glue e Redshift, ou por API com eventos **OpenLineage** |
| SageMaker ML Lineage Tracking | Dados, treino, modelo e endpoint | Automático nos jobs do SageMaker AI, mais registros próprios |
| Glue Studio | O desenho de um job | Visual do próprio job |
| Neptune | Linhagem sob medida | Você grava o grafo |
**Entidades do ML Lineage**
| Entidade | Exemplo |
| Artifact | Um conjunto no S3 ou uma imagem |
| Action | Um processo, como a publicação do modelo |
| Context | Agrupa, como um projeto |
| Trial component | Um job de treino ou processamento |
| Association | A ligação entre duas entidades |
**OpenLineage** é um padrão aberto. O Spark no Glue e no EMR pode emitir eventos nesse formato, e ferramentas como Airflow e dbt também.
**Granularidade**: a de **tabela** mostra que A alimenta B. A de **coluna** mostra que B.total vem de A.valor e A.frete. Só a segunda responde bem sobre dados pessoais.
**Linhagem não é auditoria de acesso**: ela mostra por onde o **dado** passou. Quem **acessou** está no CloudTrail.
> Pipeline de tabelas e painéis: SageMaker Catalog. "Qual dataset treinou este modelo?": ML Lineage Tracking.
@@ Linhagem no catálogo|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/datazone-data-lineage.html
@@ ML Lineage Tracking|https://docs.aws.amazon.com/sagemaker/latest/dg/lineage-tracking.html`);

I('2.4.5', 'Indexação, partições e compressão', T`**Indexar em cada serviço**
| Serviço | Equivalente a índice |
| RDS e Aurora | B-tree, GIN, BRIN e outros |
| Redshift | Não tem índice: **sort key** e zone maps |
| DynamoDB | Chave primária, GSI e LSI |
| Athena | Partições, estatísticas do Parquet, ordenação |
| OpenSearch | Índice invertido |
Índice acelera leitura e **encarece a gravação**. Antes de uma carga grande no RDS, remova e recrie depois.
**Partição ou bucket?**
| | Particionar | Bucketing |
| Melhor para | Poucos valores, usados no filtro | Muitos valores, busca por igualdade ou join |
| Exemplo | data, país | id do cliente |
| Vira | Pastas | Número fixo de arquivos |
**Quantas partições?** Faça a conta: 10 GB por dia em 24 horas são cerca de 400 MB por hora, um bom tamanho. 100 MB por dia em 24 horas são arquivos de 4 MB, então particione só por dia.
**Compressão divisível**
| Formato | Divisível? |
| CSV com gzip | Não |
| CSV com bzip2 | Sim |
| Parquet ou ORC com Snappy, gzip ou ZSTD | Sim, pelos blocos internos |
**Redshift**
- **AZ64** em números e datas, **LZO** ou **ZSTD** em textos, **BYTEDICT** com poucos valores distintos, **RAW** na primeira coluna da sort key.
- ANALYZE COMPRESSION sugere codificações.
- Blocos de **1 MB**, com mínimo e máximo de cada um. Dados ordenados permitem pular quase todos.
**Compactar arquivos pequenos**
| Onde | Como |
| Parquet comum | Job do Glue com coalesce, ou CTAS |
| Iceberg | OPTIMIZE ou otimizador automático |
| Firehose | Aumentar o buffer |
> Consulta por id em tabela particionada por data lê tudo. A saída é bucketing por id, ordenar dentro dos arquivos ou uma cópia organizada para esse uso.
@@ Partições e buckets|https://docs.aws.amazon.com/athena/latest/ug/ctas-partitioning-and-bucketing.html
@@ Codificações|https://docs.aws.amazon.com/redshift/latest/dg/c_Compression_encodings.html`);

I('2.4.6', 'Vetorização e bases de conhecimento', T`**Embedding**: um modelo transforma texto ou imagem em uma lista de números. Conteúdos parecidos ficam próximos, mesmo com palavras diferentes. "Carro" e "automóvel" ficam perto.
**O que uma Knowledge Base do Bedrock faz por você**
- Lê a fonte (S3, sites, Confluence, SharePoint, Salesforce).
- Divide em pedaços, gera embeddings e grava no armazenamento vetorial.
- Na pergunta, busca os trechos e monta a resposta com **citações**.
| API | Devolve |
| Retrieve | Só os trechos encontrados |
| RetrieveAndGenerate | A resposta pronta, com fontes |
**Chunking**
| Estratégia | Como | Quando |
| Fixo | N tokens, com sobreposição | Padrão simples |
| Hierárquico | Busca no pedaço pequeno, entrega o maior | Manter contexto |
| Semântico | Corta onde o assunto muda | Textos longos variados |
| Sem divisão | Um arquivo, um pedaço | Você já dividiu |
Pedaço grande dilui o sentido. Pedaço pequeno perde o contexto. A **sobreposição** evita cortar uma ideia ao meio.
**Armazenamentos vetoriais**: OpenSearch Serverless, OpenSearch gerenciado, S3 Vectors, Aurora PostgreSQL, Neptune Analytics, Pinecone, Redis Enterprise e MongoDB Atlas.
**Manter atualizado**: quando os documentos mudam, inicie uma **sincronização** (ingestion job). Ela é incremental: processa novos, alterados e apagados.
**Filtro por metadados**: um arquivo com o nome do documento mais .metadata.json guarda campos como área e ano, e a busca filtra por eles.
**Regras que caem**
- Pergunta e documentos devem usar o **mesmo modelo** de embedding. Trocar o modelo exige gerar tudo de novo.
- Mais dimensões trazem mais precisão, com mais armazenamento.
- **Busca híbrida** junta palavras exatas e sentido. Ajuda com códigos e nomes próprios.
@@ Knowledge Bases|https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base.html
@@ Chunking|https://docs.aws.amazon.com/bedrock/latest/userguide/kb-chunking.html`);
