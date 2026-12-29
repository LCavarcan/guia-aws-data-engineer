// Teoria detalhada: habilidades oficiais do Domínio 2.
I('2.1.1', 'Escolher armazenamento por custo e desempenho', T`Não existe o melhor banco, existe o que combina com a **forma de perguntar**. Uma biblioteca organizada por autor é ótima para achar um autor e péssima para achar todos os livros azuis. Cada serviço da AWS é uma biblioteca arrumada para um tipo de pergunta.
Quatro perguntas decidem quase todas as questões:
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
**Custo no Redshift**: em nós RG e RA3, você paga a computação e o armazenamento gerenciado em separado. Dado pouco usado pode ficar no S3 e ser lido com o Spectrum.
**Os dois mundos**
| | OLTP (operação) | OLAP (análise) |
| Pergunta típica | "Qual o pedido 88?" | "Quanto vendemos por região em 3 anos?" |
| Lê | Poucas linhas, todas as colunas | Milhões de linhas, poucas colunas |
| Grava | Uma linha por vez, o tempo todo | Em lotes grandes |
| Guarda por | Linha | Coluna |
| Serviços | RDS, Aurora, DynamoDB | Redshift, Athena sobre Parquet |
Usar um no lugar do outro é um erro clássico de alternativa: relatório pesado no RDS derruba a aplicação, e buscar um pedido por vez no Redshift é lento e caro.
**Caso resolvido**: uma loja precisa de carrinho rápido, busca de produtos, relatórios anuais e guarda de notas por 10 anos.
- Carrinho: **DynamoDB**, por chave, em milissegundos.
- Busca com erros de digitação: **OpenSearch**.
- Relatórios: **Redshift**, ou **Athena** se forem raros.
- Notas antigas: **S3**, indo para Glacier Deep Archive.
Usar vários serviços é normal. O nome disso é **persistência poliglota**.
**Nós do Redshift**: os tipos atuais são **RG** (Graviton) e **RA3**. Os dois separam computação e armazenamento.
> Palavras do enunciado: "ad hoc" sugere Athena, "single-digit millisecond" sugere DynamoDB, "complex joins" e "data warehouse" sugerem Redshift.
@@ Escolher banco de dados|https://docs.aws.amazon.com/databases-on-aws-how-to-choose/
@@ Nós do Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/working-with-clusters.html`);

I('2.1.2', 'Configurar o armazenamento para cada padrão de acesso', T`Escolher o serviço é metade do trabalho. A outra metade é dizer a ele **como você vai perguntar**, para que os dados fiquem arrumados de acordo. Quase todas as configurações abaixo têm o mesmo objetivo: ler menos e mover menos.
**Redshift**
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
**Caso resolvido no Redshift**: vendas tem 2 bilhões de linhas, clientes tem 50 milhões, e lojas tem 300. Os relatórios juntam as três e filtram por mês.
- vendas e clientes: DISTKEY em cliente_id. As linhas do mesmo cliente ficam no **mesmo slice**, e o join não usa a rede.
- lojas: DISTSTYLE **ALL**. Uma cópia em cada nó custa quase nada.
- vendas: SORTKEY em data. O filtro de um mês pula os blocos dos outros.
**Como confirmar?** Rode EXPLAIN e procure:
| No plano | Significa |
| DS_DIST_NONE, DS_DIST_ALL_NONE | Nada se moveu. Ótimo |
| DS_BCAST_INNER | A tabela interna foi copiada para todos. Ruim se for grande |
| DS_DIST_BOTH | As duas foram redistribuídas. Reveja a DISTKEY |
Sem definir nada, o Redshift usa **AUTO**: começa com ALL em tabelas pequenas e muda conforme crescem.
**Caso resolvido no DynamoDB**: "pedidos de um cliente, do mais novo para o mais antigo". PK cliente, SK data, e Query com ScanIndexForward falso. Um **Scan** com filtro devolveria o mesmo, mas leria e cobraria a tabela inteira.
**Cuidado com o GSI**: se ele tiver pouca capacidade de gravação, a **tabela principal** também sofre throttling, porque cada gravação precisa chegar ao índice.
@@ Escolher a sort key|https://docs.aws.amazon.com/redshift/latest/dg/c_best-practices-sort-key.html
@@ Índices secundários|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/SecondaryIndexes.html
@@ WLM automático|https://docs.aws.amazon.com/redshift/latest/dg/automatic-wlm.html`);

I('2.1.3', 'Aplicar cada serviço ao caso certo', T`As questões deste item descrevem um problema de negócio e escondem uma palavra que decide tudo. O treino é achar essa palavra: "durável", "semântica", "relações", "offline", "por tempo".
| Caso | Serviço | Por quê |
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
**Palavra e serviço**
| O enunciado fala em | Pense em |
| Cache na frente do banco | ElastiCache, ou DAX se for DynamoDB |
| Memória como banco **principal** | MemoryDB |
| Produtos **parecidos**, busca por significado | Vetores: pgvector, OpenSearch, S3 Vectors |
| Amigos de amigos, anel de fraude | Neptune |
| Documentos JSON com API do MongoDB | DocumentDB |
| Pasta compartilhada por servidores Linux | EFS |
| Cassandra | Keyspaces |
**Como a MemoryDB é durável, se tudo está na memória?** Cada gravação passa por um **log transacional** em várias zonas antes de ser confirmada. Por isso a leitura leva microssegundos, e a gravação, milissegundos. No ElastiCache, o cache pode ser refeito a partir do banco original, então perdê-lo não é um desastre.
**Caso resolvido**: "clientes procuram por 'sapato para chuva' e não acham 'bota impermeável'".
- Busca por palavra falha, porque nenhuma palavra coincide.
- Gere um embedding de cada descrição e grave ao lado do produto.
- Transforme a pergunta em embedding e busque os mais próximos.
- Os produtos já estão no Aurora PostgreSQL? **pgvector**, sem criar outro banco.
**Qual armazenamento vetorial?**
| Situação | Escolha |
| Já usa PostgreSQL e quer filtrar com SQL | Aurora com pgvector |
| Precisa juntar texto e vetor, com baixa latência | OpenSearch |
| Muitos vetores, consulta pouco frequente, menor custo | S3 Vectors |
> "Fast key/value", "in-memory" e "durable" juntos no enunciado: MemoryDB. Sem "durable": ElastiCache.
@@ MemoryDB|https://docs.aws.amazon.com/memorydb/latest/devguide/what-is-memorydb.html
@@ pgvector no Aurora|https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/AuroraPostgreSQL.VectorDB.html`);

I('2.1.4', 'Integrar ferramentas de migração', T`Migrar tem três perguntas: **o que** se move (arquivo, banco ou stream), **por qual caminho** (rede ou transporte físico) e se é **uma vez ou para sempre**. As respostas quase apontam o serviço sozinhas.
| O que move | Serviço | Detalhe |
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
**Caso resolvido**: um hospital quer levar para a AWS 40 TB de exames em um servidor NFS, um banco Oracle e os arquivos que laboratórios enviam por SFTP.
- Exames: **DataSync**, com um agente local. A primeira cópia leva tudo, e as seguintes só o que mudou.
- Oracle: **SCT** converte o schema e **DMS** copia os dados, com CDC até a virada.
- Laboratórios: **Transfer Family**. Eles trocam só o endereço, e os arquivos caem no S3.
- O S3 avisa o EventBridge, e o processamento começa.
**Fazer a conta da rede**: tempo = tamanho em bits / velocidade útil.
| Dados | 100 Mbps, 80% de uso | 1 Gbps, 80% de uso |
| 1 TB | 28 horas | 2,8 horas |
| 10 TB | 11,6 dias | 28 horas |
| 100 TB | 116 dias | 11,6 dias |
Lembre-se de que a empresa também usa o link para trabalhar. O DataSync permite **limitar a banda** no horário comercial.
**DataSync ou Storage Gateway?** O DataSync **move ou sincroniza** e termina. O Storage Gateway **fica**: os sistemas locais continuam lendo uma pasta comum, e os dados moram no S3, com cache local.
**DataSync ou aws s3 sync?** O comando da CLI serve para volumes pequenos. O DataSync acrescenta agenda, verificação, paralelismo e relatório.
> Parceiros já usam SFTP e não podem mudar: Transfer Family. Servidor NFS próprio, cópia periódica: DataSync.
@@ Transfer Family|https://docs.aws.amazon.com/transfer/latest/userguide/what-is-aws-transfer-family.html
@@ DataSync|https://docs.aws.amazon.com/datasync/latest/userguide/what-is-datasync.html`);

I('2.1.5', 'Acesso remoto no Redshift', T`Copiar dados custa tempo e cria versões diferentes da verdade. O acesso remoto faz o contrário: o Redshift **vai até o dado**. Em troca, cada consulta depende de quem está do outro lado.
**Spectrum: ler o S3 sem carregar**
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
**Caso resolvido**: um painel junta 5 anos de vendas com o estoque de agora, e está lento.
- Últimos 12 meses: tabelas do Redshift, porque são lidos o dia todo.
- 4 anos anteriores: Parquet no S3, lidos com **Spectrum**.
- Estoque atual: **consulta federada** ao Aurora, na réplica de leitura.
- Uma **view** une as partes, e quem consulta não percebe a divisão.
- O resumo mais pedido vira uma **view materializada**.
**O que a view materializada resolve?** Uma view comum é só um texto: refaz a consulta a cada uso. A materializada **guarda o resultado**. O preço é que ele pode estar desatualizado até o próximo refresh.
    CREATE MATERIALIZED VIEW vendas_mes AUTO REFRESH YES AS
    SELECT loja_id, date_trunc('month', data) AS mes, sum(valor) AS total
    FROM vendas GROUP BY 1, 2;
**Refresh incremental ou completo?** Somas, contagens e joins simples costumam ser incrementais. Construções que o Redshift não consegue atualizar em partes, como certas funções de janela, exigem refazer tudo.
**A federada fica lenta?** O Redshift tenta empurrar o filtro para o banco de origem. Se ele não consegue, traz a tabela inteira pela rede. Filtre por colunas indexadas na origem e evite juntar duas tabelas remotas grandes. Ela lê **PostgreSQL e MySQL**, no RDS e no Aurora.
@@ Spectrum|https://docs.aws.amazon.com/redshift/latest/dg/c-using-spectrum.html
@@ Consulta federada|https://docs.aws.amazon.com/redshift/latest/dg/federated-overview.html
@@ Views materializadas|https://docs.aws.amazon.com/redshift/latest/dg/materialized-view-overview.html`);

I('2.1.6', 'Gerenciar locks', T`Imagine duas pessoas editando a mesma planilha. Sem regra, a última a salvar apaga o trabalho da outra. O **lock** é a regra: enquanto uma mexe, a outra espera. O custo é a espera.
Um lock impede que duas operações se atrapalhem. O problema é quando ele dura demais.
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
**Caso resolvido**: todo dia às 8h, o painel trava por 20 minutos.
- Consulte SVV_TRANSACTIONS: há um AccessExclusiveLock em vendas.
- A origem é a carga: em uma única transação, ela apaga e recria a tabela com DROP e CREATE, e só dá COMMIT depois de 20 minutos de COPY.
- Trocar por **TRUNCATE** não resolve. No Redshift, ele **confirma a transação** na hora, e o painel leria uma tabela vazia até o COPY acabar.
- Correção: carregue em uma tabela de staging e troque os nomes no fim, em uma transação curta:
    BEGIN;
    ALTER TABLE vendas RENAME TO vendas_velha;
    ALTER TABLE vendas_nova RENAME TO vendas;
    COMMIT;
O lock exclusivo passa a durar um instante, em vez de 20 minutos.
**Como nasce um deadlock**
| Momento | Transação A | Transação B |
| 1 | Trava vendas | Trava estoque |
| 2 | Pede estoque e espera | Pede vendas e espera |
Nenhuma avança. Se as duas pedissem **primeiro vendas, depois estoque**, uma só esperaria a outra.
**Pessimista ou otimista?**
| | Pessimista | Otimista |
| Ideia | Trava antes de mexer | Mexe e confere no fim |
| Bom quando | Conflitos são comuns | Conflitos são raros |
| Exemplo | SELECT FOR UPDATE | Versão no DynamoDB, Iceberg |
**No DynamoDB**, a condição impede sobrescrever o trabalho alheio:
    tabela.put_item(Item={"id": 7, "saldo": 90, "versao": 4},
                    ConditionExpression="versao = :v",
                    ExpressionAttributeValues={":v": 3})
**Isolamento padrão do Redshift**: **snapshot**, em clusters e workgroups novos.
@@ LOCK no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/r_LOCK.html
@@ Isolamento|https://docs.aws.amazon.com/redshift/latest/dg/c_serial_isolation.html
@@ Gravação condicional|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/WorkingWithItems.html
@@ TRUNCATE no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/r_TRUNCATE.html`);

I('2.1.7', 'Gerenciar formatos abertos de tabela', T`Um data lake comum é uma pasta cheia de arquivos. Se alguém lê enquanto outro grava, vê metade. Se é preciso corrigir uma linha, regrava-se o arquivo. Um **formato aberto de tabela** acrescenta um índice por cima dos arquivos, que diz quais deles formam a tabela **agora**. É isso que traz transação, correção e histórico.
**Como o Iceberg funciona**: arquivos de dados, mais **manifests** (lista de arquivos com estatísticas), mais **snapshots** (versões da tabela), mais um arquivo de metadados que o **catálogo** aponta. Um commit troca esse ponteiro de forma atômica.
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
**O que acontece em um DELETE, passo a passo**
- A tabela está no snapshot 10, com os arquivos A e B.
- Você apaga uma linha que está em A.
- No merge-on-read, o Iceberg grava um pequeno **arquivo de exclusão**, que diz "ignore a linha 57 de A".
- Nasce o snapshot 11: A, B e o arquivo de exclusão. O ponteiro do catálogo muda de uma vez.
- Quem lia o snapshot 10 termina a leitura sem erro.
- Com o tempo, os arquivos de exclusão se acumulam. O OPTIMIZE junta tudo em arquivos novos.
- O VACUUM apaga os snapshots velhos. **Só aí** o espaço é liberado, e o time travel até eles acaba.
**Desfazer um erro**: alguém apagou setembro às 14h.
    INSERT INTO vendas_ice
    SELECT * FROM vendas_ice FOR TIMESTAMP AS OF TIMESTAMP '2026-10-01 13:59:00 UTC'
    WHERE data >= TIMESTAMP '2026-09-01 00:00:00' AND data < TIMESTAMP '2026-10-01 00:00:00';
**Parquet comum ou Iceberg?**
| Situação | Escolha |
| Só acrescenta arquivos, nunca corrige | Parquet basta |
| CDC, correções, LGPD, vários gravadores | Iceberg |
| Iceberg sem cuidar da manutenção | **S3 Tables** |
No S3 Tables, a compactação vem ligada, com arquivos-alvo de 512 MB. O Athena cria e opera tabelas Iceberg na **versão 2** do formato.
@@ Iceberg no Athena|https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg.html
@@ Otimizadores do Glue|https://docs.aws.amazon.com/glue/latest/dg/table-optimizers.html
@@ S3 Tables|https://docs.aws.amazon.com/AmazonS3/latest/userguide/s3-tables.html
@@ Manutenção do S3 Tables|https://docs.aws.amazon.com/AmazonS3/latest/userguide/s3-tables-maintenance.html`);

I('2.1.8', 'Tipos de índice vetorial', T`Com mil vetores, comparar a pergunta com todos é instantâneo. Com cem milhões, não. Um **índice vetorial** é um atalho: aceita errar um pouco para não olhar tudo.
Achar os vetores mais próximos comparando com todos (**k-NN exato**) é preciso e lento. Os índices fazem busca **aproximada** (ANN): perdem um pouco de precisão (**recall**) e ganham velocidade.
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
**Imagine as duas estratégias**
- **HNSW** é como viajar: primeiro o avião até a região, depois o trem até a cidade, depois a pé até a rua. As camadas altas têm poucos pontos e saltos longos. As baixas têm todos os pontos e saltos curtos.
- **IVF** é como uma biblioteca por seções: você descobre as 3 seções mais prováveis e olha só nelas. Se o livro estiver em uma quarta, você não o acha.
**Recall com números**: os 10 vizinhos verdadeiros são conhecidos, e o índice devolveu 9 deles. O recall é de **90%**. Aumentar ef_search ou probes sobe o recall e a latência juntos.
**Conta de memória**: 10 milhões de vetores de 1.024 dimensões, com 4 bytes cada número, são 10.000.000 x 1.024 x 4 = cerca de **41 GB**, sem contar as ligações do HNSW. Com quantização para 1 byte, caem para cerca de 10 GB.
**Caso resolvido**: a busca ficou ruim depois que a base dobrou, usando IVFFlat.
- Os centros foram calculados com os dados antigos e não representam os novos.
- Recrie o índice, com mais lists, e ajuste probes.
- Se os dados mudam todo dia, prefira **HNSW**.
**Filtro junto com vetor**: "produtos parecidos, mas só da categoria calçados". Se o filtro vier depois da busca, podem sobrar poucos resultados. Peça mais vizinhos ou use um índice que filtre durante a busca.
> Precisão alta com baixa latência e memória disponível: HNSW. Memória limitada e conjunto estável: IVF.
@@ Índices do pgvector|https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/AuroraPostgreSQL.VectorDB.html
@@ k-NN no OpenSearch|https://docs.aws.amazon.com/opensearch-service/latest/developerguide/knn.html`);

I('2.2.1', 'Usar catálogos para consumir dados', T`Um arquivo Parquet no S3 é só um arquivo. O **catálogo** é a ficha que o transforma em tabela: nome, colunas, tipos e endereço. Com uma ficha única, Athena, Glue, EMR e Redshift enxergam a **mesma** tabela.
O catálogo responde: onde está, em que formato, com quais colunas e em quais partições. Os **dados ficam no S3**. O catálogo só guarda a descrição.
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
**O caminho de uma consulta no Athena**
- Você envia SELECT valor FROM vendas WHERE mes = '2026-09'.
- O Athena pergunta ao catálogo: onde está vendas, que colunas tem, onde fica a partição 2026-09?
- O catálogo responde com o endereço no S3 e o formato.
- O Athena lê só aquela pasta, e só a coluna valor.
- O resultado vai para o bucket de resultados.
Cada etapa pode falhar de um jeito:
| Erro | Etapa | Causa |
| Table not found | Catálogo | Banco, região ou permissão errada |
| Zero linhas | Partição | Pasta nova não registrada |
| HIVE_BAD_DATA | Leitura | Tipo da tabela diferente do arquivo |
| Access Denied | S3 | Sem acesso aos dados, à chave KMS ou ao bucket de resultados |
**Caso resolvido**: a equipe de marketing, em outra conta, precisa consultar vendas sem copiar.
- A conta dona compartilha a tabela pelo **Lake Formation**.
- A conta de marketing aceita e cria um **resource link** com o nome que quiser.
- As analistas consultam pelo Athena da própria conta e pagam a própria consulta.
- A dona pode liberar só algumas colunas e revogar quando quiser.
**Índices de partição**: uma tabela aceita até **3**. Com centenas de milhares de partições, eles fazem o catálogo devolver só as que interessam, em vez da lista completa.
> Apagar uma tabela **externa** no Athena não apaga os arquivos do S3. Em uma tabela Iceberg do Athena, o DROP TABLE apaga também os dados.
@@ Partições no ETL|https://docs.aws.amazon.com/glue/latest/dg/aws-glue-programming-etl-partitions.html
@@ Resource links|https://docs.aws.amazon.com/lake-formation/latest/dg/resource-links-about.html
@@ Índices de partição|https://docs.aws.amazon.com/glue/latest/dg/partition-indexes.html`);

I('2.2.2', 'Montar um catálogo técnico', T`O catálogo **técnico** fala a língua das máquinas: tipo, formato, endereço. Ele não explica o que a coluna significa, e sim como lê-la. Se essa ficha estiver errada, o dado está certo e a consulta falha.
**O que uma tabela do catálogo guarda**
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
**Escolher como criar a tabela**
| Situação | Forma |
| Schema conhecido, projeto sério | IaC: CloudFormation ou CDK |
| Teste rápido | DDL no Athena |
| Origem desconhecida, muitas pastas | Crawler |
| O job já sabe o schema | O próprio job do Glue grava no catálogo |
| Resultado de uma consulta | CTAS |
**Caso resolvido**: a cada noite, a empresa liga um cluster EMR, processa e desliga. Todo dia, as tabelas somem.
- O metastore do Hive estava no nó primário, que foi apagado com o cluster.
- Ligue a opção do **Glue Data Catalog** no Hive e no Spark do EMR.
- As tabelas passam a existir fora do cluster, e o Athena as enxerga também.
**Tabela externa ou gerenciada?** Na **externa**, o catálogo só aponta para os arquivos: apagar a tabela não apaga nada no S3. Na **gerenciada**, o sistema é dono dos arquivos, e apagar a tabela leva os dados.
**Um erro comum de DDL**: declarar a coluna de partição também na lista de colunas. Ela aparece **só** no PARTITIONED BY, porque o valor vem do nome da pasta, não do arquivo.
**Hive e Glue juntos**: o catálogo do Glue é compatível com o metastore do Hive. Por isso Spark, Hive e Trino funcionam sem mudar o código, só a configuração.
@@ Data Catalog|https://docs.aws.amazon.com/glue/latest/dg/catalog-and-crawler.html
@@ Metastore no EMR|https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-metastore-external-hive.html`);

I('2.2.3', 'Descobrir schemas com crawlers', T`Um **crawler** abre os arquivos, adivinha as colunas e preenche a ficha do catálogo. Ele não move nem transforma nada. É ótimo para descobrir e arriscado para mandar: um arquivo estranho pode mudar a sua tabela.
**Ordem dos classifiers**: primeiro os seus, na ordem definida, depois os nativos (Avro, ORC, Parquet, JSON, CSV e outros). O primeiro com certeza de 100% vence.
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
**O que o crawler faz, passo a passo**
- Lista as pastas do caminho informado.
- Lê uma amostra de cada arquivo e tenta os classifiers, em ordem.
- Agrupa pastas com schema **parecido** em uma tabela, e as subpastas viram partições.
- Compara com o catálogo e aplica as regras de atualização e exclusão.
**Caso resolvido**: esperava-se 1 tabela, e o crawler criou 300.
- Estrutura: s3://b/vendas/2026-09-01.csv, 2026-09-02.csv e assim por diante, todos soltos, com colunas que variam um pouco.
- Coloque cada dia em uma pasta: vendas/dia=2026-09-01/a.csv.
- Aponte o crawler para vendas/, e não para o bucket.
- Ative o schema único por caminho e defina o **table level**.
- Exclua pastas como _temporary/ e arquivos .tmp.
**Três formas de não pagar por releitura**
| Forma | Quando |
| Só pastas novas | As pastas antigas nunca mudam |
| Por eventos do S3 | Muitas pastas, com mudanças em qualquer uma |
| Sem crawler | O job registra a partição ao gravar |
**Proteger uma tabela em produção**: use o comportamento **LOG**. O crawler avisa que o schema mudou, e uma pessoa decide. Junte um evento do EventBridge para receber o aviso.
**Tabela de JDBC**: o crawler lê o schema do banco. Precisa de conexão, rede e um usuário que enxergue as tabelas.
> Se você já sabe o schema, um crawler é custo desnecessário. Se a origem é desconhecida ou muda, ele se paga.
@@ Como funcionam|https://docs.aws.amazon.com/glue/latest/dg/add-crawler.html
@@ Mudanças de schema|https://docs.aws.amazon.com/glue/latest/dg/crawler-schema-changes-prevent.html`);

I('2.2.4', 'Sincronizar partições', T`Partição é uma pasta que o catálogo conhece. Gravar no S3 cria a **pasta**, mas não avisa o **catálogo**. Sincronizar é dar esse aviso, e há várias formas, da mais manual à que dispensa o aviso.
Um arquivo em uma pasta nova **não aparece** até a partição existir no catálogo. Essa é a causa de "a consulta não mostra os dados de hoje".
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
**Escolher a forma**
| Situação | Forma |
| Acabei de criar a tabela, com pastas no estilo Hive | MSCK REPAIR TABLE |
| Uma partição nova por dia, vinda do meu job | enableUpdateCatalog, ou ADD PARTITION no fim |
| Datas previsíveis, consulta só pelo Athena | **Partition projection** |
| Pastas imprevisíveis, vários produtores | Crawler por eventos |
| Tabela Iceberg | Nada a fazer |
**Por que não usar MSCK todo dia?** Ele lista **todas** as pastas a cada vez. Com milhares de partições, demora e pode estourar o tempo. O ADD PARTITION informa só a nova, na hora.
**No job do Glue**
    destino = glueContext.getSink(connection_type="s3",
        path="s3://bucket/vendas/", enableUpdateCatalog=True,
        updateBehavior="UPDATE_IN_DATABASE", partitionKeys=["ano", "mes"])
    destino.setCatalogInfo(catalogDatabase="guia", catalogTableName="vendas")
    destino.setFormat("glueparquet")
    destino.writeFrame(dados)
**Caso resolvido**: com projection ligada, o Athena funciona, mas o Redshift Spectrum devolve zero linhas.
- O Spectrum **ignora** a projection e olha o catálogo, que está vazio.
- Registre as partições também no catálogo, ou use Iceberg, que todos leem.
**Projection com muitos buracos**: se mais da metade das partições calculadas não tem dados, o desempenho piora, e as partições do catálogo passam a ser melhores. E o Athena não avisa quando a pasta não existe: só devolve zero linhas.
@@ Partition projection|https://docs.aws.amazon.com/athena/latest/ug/partition-projection.html
@@ MSCK REPAIR TABLE|https://docs.aws.amazon.com/athena/latest/ug/msck-repair-table.html`);

I('2.2.5', 'Criar conexões de origem e destino', T`Uma conexão junta três coisas: **endereço, credencial e caminho de rede**. Guardá-la em um lugar só evita repetir senha em cada job e permite trocar o banco de lugar mudando um ponto.
Uma **conexão do Glue** guarda como chegar a uma fonte, para crawlers, jobs e editores reutilizarem.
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
**Caso resolvido**: catalogar um PostgreSQL privado e copiar uma tabela para o S3.
- Crie o segredo no **Secrets Manager** com usuário e senha.
- Crie a conexão JDBC: URL, segredo, VPC, sub-rede privada e security group.
- **Teste** a conexão antes de criar qualquer job.
- Crawler com o caminho loja/public/%: as tabelas aparecem no catálogo, sem dados copiados.
- Job do Glue lê a tabela pelo catálogo e grava Parquet no S3.
**Ler a mensagem de erro**
| Mensagem | Causa |
| At least one security group must open all ingress ports | Falta a autorreferência |
| VPC S3 endpoint validation failed | Falta a rota para o S3 |
| The number of available addresses is not enough | Sub-rede sem IPs |
| Timeout | Security group do banco, rota ou DNS |
| Password authentication failed | Segredo desatualizado |
**Por que o Glue precisa do S3 se só leio um banco?** O script, as bibliotecas e os arquivos temporários ficam no S3. Quando o job entra na VPC, ele usa a rede **dela**, e sem rota não consegue nem baixar o próprio script.
**Conector nativo ou JDBC?** O nativo, como o do Snowflake, já entende autenticação e leitura em paralelo. O JDBC genérico funciona com quase tudo, mas o paralelismo fica por sua conta.
@@ Conexões|https://docs.aws.amazon.com/glue/latest/dg/glue-connections.html
@@ Conexões com Redshift|https://docs.aws.amazon.com/glue/latest/dg/aws-glue-programming-etl-connect-redshift-home.html`);

I('2.2.6', 'Criar catálogos de negócio', T`O catálogo técnico responde ao computador. O de **negócio** responde a uma pessoa: "existe um dado de vendas confiável? O que ele inclui? A quem peço acesso?" Sem ele, cada área cria a sua cópia, com a sua definição.
| | Catálogo técnico | Catálogo de negócio |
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
**Caso resolvido**: a diretoria recebe três números diferentes de "cliente ativo".
- A governança define o termo no **glossário**: "comprou nos últimos 90 dias".
- A engenharia associa o termo à coluna correta e publica **uma** tabela como oficial.
- As áreas encontram esse ativo na busca, com dono, qualidade e linhagem.
- Quem precisa **assina** o ativo, e o dono aprova.
- As cópias antigas são descontinuadas.
**Quem faz o quê**
| Papel | No catálogo |
| Produtor | Descreve e publica seus dados |
| Consumidor | Busca e pede acesso |
| Dono (owner) | Aprova ou nega |
| Administrador do domínio | Define regras, glossários e quem pode publicar |
**Do pedido ao acesso**: a aprovação não é só um registro. Para tabelas gerenciadas do Glue e do Redshift, o catálogo **concede a permissão** por trás, pelo Lake Formation ou pelo data sharing. Ninguém abre chamado para a infraestrutura.
**Metadado bom e ruim**
| Ruim | Bom |
| "Tabela de vendas" | "Vendas concluídas, sem cancelamentos, atualizada às 6h" |
| vl_tot | "Valor total em reais, com frete e sem impostos" |
**Nomes na prova**: o SageMaker Catalog é construído sobre o **Amazon DataZone**. Materiais e questões podem citar qualquer um dos dois.
> "Analistas não encontram os dados", "definições diferentes entre áreas" ou "pedir acesso com aprovação": SageMaker Catalog. Só "o Athena precisa do schema": Glue Data Catalog.
@@ SageMaker Catalog|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/working-with-business-catalog.html`);

I('2.3.1', 'Carregar e descarregar entre S3 e Redshift', T`COPY e UNLOAD são as duas portas do Redshift para o S3. As duas trabalham em **paralelo**: cada slice pega uma parte. Por isso são tão mais rápidas que INSERT linha a linha, que passa por uma porta só.
**COPY com as opções que caem**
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
**Carga bem feita, passo a passo**
- Divida arquivos com gzip em partes de 1 MB a 1 GB, com tamanhos parecidos. O número de arquivos deve ser **múltiplo** do número de slices. Com 8 slices, use 8, 16 ou 24.
- CSV sem compressão e Parquet com 128 MB ou mais já são divididos pelo próprio Redshift.
- Carregue em uma tabela de **staging**.
- Confira a contagem e as chaves repetidas.
- Aplique com MERGE na tabela final.
- Se algo falhar, consulte SYS_LOAD_ERROR_DETAIL: ela mostra arquivo, linha, coluna e motivo.
**Um arquivo de 8 GB com gzip em um cluster de 8 slices**: um slice trabalha e sete esperam. Dividido em 8 partes de 1 GB, os oito trabalham juntos.
**Como evitar carga duplicada?**
| Forma | Como |
| Manifest por carga | Lista exata do que entra |
| Staging com MERGE | A repetição não muda o resultado |
| Auto-copy (COPY JOB) | O Redshift acompanha o prefixo e carrega só arquivos novos |
**COPY ou outra forma?**
| Origem | Use |
| Arquivos no S3, DynamoDB ou EMR | COPY |
| Kinesis ou MSK | Streaming ingestion |
| Aurora e outros compatíveis | Zero-ETL |
| Outra tabela do Redshift | INSERT INTO ... SELECT, ou CTAS |
| Uma linha de vez em quando | INSERT |
**UNLOAD em Parquet**: cada arquivo tem no máximo 6,2 GB. Defina MAXFILESIZE para gerar tamanhos bons para o Athena.
@@ COPY|https://docs.aws.amazon.com/redshift/latest/dg/r_COPY.html
@@ UNLOAD|https://docs.aws.amazon.com/redshift/latest/dg/r_UNLOAD.html
@@ Preparar arquivos para o COPY|https://docs.aws.amazon.com/redshift/latest/dg/c_best-practices-use-multiple-files.html
@@ Auto-copy|https://docs.aws.amazon.com/redshift/latest/dg/loading-data-copy-job.html`);

I('2.3.2', 'Mudar a classe com S3 Lifecycle', T`Dado novo é lido o tempo todo. Dado velho quase nunca. O **Lifecycle** muda o objeto de prateleira conforme ele envelhece, sem ninguém lembrar. O endereço continua igual: muda só a classe.
As transições só **descem**: de Standard para classes mais frias, nunca o contrário. Para voltar, copie ou restaure o objeto.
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
**Regras de prazo**: muitos materiais dizem que o objeto precisa ficar ao menos **30 dias** em Standard antes de ir para Standard-IA ou One Zone-IA. A página atual da AWS sobre transições não lista mais essa exigência, mas questões ainda podem usá-la. O que continua valendo: em uma mesma regra, só se sai de uma classe depois do **mínimo cobrado** dela.
**Intelligent-Tiering**: cobra uma pequena taxa de monitoramento por objeto e não cobra leitura. Move sozinho após 30 dias sem acesso para a camada infrequente e após 90 para a de arquivo instantâneo. Objetos abaixo de 128 KB não são monitorados e ficam na camada frequente.
**Custo que surpreende**: cada transição é cobrada **por objeto**. Milhões de arquivos pequenos podem custar mais para mover do que economizam. Compacte antes.
**Antes de criar a regra**, ative a **Storage Class Analysis** ou veja o **S3 Storage Lens** para descobrir a idade em que o acesso cai.
**Uma regra completa**
    {
      "Rules": [{
        "ID": "vendas-frias", "Status": "Enabled",
        "Filter": { "Prefix": "vendas/" },
        "Transitions": [
          { "Days": 30,  "StorageClass": "STANDARD_IA" },
          { "Days": 180, "StorageClass": "GLACIER_IR" },
          { "Days": 730, "StorageClass": "DEEP_ARCHIVE" }
        ]
      }]
    }
**Caso resolvido**: "logs lidos nos primeiros 30 dias, depois só em auditoria, com até 12 horas de espera. Guardar por 5 anos."
- 0 a 30 dias: Standard.
- 30 dias: **Deep Archive** direto. Passar por Standard-IA não ajuda, porque ninguém lê.
- 5 anos: expirar.
**Compacte antes de mover**: 100 milhões de arquivos de 10 KB somam 1 TB. A transição cobra por **100 milhões** de pedidos. Juntos em arquivos de 100 MB, são 10 mil. Por padrão, o S3 nem move objetos com menos de 128 KB.
**Lifecycle ou Intelligent-Tiering?**
| | Lifecycle | Intelligent-Tiering |
| Decide por | **Idade** | **Acesso** real |
| Bom quando | O padrão é conhecido | O padrão é imprevisível |
| Volta para a classe quente? | Não | Sim, ao ser lido |
**Glacier e o Athena**: objetos em Flexible Retrieval e Deep Archive precisam ser **restaurados** antes da consulta. Se os analistas ainda consultam os dados, pare no Glacier Instant Retrieval.
> Auditoria uma vez por ano, com espera aceita de 12 horas: Deep Archive. Leitura rara, mas em milissegundos: Glacier Instant Retrieval.
@@ Transições|https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-transition-general-considerations.html
@@ Opções de restauração|https://docs.aws.amazon.com/AmazonS3/latest/userguide/restoring-objects-retrieval-options.html`);

I('2.3.3', 'Expirar dados com S3 Lifecycle', T`Guardar para sempre parece seguro, mas custa todo mês e aumenta o risco: dado que não existe não vaza. Expirar é definir, para cada tipo de dado, **até quando ele serve**, e deixar o serviço cumprir.
    {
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
**Lendo a regra acima**: vale para objetos em logs/ **e** com a tag tipo=debug. Apaga após 365 dias. As versões antigas saem 30 dias depois de deixarem de ser atuais, mas as 3 mais novas ficam. Uploads abandonados são limpos em 7 dias.
**Caso resolvido**: o bucket tem expiração de 90 dias, e a conta não para de subir.
- O bucket é **versionado**: a expiração só criou marcadores.
- Verifique no **S3 Storage Lens** quanto espaço é de versões não atuais e de uploads incompletos.
- Acrescente NoncurrentVersionExpiration e AbortIncompleteMultipartUpload.
- Acompanhe por alguns dias, porque a remoção é assíncrona.
**Linha do tempo em bucket versionado**, com Expiration de 90 dias e NoncurrentDays de 30:
| Dia | O que acontece |
| 0 | Objeto criado |
| 90 | Vira não atual, com um delete marker por cima |
| 120 | A versão é apagada de verdade |
| Depois | O marcador sozinho é removido, se a regra permitir |
**Antes de ligar uma regra que apaga**
- Teste em um prefixo pequeno.
- Confira se nenhuma obrigação legal exige guardar por mais tempo.
- Lembre-se de que ela alcança também o que **já existe**: uma regra de 365 dias apaga hoje tudo o que passou disso.
**Mínimo cobrado**: expirar antes de 30 dias em Standard-IA, 90 em Glacier Flexible ou 180 em Deep Archive cobra o período completo.
> Não aplique lifecycle nos arquivos de dados de uma tabela **Iceberg**. Os metadados continuariam apontando para arquivos que não existem mais.
@@ Expirar objetos|https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-expire-general-considerations.html
@@ Elementos da regra|https://docs.aws.amazon.com/AmazonS3/latest/userguide/intro-lifecycle-rules.html`);

I('2.3.4', 'Versionamento do S3 e TTL do DynamoDB', T`Os dois recursos tratam do tempo de vida, em sentidos opostos. O **versionamento** protege contra apagar cedo demais. O **TTL** evita guardar tempo demais.
**Versionamento do S3**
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
**Caso resolvido no S3**: um script sobrescreveu mil arquivos com conteúdo vazio.
- Com versionamento, o conteúdo bom virou a versão **anterior**.
- Liste as versões, copie a anterior por cima, ou apague a versão ruim pelo versionId.
- Sem versionamento, não há o que recuperar no S3.
**O que você paga?** Cada versão é um objeto completo. Um arquivo de 1 GB regravado todo dia por 30 dias ocupa **30 GB**. Por isso, versionamento anda junto com Lifecycle.
| Proteção | Contra |
| Versionamento | Sobrescrever e apagar sem querer |
| MFA Delete | Alguém com a senha apagar versões de propósito |
| Object Lock | Qualquer exclusão antes do prazo |
| Replicação em outra conta | Conta comprometida |
**Ligar o TTL, passo a passo**
- Grave em cada item um atributo, como expira_em, com o valor em segundos:
    import time
    tabela.put_item(Item={"usuario": "u1", "expira_em": int(time.time()) + 24 * 3600})
- Ative o TTL na tabela, indicando esse atributo.
- Itens **sem** o atributo nunca expiram.
**O erro dos milissegundos**: 1790000000 é um dia de 2026. 1790000000000, em milissegundos, é uma data dezenas de milhares de anos à frente, e o item fica para sempre.
**TTL não é agendamento.** A remoção acontece em alguns dias, sem hora certa. Se algo precisa ocorrer exatamente no vencimento, use o **EventBridge Scheduler**.
> "Apagar itens de sessão após 24 horas, sem custo adicional": TTL. Um job com Scan e DeleteItem funciona, mas gasta leitura e gravação.
@@ Versionamento|https://docs.aws.amazon.com/AmazonS3/latest/userguide/versioning-workflows.html
@@ TTL|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html
@@ TTL e Streams|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/time-to-live-ttl-streams.html`);

I('2.3.5', 'Excluir dados por exigência legal ou de negócio', T`Apagar parece simples até alguém perguntar: "tem certeza de que foi de **todos** os lugares?" O dado de uma pessoa se espalha por tabelas, cópias, versões, backups e exportações. O trabalho começa muito antes do pedido, sabendo onde tudo está.
Leis como a **LGPD** e o **GDPR** dão à pessoa o direito de pedir a exclusão. O desafio é achar **todas** as cópias.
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
**Caso resolvido**: uma cliente pede a exclusão, e há uma tabela Iceberg, um DynamoDB e backups.
- A tabela de localização diz: cliente 88 está em clientes, vendas e eventos.
- **DynamoDB**: DeleteItem.
- **Iceberg**: DELETE WHERE cliente_id = 88. Os arquivos antigos ainda têm o dado.
- OPTIMIZE regrava os arquivos sem ela. A expiração de snapshots e a limpeza apagam os antigos.
- **Vendas** precisam ficar, por exigência fiscal: troque nome e CPF por um código sem volta.
- **Backups**: expiram no prazo normal. Se um for restaurado, reaplique a lista de exclusões.
- Registre data, sistemas e resultado, **sem** repetir os dados pessoais no registro.
**Como facilitar desde o projeto**
| Decisão | Ganho |
| Guardar dados pessoais em uma tabela só, com um id | Apaga-se em um lugar |
| Usar Iceberg em vez de Parquet solto | DELETE por linha |
| Prazo curto para o bruto | Menos lugares onde procurar |
| Marcar colunas pessoais no catálogo | Acha-se tudo por etiqueta |
**Governança ou compliance no Object Lock?** Em **governance**, quem tem uma permissão especial ainda pode apagar. Em **compliance**, ninguém pode, nem o root, até o prazo acabar. Por isso, teste com prazos curtos: um erro de 10 anos em compliance não tem conserto.
> Conflito entre apagar e reter: a obrigação legal de guardar costuma prevalecer para aquele dado. A decisão é da área jurídica, não da engenharia.
@@ Object Lock|https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html
@@ Vault Lock|https://docs.aws.amazon.com/aws-backup/latest/devguide/vault-lock.html
@@ DELETE no Iceberg|https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg-updating-iceberg-table-data.html`);

I('2.3.6', 'Proteger com resiliência e disponibilidade', T`Três perguntas parecidas têm respostas diferentes: **o dado se perde?** (durabilidade), **consigo usar agora?** (disponibilidade) e **consigo voltar atrás?** (backup). Uma cópia em outra zona responde às duas primeiras, não à terceira.
**Durabilidade** é não perder. **Disponibilidade** é conseguir acessar. O S3 é projetado para 99,999999999% de durabilidade em todas as classes, mas o **One Zone-IA** fica em uma única AZ e se perde com ela.
| Serviço | Contra a queda de uma AZ | Contra a queda da região |
| S3 | Automático | Replicação CRR |
| RDS | Multi-AZ | Réplica ou snapshot em outra região |
| Aurora | Seis cópias em três AZs | Aurora Global Database |
| DynamoDB | Automático | Global tables |
| Redshift | Multi-AZ em RG e RA3, ou relocation | Cópia de snapshots |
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
**Cada ameaça, uma defesa**
| Ameaça | Defesa |
| Disco ou servidor falha | O serviço gerenciado já cuida |
| Zona inteira cai | Multi-AZ |
| Região inteira cai | Cópia ou réplica em outra região |
| DELETE errado | PITR, snapshot, versionamento |
| Conta invadida | Backup em **outra conta**, com Vault Lock |
**Multi-AZ no RDS tem dois formatos**
| | Instância Multi-AZ | Cluster Multi-AZ |
| Reservas | Uma | Duas |
| A reserva atende leituras? | **Não** | Sim |
| Uso | Só failover | Failover e leitura |
**Caso resolvido**: "banco Aurora, perder no máximo segundos, voltar em minutos mesmo sem a região, sem gastar com um segundo ambiente completo".
- Snapshots copiados: perderiam horas. Fora.
- **Aurora Global Database**: replica em cerca de um segundo.
- Deixe a região secundária com poucas instâncias, ou nenhuma, e aumente na virada.
**Global tables do DynamoDB** aceitam gravação em todas as regiões. No modo padrão (consistência eventual), se duas regiões mudam o mesmo item, vence a gravação mais recente. Existe também um modo com **consistência forte** entre regiões.
**Redshift Multi-AZ** funciona em clusters RG e RA3, com um endereço só e RPO zero.
**Ensaio de desastre**: uma vez por semestre, restaure de verdade, meça o tempo e compare com o RTO prometido.
> "RPO de segundos em outra região" para banco relacional: Aurora Global Database. "Menor custo, RTO de horas": copiar snapshots.
@@ Replicação no S3|https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication.html
@@ Multi-AZ no Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/managing-cluster-multi-az.html
@@ Aurora Global Database|https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database.html
@@ Multi-AZ no RDS|https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.html`);

I('2.4.1', 'Projetar schemas no Redshift, DynamoDB e Lake Formation', T`Modelar é decidir **onde cada informação mora**. A regra muda com o banco. No relacional, você organiza os dados e depois pergunta o que quiser. No DynamoDB, lista as perguntas primeiro e organiza os dados para elas.
**Redshift**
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
**O modelo estrela no Redshift**: no centro, uma tabela **fato** com os acontecimentos (vendas) e os números. Em volta, as **dimensões** que explicam cada venda: cliente, produto, loja, data.
| | Fato | Dimensão |
| Contém | Medidas e chaves | Descrições |
| Linhas | Bilhões | Poucas a milhões |
| Muda? | Só cresce | De vez em quando |
| Exemplo | valor, quantidade | nome, categoria, cidade |
**Estrela ou floco de neve?** No floco, a dimensão se divide em outras (produto, categoria, setor). Economiza espaço e exige mais joins. Para análise, a **estrela** costuma vencer.
**DynamoDB, do padrão de acesso à chave**
| Pergunta | Como atender |
| Dados do cliente 7 | GetItem: CLIENTE#7, PERFIL |
| Pedidos do cliente 7 em setembro | Query: SK começa com PEDIDO#2026-09 |
| Pedido 88, sem saber o cliente | GSI com PK igual ao número do pedido |
| Pedidos pendentes de todos | GSI esparso, só com itens pendentes |
Se surgir uma pergunta que nenhuma chave atende, a saída é um GSI novo ou exportar para o S3 e usar o Athena. **Scan** em produção é sinal de modelo incompleto.
**Limites**: um item tem até 400 KB, e cada Query devolve até 1 MB por página.
**Lake Formation**: modele pensando em quem **não** pode ver. Separar CPF e salário em colunas próprias permite esconder só elas. Um JSON único com tudo dentro impede isso.
@@ Boas práticas de tabela|https://docs.aws.amazon.com/redshift/latest/dg/c_designing-tables-best-practices.html
@@ Modelagem no DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/data-modeling.html`);

I('2.4.2', 'Lidar com mudanças nas características dos dados', T`O dado de amanhã não será igual ao de hoje. Uma origem acrescenta um campo, um cliente cresce dez vezes, uma regra muda. Um bom pipeline **percebe** a mudança, **aguenta** as esperadas e **para** nas perigosas.
| O que muda | Exemplo | Como tratar |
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
**Mudança segura ou perigosa?**
| Mudança | Risco |
| Acrescentar coluna opcional | Baixo |
| Aumentar o tipo: int para bigint | Baixo |
| Remover coluna | Alto para quem a usa |
| Renomear | Alto: parece remover e acrescentar |
| Trocar texto por número | Alto: valores antigos não convertem |
| Mudar o significado sem mudar o nome | **O pior**: nada falha, e os números ficam errados |
**SCD tipo 2 com dados**: a cliente 7 mudou de Recife para Natal em 10/09.
| chave | cliente | cidade | inicio | fim | atual |
| 101 | 7 | Recife | 2025-01-01 | 2026-09-10 | não |
| 245 | 7 | Natal | 2026-09-10 | 9999-12-31 | sim |
Uma venda de agosto aponta para a chave 101 e continua contando para Recife. No **tipo 1**, a cidade seria trocada, e as vendas antigas "se mudariam" para Natal.
**Parquet e nomes de coluna**: o Athena lê Parquet pelo **nome** por padrão. Acrescentar uma coluna funciona, e os arquivos antigos devolvem nulo. Já o CSV é lido pela **posição**: uma coluna nova no meio desloca todas as outras. Acrescente sempre no fim.
**Iceberg** identifica colunas por um número interno. Por isso, renomear, reordenar e apagar são seguros, sem regravar arquivos.
**Caso resolvido**: um produtor removeu um campo obrigatório, e três consumidores quebraram. Com o **Schema Registry** em modo FULL, a nova versão teria sido **recusada na gravação**, antes de chegar a eles.
@@ Compatibilidade|https://docs.aws.amazon.com/glue/latest/dg/schema-registry.html
@@ Otimização automática|https://docs.aws.amazon.com/redshift/latest/dg/t_Creating_tables.html
@@ Mudanças de schema no Athena|https://docs.aws.amazon.com/athena/latest/ug/handling-schema-updates-chapter.html`);

I('2.4.3', 'Converter schemas com SCT e DMS', T`Mover dados entre bancos iguais é copiar. Entre bancos diferentes é **traduzir**: tipos, funções e procedures têm dialetos próprios. SCT e DMS dividem o trabalho: um traduz a estrutura, o outro transporta as linhas.
| | AWS SCT | DMS Schema Conversion |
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
**Homogênea ou heterogênea?**
| | Homogênea | Heterogênea |
| Exemplo | MySQL para Aurora MySQL | Oracle para PostgreSQL |
| Schema | Ferramenta nativa do banco, como dump e restore | SCT ou DMS Schema Conversion |
| Dados | DMS, ou réplica nativa | DMS |
**O que dá trabalho manual?** Pacotes PL/SQL, funções próprias do banco, triggers complexos e SQL escrito dentro da aplicação. O relatório de avaliação lista cada um, com o nível de esforço.
**A virada, com pouca parada**
- A carga completa termina, e o CDC mantém o destino atualizado.
- **Validação**: o DMS compara linhas dos dois lados.
- Teste a aplicação no banco novo, em ambiente separado.
- No dia, pare as gravações na origem e espere a latência do CDC chegar a zero.
- Aponte a aplicação para o destino.
- Guarde a origem intacta por alguns dias, como plano de volta.
**Sintomas do DMS**
| Sintoma | Causa provável |
| Carga completa muito lenta | Índices e chaves ativos no destino, ou LOBs em modo completo |
| Texto cortado | LOB limitado com tamanho baixo |
| CDC não começa | Log de transações desligado na origem |
| CDC para depois de um tempo | A origem apagou o log antes de o DMS ler |
| Sequências começam do 1 | O CDC não ajusta sequências. Atualize na virada |
**CDC para um data lake**: com destino S3, chegam linhas com I, U e D. Elas não são a tabela, e sim o histórico de mudanças. Aplique com MERGE em uma tabela Iceberg.
@@ DMS Schema Conversion|https://docs.aws.amazon.com/dms/latest/userguide/CHAP_SchemaConversion.html
@@ AWS SCT|https://docs.aws.amazon.com/SchemaConversionTool/latest/userguide/CHAP_Welcome.html
@@ Boas práticas do DMS|https://docs.aws.amazon.com/dms/latest/userguide/CHAP_BestPractices.html`);

I('2.4.4', 'Estabelecer linhagem de dados', T`Linhagem é a árvore genealógica do dado: de quem ele veio e quem depende dele. Ela serve nos dois sentidos. **Para trás**, acha a causa de um erro. **Para a frente**, mostra quem será afetado por uma mudança.
**Para que serve**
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
**Caso resolvido**: o painel de receita caiu 30% de um dia para o outro.
- Abra a linhagem do painel e siga **para trás**: receita_mensal, vendas_limpo, vendas_bruto, sistema da loja.
- Veja em cada etapa a hora e o resultado da última execução. vendas_limpo rodou, mas com 30% menos linhas.
- O job ganhou ontem um filtro que descarta pedidos sem CEP.
- Corrija e siga **para a frente**: outros quatro painéis usam vendas_limpo. Avise os donos.
Sem linhagem, essa busca seria feita lendo código e perguntando às pessoas.
**O que um evento de linhagem registra**
| Parte | Exemplo |
| Job | limpar_vendas |
| Execução | Início, fim e resultado |
| Entradas | vendas_bruto |
| Saídas | vendas_limpo |
| Colunas | total vem de valor e frete |
**Onde ela costuma se perder?** Em arquivos baixados à mão, planilhas e scripts fora do orquestrador. Para esses passos, envie eventos pela **API**, ou traga o processo para dentro do pipeline.
**Linhagem, catálogo e log**
| Pergunta | Recurso |
| De onde veio este número? | Linhagem |
| O que ele significa? | Glossário |
| Quem o consultou ontem? | CloudTrail |
| Ele está correto? | Regras de qualidade |
> Pipeline de tabelas e painéis: SageMaker Catalog. "Qual dataset treinou este modelo?": ML Lineage Tracking.
@@ Linhagem no catálogo|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/datazone-data-lineage.html
@@ ML Lineage Tracking|https://docs.aws.amazon.com/sagemaker/latest/dg/lineage-tracking.html`);

I('2.4.5', 'Indexação, partições e compressão', T`As três técnicas atacam o mesmo problema: **ler menos**. A partição evita abrir pastas. A ordenação evita abrir blocos. A compressão deixa menor o que precisa ser aberto.
**Indexar em cada serviço**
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
**Uma consulta emagrecendo**: vendas de um cliente em um dia, numa tabela de 3,6 TB com um ano de dados.
| Técnica | Lê cerca de |
| CSV, sem nada | 3,6 TB |
| Partição por dia | 10 GB |
| Parquet, 4 de 40 colunas | 1 GB, ou menos com a compressão |
| Dados ordenados por cliente no arquivo | Dezenas de MB |
**Particionar demais também é um problema**: 1.000 lojas x 365 dias são 365 mil partições por ano. Se cada uma tem 2 MB, o motor passa mais tempo abrindo arquivos do que lendo. Particione por dia e **ordene por loja** dentro dos arquivos.
**Escolher a coluna de partição**
- Aparece no WHERE da maioria das consultas?
- Tem poucos valores distintos, em relação ao volume?
- Cada partição terá pelo menos 128 MB?
Três respostas "sim", e a coluna é boa.
**Índices no RDS e no Aurora**
| Tipo | Bom para |
| B-tree | Igualdade e intervalo. É o padrão |
| Composto (a, b) | Filtros por a, ou por a **e** b. Não ajuda só com b |
| GIN | JSONB, texto, arrays |
| BRIN | Tabelas enormes, gravadas em ordem de data |
**Manutenção no Redshift**: VACUUM reordena e libera espaço, e ANALYZE atualiza as estatísticas. O Redshift faz os dois **sozinho** em segundo plano, mas rode à mão depois de uma carga ou exclusão muito grande.
**Contra funções no filtro**: WHERE date(data) = ... pode impedir o uso do índice ou da sort key. Prefira um intervalo: data >= '2026-09-01' AND data < '2026-09-02'.
> Consulta por id em tabela particionada por data lê tudo. A saída é bucketing por id, ordenar dentro dos arquivos ou uma cópia organizada para esse uso.
@@ Partições e buckets|https://docs.aws.amazon.com/athena/latest/ug/ctas-partitioning-and-bucketing.html
@@ Codificações|https://docs.aws.amazon.com/redshift/latest/dg/c_Compression_encodings.html
@@ VACUUM no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/r_VACUUM_command.html`);

I('2.4.6', 'Vetorização e bases de conhecimento', T`**Vetorizar** é dar coordenadas ao significado. Em um mapa, cidades próximas têm coordenadas parecidas. Em um espaço de embeddings, **textos de sentido próximo** têm números parecidos. Buscar vira medir distância.
**Embedding**: um modelo transforma texto ou imagem em uma lista de números. Conteúdos parecidos ficam próximos, mesmo com palavras diferentes. "Carro" e "automóvel" ficam perto.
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
**RAG do começo ao fim**: "quantos dias tenho para devolver um produto?"
- **Antes**, uma vez: os manuais foram divididos em trechos, cada um virou um vetor e foi guardado.
- A pergunta vira um vetor, com o **mesmo modelo**.
- A busca devolve os trechos mais próximos, como "Trocas e devoluções: até 30 dias".
- O modelo de linguagem recebe a pergunta **e** os trechos, e responde citando a fonte.
O modelo não aprendeu nada novo: ele leu na hora. Por isso, trocar o manual muda a resposta sem treinar de novo.
**A resposta está ruim. Onde está o problema?**
| Sintoma | Causa provável | Correção |
| O trecho certo não foi encontrado | Chunk grande demais, falta de busca híbrida | Ajustar a divisão, buscar mais trechos |
| Trecho certo, resposta errada | Prompt ou modelo | Pedir para responder só com o contexto |
| Resposta antiga | Falta sincronizar | Rodar a ingestão |
| Mistura áreas diferentes | Falta filtro | Filtrar por metadados |
| Não acha o código ABC-123 | Vetor é fraco com códigos | Busca híbrida |
Use a API **Retrieve** para ver só os trechos. Ela separa um problema de busca de um problema de geração.
**Conta de armazenamento**: 1 milhão de trechos com vetores de 1.024 dimensões e 4 bytes são cerca de 4 GB. Com 256 dimensões, 1 GB, com alguma perda de precisão. O Titan Text Embeddings V2 permite escolher 1.024, 512 ou 256.
**Permissões**: quem pergunta não deve receber trechos que não poderia ler. Separe bases por público ou filtre por metadados conforme o usuário.
@@ Knowledge Bases|https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base.html
@@ Chunking|https://docs.aws.amazon.com/bedrock/latest/userguide/kb-chunking.html`);
