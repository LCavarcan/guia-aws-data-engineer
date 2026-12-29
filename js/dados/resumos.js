// Resumos de véspera: uma página por domínio, para revisar na última semana.
// Usa a mesma marcação das apostilas (ver md em app.js). O número é o domínio.
G.resumos = {
1: String.raw`
## Números para lembrar
| Serviço | Limite |
| Kinesis, gravação por shard | 1 MB/s **ou** 1.000 registros/s, o que vier primeiro |
| Kinesis, leitura por shard | 2 MB/s divididos entre todos. Com enhanced fan-out, 2 MB/s para cada consumidor |
| Kinesis, retenção | 24 horas por padrão, até 365 dias |
| DynamoDB Streams | 24 horas, sem ampliar |
| Firehose | Intervalo de buffer de até 900 segundos. É **quase** tempo real |
| SQS | Mensagem de até 1 MiB, retenção de até 14 dias, visibility timeout padrão de 30 segundos |
| Lambda | 30 minutos, 10.240 MB de memória, /tmp de 512 MB a 10 GB |
| Lambda, pacote | 250 MB descompactado com as layers, 10 GB como imagem de contêiner |
| Lambda, concorrência | 1.000 por região e conta, pode aumentar |
| Step Functions | Standard: até 1 ano. Express: até 5 minutos. 256 KiB entre estados |
| Glue, timeout padrão | 480 minutos no 5.0 ou mais novo, 2.880 antes |
> O limite da Lambda era de 15 minutos. Questões antigas ainda podem usar esse número.
## Qual escolher
| Se a questão diz | Pense em |
| Vários consumidores, reler dados | Kinesis Data Streams |
| Entregar no S3 ou no Redshift com o menor esforço | Firehose |
| Já usa Kafka | Amazon MSK, e MSK Connect para os conectores |
| Copiar banco e seguir as mudanças | DMS com CDC |
| Aurora para Redshift sem pipeline | Integração zero-ETL |
| Arquivos de um servidor NFS ou SMB | DataSync |
| Parceiros usam SFTP | Transfer Family |
| Salesforce e outros SaaS | AppFlow |
| Spark sem gerenciar cluster | Glue |
| Spark com controle fino, Hive, Presto | EMR |
| Janelas de tempo com estado | Managed Service for Apache Flink |
| Orquestrar serviços da AWS | Step Functions |
| DAGs do Airflow já prontos | Amazon MWAA |
| Só jobs e crawlers do Glue | Glue workflow |
| Reagir a um evento ou horário | EventBridge |
## Problema e correção
| Sintoma | Correção |
| Job relê arquivos antigos | Job bookmarks |
| Falta memória no **driver**, muitos arquivos pequenos | groupFiles, ou compactar |
| Falta memória nos **executors**, dados bem distribuídos | Worker maior |
| Uma tarefa demora muito mais que as outras | Skew: salting, AQE ou broadcast |
| Tipos misturados na coluna | ResolveChoice |
| JSON aninhado para tabelas | Relationalize |
| Registro ruim bloqueia o shard | Bisect on error, limite de tentativas e destino de falha |
| IteratorAge crescendo | ParallelizationFactor ou mais shards |
| Partition key quente | Chave com mais valores distintos |
| Mensagem processada duas vezes | Visibility timeout maior e gravação idempotente |
| Mensagem que sempre falha | Dead-letter queue |
| Muitas conexões da Lambda no banco | RDS Proxy |
| Primeira chamada lenta | Provisioned concurrency ou SnapStart |
| Função sem capacidade por causa das outras | Reserved concurrency |
## Pegadinhas
- **Provisioned** concurrency reduz a partida a frio. **Reserved** separa capacidade e também limita.
- **coalesce** reduz partições sem shuffle completo. **repartition** faz shuffle.
- **reduceByKey** combina antes do shuffle. **groupByKey** move tudo.
- **.sync** espera o job acabar. Sem ele, o Step Functions só inicia o job e segue.
- **Change set** mostra o que vai mudar. **Drift** mostra o que já mudou por fora.
- **CDK** define em linguagem de programação. **SAM** é para serverless. Os dois geram CloudFormation.
- SQS FIFO garante a ordem dentro do mesmo **MessageGroupId**, não na fila inteira.
- Spot em nós **task** do EMR não coloca HDFS em risco. Em nós **core**, coloca.
`,
2: String.raw`
## Números para lembrar
| Serviço | Limite |
| DynamoDB, item | 400 KB |
| 1 WCU | 1 gravação de 1 KB por segundo |
| 1 RCU | Leitura de 4 KB forte, ou 8 KB eventual |
| DynamoDB, partição | 3.000 RCU e 1.000 WCU |
| DynamoDB, PITR | De 1 a 35 dias |
| S3, por prefixo | 3.500 gravações e 11.000 leituras por segundo |
| S3 Standard-IA e One Zone-IA | Cobrança mínima de 30 dias |
| S3 Glacier Instant e Flexible | Cobrança mínima de 90 dias |
| S3 Glacier Deep Archive | Cobrança mínima de 180 dias |
| Arquivos em Parquet | Cerca de 128 MB ou mais |
| COPY com gzip | Vários arquivos de 1 MB a 1 GB, em múltiplo do número de slices |
> Para o S3, materiais antigos citam 5.500 leituras por segundo por prefixo.
## Qual banco
| Se a questão diz | Pense em |
| Chave e valor, milissegundos, escala enorme | DynamoDB |
| A mesma leitura do DynamoDB em microssegundos | DAX |
| Data warehouse, SQL analítico | Redshift |
| Consulta eventual em arquivos do S3 | Athena |
| Juntar o Redshift com arquivos do S3 | Redshift Spectrum |
| Juntar o Redshift com Aurora ou RDS ao vivo | Consulta federada |
| Relações em muitos níveis, fraude | Neptune |
| Compatível com MongoDB | DocumentDB |
| Compatível com Cassandra | Keyspaces |
| Compatível com Redis e durável | MemoryDB |
| Busca em texto e logs | OpenSearch Service |
| UPDATE, DELETE e versões no data lake | Apache Iceberg |
| Iceberg com manutenção automática | S3 Tables |
## Classes do S3
| Situação | Classe |
| Uso frequente | Standard |
| Padrão desconhecido ou variável | Intelligent-Tiering |
| Raro, mas imediato | Standard-IA |
| Raro, imediato e fácil de recriar | One Zone-IA |
| Arquivo lido poucas vezes por ano, em milissegundos | Glacier Instant Retrieval |
| Arquivo, minutos ou horas | Glacier Flexible Retrieval |
| Arquivo de menor custo, até 12 ou 48 horas | Glacier Deep Archive |
| Menor latência, uma zona | Express One Zone |
## Redshift em uma tabela
| Decisão | Regra |
| DISTKEY | Coluna de join com muitos valores bem distribuídos |
| DISTSTYLE ALL | Dimensão pequena que muda pouco |
| EVEN | Sem join claro |
| Sort key | Coluna usada nos filtros, quase sempre a data |
| Agregação repetida | View materializada |
| Pico de leitura | Concurrency scaling |
| Espaço cresce, CPU não | Nós RA3 |
| Atualizar e inserir | COPY em tabela temporária e MERGE |
| Erro no COPY | STL_LOAD_ERRORS ou SYS_LOAD_ERROR_DETAIL |
## Catálogo
- Partições com padrão previsível: **partition projection**, sem crawler.
- Pastas no formato chave=valor: **MSCK REPAIR TABLE**. Em outro formato: **ALTER TABLE ADD PARTITION**.
- O job sabe o que gravou: ele mesmo atualiza o catálogo.
- Formato próprio de arquivo: **classificador personalizado**.
- Catálogo **técnico**: Glue Data Catalog. Catálogo de **negócio**, com pedido de acesso: SageMaker Catalog.
- Schema de mensagens em stream: **Glue Schema Registry**.
## Pegadinhas
- A chave primária do Redshift é só informativa. Ela **não** impede duplicatas.
- Em bucket versionado, expirar cria um delete marker. Para liberar espaço, expire também as **versões não atuais**.
- Object Lock: **compliance** ninguém remove, nem o root. **Governance** pode ser contornado com permissão.
- A replicação do S3 vale para objetos novos. Os antigos pedem **Batch Replication**.
- Índice global com pouca WCU causa throttling na tabela base.
- DELETE no Iceberg só apaga de verdade depois de expirar os snapshots.
- **SCD tipo 1** substitui o valor. **Tipo 2** cria uma linha nova e guarda o histórico.
- Schema de um banco para outro motor: DMS Schema Conversion. Dados: DMS.
- HNSW: melhor busca, mais memória. IVFFlat: construção mais rápida, menos memória.
`,
3: String.raw`
## Números para lembrar
| Serviço | Limite |
| Athena, CTAS e INSERT INTO | Até 100 partições por comando |
| Lambda síncrona | 6 MB de resposta |
| Lambda assíncrona | Evento de até 1 MB, mais 2 tentativas em caso de erro |
| CloudTrail, event history | 90 dias, só eventos de gerenciamento |
| Métricas do CloudWatch de 1 minuto | Guardadas por 15 dias |
| Métricas de 5 minutos | 63 dias |
| Métricas de 1 hora | 15 meses |
| Broadcast automático no Spark | Tabelas de até 10 MB |
## Qual escolher
| Se a questão diz | Pense em |
| Limpar dados sem programar | DataBrew |
| Notebook com Spark sem cluster | Athena for Apache Spark ou sessões do Glue |
| SQL no Redshift a partir da Lambda | Redshift Data API |
| Consulta agendada no Redshift | Query editor v2 |
| Painel rápido sem pesar no banco | QuickSight com SPICE |
| Cada pessoa vê só a sua região | Row-level security no QuickSight |
| Limitar gasto por equipe no Athena | Workgroup com limite de dados lidos |
| Capacidade garantida no Athena | Reserva de capacidade |
| Uso constante 24 horas | Redshift provisionado com nós reservados |
| Uso irregular | Redshift Serverless ou Athena |
## Onde investigar
| Pergunta | Ferramenta |
| **Quem** fez a chamada de API? | CloudTrail |
| **Como** estava configurado antes? | AWS Config |
| O que o código escreveu? | CloudWatch Logs, com Logs Insights para pesquisar |
| Onde o tempo foi gasto entre serviços? | X-Ray |
| Que tarefa do Spark demorou? | Spark UI |
| Quem tentou conectar na rede? | VPC Flow Logs |
| Que tabelas do Redshift têm skew? | SVV_TABLE_INFO |
| Quem está segurando um lock? | SVV_TRANSACTIONS |
| O Firehose está atrasado? | DeliveryToS3.DataFreshness |
| O consumidor do Kinesis está atrasado? | IteratorAge |
| A fila SQS está atrasada? | ApproximateAgeOfOldestMessage |
## Problema e correção
| Sintoma | Correção |
| Redshift lento após muitas cargas | VACUUM e ANALYZE |
| DS_BCAST_INNER em tabela grande | Rever a DISTKEY |
| Etapas gravando em disco | Mais memória por consulta, ou menos colunas e linhas |
| Consulta sem fim prejudica as outras | Query monitoring rule |
| DAG não aparece no MWAA | Logs de processamento de DAGs |
| Sensores ocupam os slots | Deferrable ou reschedule |
| ThrottlingException | Espera exponencial com jitter |
| Lista do S3 para em 1.000 objetos | Paginator |
| Volume sem limite conhecido | Detecção de anomalias |
| Excesso de avisos | Alarme composto |
## SQL que aparece
- Mais recente de cada grupo: **ROW_NUMBER** com PARTITION BY, filtrando 1.
- Total acumulado: **SUM** com OVER e ORDER BY.
- Mês anterior: **LAG**. Próximo: **LEAD**.
- Linhas em colunas: **PIVOT**.
- Converter sem parar no erro: **TRY_CAST** no Athena.
- Contagem distinta aproximada: **approx_distinct** no Athena.
- WHERE filtra linhas. **HAVING** filtra grupos.
## Qualidade
| Dimensão | Regra do Glue Data Quality |
| Sem nulos | IsComplete, ou Completeness com percentual |
| Sem repetição | IsUnique |
| Único e sem nulos, com uma ou mais colunas | IsPrimaryKey |
| Dados recentes | DataFreshness |
| Volume esperado | RowCount, também com média das últimas execuções |
| Chave existe na outra tabela | ReferentialIntegrity |
| Desvio do histórico | DetectAnomalies |
## Pegadinhas
- Join um para muitos multiplica valores. Agregue **antes** do join.
- AVG ignora nulos. Trocar nulo por zero muda a média.
- Fluxo Express não guarda histórico detalhado: ligue os logs.
- Perfil dos dados sem código: profile job do DataBrew.
- Evento raro na amostra: use amostragem **estratificada**.
`,
4: String.raw`
## Números para lembrar
| Serviço | Limite |
| KMS, comando Encrypt | Até 4 KB. Acima disso, use data key |
| KMS, rotação automática | 365 dias por padrão, ajustável de 90 a 2.560 |
| KMS, exclusão de chave | Espera de 7 a 30 dias |
| Token do IAM para o RDS | 15 minutos |
| Secrets Manager, rotação | No mínimo a cada 4 horas |
| CloudTrail, event history | 90 dias |
## Quem controla o quê
| Mecanismo | Papel |
| Política de identidade | Permite ações a uma role ou pessoa |
| Política de recurso | Diz quem acessa o bucket, a chave ou o segredo |
| Trust policy | Diz **quem pode assumir** a role |
| Permissions boundary | Teto de uma role ou usuário |
| SCP | Teto das contas da organização. **Não concede** nada |
| Lake Formation | Tabela, coluna, linha e LF-Tags |
| iam:PassRole | Permite **entregar** uma role a um serviço |
> Um Deny explícito vence qualquer Allow. Sem Allow, o acesso é negado.
## Rede
| Situação | Resposta |
| S3 ou DynamoDB de sub-rede privada, sem internet | Gateway endpoint, associado à route table |
| Outros serviços, como o Secrets Manager | Interface endpoint, com DNS privado |
| S3 por IP privado a partir do data center | Interface endpoint |
| Só um endpoint pode acessar o bucket | Bucket policy com aws:SourceVpce |
| Timeout | Rede: security group, rotas, NACL |
| AccessDenied | Permissão: IAM, política do recurso, KMS |
- **Security group** guarda estado: a resposta sai sozinha. **Network ACL** não guarda: libere ida e volta.
## Criptografia no S3
| Necessidade | Opção |
| Sem gerenciar chave | SSE-S3 |
| Controle e auditoria da chave | SSE-KMS com chave própria |
| Muitas chamadas ao KMS | S3 Bucket Keys |
| Duas camadas | DSSE-KMS |
| A AWS nunca vê o dado aberto | Criptografia no cliente |
| Obrigar HTTPS | Deny com aws:SecureTransport igual a false |
## Identidade e credenciais
| Situação | Resposta |
| Serviço da AWS acessa outro | Role, nunca access key |
| Pessoas com login corporativo em várias contas | IAM Identity Center |
| Servidor fora da AWS com certificado | IAM Roles Anywhere |
| Empresa de fora acessa a sua conta | Role com external ID |
| Serviço da AWS só em nome da sua conta | aws:SourceAccount e aws:SourceArn |
| Pods do EKS | EKS Pod Identity |
| Trocar senhas sozinho | Secrets Manager |
| Configuração simples, sem rotação pronta | Parameter Store |
## Auditoria e governança
| Pergunta | Serviço |
| Quem leu este objeto? | Eventos de dados do CloudTrail |
| O log foi alterado? | Log file validation |
| O recurso segue a regra? | AWS Config |
| Onde há dados pessoais no S3? | Macie |
| Dados pessoais dentro do job? | Detect PII do Glue |
| Proibir outras regiões | SCP |
| Cruzar dados sem mostrar as linhas | AWS Clean Rooms |
| Redshift para Redshift, sem cópia | Data sharing |
| Reduzir uma role ampla ao que foi usado | IAM Access Analyzer |
## Redshift
- Ler uma tabela pede **USAGE no schema** e **SELECT na tabela**.
- Tabelas futuras: **ALTER DEFAULT PRIVILEGES**.
- Linhas por pessoa: **row-level security**. Parte do valor escondida: **dynamic data masking**.
- Texto das consultas na auditoria: **enable_user_activity_logging**.
- Exigir TLS: **require_ssl**.
## Pegadinhas
- Objeto com SSE-KMS em outra conta: libere o bucket, a **key policy** e o IAM de quem lê.
- As chaves padrão da AWS, como aws/rds, não servem para compartilhar com outra conta.
- Trocar o material da chave não recifra os dados antigos, e eles continuam legíveis.
- Lake Formation sem efeito: procure **IAMAllowedPrincipals** e permissões diretas no S3.
- Cifrar um RDS que já existe: copie o snapshot com criptografia e restaure.
- **Hash com chave secreta** permite join. Valor aleatório por linha, não.
- O CloudTrail Lake não aceita novos clientes desde 31/05/2026, mas pode aparecer na prova.
`
};
