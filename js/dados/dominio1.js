M({
  id: '0.1', dom: 0, titulo: 'Fundamentos de AWS para quem já conhece dados', conferido: '2026-12-25', horas: 4,
  hab: ['Regiões e zonas de disponibilidade', 'IAM: usuários, roles e políticas', 'Noções de VPC', 'Classes do S3', 'Serverless e provisionado'],
  aula: `## O mapa mental
Você já sabe o que é um pipeline. O que muda na AWS é o vocabulário: cada peça do pipeline vira um serviço gerenciado.
| O que você já conhece | Na AWS |
| Pasta de arquivos, data lake | Amazon S3 |
| Data warehouse | Amazon Redshift |
| SQL direto sobre arquivos | Amazon Athena |
| Script Spark de ETL | AWS Glue ou Amazon EMR |
| Kafka | Amazon MSK ou Kinesis Data Streams |
| Airflow | Amazon MWAA |
| Metastore do Hive | AWS Glue Data Catalog |
## Seguindo um arquivo
Uma loja envia um CSV de vendas por dia. O arquivo chega no **S3**. A chegada gera um evento, que inicia um job do **Glue**. O job lê o CSV, grava **Parquet** em outra pasta do S3 e atualiza o **Data Catalog**. Uma analista consulta a tabela pelo **Athena**, sem servidor nenhum.
Repare que em cada seta existe uma pergunta de segurança: quem pode fazer isso? A resposta quase sempre é uma **IAM role**. O job do Glue assume uma role que permite ler uma pasta e gravar em outra.
## O hábito que ganha a prova
As questões costumam ter mais de uma resposta que funciona. O que decide é a restrição do enunciado: menor custo, menor esforço operacional ou menor latência. Leia a última frase primeiro.`,
  ex: { p: 'Um job do Glue falha com "Access Denied" ao gravar no S3. O usuário que iniciou o job é administrador. Por que falhou?', r: 'O job não usa as permissões de quem o iniciou. Ele usa a IAM role associada ao próprio job. É essa role que precisa de s3:PutObject no destino (e de permissão na chave KMS, se o bucket usar SSE-KMS).' },
  apostila: `## Regiões e zonas
- **Região**: área geográfica com várias zonas de disponibilidade. Seus dados não saem da região sem você configurar isso.
- **Zona de disponibilidade (AZ)**: um ou mais data centers isolados. Usar várias AZs protege contra a queda de uma delas.
@@ Regiões|https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html
@@ Zonas de disponibilidade|https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-availability-zones.html
## IAM em quatro peças
| Peça | Para que serve |
| Usuário | Identidade de longa duração, com credenciais próprias |
| Grupo | Conjunto de usuários que recebem as mesmas permissões |
| Role | Identidade assumida temporariamente por serviços, pessoas ou outras contas |
| Política | Documento JSON que permite ou nega ações em recursos |
> Um Deny explícito sempre vence qualquer Allow. Sem Allow, o acesso é negado por padrão.
@@ Roles|https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html
@@ Avaliação de políticas|https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html
## Rede (VPC)
- **Sub-rede pública** tem rota para um internet gateway. **Sub-rede privada** não tem.
- **NAT gateway** permite que recursos privados saiam para a internet.
- **Security group** é um firewall com estado (stateful) no nível do recurso, só com regras de permissão.
- **Network ACL** é um firewall sem estado no nível da sub-rede, com regras de permitir e negar.
- **VPC endpoint** acessa serviços AWS sem passar pela internet. O tipo gateway atende S3 e DynamoDB sem custo adicional. O tipo interface usa PrivateLink e é cobrado.
@@ NAT gateway|https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html
@@ Security groups|https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html
@@ Network ACLs|https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html
@@ Gateway endpoints|https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html
## Classes do S3
| Classe | Quando usar |
| Standard | Acesso frequente |
| Intelligent-Tiering | Padrão de acesso desconhecido ou variável |
| Standard-IA | Acesso raro, mas com leitura imediata |
| One Zone-IA | Acesso raro e dado que pode ser recriado |
| Glacier Instant Retrieval | Arquivo com leitura em milissegundos |
| Glacier Flexible Retrieval | Arquivo com leitura de minutos a horas |
| Glacier Deep Archive | Menor custo, leitura em horas |
@@ Classes de armazenamento|https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html
## Serverless ou provisionado
**Serverless** (Lambda, Athena, Glue) cobra pelo uso e reduz a operação. **Provisionado** (EMR em EC2, cluster Redshift) dá mais controle e pode sair mais barato com carga constante.`,
  links: [['O que é IAM', 'https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html'], ['Classes de armazenamento do S3', 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html']],
  cartoes: [
    ['Qual identidade um serviço da AWS usa para acessar outro serviço?', 'Uma IAM role, com credenciais temporárias.'],
    ['Deny explícito e Allow na mesma ação: quem vence?', 'O Deny explícito, sempre.'],
    ['Quais serviços usam gateway VPC endpoint?', 'Amazon S3 e DynamoDB, sem custo adicional.'],
    ['Classe do S3 para padrão de acesso desconhecido?', 'S3 Intelligent-Tiering.'],
    ['Security group ou network ACL: qual é stateful?', 'O security group. A network ACL é stateless.'],
    ['Classe do S3 mais barata para arquivar por anos, com leitura em horas?', 'S3 Glacier Deep Archive.']
  ],
  quiz: [
    ['Instâncias em sub-redes privadas leem grandes volumes do S3 por um NAT gateway, e o custo está alto. Qual mudança reduz o custo com menor esforço?', ['Criar um gateway VPC endpoint para o S3'], ['Adicionar um segundo NAT gateway em outra AZ', 'Mover as instâncias para sub-redes públicas', 'Criar um interface endpoint para cada bucket'], 'O gateway endpoint do S3 não tem cobrança adicional e tira o tráfego do NAT gateway.'],
    ['Uma função Lambda precisa ler um bucket do S3. Qual é a forma recomendada de dar acesso?', ['Anexar uma política à execution role da função'], ['Gravar access keys cifradas em variáveis de ambiente', 'Criar um usuário IAM para a função', 'Tornar o bucket público para a VPC'], 'A execution role fornece credenciais temporárias, sem chaves de longa duração para proteger.'],
    ['Relatórios são lidos uma vez por trimestre, mas a leitura precisa ser imediata. Os dados não podem ser recriados. Qual classe é a mais econômica entre estas?', ['S3 Glacier Instant Retrieval'], ['S3 Standard', 'S3 One Zone-IA', 'S3 Glacier Deep Archive'], 'Instant Retrieval foi feita para acesso trimestral com leitura em milissegundos. One Zone-IA guarda em uma só AZ e Deep Archive leva horas.']
  ]
});

M({
  id: '1.1', dom: 1, titulo: 'Realizar a ingestão de dados', conferido: '2026-12-25', horas: 8,
  hab: ['Ler de fontes de streaming', 'Ler de fontes em lote', 'Consumir APIs de dados', 'Agendadores e gatilhos de eventos', 'Chamar Lambda a partir do Kinesis', 'IP allowlists', 'Throttling e limites', 'Fan-in e fan-out', 'Replay de pipelines', 'Transações stateful e stateless'],
  aula: `## A primeira pergunta: lote ou streaming?
Pergunte quanto tempo o negócio aceita esperar. Um relatório diário pede **lote**. Detecção de fraude pede **streaming**. "Quase tempo real" (near real time) fica no meio e costuma apontar para o **Firehose**.
## O caso do aplicativo de entregas
Milhares de motos enviam a posição a cada segundo. Três equipes querem esses dados: mapa ao vivo, fraude e data lake.
- As posições entram no **Kinesis Data Streams**, com o id da moto como partition key. Assim, a ordem de cada moto é preservada.
- O mapa e a fraude leem o mesmo stream, cada um no seu ritmo. Isso é **fan-out**. Se um atrasar o outro, use enhanced fan-out.
- O **Firehose** lê o stream e entrega no S3 em Parquet, sem código de entrega.
Um dia a equipe de fraude publica um código com defeito. Como o Kinesis guarda os registros durante o período de retenção, basta corrigir e ler de novo. Isso é **replay**. No SQS padrão, a mensagem processada e apagada não volta.
## E o banco de pedidos?
Ele está em um PostgreSQL fora da AWS. O **DMS** faz uma carga completa e depois captura só as mudanças (CDC). O banco de origem continua funcionando.`,
  ex: { p: 'Um stream do Kinesis recebe erros ProvisionedThroughputExceeded em um único shard, enquanto os outros estão ociosos. O que está acontecendo e como resolver?', r: 'É um hot shard. A partition key tem poucos valores ou um valor dominante. Escolha uma chave de alta cardinalidade ou acrescente um sufixo aleatório. Só aumentar o número de shards não resolve se todos os registros continuam com a mesma chave.' },
  apostila: `## Streaming: quem faz o quê
| Serviço | Papel | Palavras que o denunciam |
| Kinesis Data Streams | Stream com retenção e vários consumidores | replay, ordem por chave, consumidores próprios |
| Amazon Data Firehose | Entrega gerenciada para S3, Redshift, OpenSearch e outros | near real time, menor esforço, sem código |
| Amazon MSK | Kafka gerenciado | já usa Kafka, manter as APIs do Kafka |
| Managed Service for Apache Flink | Cálculo com estado sobre o stream | janelas de tempo, agregação contínua |
| DynamoDB Streams | Mudanças de uma tabela DynamoDB | reagir a cada item alterado, 24 horas |
@@ Data Firehose|https://docs.aws.amazon.com/firehose/latest/dev/what-is-this-service.html
@@ Managed Flink|https://docs.aws.amazon.com/managed-flink/latest/java/what-is.html
@@ DynamoDB Streams|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html
## Kinesis Data Streams em números
- Cada shard aceita **1 MB/s ou 1.000 registros/s** de escrita e entrega **2 MB/s** de leitura compartilhada.
- Um registro pode ter até **10 MiB**, com registros grandes só de forma esporádica. Materiais antigos citam 1 MB.
- Retenção de 24 horas por padrão, até 365 dias.
- **Enhanced fan-out** dá 2 MB/s por shard para cada consumidor.
- Modo **on-demand** ajusta a capacidade sozinho. Modo **provisioned** exige escolher os shards.
@@ Cotas do Kinesis|https://docs.aws.amazon.com/streams/latest/dev/service-sizes-and-limits.html
@@ Enhanced fan-out|https://docs.aws.amazon.com/streams/latest/dev/enhanced-consumers.html
## Lambda lendo do Kinesis
O event source mapping lê lotes por shard. Um registro com defeito pode travar o shard. Para tratar isso, use **bisect on function error**, limite de tentativas e um **destino de falhas**. Se o consumidor atrasa, a métrica **IteratorAge** sobe. Aumente o parallelization factor ou os shards.
@@ Parâmetros do Kinesis na Lambda|https://docs.aws.amazon.com/lambda/latest/dg/services-kinesis-parameters.html
@@ Métricas da Lambda|https://docs.aws.amazon.com/lambda/latest/dg/monitoring-metrics-types.html
## Lote
| Necessidade | Serviço |
| Migrar banco com CDC | AWS DMS |
| Copiar arquivos de NFS/SMB para S3 | AWS DataSync |
| Receber arquivos por SFTP | AWS Transfer Family |
| Trazer dados de SaaS como Salesforce | Amazon AppFlow |
| Volume enorme com rede fraca | AWS Snow Family (veja a nota) |
| Dados de terceiros por assinatura | AWS Data Exchange (veja a nota) |
O **Glue job bookmark** lembra o que já foi processado e evita reler arquivos antigos.
> Mudou na AWS: o Snowball Edge não aceita novos clientes, e a AWS indica DataSync ou Data Transfer Terminal. O Data Exchange deixa de aceitar novos assinantes em 15/01/2027. Os dois continuam na lista oficial da prova, então saiba para que servem.
@@ DMS|https://docs.aws.amazon.com/dms/latest/userguide/Welcome.html
@@ DataSync|https://docs.aws.amazon.com/datasync/latest/userguide/what-is-datasync.html
@@ Transfer Family|https://docs.aws.amazon.com/transfer/latest/userguide/what-is-aws-transfer-family.html
@@ AppFlow|https://docs.aws.amazon.com/appflow/latest/userguide/what-is-appflow.html
@@ Job bookmarks|https://docs.aws.amazon.com/glue/latest/dg/monitor-continuations.html
@@ Snowball Edge|https://docs.aws.amazon.com/snowball/latest/developer-guide/whatisedge.html
@@ Data Exchange|https://docs.aws.amazon.com/data-exchange/latest/userguide/what-is.html
## Migrar servidores
- **AWS Application Migration Service (MGN)**: leva servidores inteiros para a AWS com pouca mudança (rehost). A documentação já usa o nome AWS Transform MGN.
- **AWS Application Discovery Service**: levanta servidores e bancos próprios antes da migração. Não aceita novos clientes, mas segue na lista da prova.
- Não confunda: MGN move **servidores**, DMS move **bancos**, DataSync move **arquivos**.
@@ MGN|https://docs.aws.amazon.com/mgn/latest/ug/what-is-application-migration-service.html
@@ Application Discovery Service|https://docs.aws.amazon.com/application-discovery/latest/userguide/what-is-appdiscovery.html
## Agenda e eventos
- **EventBridge Scheduler**: cron, intervalos e execução única. É o recomendado. As regras agendadas do EventBridge ainda existem, mas a AWS as trata como legado.
- **S3 Event Notifications**: enviam para Lambda, SQS, SNS ou EventBridge quando um objeto chega. A entrega é pelo menos uma vez.
@@ EventBridge Scheduler|https://docs.aws.amazon.com/scheduler/latest/UserGuide/what-is-scheduler.html
@@ Eventos do S3|https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html
## Limites (throttling)
Repita com **exponential backoff e jitter**. No DynamoDB, distribua a partition key ou use on-demand. No RDS, o RDS Proxy reaproveita conexões. Uma fila SQS absorve picos.
@@ Erros no DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Programming.Errors.html
@@ RDS Proxy|https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html
## Conceitos
- **Stateless**: cada registro é tratado sozinho. **Stateful**: depende de registros anteriores, como uma soma por janela.
- **IP allowlist**: a fonte externa só aceita IPs conhecidos. Saia por um NAT gateway com Elastic IP e informe esse IP.
> Entregas costumam ser "pelo menos uma vez". Torne o consumidor **idempotente**: processar o mesmo registro duas vezes não pode mudar o resultado.
@@ NAT gateway|https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html`,
  links: [['Guia do Kinesis Data Streams', 'https://docs.aws.amazon.com/streams/latest/dev/introduction.html'], ['Lambda com Kinesis', 'https://docs.aws.amazon.com/lambda/latest/dg/with-kinesis.html'], ['O que é o AWS DMS', 'https://docs.aws.amazon.com/dms/latest/userguide/Welcome.html']],
  cartoes: [
    ['Capacidade de escrita de um shard do Kinesis?', '1 MB/s ou 1.000 registros/s, o que vier primeiro.'],
    ['Serviço para entregar streaming no S3 com menor esforço operacional?', 'Amazon Data Firehose.'],
    ['O que o enhanced fan-out oferece?', '2 MB/s por shard dedicados a cada consumidor registrado.'],
    ['O que significa IteratorAge subindo?', 'O consumidor está atrasado em relação ao stream.'],
    ['Serviço para replicar mudanças contínuas (CDC) de um banco?', 'AWS DMS.'],
    ['O que faz o Glue job bookmark?', 'Guarda o ponto já processado, para o job tratar só dados novos.'],
    ['Serviço para trazer dados de SaaS sem código?', 'Amazon AppFlow.'],
    ['Como dar um IP de saída fixo a recursos privados?', 'NAT gateway com Elastic IP.']
  ],
  quiz: [
    ['Uma empresa precisa gravar logs de cliques no S3, em Parquet, com alguns minutos de atraso aceitável e o MENOR esforço operacional. O que usar?', ['Amazon Data Firehose com conversão de formato'], ['Kinesis Data Streams com consumidores em EC2', 'Amazon MSK com um cluster Spark no EMR', 'Uma função Lambda agendada a cada segundo'], 'O Firehose agrupa, converte para Parquet e entrega no S3 sem infraestrutura para manter.'],
    ['Um registro malformado faz a função Lambda falhar e bloqueia um shard do Kinesis. Quais DUAS configurações ajudam a isolar o registro e seguir?', ['Ativar bisect batch on function error', 'Definir limite de tentativas e um destino de falhas'], ['Aumentar a retenção do stream para 365 dias', 'Aumentar a memória da função', 'Trocar a partition key por um valor fixo'], 'Dividir o lote isola o registro ruim. O limite de tentativas com destino de falhas permite avançar sem perder o registro.'],
    ['Cinco aplicações leem o mesmo stream e disputam a capacidade de leitura, aumentando a latência. Qual é a melhor solução?', ['Registrar os consumidores com enhanced fan-out'], ['Reduzir o número de shards do stream', 'Diminuir o período de retenção', 'Usar a mesma partition key em todos os registros'], 'Com enhanced fan-out, cada consumidor tem sua própria vazão de 2 MB/s por shard.']
  ]
});

M({
  id: '1.2', dom: 1, titulo: 'Transformar e processar dados', conferido: '2026-12-25', horas: 9,
  hab: ['Contêineres (EKS e ECS)', 'Conexões JDBC e ODBC', 'Integrar várias fontes', 'Otimizar custos', 'Escolher EMR, Glue, Lambda ou Redshift', 'Converter formatos', 'Diagnosticar falhas', 'Criar APIs de dados', 'Volume, velocidade e variedade', 'LLMs no processamento'],
  aula: `## Quatro cozinhas para a mesma receita
Transformar dados é cozinhar. A escolha é qual cozinha usar.
- **Lambda** é o micro-ondas: ótimo para porções pequenas e rápidas, com limite de 30 minutos por execução.
- **Glue** é a cozinha pronta: você leva a receita em Spark e a AWS cuida do resto.
- **EMR** é a cozinha profissional: você escolhe cada equipamento, inclusive Hive, Presto e versões do Spark.
- **Redshift** é cozinhar na própria mesa: se o dado já está lá, transforme com SQL.
## O caso do CSV caro
Uma equipe consulta 1 TB de CSV no Athena todos os dias. A cobrança é por dado lido, e o CSV obriga a ler tudo. Um job do Glue converte para **Parquet** comprimido e particiona por data. Agora a consulta lê só as colunas e os dias necessários. O custo cai e a velocidade sobe com a mesma mudança.
## Quando o job quebra
Um job Spark com erro de memória pede perguntas, não só mais máquinas. Há milhares de arquivos pequenos? Agrupe. Uma chave concentra os dados? É skew. O driver recebe tudo por um collect? Remova o collect. Só depois pense em aumentar o worker.`,
  ex: { p: 'Um ETL em Spark roda uma vez por noite, por 3 horas, e pode ser reiniciado. A equipe quer controlar a versão do Spark e pagar o mínimo. O que você proporia?', r: 'Um cluster EMR transitório, que nasce e termina com o job, com dados no S3 (EMRFS), nós primary e core em On-Demand e nós task em Spot. Os nós task não guardam HDFS, então perder um deles não perde dados.' },
  apostila: `## Escolha do serviço
| Serviço | Use quando | Evite quando |
| AWS Lambda | Tarefa curta e orientada a evento | Passa de 30 minutos ou exige muita memória |
| AWS Glue | ETL Spark sem gerenciar servidores | Precisa de controle fino do cluster |
| Amazon EMR | Ecossistema Hadoop/Spark, ajuste fino, grande escala | Quer o menor esforço operacional |
| Redshift | Dados já estão no warehouse (ELT com SQL) | Dados brutos que não precisam entrar lá |
| ECS/EKS | Código em contêiner, dependências próprias | Um serviço gerenciado já resolve |
| AWS Batch | Muitos jobs em lote conteinerizados | Precisa de resposta em tempo real |
> Mudou na AWS: o limite da Lambda era de 15 minutos e hoje a documentação informa 30. Muitos materiais ainda citam 15, e questões da prova podem ter sido escritas com o limite antigo. Se o enunciado fala de um processo de horas, a resposta continua não sendo uma Lambda comum.
@@ Cotas da Lambda|https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html
@@ EMR Serverless|https://docs.aws.amazon.com/emr/latest/EMR-Serverless-UserGuide/emr-serverless.html
@@ AWS Batch|https://docs.aws.amazon.com/batch/latest/userguide/what-is-batch.html
## Formatos
| Formato | Organização | Bom para |
| CSV/JSON | Linha, texto | Troca simples entre sistemas |
| Avro | Linha, binário | Streaming, escrita e evolução de schema |
| Parquet/ORC | Coluna, binário | Análise no Athena, Redshift e Spark |
> Parquet, compressão e partições reduzem o dado lido. Essa combinação responde muitas questões de custo.
Milhares de arquivos pequenos deixam tudo lento. Como regra prática, mire em arquivos de **128 MB ou mais**. A documentação do Athena recomenda evitar arquivos pequenos, mas não fixa um tamanho ideal único.
@@ Otimização de dados no Athena|https://docs.aws.amazon.com/athena/latest/ug/performance-tuning-data-optimization-techniques.html
## Glue por dentro
- **DPU** é a unidade de capacidade cobrada. O **Auto Scaling** ajusta os workers.
- **Flex** usa capacidade ociosa e custa menos. Serve para jobs sem pressa, nos workers G.1X e G.2X.
- **DynamicFrame** aceita schema inconsistente. O **ResolveChoice** decide o tipo de colunas ambíguas.
- **Pushdown predicate** lê só as partições necessárias.
- **groupFiles** agrupa arquivos pequenos na leitura.
- **Python shell** atende tarefas pequenas, sem Spark.
@@ Jobs do Glue|https://docs.aws.amazon.com/glue/latest/dg/add-job.html
@@ Auto Scaling|https://docs.aws.amazon.com/glue/latest/dg/auto-scaling.html
@@ Partições e pushdown|https://docs.aws.amazon.com/glue/latest/dg/aws-glue-programming-etl-partitions.html
@@ Agrupar arquivos|https://docs.aws.amazon.com/glue/latest/dg/grouping-input-files.html
@@ ResolveChoice|https://docs.aws.amazon.com/glue/latest/dg/aws-glue-api-crawler-pyspark-transforms-ResolveChoice.html
## EMR por dentro
| Nó | Função | Spot? |
| Primary | Coordena o cluster | Não recomendado |
| Core | Processa e guarda HDFS | Com cautela |
| Task | Só processa | Sim |
Opções: em EC2, em EKS ou **EMR Serverless**.
@@ Tipos de nós|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-master-core-task-nodes.html
@@ Uso de Spot|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-plan-instances-guidelines.html
## Contêineres
**Fargate** dispensa gerenciar servidores. **ECS** é mais simples. **EKS** faz sentido quando a empresa já usa Kubernetes.
@@ Fargate|https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate.html
@@ EMR on EKS|https://docs.aws.amazon.com/emr/latest/EMR-on-EKS-DevelopmentGuide/emr-eks.html
## Conexões
Glue usa conexões **JDBC** e precisa de rede até o banco: sub-rede, security group com regra autorreferenciada e, para o S3, um VPC endpoint. Ferramentas de BI usam **ODBC/JDBC**. A **Redshift Data API** executa SQL sem manter conexão aberta.
@@ Glue em VPC|https://docs.aws.amazon.com/glue/latest/dg/setup-vpc-for-glue-access.html
@@ Redshift Data API|https://docs.aws.amazon.com/redshift/latest/mgmt/data-api.html
## APIs e LLMs
- **API Gateway + Lambda** expõe dados a outros sistemas.
- **Amazon Bedrock** oferece LLMs por API, por exemplo para classificar textos ou extrair campos de documentos dentro do pipeline.
@@ Amazon Bedrock|https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html
## Controlar custos
- **AWS Cost Explorer**: analisa o gasto passado, por serviço ou período.
- **AWS Budgets**: define um limite e **avisa** quando o gasto real ou previsto chega perto dele.
@@ Cost Explorer|https://docs.aws.amazon.com/cost-management/latest/userguide/ce-what-is.html
@@ Budgets|https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
## Os três Vs
**Volume** é quanto dado, **velocidade** é o ritmo de chegada e **variedade** é o tipo: estruturado, semiestruturado ou não estruturado.`,
  links: [['O que é o AWS Glue', 'https://docs.aws.amazon.com/glue/latest/dg/what-is-glue.html'], ['Tipos de nós do EMR', 'https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-master-core-task-nodes.html']],
  cartoes: [
    ['Tempo máximo de execução de uma função Lambda?', '30 minutos por invocação, segundo a documentação atual. Materiais antigos citam 15.'],
    ['Qual nó do EMR é o melhor candidato a Spot?', 'O nó task, porque não guarda dados no HDFS.'],
    ['Formato para análise: Avro ou Parquet?', 'Parquet, por ser colunar. Avro é orientado a linha.'],
    ['O que é o Glue Flex?', 'Execução com capacidade ociosa, mais barata, para jobs sem urgência.'],
    ['Como o Glue trata uma coluna com tipos misturados?', 'Com DynamicFrame e a transformação ResolveChoice.'],
    ['Como rodar SQL no Redshift sem manter conexão JDBC?', 'Pela Redshift Data API.'],
    ['Problema clássico de milhares de arquivos pequenos: solução?', 'Compactar ou agrupar. Regra prática: 128 MB ou mais por arquivo.'],
    ['Serviço da AWS para chamar LLMs por API?', 'Amazon Bedrock.']
  ],
  quiz: [
    ['Um ETL em PySpark roda por 40 minutos ao dia. A equipe não quer gerenciar clusters. Qual serviço escolher?', ['AWS Glue'], ['AWS Lambda', 'Amazon EMR em EC2', 'Spark em instâncias EC2 próprias'], 'Glue executa Spark sem servidores para gerenciar. A Lambda tem limite de 30 minutos por execução, e as outras opções exigem gestão.'],
    ['Consultas do Athena sobre CSV estão caras. A maioria usa 4 de 80 colunas e filtra por dia. Quais DUAS ações mais reduzem o custo?', ['Converter os dados para Parquet', 'Particionar os dados por data'], ['Dividir os arquivos em partes de 1 MB', 'Mover os dados para outra região', 'Converter os dados para JSON'], 'Parquet permite ler só as colunas usadas, e as partições limitam os dias lidos.'],
    ['Um job do Glue não crítico pode começar com atraso e terminar em horário variável. Como reduzir o custo com a menor mudança?', ['Usar a classe de execução Flex'], ['Dobrar o número de workers', 'Migrar o código para Lambda', 'Criar um cluster EMR permanente'], 'Flex usa capacidade ociosa por preço menor e serve bem para cargas tolerantes a atraso.']
  ]
});

M({
  id: '1.3', dom: 1, titulo: 'Orquestrar pipelines de dados', conferido: '2026-12-25', horas: 6,
  hab: ['Lambda, EventBridge, MWAA, Step Functions e Glue workflows', 'Desempenho, disponibilidade e tolerância a falhas', 'Workflows serverless', 'Alertas com SNS e SQS'],
  aula: `## O maestro não toca instrumento
Um orquestrador não transforma dados. Ele decide a ordem, espera, repete o que falhou e avisa alguém.
## Três maestros
- **Step Functions** é o maestro serverless da casa. Você desenha estados: faça isto, espere, escolha um caminho, rode em paralelo. Conversa com quase todos os serviços da AWS.
- **MWAA** é o Airflow gerenciado. É a escolha quando a equipe já tem DAGs em Python ou precisa orquestrar coisas fora da AWS.
- **Glue workflows** serve quando o pipeline só tem crawlers e jobs do Glue.
## Uma noite no pipeline
Às 2h, o **EventBridge** inicia uma máquina do Step Functions. Ela roda dois jobs do Glue em paralelo. Um falha por limite temporário. O bloco **Retry** espera e tenta de novo, e funciona. Depois vem a carga no Redshift, que falha de verdade. O bloco **Catch** desvia para um estado que publica no **SNS**, e a equipe recebe um e-mail.
Ninguém precisou acordar para descobrir onde parou: o histórico da execução mostra o estado com erro.`,
  ex: { p: 'Uma empresa tem 200 DAGs do Airflow em servidores próprios e quer ir para a AWS mudando o mínimo de código. Step Functions ou MWAA?', r: 'MWAA. Ele executa DAGs do Airflow, então a mudança de código é pequena. Step Functions exigiria reescrever todos os fluxos em outra linguagem de definição.' },
  apostila: `## Comparação
| Critério | Step Functions | MWAA | Glue workflows |
| Modelo | Máquina de estados (ASL, JSON) | DAGs em Python | Gatilhos, jobs e crawlers |
| Operação | Serverless | Ambiente gerenciado, sempre ligado (veja a nota) | Serverless |
| Custo parado | Não há | Cobra pelo ambiente ativo | Não há |
| Melhor para | Integrar serviços da AWS | Airflow existente, fluxos complexos | Só Glue |
> Novidade: o **MWAA Serverless** dispensa o ambiente sempre ligado e cobra pelo tempo das tarefas. Os fluxos são definidos em YAML, com opção de converter DAGs em Python.
@@ Amazon MWAA|https://docs.aws.amazon.com/mwaa/latest/userguide/what-is-mwaa.html
@@ MWAA Serverless|https://docs.aws.amazon.com/mwaa/latest/mwaa-serverless-userguide/what-is-mwaa-serverless.html
@@ Glue workflows|https://docs.aws.amazon.com/glue/latest/dg/workflows_overview.html
## Step Functions
| Tipo | Duração máxima | Uso |
| Standard | 1 ano | Pipelines longos e auditáveis |
| Express | 5 minutos | Muitos eventos curtos |
- Estados: Task, Choice, Parallel, Map, Wait, Pass, Succeed, Fail.
- **Retry** trata falha temporária com backoff. **Catch** desvia a falha definitiva.
- **Distributed Map** processa milhões de itens em paralelo, por exemplo objetos do S3.
- O padrão **.sync** inicia um job e espera terminar.
- Com **task token**, o fluxo pausa até receber um retorno externo, como uma aprovação humana.
@@ Standard e Express|https://docs.aws.amazon.com/step-functions/latest/dg/choosing-workflow-type.html
@@ Tratamento de erros|https://docs.aws.amazon.com/step-functions/latest/dg/concepts-error-handling.html
@@ Distributed Map|https://docs.aws.amazon.com/step-functions/latest/dg/state-map-distributed.html
@@ .sync e task token|https://docs.aws.amazon.com/step-functions/latest/dg/connect-to-resource.html
## EventBridge
Regras casam com um **padrão de evento**. Para agendas, prefira o **EventBridge Scheduler**. Exemplo: job do Glue mudou para FAILED, então publique no SNS.
@@ EventBridge Scheduler|https://docs.aws.amazon.com/scheduler/latest/UserGuide/what-is-scheduler.html
@@ Regras agendadas (legado)|https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-create-rule-schedule.html
## SNS ou SQS?
| SNS | SQS |
| Publica e empurra para vários assinantes | Fila: o consumidor busca |
| Não guarda a mensagem para depois | Guarda até 14 dias |
| Alertas e fan-out | Desacoplar e absorver picos |
Padrão clássico: **SNS com várias filas SQS**, uma por sistema. Cada sistema processa no seu ritmo.
- **Dead-letter queue (DLQ)** guarda mensagens que falharam repetidas vezes.
- **Visibility timeout** precisa ser maior que o tempo de processamento, ou a mensagem será processada em dobro.
- **FIFO** garante ordem dentro do grupo e evita duplicatas.
@@ SNS com SQS|https://docs.aws.amazon.com/sns/latest/dg/sns-sqs-as-subscriber.html
@@ Cotas de mensagens|https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html
@@ Visibility timeout|https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
@@ Dead-letter queue|https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
@@ Filas FIFO|https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-fifo-queues.html
## Resiliência
- Tarefas **idempotentes** podem ser repetidas sem estrago.
- Guarde o dado bruto no S3 para reprocessar.
- Use várias AZs e desacople com filas.
> "Menor esforço operacional" com serviços da AWS aponta para Step Functions. "Já usa Airflow" aponta para MWAA.`,
  links: [['O que é o Step Functions', 'https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html'], ['O que é o Amazon MWAA', 'https://docs.aws.amazon.com/mwaa/latest/userguide/what-is-mwaa.html']],
  cartoes: [
    ['Duração máxima de um workflow Standard do Step Functions?', '1 ano. O Express vai até 5 minutos.'],
    ['Quando escolher MWAA?', 'Quando já existem DAGs do Airflow ou a equipe quer Airflow gerenciado.'],
    ['Retry ou Catch: qual desvia o fluxo após a falha definitiva?', 'Catch. O Retry repete a mesma tarefa.'],
    ['Para que serve o Distributed Map?', 'Processar milhões de itens em paralelo, como objetos no S3.'],
    ['SNS ou SQS para enviar a mesma mensagem a vários sistemas?', 'SNS, de preferência com uma fila SQS por sistema.'],
    ['O que é uma DLQ?', 'Fila que guarda mensagens que falharam várias vezes, para análise.'],
    ['Visibility timeout menor que o processamento causa o quê?', 'A mensagem reaparece e é processada em duplicidade.']
  ],
  quiz: [
    ['Um pipeline chama Lambda, Glue e Redshift, com repetição e tratamento de erro. Exige-se o MENOR esforço operacional. O que usar?', ['AWS Step Functions'], ['Airflow instalado em EC2', 'Uma Lambda comum que chama todas as etapas e fica em execução até o fim', 'Cron em uma instância EC2'], 'Step Functions é serverless e traz Retry, Catch e integrações prontas.'],
    ['Como avisar uma equipe por e-mail sempre que um job do Glue falhar, sem escrever código?', ['Regra do EventBridge para o estado FAILED com destino a um tópico SNS'], ['Fila SQS lida manualmente pela equipe', 'Crawler do Glue agendado para catalogar os logs e enviar os erros por e-mail', 'Stream do Kinesis com enhanced fan-out'], 'O Glue publica mudanças de estado no EventBridge, que aciona o SNS diretamente.'],
    ['Mensagens de uma fila SQS são processadas duas vezes. O processamento leva 4 minutos e o visibility timeout é de 30 segundos. O que ajustar?', ['Aumentar o visibility timeout para mais de 4 minutos'], ['Reduzir a retenção da fila para menos de 4 minutos', 'Ativar criptografia na fila', 'Aumentar o tamanho das mensagens'], 'A mensagem volta a ficar visível antes do fim do processamento, e outro consumidor a pega.']
  ]
});

M({
  id: '1.4', dom: 1, titulo: 'Aplicar conceitos de programação', conferido: '2026-12-25', horas: 6,
  hab: ['Otimizar código', 'Concorrência e desempenho da Lambda', 'Linguagens e frameworks', 'Boas práticas de engenharia', 'IaC com CloudFormation e CDK', 'AWS SAM', 'Volumes em Lambda', 'CI/CD', 'Computação distribuída', 'Estruturas de dados e algoritmos'],
  aula: `## A prova não pede sintaxe
O guia oficial diz que sintaxe específica de linguagem está fora do escopo. O que cai é saber o efeito de uma decisão.
## A Lambda que derrubou o banco
Uma função grava pedidos no RDS. No dia da promoção, chegam 900 eventos juntos, a Lambda cria 900 ambientes e o banco recebe 900 conexões. Ele cai.
Há duas correções complementares. **Reserved concurrency** coloca um teto na função. **RDS Proxy** compartilha poucas conexões entre muitas execuções.
Em outro sistema, a queixa é o início lento da primeira chamada, o cold start. Ali a resposta é **provisioned concurrency**, que mantém ambientes já aquecidos.
Guarde: reserved é **limite e garantia**, provisioned é **aquecimento**.
## Infraestrutura também é código
Se o ambiente de testes foi criado clicando no console, ninguém consegue repeti-lo. Com **CloudFormation**, **CDK** ou **SAM**, o ambiente vira arquivo no Git. O mesmo arquivo cria teste e produção, e um **CI/CD** publica as mudanças depois dos testes.`,
  ex: { p: 'Uma função Lambda usa uma biblioteca de 2 GB e modelos compartilhados com outras funções. Ela não cabe no pacote .zip. Quais são as saídas?', r: 'Empacotar como imagem de contêiner (até 10 GB) ou montar um sistema de arquivos Amazon EFS na função, que precisa estar em uma VPC. O S3 Files, mais recente, monta um bucket S3 do mesmo jeito. Um sistema de arquivos montado é a melhor opção quando várias funções compartilham os mesmos arquivos. O /tmp é temporário e pertence a cada ambiente.' },
  apostila: `## Lambda
| Configuração | O que faz |
| Memória | De 128 MB a 10 GB. Mais memória também traz mais CPU |
| Timeout | Até 30 minutos (materiais antigos citam 15) |
| Reserved concurrency | Garante e limita a concorrência da função |
| Provisioned concurrency | Mantém ambientes aquecidos, sem cold start |
| Layers | Compartilham bibliotecas entre funções |
| /tmp | Disco temporário, de 512 MB a 10 GB |
| EFS ou S3 Files | Arquivos persistentes e compartilhados, exige VPC. Use um ou outro, não os dois |
Dica de desempenho: crie conexões e clientes do SDK **fora do handler**, para reaproveitar entre execuções.
**Lambda durable functions**: recurso novo para fluxos de várias etapas, de até um ano, sem cobrança de computação durante as esperas. Uma função comum continua com o limite normal.
@@ Cotas|https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html
@@ Timeout|https://docs.aws.amazon.com/lambda/latest/dg/configuration-timeout.html
@@ Concorrência|https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html
@@ Sistemas de arquivos|https://docs.aws.amazon.com/lambda/latest/dg/configuration-filesystem.html
@@ Durable functions|https://docs.aws.amazon.com/lambda/latest/dg/durable-functions.html
@@ Boas práticas|https://docs.aws.amazon.com/lambda/latest/dg/best-practices.html
## Infraestrutura como código
| Ferramenta | Característica |
| CloudFormation | Modelos em YAML ou JSON, base das outras |
| AWS CDK | Python, TypeScript e outras linguagens, gera CloudFormation |
| AWS SAM | Sintaxe curta para serverless, com testes locais |
No SAM, o ciclo é **sam build**, **sam local invoke** para testar e **sam deploy** para publicar.
Um **change set** mostra o que vai mudar antes de aplicar.
@@ AWS CDK|https://docs.aws.amazon.com/cdk/v2/guide/home.html
@@ SAM local invoke|https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/using-sam-cli-local-invoke.html
@@ Change sets|https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-changesets.html
## CI/CD
- **CodeBuild** compila e testa.
- **CodeDeploy** publica, inclusive de forma gradual (canary).
- **CodePipeline** liga as etapas.
@@ CodeDeploy|https://docs.aws.amazon.com/codedeploy/latest/userguide/deployment-configurations.html
@@ CodePipeline|https://docs.aws.amazon.com/codepipeline/latest/userguide/welcome.html
## Computação distribuída
Dividir os dados em partições, processar em paralelo e juntar o resultado. O custo aparece no **shuffle**, quando dados trocam de máquina em joins e agregações.
- Filtre cedo e leia só as colunas necessárias.
- Use **broadcast join** quando uma das tabelas é pequena.
- **repartition** redistribui com shuffle. **coalesce** reduz partições evitando shuffle completo.
- Faça **cache** apenas do que será reutilizado.
@@ Spark: coalesce e repartition|https://spark.apache.org/docs/latest/rdd-programming-guide.html
@@ Spark: broadcast join|https://spark.apache.org/docs/latest/sql-performance-tuning.html
## Otimização de SQL
Evite SELECT *, filtre antes do join, use a coluna de partição no filtro e prefira **UNION ALL** quando não precisar remover duplicatas.
## Estruturas de dados
- **Árvore**: hierarquia com um pai por nó. Base dos índices B-tree.
- **Grafo**: relações livres entre nós. Serviço: **Amazon Neptune**. Um DAG é um grafo dirigido sem ciclos.
- **Hash**: acesso direto pela chave, como na partition key do DynamoDB.
@@ Amazon Neptune|https://docs.aws.amazon.com/neptune/latest/userguide/intro.html
## Boas práticas
Git, testes unitários e de integração, logs estruturados e segredos fora do código.`,
  links: [['Concorrência na Lambda', 'https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html'], ['O que é o AWS SAM', 'https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/what-is-sam.html']],
  cartoes: [
    ['Reserved x provisioned concurrency?', 'Reserved garante e limita a concorrência. Provisioned mantém ambientes aquecidos contra cold start.'],
    ['Como dar mais CPU a uma função Lambda?', 'Aumentando a memória, pois a CPU cresce junto.'],
    ['Serviço que evita excesso de conexões da Lambda no RDS?', 'Amazon RDS Proxy.'],
    ['Ferramenta de IaC própria para serverless, com teste local?', 'AWS SAM.'],
    ['O que o CDK gera por baixo?', 'Modelos do CloudFormation.'],
    ['O que é shuffle no Spark?', 'Troca de dados entre máquinas, comum em joins e agregações.'],
    ['Quando usar broadcast join?', 'Quando uma das tabelas é pequena o bastante para ser copiada a todos os executores.'],
    ['Banco de grafos gerenciado da AWS?', 'Amazon Neptune.']
  ],
  quiz: [
    ['Uma API com Lambda tem latência alta apenas nas primeiras chamadas após um período ocioso. O que resolve?', ['Configurar provisioned concurrency'], ['Configurar reserved concurrency com valor 1', 'Aumentar o timeout da função', 'Mover o código para uma layer'], 'O problema é cold start. Provisioned concurrency mantém ambientes prontos.'],
    ['Uma equipe quer definir a infraestrutura em Python e publicá-la da mesma forma em três contas. Qual ferramenta atende?', ['AWS CDK'], ['AWS Config', 'AWS Systems Manager Parameter Store', 'AWS Budgets'], 'O CDK usa linguagens de programação e gera CloudFormation, o que torna a implantação repetível.'],
    ['Um join no Spark entre uma tabela de 2 TB e outra de 20 MB está lento por causa do shuffle. Qual é a melhor otimização?', ['Usar broadcast join com a tabela pequena'], ['Converter as duas tabelas para CSV', 'Trazer a tabela grande para o driver com collect', 'Reduzir o número de executores para um'], 'O broadcast copia a tabela pequena para cada executor e evita mover a tabela grande.']
  ]
});
