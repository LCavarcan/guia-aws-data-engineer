M({
  id: '2.1', dom: 2, titulo: 'Escolher um armazenamento de dados', conferido: '2026-12-25', horas: 9,
  hab: ['Custo e desempenho por serviço', 'Padrões de acesso', 'Casos de uso (HNSW no Aurora, MemoryDB)', 'Migração com Transfer Family', 'Consultas federadas, views materializadas e Spectrum', 'Locks', 'Formatos abertos (Apache Iceberg)', 'Índices vetoriais HNSW e IVF'],
  aula: `## Pergunte como o dado será lido
Não existe banco melhor, existe banco que combina com a leitura.
- "Buscar o pedido 123 em milissegundos, com milhões de acessos" é chave e valor: **DynamoDB**.
- "Somar vendas de cinco anos por região" é análise: **Redshift**.
- "Transação com várias tabelas e integridade" é relacional: **Aurora** ou **RDS**.
- "Guardar tudo, barato, para usar depois" é **S3**.
## O histórico que não cabia
Uma empresa tem dois anos de vendas no Redshift e dez anos no S3. A diretoria quer comparar tudo. Carregar dez anos seria caro. Com **Redshift Spectrum**, a mesma consulta junta a tabela local com os arquivos no S3.
Já o estoque ao vivo está no Aurora. Para isso existe a **consulta federada**, que lê o banco operacional a partir do Redshift.
Guarde: Spectrum lê **arquivos no S3**, federada lê **outro banco**.
## Quando o lago precisa de UPDATE
Um cliente pede para corrigir seus dados. Em Parquet puro, você reescreveria arquivos à mão. O **Apache Iceberg** acrescenta uma camada de metadados com transações, UPDATE, DELETE e viagem no tempo.`,
  ex: { p: 'Uma tabela fato do Redshift com 5 bilhões de linhas faz join frequente com pedidos por order_id, e os filtros são por data. Como definir distribution key e sort key?', r: 'DISTKEY em order_id nas duas tabelas, para que linhas correspondentes fiquem na mesma fatia e o join não mova dados. SORTKEY na data, para pular blocos fora do período. Confira antes se order_id distribui bem, sem skew.' },
  apostila: `## Mapa de decisão
| Necessidade | Serviço |
| Data lake, objetos | S3 |
| Data warehouse, SQL analítico | Redshift |
| Chave e valor em milissegundos | DynamoDB |
| Relacional transacional | RDS, Aurora |
| Documentos compatíveis com MongoDB | DocumentDB |
| Compatível com Cassandra | Keyspaces |
| Grafos | Neptune |
| Memória com durabilidade, compatível com Valkey e Redis | MemoryDB |
| Busca textual e logs | OpenSearch Service |
| Disco de uma instância EC2 | EBS |
| Arquivos compartilhados entre servidores | EFS |
@@ MemoryDB|https://docs.aws.amazon.com/memorydb/latest/devguide/what-is-memorydb.html
@@ DocumentDB|https://docs.aws.amazon.com/documentdb/latest/developerguide/what-is.html
@@ Keyspaces|https://docs.aws.amazon.com/keyspaces/latest/devguide/what-is-keyspaces.html
@@ OpenSearch|https://docs.aws.amazon.com/opensearch-service/latest/developerguide/what-is.html
@@ EBS|https://docs.aws.amazon.com/ebs/latest/userguide/what-is-ebs.html
@@ EFS|https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html
## Redshift: distribuição
| Estilo | Quando usar |
| KEY | Joins grandes na mesma coluna |
| ALL | Dimensões pequenas e pouco alteradas |
| EVEN | Sem coluna clara de join |
| AUTO | Deixar o Redshift decidir |
**Sort key** composta ajuda filtros pelas primeiras colunas. Interleaved dá peso igual às colunas, com mais manutenção.
- **RA3** e **RG**, mais recente, separam computação e armazenamento.
- **Redshift Serverless** atende uso variável.
- **Concurrency Scaling** acrescenta capacidade em picos.
- **WLM** gerencia prioridades e recursos entre consultas, no modo automático ou manual.
- UDFs em Python deixaram de ser suportadas após 30/06/2026.
@@ Estilos de distribuição|https://docs.aws.amazon.com/redshift/latest/dg/c_choosing_dist_sort.html
@@ Sort keys|https://docs.aws.amazon.com/redshift/latest/dg/t_Sorting_data.html
@@ Tipos de nós|https://docs.aws.amazon.com/redshift/latest/mgmt/working-with-clusters.html
@@ Concurrency scaling|https://docs.aws.amazon.com/redshift/latest/dg/concurrency-scaling.html
@@ WLM|https://docs.aws.amazon.com/redshift/latest/dg/cm-c-implementing-workload-management.html
## Acesso remoto
| Recurso | Lê de onde |
| Spectrum | Arquivos no S3 |
| Consulta federada | RDS e Aurora, PostgreSQL ou MySQL |
| View materializada | Resultado já calculado, que precisa de refresh. O Redshift também cria algumas sozinho |
| Data sharing | Dados vivos de outro Redshift, sem cópia |
@@ Spectrum|https://docs.aws.amazon.com/redshift/latest/dg/c-using-spectrum.html
@@ Consulta federada|https://docs.aws.amazon.com/redshift/latest/dg/federated-overview.html
@@ Views materializadas|https://docs.aws.amazon.com/redshift/latest/dg/materialized-view-overview.html
@@ Data sharing|https://docs.aws.amazon.com/redshift/latest/dg/datashare-overview.html
## DynamoDB
- **Partition key** precisa de alta cardinalidade. **Sort key** permite intervalos.
- **GSI** usa outra partition key e pode ser criado depois. **LSI** mantém a partition key e só nasce com a tabela.
- **On-demand** para tráfego imprevisível. **Provisioned** com auto scaling para tráfego estável.
- **DAX** é cache em microssegundos.
@@ Índices secundários|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/SecondaryIndexes.html
@@ DAX|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.html
## Locks
No Redshift, **STV_LOCKS** e **SVV_TRANSACTIONS** mostram bloqueios, e **PG_TERMINATE_BACKEND** encerra a sessão. Transações curtas evitam o problema. TRUNCATE confirma a transação na hora.
@@ STV_LOCKS|https://docs.aws.amazon.com/redshift/latest/dg/r_STV_LOCKS.html
@@ SVV_TRANSACTIONS|https://docs.aws.amazon.com/redshift/latest/dg/r_SVV_TRANSACTIONS.html
@@ TRUNCATE|https://docs.aws.amazon.com/redshift/latest/dg/r_TRUNCATE.html
## Apache Iceberg
Transações ACID, evolução de schema e partição, time travel. Funciona em Athena, Glue, EMR e Redshift. Faça **compactação** (OPTIMIZE no Athena) e expire snapshots antigos (VACUUM). O **S3 Tables** oferece tabelas Iceberg com manutenção automática.
@@ Iceberg no Athena|https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg.html
@@ OPTIMIZE e VACUUM|https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg-data-optimization.html
@@ Manutenção do S3 Tables|https://docs.aws.amazon.com/AmazonS3/latest/userguide/s3-tables-maintenance.html
## Índices vetoriais
| Tipo | Perfil |
| HNSW | Grafo em camadas: consulta rápida e precisa, usa mais memória |
| IVF | Agrupa em listas: constrói mais rápido e usa menos memória, precisa de dados antes de criar |
No Aurora PostgreSQL, a extensão é **pgvector**. Nela, o índice IVF se chama IVFFlat.
@@ pgvector|https://github.com/pgvector/pgvector
## Transferência
**Transfer Family** recebe SFTP, FTPS, FTP e AS2 direto no S3 ou EFS.
@@ Transfer Family|https://docs.aws.amazon.com/transfer/latest/userguide/what-is-aws-transfer-family.html`,
  links: [['Estilos de distribuição do Redshift', 'https://docs.aws.amazon.com/redshift/latest/dg/t_Distributing_data.html'], ['Boas práticas do DynamoDB', 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/best-practices.html']],
  cartoes: [
    ['Spectrum ou consulta federada para ler arquivos no S3?', 'Spectrum. A federada lê bancos RDS e Aurora.'],
    ['Estilo de distribuição para uma dimensão pequena?', 'ALL.'],
    ['GSI ou LSI pode ser criado depois da tabela?', 'GSI. O LSI só nasce com a tabela.'],
    ['Qual índice vetorial usa grafo em camadas?', 'HNSW.'],
    ['O que o Iceberg acrescenta ao data lake?', 'Transações ACID, UPDATE e DELETE, evolução de schema e time travel.'],
    ['Banco em memória e durável, compatível com Redis?', 'Amazon MemoryDB.'],
    ['Cache do DynamoDB em microssegundos?', 'DynamoDB Accelerator (DAX).'],
    ['Onde ver bloqueios no Redshift?', 'STV_LOCKS e SVV_TRANSACTIONS.']
  ],
  quiz: [
    ['Analistas precisam juntar uma tabela do Redshift com anos de histórico em Parquet no S3, sem carregar o histórico. O que usar?', ['Amazon Redshift Spectrum'], ['Consulta federada do Redshift', 'DynamoDB Accelerator', 'AWS DataSync'], 'O Spectrum consulta arquivos no S3 por tabelas externas. A consulta federada é para bancos.'],
    ['Um aplicativo precisa ler perfis de usuário por ID, em milissegundos, com tráfego imprevisível. O que escolher?', ['DynamoDB em modo on-demand'], ['Redshift com distribuição EVEN', 'Athena sobre JSON no S3', 'Neptune com uma instância'], 'Busca por chave com tráfego variável é o caso típico do DynamoDB on-demand.'],
    ['Um data lake precisa de UPDATE e DELETE por linha e consulta a versões antigas, com acesso por Athena e EMR. O que usar?', ['Tabelas Apache Iceberg'], ['Arquivos CSV com versionamento manual', 'Arquivos Avro sem catálogo', 'Partições do Hive em JSON'], 'O Iceberg traz transações, alterações por linha e time travel, e é aceito pelos dois motores.']
  ]
});

M({
  id: '2.2', dom: 2, titulo: 'Entender sistemas de catálogo de dados', conferido: '2026-12-25', horas: 4,
  hab: ['Consumir dados por catálogos', 'Glue Data Catalog e Hive metastore', 'Descobrir schemas com crawlers', 'Sincronizar partições', 'Conexões para catalogação', 'Catálogo de negócio (SageMaker Catalog)'],
  aula: `## A ficha da biblioteca
O S3 é a estante. O catálogo é o fichário que diz onde está cada livro, quantos capítulos tem e em que idioma. O **Glue Data Catalog** guarda a localização, as colunas, os tipos e as partições. O dado continua no S3.
Athena, Redshift Spectrum, EMR e Glue leem o mesmo fichário. Por isso uma tabela criada uma vez serve para todos.
## O sumiço de segunda-feira
A tabela é particionada por dia. Na segunda, a pasta do dia existe no S3, mas a consulta volta vazia. Falta a ficha: a partição não foi registrada no catálogo.
Há várias saídas. Um crawler registra, mas custa e demora. O comando **ALTER TABLE ADD PARTITION** registra uma. O **MSCK REPAIR TABLE** procura todas, e fica lento com muitas. Se o padrão de pastas é previsível, a **partition projection** calcula as partições e dispensa o registro.
## Dois públicos, dois catálogos
O catálogo **técnico** fala de colunas e tipos. O catálogo de **negócio** fala de "cliente ativo", dono do dado e pedido de acesso. Para esse segundo existe o **SageMaker Catalog**.`,
  ex: { p: 'O job do Glue já sabe exatamente qual partição gravou. Vale a pena rodar um crawler depois dele?', r: 'Em geral não. O próprio job pode atualizar o catálogo ao gravar (opção enableUpdateCatalog) ou registrar a partição pela API. Isso é mais rápido e mais barato. O crawler faz sentido quando o schema é desconhecido ou muda sem aviso.' },
  apostila: `## Glue Data Catalog
Um catálogo por conta e região, com **bancos**, **tabelas** e **partições**. É compatível com o **Hive metastore** e pode substituí-lo no EMR.
## Crawlers
- Leem uma amostra dos dados, usam **classifiers** para reconhecer o formato e criam ou atualizam tabelas.
- Fontes: S3, bancos por JDBC, DynamoDB e outras.
- Rodam por agenda, sob demanda ou por evento do S3.
- **Rastreamento incremental** acrescenta só partições novas, depois de uma primeira leitura completa.
- Não leem streams de dados.
- É possível só registrar mudanças ou também atualizar a tabela.
- Um **classifier personalizado** resolve formatos que os nativos não reconhecem.
> Se pastas irmãs têm schemas diferentes, o crawler pode criar muitas tabelas. Separe os conjuntos em prefixos próprios.
@@ Como funcionam|https://docs.aws.amazon.com/glue/latest/dg/add-crawler.html
@@ Fontes aceitas|https://docs.aws.amazon.com/glue/latest/dg/crawler-data-stores.html
@@ Classifiers personalizados|https://docs.aws.amazon.com/glue/latest/dg/custom-classifier.html
@@ Rastreamento incremental|https://docs.aws.amazon.com/glue/latest/dg/incremental-crawls.html
@@ Eventos do S3|https://docs.aws.amazon.com/glue/latest/dg/crawler-s3-event-notifications.html
## Sincronizar partições
| Método | Quando usar |
| Crawler | Schema desconhecido ou variável |
| ALTER TABLE ADD PARTITION | Uma partição conhecida, rápido |
| MSCK REPAIR TABLE | Pastas no estilo chave=valor, poucas partições. Pode expirar e exigir nova execução |
| Partition projection | Muitas partições com padrão previsível |
| Job do Glue com atualização do catálogo | O próprio ETL cria as partições |
**Índices de partição** no Glue aceleram tabelas com milhares de partições.
@@ Partition projection|https://docs.aws.amazon.com/athena/latest/ug/partition-projection.html
@@ MSCK REPAIR TABLE|https://docs.aws.amazon.com/athena/latest/ug/msck-repair-table.html
@@ Atualizar o catálogo pelo job|https://docs.aws.amazon.com/glue/latest/dg/update-from-job.html
@@ Índices de partição|https://docs.aws.amazon.com/glue/latest/dg/partition-indexes.html
## Conexões
Uma **conexão do Glue** guarda endereço, credenciais (de preferência no Secrets Manager) e dados de rede. Crawlers e jobs a reutilizam.
## Catálogo de negócio
O **Amazon SageMaker Catalog** oferece glossário, metadados de negócio, busca, linhagem e assinatura de dados. Quem produz publica um ativo, e quem consome pede acesso.
@@ SageMaker Catalog|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/working-with-business-catalog.html
## Glue Schema Registry
Guarda e valida schemas de **streaming** (Avro, JSON Schema, Protobuf) para MSK e Kinesis. Regras de compatibilidade impedem que um produtor quebre os consumidores. Não confunda com o Data Catalog.
@@ Schema Registry|https://docs.aws.amazon.com/glue/latest/dg/schema-registry.html`,
  links: [['Glue Data Catalog e crawlers', 'https://docs.aws.amazon.com/glue/latest/dg/catalog-and-crawler.html'], ['Partition projection no Athena', 'https://docs.aws.amazon.com/athena/latest/ug/partition-projection.html']],
  cartoes: [
    ['O Glue Data Catalog guarda os dados?', 'Não. Guarda metadados: schema, localização e partições.'],
    ['O que dispensa registrar partições no catálogo?', 'Partition projection no Athena.'],
    ['Comando do Athena que descobre partições no estilo Hive?', 'MSCK REPAIR TABLE.'],
    ['Catálogo de negócio da AWS?', 'Amazon SageMaker Catalog.'],
    ['Para que serve o Glue Schema Registry?', 'Validar e versionar schemas de streaming.'],
    ['O que faz um classifier personalizado?', 'Ensina o crawler a reconhecer um formato que os nativos não identificam.']
  ],
  quiz: [
    ['Uma tabela do Athena tem centenas de milhares de partições por hora, com padrão previsível, e o planejamento das consultas está lento. O que fazer?', ['Configurar partition projection'], ['Rodar MSCK REPAIR TABLE a cada consulta', 'Agendar um crawler a cada minuto', 'Remover as partições e usar CSV'], 'A projeção calcula as partições a partir da configuração, sem buscar cada uma no catálogo.'],
    ['Usuários de negócio querem buscar dados por termos do glossário e pedir acesso aos donos. O que atende?', ['Amazon SageMaker Catalog'], ['Hive metastore no EMR', 'S3 Inventory', 'Glue Schema Registry'], 'O catálogo de negócio tem glossário, busca e fluxo de assinatura.'],
    ['Um cluster EMR transitório perde as definições de tabelas do Hive ao terminar. Como mantê-las com menor esforço?', ['Usar o Glue Data Catalog como metastore'], ['Guardar o metastore no HDFS do cluster', 'Recriar as tabelas manualmente', 'Usar apenas nós Spot'], 'O Data Catalog fica fora do cluster, persiste e é compartilhado com outros serviços.']
  ]
});

M({
  id: '2.3', dom: 2, titulo: 'Gerenciar o ciclo de vida dos dados', conferido: '2026-12-25', horas: 5,
  hab: ['COPY e UNLOAD entre S3 e Redshift', 'S3 Lifecycle para mudar de classe', 'Expiração por idade', 'Versionamento do S3 e TTL do DynamoDB', 'Exclusão por requisito legal', 'Resiliência e disponibilidade'],
  aula: `## O dado também envelhece
Um pedido de hoje é consultado toda hora. Em seis meses, quase nunca. Em sete anos, a lei permite apagar. Pagar o mesmo preço nas três fases é desperdício.
Uma **regra de lifecycle** no S3 automatiza isso: Standard no início, Glacier depois, e exclusão no prazo.
## A pegadinha do versionamento
A equipe ativou versionamento e uma regra de expiração, mas a conta não baixou. Com versionamento, expirar cria só um **marcador de exclusão**. As versões antigas continuam lá e são cobradas. Falta uma regra para **versões não atuais**.
## Entrando e saindo do Redshift
Para carregar, use **COPY**, que lê vários arquivos em paralelo. Milhares de INSERT linha a linha é o caminho lento. Divida a carga em arquivos de tamanho parecido, em quantidade múltipla do número de slices.
Para sair, use **UNLOAD** em Parquet. O dado antigo vai para o S3 e continua consultável pelo Spectrum.`,
  ex: { p: 'Sessões de usuário no DynamoDB devem sumir após 30 dias, sem consumir capacidade de escrita. E se for preciso guardar as sessões expiradas?', r: 'Ative TTL com um atributo de data em epoch (segundos). A exclusão não consome capacidade de escrita, mas não é imediata. Para guardar, leia as exclusões do TTL pelo DynamoDB Streams e grave no S3 com Lambda ou Firehose.' },
  apostila: `## COPY
- Lê de S3, EMR, DynamoDB e hosts por SSH. Autorize com **IAM role**.
- Arquivos comprimidos com gzip não são divididos: separe em partes de tamanho parecido, de 1 MB a 1 GB, em quantidade múltipla do número de slices.
- CSV sem compressão e Parquet ou ORC a partir de 128 MB são divididos automaticamente.
- Um **manifest** lista exatamente o que carregar.
- Erros: **SYS_LOAD_ERROR_DETAIL** ou STL_LOAD_ERRORS.
- **Auto-copy** carrega sozinho arquivos novos do S3.
- Para upsert, carregue em tabela temporária e use **MERGE**.
@@ Arquivos para o COPY|https://docs.aws.amazon.com/redshift/latest/dg/c_best-practices-use-multiple-files.html
@@ Fontes de dados|https://docs.aws.amazon.com/redshift/latest/dg/copy-parameters-data-source.html
@@ Manifest|https://docs.aws.amazon.com/redshift/latest/dg/loading-data-files-using-manifest.html
@@ Erros de carga|https://docs.aws.amazon.com/redshift/latest/dg/SYS_LOAD_ERROR_DETAIL.html
@@ Auto-copy|https://docs.aws.amazon.com/redshift/latest/dg/loading-data-copy-job.html
@@ MERGE|https://docs.aws.amazon.com/redshift/latest/dg/r_MERGE.html
## UNLOAD
Exporta o resultado de uma consulta para o S3, em paralelo. Aceita Parquet e PARTITION BY.
@@ UNLOAD|https://docs.aws.amazon.com/redshift/latest/dg/r_UNLOAD.html
## S3 Lifecycle
| Ação | Efeito |
| Transition | Muda a classe de armazenamento |
| Expiration | Apaga, ou cria marcador se houver versionamento |
| NoncurrentVersionExpiration | Apaga versões antigas |
| AbortIncompleteMultipartUpload | Limpa envios incompletos |
Filtre por prefixo, tag ou tamanho. Standard-IA tem cobrança mínima de 30 dias, Glacier Flexible de 90 e Deep Archive de 180. Por padrão, objetos com menos de 128 KB não mudam de classe.
> Acesso desconhecido: Intelligent-Tiering. Acesso previsível por idade: lifecycle.
@@ Elementos das regras|https://docs.aws.amazon.com/AmazonS3/latest/userguide/intro-lifecycle-rules.html
@@ Restrições de transição|https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-transition-general-considerations.html
@@ Classes|https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html
## Proteção
| Recurso | Protege contra |
| Versionamento | Exclusão e alteração acidentais |
| Object Lock (compliance) | Qualquer exclusão no prazo, até pelo root |
| Object Lock (governance) | Exclusão, exceto com permissão especial |
| Replicação CRR | Perda de uma região |
| Replicação SRR | Necessidade de cópia na mesma região |
| MFA Delete | Exclusão definitiva sem segundo fator |
Object Lock e replicação exigem versionamento.
@@ Object Lock|https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html
@@ Replicação|https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication.html
@@ MFA delete|https://docs.aws.amazon.com/AmazonS3/latest/userguide/MultiFactorAuthenticationDelete.html
## DynamoDB
- **TTL**: atributo numérico em epoch, exclusão em geral dentro de alguns dias após expirar.
- **PITR**: restaura para qualquer segundo da janela de até 35 dias.
- **Global tables**: réplicas ativas em várias regiões.
- **Export to S3** usa o PITR e não consome capacidade de leitura.
@@ TTL|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html
@@ PITR|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Point-in-time-recovery.html
@@ Global tables|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html
@@ Exportar para o S3|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/S3DataExport.HowItWorks.html
## RDS e Redshift
**Multi-AZ** serve para disponibilidade. Com uma réplica em espera, ela não atende leituras. Já o Multi-AZ DB cluster, com duas, atende. **Read replica** serve para escalar leitura. O Redshift tem snapshots automáticos e pode copiá-los para outra região.
@@ Multi-AZ|https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.html
@@ Read replicas|https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html
@@ Snapshots do Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/working-with-snapshots.html
## AWS Backup
Centraliza políticas de backup de vários serviços em um só lugar, em vez de configurar cada um.
@@ AWS Backup|https://docs.aws.amazon.com/aws-backup/latest/devguide/whatisbackup.html
## Exclusão legal
Localize os dados pessoais, apague em todas as cópias e considere versões e backups. **Crypto-shredding** apaga a chave e torna o dado ilegível. No Redshift, DELETE só marca linhas, e **VACUUM** recupera o espaço. O Redshift também faz isso sozinho em segundo plano.
@@ VACUUM|https://docs.aws.amazon.com/redshift/latest/dg/r_VACUUM_command.html`,
  links: [['Lifecycle do S3', 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html'], ['Boas práticas de carga no Redshift', 'https://docs.aws.amazon.com/redshift/latest/dg/c_loading-data-best-practices.html']],
  cartoes: [
    ['Comando recomendado para carga em massa no Redshift?', 'COPY.'],
    ['Comando para exportar do Redshift ao S3?', 'UNLOAD, de preferência em Parquet.'],
    ['Expiração em bucket versionado apaga o objeto?', 'Não de imediato: cria um marcador. É preciso expirar as versões não atuais.'],
    ['TTL do DynamoDB consome capacidade de escrita?', 'Não na região onde o item expira. A exclusão ocorre em segundo plano.'],
    ['Object Lock que nem o root contorna?', 'Modo compliance.'],
    ['Multi-AZ ou read replica para escalar leitura?', 'Read replica. Multi-AZ é para disponibilidade.'],
    ['O que o VACUUM faz no Redshift?', 'Recupera espaço de linhas apagadas e reordena os dados.']
  ],
  quiz: [
    ['Uma carga no Redshift usa um único arquivo gzip de 50 GB e está lenta. Como acelerar?', ['Dividir em vários arquivos de tamanho parecido e usar COPY'], ['Trocar COPY por INSERT linha a linha', 'Manter o arquivo único e aumentar o timeout do comando COPY', 'Mover o arquivo para o Glacier'], 'O COPY carrega arquivos em paralelo pelas slices. Um gzip único não é dividido.'],
    ['Registros não podem ser apagados por ninguém, nem pelo root, durante 7 anos. O que configurar no S3?', ['Object Lock em modo compliance com retenção de 7 anos'], ['Object Lock em modo governance com retenção de 7 anos', 'Versionamento sem outra configuração', 'Regra de lifecycle para Glacier'], 'Só o modo compliance impede a exclusão por qualquer usuário durante o prazo.'],
    ['Um bucket versionado tem regra de expiração em 30 dias, mas o custo continua subindo. Qual é a causa provável?', ['As versões não atuais não estão sendo expiradas'], ['O S3 não permite expirar objetos versionados', 'A classe Standard não aceita lifecycle', 'O bucket está sem criptografia'], 'A expiração cria um marcador, e as versões antigas permanecem até haver regra própria.']
  ]
});

M({
  id: '2.4', dom: 2, titulo: 'Projetar modelos de dados e evolução de schema', conferido: '2026-12-25', horas: 6,
  hab: ['Schemas para Redshift, DynamoDB e Lake Formation', 'Mudanças nas características dos dados', 'Conversão com SCT e DMS', 'Linhagem de dados', 'Índices, partições e compressão', 'Vetorização e bases de conhecimento do Bedrock'],
  aula: `## Dois jeitos opostos de modelar
No **Redshift**, você modela o assunto: uma tabela **fato** com as vendas e **dimensões** ao redor, como produto e loja. É o esquema estrela. As perguntas podem mudar depois.
No **DynamoDB**, você modela as perguntas. Liste antes o que o aplicativo vai buscar. "Pedidos de um cliente, do mais novo ao mais antigo" vira partition key **cliente** e sort key **data**. Não há joins, então repetir dados é normal.
## A coluna nova
O fornecedor começou a enviar uma coluna a mais. Se ela entra no **fim** e é opcional, Parquet e catálogo convivem bem. Se alguém **muda o tipo** de uma coluna de número para texto, leitores antigos quebram. Regra prática: acrescentar é seguro, renomear e mudar tipo são perigosos. Formatos como o Iceberg tornam essas mudanças mais tranquilas.
## Textos que viram números
Para buscar por significado, um modelo transforma o texto em um **embedding**, uma lista de números. Textos parecidos ficam próximos. As **bases de conhecimento do Bedrock** fazem o caminho todo: dividem documentos em pedaços, geram os vetores, guardam e buscam.`,
  ex: { p: 'Uma empresa vai migrar de Oracle para Aurora PostgreSQL com o mínimo de parada. Quais ferramentas e em que ordem?', r: 'Primeiro, converter o schema e o código com DMS Schema Conversion ou AWS SCT. Depois, usar o DMS para a carga completa seguida de CDC. Quando a réplica estiver em dia, virar a aplicação. O DMS move dados; quem converte procedures e schema é a ferramenta de conversão.' },
  apostila: `## Modelos analíticos
| Modelo | Característica |
| Estrela | Fato com dimensões desnormalizadas, consultas simples |
| Floco de neve | Dimensões normalizadas, menos repetição e mais joins |
**SCD tipo 1** sobrescreve o valor. **SCD tipo 2** cria nova linha com vigência e preserva o histórico.
## DynamoDB
- Comece pelos **padrões de acesso**.
- Item de até **400 KB**. Objetos grandes ficam no S3, com o endereço na tabela.
- **Query** usa a chave. **Scan** lê tudo e custa caro.
- Contra partição quente, acrescente um sufixo à chave (write sharding).
@@ Limites|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Constraints.html
@@ Write sharding|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-sharding.html
## Partições no data lake
- Particione pelo que aparece nos filtros, normalmente data.
- Evite alta cardinalidade, como id de cliente. Para isso, use **bucketing**.
- Partições demais com arquivos pequenos pioram a consulta.
@@ Otimização de dados no Athena|https://docs.aws.amazon.com/athena/latest/ug/performance-tuning-data-optimization-techniques.html
## Compressão
| Codec | Perfil |
| Snappy | Rápido, compressão moderada, padrão comum em Parquet |
| Gzip | Comprime mais, usa mais CPU, não divisível em arquivos de texto |
| Zstandard | Bom equilíbrio |
| Bzip2 | Divisível, porém lento |
No Redshift, a codificação **AUTO** escolhe por coluna. **AZ64** serve para números e datas.
@@ Formatos no Athena|https://docs.aws.amazon.com/athena/latest/ug/compression-formats.html
@@ Codificação no Redshift|https://docs.aws.amazon.com/redshift/latest/dg/c_Compression_encodings.html
## Evolução de schema
No Athena, o efeito depende de o formato ser lido **por nome** ou **por posição**. Parquet, JSON e Avro são lidos por nome. CSV e ORC, por posição.
| Mudança | Por nome | Por posição |
| Coluna nova no fim | Funciona | Funciona |
| Coluna nova no meio | Funciona | Quebra |
| Remover ou reordenar colunas | Funciona | Quebra |
| Renomear coluna | Quebra | Funciona |
| Mudar o tipo | Só se compatível, teste antes | Só se compatível, teste antes |
Parquet e ORC podem ser configurados para o outro modo.
Formatos com suporte: Avro, Parquet e, de forma mais completa, **Iceberg**.
@@ Mudanças de schema no Athena|https://docs.aws.amazon.com/athena/latest/ug/handling-schema-updates-chapter.html
## Conversão
- **Homogênea** (MySQL para Aurora MySQL): DMS ou ferramentas nativas.
- **Heterogênea** (Oracle para PostgreSQL): **AWS SCT** ou **DMS Schema Conversion** para o schema, mais DMS para os dados.
@@ AWS SCT|https://docs.aws.amazon.com/SchemaConversionTool/latest/userguide/CHAP_Welcome.html
@@ DMS Schema Conversion|https://docs.aws.amazon.com/dms/latest/userguide/CHAP_SchemaConversion.html
## Linhagem
Mostra de onde o dado veio e por onde passou. **SageMaker Catalog** mostra a linhagem dos ativos de dados. **SageMaker ML Lineage Tracking** rastreia etapas de machine learning.
@@ Linhagem de dados|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/datazone-data-lineage.html
@@ ML Lineage Tracking|https://docs.aws.amazon.com/sagemaker/latest/dg/lineage-tracking.html
## Vetorização
Documento, divisão em pedaços (**chunking**), **embedding**, armazenamento vetorial e busca por similaridade. Isso alimenta o **RAG**: o modelo responde usando trechos recuperados. Armazenamentos possíveis: OpenSearch, Aurora com pgvector, **S3 Vectors** (mais barato, com latência maior) e outros.
O **Amazon Kendra** faz busca semântica em documentos e está na lista da prova, mas não aceita novos clientes. A AWS indica as bases de conhecimento do Bedrock.
> Para usar um campo semiestruturado no Redshift, existe o tipo **SUPER**, consultado com PartiQL.
@@ Bases de conhecimento|https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base.html
@@ Armazenamentos vetoriais|https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base-setup.html
@@ S3 Vectors|https://docs.aws.amazon.com/AmazonS3/latest/userguide/s3-vectors.html
@@ Kendra|https://docs.aws.amazon.com/kendra/latest/dg/what-is-kendra.html
@@ SUPER|https://docs.aws.amazon.com/redshift/latest/dg/super-overview.html`,
  links: [['Modelagem no DynamoDB', 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/data-modeling.html'], ['Bases de conhecimento do Bedrock', 'https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base.html']],
  cartoes: [
    ['Por onde começa a modelagem no DynamoDB?', 'Pelos padrões de acesso.'],
    ['Tamanho máximo de um item do DynamoDB?', '400 KB.'],
    ['SCD tipo 2 faz o quê?', 'Cria uma nova linha por mudança e preserva o histórico.'],
    ['Ferramenta para converter schema de Oracle para PostgreSQL?', 'AWS SCT ou DMS Schema Conversion.'],
    ['Particionar por id de cliente é boa ideia?', 'Em geral não: alta cardinalidade gera partições demais. Prefira bucketing.'],
    ['O que é um embedding?', 'Vetor numérico que representa o significado de um conteúdo.'],
    ['Tipo do Redshift para JSON semiestruturado?', 'SUPER.']
  ],
  quiz: [
    ['Um aplicativo lista os pedidos de um cliente por data. Qual desenho de chave no DynamoDB é o mais adequado?', ['Partition key customer_id e sort key order_date'], ['Partition key order_date e sort key status', 'Partition key status, sem sort key', 'Partition key fixa para todos os itens'], 'A Query busca por cliente e já devolve ordenado por data. As outras concentram tráfego ou exigem Scan.'],
    ['Um relatório precisa mostrar o endereço que o cliente tinha na data de cada venda. Qual técnica aplicar na dimensão cliente?', ['SCD tipo 2'], ['SCD tipo 1', 'Distribuição EVEN', 'Compressão AZ64'], 'O tipo 2 guarda cada versão com vigência. O tipo 1 sobrescreve e perde o histórico.'],
    ['Quais DUAS ferramentas, juntas, migram um banco SQL Server para Aurora PostgreSQL com pouca parada?', ['DMS Schema Conversion para o schema', 'AWS DMS com carga completa e CDC'], ['AWS DataSync para as tabelas', 'Amazon AppFlow para as procedures', 'S3 Transfer Acceleration para o schema'], 'Uma ferramenta converte schema e código, a outra move os dados e mantém a sincronia.']
  ]
});
