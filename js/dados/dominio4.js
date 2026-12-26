M({
  id: '4.1', dom: 4, titulo: 'Aplicar mecanismos de autenticação', conferido: '2026-12-25', horas: 5,
  hab: ['Security groups', 'Grupos, roles e endpoints do IAM', 'Rotação de credenciais no Secrets Manager', 'Roles para Lambda, API Gateway, CLI e CloudFormation', 'Políticas em S3 Access Points e PrivateLink', 'Serviços gerenciados e não gerenciados', 'Domínios e projetos no SageMaker Unified Studio'],
  aula: `## Crachá permanente ou crachá de visitante
Autenticar é provar **quem é**. Um usuário IAM com access key tem um crachá permanente: se for copiado, vale até alguém cancelar. Uma **role** é um crachá de visitante, que expira em horas. Por isso a resposta segura quase sempre é uma role.
## Duas políticas em uma role
A **trust policy** diz **quem pode assumir** a role. A **política de permissões** diz **o que ela pode fazer**. Um job do Glue que não consegue assumir a role tem problema na primeira. Um job que recebe Access Denied no S3 tem problema na segunda.
## A senha no código
Alguém deixou a senha do banco no script, e o script foi para o Git. A correção tem três passos: trocar a senha, guardá-la no **Secrets Manager** e fazer o código buscá-la pela role. O Secrets Manager também **troca a senha sozinho** no prazo que você definir.
## O job que não alcança o banco
O usuário e a senha estão certos, mas a conexão expira. Timeout costuma ser **rede**, não senha. O security group do banco precisa aceitar a porta a partir do security group do job. Referenciar o grupo é melhor do que liberar uma faixa de IPs.`,
  ex: { p: 'Uma conta parceira precisa ler um bucket seu. Qual é a forma segura, sem criar usuários?', r: 'Crie uma role na sua conta, com trust policy para a conta parceira e permissão de leitura no bucket. O parceiro assume a role pelo STS. Se for um terceiro que atende vários clientes, exija um external ID. Uma bucket policy para a role do parceiro também funciona.' },
  apostila: `## Roles
| Parte | Responde |
| Trust policy | Quem pode assumir |
| Permissions policy | O que pode fazer |
O **AWS STS** entrega credenciais temporárias pelo AssumeRole. Quem cria um job precisa de **iam:PassRole** para entregar a role ao serviço.
@@ Passar uma role|https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_passrole.html
@@ External ID|https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_common-scenarios_third-party.html
## Onde cada role aparece
| Serviço | Role |
| Lambda | Execution role |
| Glue | Role do job ou do crawler |
| EMR | Service role e perfil de instância |
| Redshift | Role associada para COPY, UNLOAD e Spectrum |
| CloudFormation | Service role para criar recursos |
| API Gateway | Role para chamar outros serviços |
| CLI | Perfil que assume uma role |
Pessoas devem entrar com **IAM Identity Center** ou federação.
@@ IAM Identity Center|https://docs.aws.amazon.com/singlesignon/latest/userguide/what-is.html
## Rede
- **Security group** pode ter outro security group como origem.
- **Glue em VPC** exige regra de entrada **autorreferenciada** no security group.
- **Gateway endpoint**: S3 e DynamoDB. **Interface endpoint** (PrivateLink): a maioria dos serviços.
- A **endpoint policy** limita o que passa pelo endpoint.
- A condição **aws:SourceVpce** na bucket policy aceita só um endpoint.
@@ Glue em VPC|https://docs.aws.amazon.com/glue/latest/dg/setup-vpc-for-glue-access.html
@@ Endpoints para o S3|https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-s3.html
@@ Endpoint policies|https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-access.html
## Serviços de borda e proteção
| Serviço | Para quê |
| CloudFront | Entregar conteúdo a partir de pontos próximos do usuário (CDN) |
| Route 53 | DNS, registro de domínios e checagem de saúde |
| AWS WAF | Filtrar pedidos HTTP e HTTPS, como tentativas de SQL injection |
| AWS Shield | Proteger contra ataques DDoS. O Standard é automático e sem custo, o Advanced é pago |
@@ CloudFront|https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html
@@ Route 53|https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/Welcome.html
@@ WAF|https://docs.aws.amazon.com/waf/latest/developerguide/what-is-aws-waf.html
@@ Shield|https://docs.aws.amazon.com/waf/latest/developerguide/ddos-overview.html
## S3 Access Points
Cada aplicação ganha seu próprio endereço e sua própria política. Isso evita uma bucket policy gigante. Um access point pode aceitar só tráfego de uma VPC.
@@ Access Points|https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-points.html
## Secrets Manager
Guarda segredos cifrados com KMS e faz **rotação automática**, com integração pronta para RDS, Redshift e DocumentDB. Em alguns casos o próprio serviço cuida da rotação. Nos demais, uma função Lambda faz a troca.
@@ Rotação|https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotating-secrets.html
@@ Rotação gerenciada|https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotate-secrets_managed.html
## Autenticação em serviços
- **RDS e Aurora**: autenticação por IAM com token que vale 15 minutos.
- **Redshift**: GetClusterCredentials ou IAM Identity Center.
- **MSK**: IAM, SASL/SCRAM ou TLS mútuo.
@@ IAM no RDS|https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.IAMDBAuth.html
@@ Credenciais no Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/generating-user-credentials.html
@@ Autenticação no MSK|https://docs.aws.amazon.com/msk/latest/developerguide/kafka_apis_iam.html
## Gerenciado ou não
Quanto mais gerenciado, mais a AWS cuida de correções e sistema operacional. **Dados e acessos continuam sob sua responsabilidade** em qualquer modelo.
## SageMaker Unified Studio
**Domínio** é a organização inteira. **Unidade de domínio** separa áreas de negócio. **Projeto** é onde pessoas trabalham com dados e permissões em comum.
@@ Projetos|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/projects.html`,
  links: [['Roles do IAM', 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html'], ['Rotação no Secrets Manager', 'https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotating-secrets.html']],
  cartoes: [
    ['Trust policy responde a qual pergunta?', 'Quem pode assumir a role.'],
    ['Serviço com rotação automática de senhas de banco?', 'AWS Secrets Manager.'],
    ['Permissão necessária para entregar uma role a um serviço?', 'iam:PassRole.'],
    ['Regra de security group exigida pelo Glue em VPC?', 'Regra de entrada autorreferenciada.'],
    ['Para que servem S3 Access Points?', 'Dar endereço e política próprios a cada aplicação no mesmo bucket.'],
    ['Conexão com banco dá timeout: senha ou rede?', 'Normalmente rede: security group, rota ou sub-rede.']
  ],
  quiz: [
    ['Senhas do RDS usadas por jobs do Glue precisam ser trocadas a cada 30 dias, sem intervenção. O que usar?', ['AWS Secrets Manager com rotação automática'], ['Variáveis do job atualizadas manualmente', 'Arquivo cifrado no S3', 'Tags no banco de dados'], 'O Secrets Manager troca a senha no banco e no segredo, e o job sempre busca a atual.'],
    ['Um job do Glue recebe timeout ao conectar em um RDS privado. As credenciais estão corretas. O que verificar primeiro?', ['As regras do security group e a sub-rede da conexão'], ['A sort key da tabela', 'A classe de armazenamento do S3', 'A política de senha do IAM e a validade da access key'], 'Timeout indica que o tráfego não chega ao banco.'],
    ['Um bucket só pode ser acessado por um VPC endpoint específico. Como impor isso?', ['Bucket policy com condição aws:SourceVpce'], ['Lifecycle com filtro por tag', 'Security group do endpoint anexado ao bucket', 'Versionamento com MFA Delete'], 'A condição nega o acesso que não venha do endpoint. Buckets não têm security group.']
  ]
});

M({
  id: '4.2', dom: 4, titulo: 'Aplicar mecanismos de autorização', conferido: '2026-12-25', horas: 5,
  hab: ['Políticas personalizadas do IAM', 'Secrets Manager e Parameter Store', 'Usuários, grupos e roles no Redshift', 'Permissões com Lake Formation', 'Autorização por role, tag e atributo', 'Menor privilégio'],
  aula: `## Entrou no prédio, mas em quais salas?
Autenticação confere o crachá. **Autorização** decide quais portas ele abre. O princípio é o **menor privilégio**: abrir só as portas necessárias.
## O limite do S3
Uma tabela de clientes tem a coluna CPF. O marketing pode ver tudo, menos o CPF. Com IAM e S3 você libera ou bloqueia o **arquivo inteiro**. O S3 não sabe o que é uma coluna.
O **Lake Formation** sabe. Você concede SELECT na tabela, exclui a coluna CPF e, se quiser, filtra linhas por região. Athena, Redshift Spectrum, Glue e EMR respeitam a mesma regra.
## Quando as tabelas viram milhares
Conceder uma a uma não escala. Com **LF-Tags**, você marca tabelas com "area=vendas" e concede acesso à etiqueta. Uma tabela nova com a mesma etiqueta já nasce com o acesso certo.
A mesma ideia no IAM se chama **ABAC**: a permissão compara a tag da pessoa com a tag do recurso.`,
  ex: { p: 'Você concedeu SELECT no Lake Formation, removendo uma coluna, mas o usuário ainda baixa o arquivo completo do S3. Por quê?', r: 'Ele ainda tem permissão direta no S3 pelo IAM ou pela bucket policy. Registre o local no Lake Formation, remova o acesso direto ao bucket e retire a permissão padrão IAMAllowedPrincipals, que deixa valer só o IAM.' },
  apostila: `## Avaliação de políticas
- Sem Allow, é negado.
- Um **Deny explícito** vence tudo.
- **SCP** e **permissions boundary** definem o teto, mas não concedem acesso. A SCP não afeta a conta de gerenciamento da organização.
- Entre contas, os **dois lados** precisam permitir.
@@ Lógica de avaliação|https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html
@@ SCPs|https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html
@@ Permissions boundaries|https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html
## Modelos
| Modelo | Decide por | Quando usar |
| RBAC | Função da pessoa | Poucos papéis estáveis |
| TBAC | Etiqueta do recurso (LF-Tags) | Muitas tabelas |
| ABAC | Atributos de pessoa e recurso | Muitas equipes, crescimento constante |
@@ LF-Tags|https://docs.aws.amazon.com/lake-formation/latest/dg/tag-based-access-control.html
@@ ABAC|https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction_attribute-based-access-control.html
## Lake Formation
- Permissões de banco, tabela, **coluna, linha e célula** (data filters).
- **LF-Tags** para escalar.
- Compartilhamento entre contas.
- Vale para Athena, Glue, EMR, Redshift Spectrum e outros integrados.
Passos: registrar o local do S3, remover IAMAllowedPrincipals e conceder permissões. O **modo híbrido** permite adotar aos poucos, mantendo o IAM para quem ainda não migrou.
LF-Tags e tags do IAM são coisas diferentes e não se substituem.
@@ Filtros de dados|https://docs.aws.amazon.com/lake-formation/latest/dg/data-filtering.html
@@ IAMAllowedPrincipals|https://docs.aws.amazon.com/lake-formation/latest/dg/upgrade-glue-lake-formation.html
@@ Entre contas|https://docs.aws.amazon.com/lake-formation/latest/dg/cross-account-permissions.html
@@ Modo híbrido|https://docs.aws.amazon.com/lake-formation/latest/dg/hybrid-access-mode.html
## Redshift
    CREATE ROLE analista;
    GRANT USAGE ON SCHEMA vendas TO ROLE analista;
    GRANT SELECT ON ALL TABLES IN SCHEMA vendas TO ROLE analista;
- Sem **USAGE** no schema, o SELECT na tabela não basta.
- **Row-level security** filtra linhas por política.
- GRANT de colunas específicas limita colunas.
- **Dynamic data masking** mascara conforme a role.
@@ Roles|https://docs.aws.amazon.com/redshift/latest/dg/t_Roles.html
@@ Segurança por linha|https://docs.aws.amazon.com/redshift/latest/dg/t_rls.html
@@ Mascaramento|https://docs.aws.amazon.com/redshift/latest/dg/t_ddm.html
## Segredos
| | Secrets Manager | Parameter Store |
| Rotação automática | Sim, nativa | Não nativa |
| Custo | Por segredo | Camada padrão sem custo adicional (até 4 KB por valor) |
| Uso típico | Senhas de banco | Configurações e segredos simples (SecureString) |
@@ Parameter Store|https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html
@@ Camadas de parâmetros|https://docs.aws.amazon.com/systems-manager/latest/userguide/parameter-store-advanced-parameters.html
## Política de menor privilégio
Evite asterisco em Action e Resource. Indique o prefixo do bucket. Note que **s3:ListBucket** vale para o bucket e **s3:GetObject** vale para os objetos, com ARN terminado em barra e asterisco.
O **IAM Access Analyzer** aponta acesso externo e acesso sem uso, e gera política a partir da atividade no CloudTrail.
> Pediu coluna, linha ou célula em data lake? Lake Formation. Pediu rotação? Secrets Manager.
@@ Boas práticas do IAM|https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
@@ Access Analyzer|https://docs.aws.amazon.com/IAM/latest/UserGuide/what-is-access-analyzer.html`,
  links: [['Lake Formation', 'https://docs.aws.amazon.com/lake-formation/latest/dg/what-is-lake-formation.html'], ['Lógica de avaliação de políticas', 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html']],
  cartoes: [
    ['Serviço para permissão por coluna e linha no data lake?', 'AWS Lake Formation.'],
    ['O que são LF-Tags?', 'Etiquetas do Lake Formation usadas para conceder acesso em escala.'],
    ['Além do SELECT, o que falta para ler tabela no Redshift?', 'USAGE no schema.'],
    ['SCP concede permissão?', 'Não. Só define o limite máximo.'],
    ['Secrets Manager ou Parameter Store para rotação nativa?', 'Secrets Manager.'],
    ['ARN certo para s3:ListBucket?', 'O do bucket. O s3:GetObject usa o dos objetos, com /*.'],
    ['O que é ABAC?', 'Autorização que compara atributos, como tags da pessoa e do recurso.']
  ],
  quiz: [
    ['Analistas podem consultar uma tabela no Athena, mas não a coluna salario. Qual é a solução com menor esforço?', ['Conceder acesso às demais colunas no Lake Formation'], ['Criar cópias da tabela sem a coluna para cada equipe', 'Bloquear o prefixo do S3 com bucket policy', 'Cifrar o arquivo com outra chave'], 'O Lake Formation aplica permissão por coluna, sem duplicar dados.'],
    ['Uma usuária recebeu GRANT SELECT em uma tabela do Redshift e ainda vê "permission denied for schema". O que falta?', ['GRANT USAGE no schema'], ['VACUUM na tabela', 'Uma nova distribution key', 'Acesso ao console do S3'], 'É preciso USAGE no schema para acessar os objetos dentro dele.'],
    ['Uma empresa cria dezenas de tabelas por semana e não quer conceder acesso uma a uma. O que usar?', ['LF-Tags no Lake Formation'], ['Um usuário IAM por tabela', 'Uma chave KMS por coluna', 'Network ACLs por equipe'], 'Com LF-Tags, a permissão acompanha a etiqueta e vale para tabelas novas.']
  ]
});

M({
  id: '4.3', dom: 4, titulo: 'Garantir criptografia e mascaramento', conferido: '2026-12-25', horas: 4,
  hab: ['Mascarar e anonimizar', 'Chaves do KMS', 'Criptografia entre contas', 'Criptografia em trânsito'],
  aula: `## Cofre dentro do cofre
O KMS não cifra diretamente seus arquivos grandes. Ele gera uma **chave de dados**, que cifra o arquivo, e depois cifra essa chave com a chave principal. O nome disso é **envelope encryption**.
## Três formas no S3
**SSE-S3** é automática e a AWS cuida de tudo. **SSE-KMS** permite controlar quem usa a chave e registra o uso no CloudTrail. **SSE-C** usa uma chave que você envia em cada pedido, e hoje vem desativada em buckets novos.
Se o enunciado fala em **auditar o uso da chave** ou **controlar a chave**, a resposta é SSE-KMS.
## O parceiro que não consegue abrir
Você liberou o bucket para outra conta e ela recebe Access Denied. O arquivo está cifrado com SSE-KMS. São **três portas**: a política do bucket, a **política da chave** e o IAM do outro lado. A chave padrão **aws/s3** não pode ser compartilhada, porque sua política não pode ser editada. É preciso uma chave gerenciada por você.
## Mascarar não é cifrar
Cifrar é reversível com a chave. Mascarar mostra uma versão parcial, como ***-1234. Anonimizar corta de vez a ligação com a pessoa.`,
  ex: { p: 'Uma equipe precisa contar clientes únicos e cruzar tabelas sem ver o CPF. O que fazer com a coluna?', r: 'Substituir o CPF por um token ou por um hash com chave secreta (por exemplo, HMAC). O mesmo CPF gera o mesmo valor, então contagem e join funcionam. Hash simples é fraco aqui, porque dá para testar todos os CPFs possíveis. Isso é pseudonimização, não anonimização completa.' },
  apostila: `## KMS
| Tipo de chave | Controle |
| AWS owned | A AWS usa internamente, você não vê |
| AWS managed (aws/s3) | Visível, política não editável |
| Customer managed | Você controla política, rotação e exclusão |
- **Envelope encryption**: a chave KMS protege a chave de dados.
- **Rotação automática** nas chaves simétricas gerenciadas por você: anual por padrão, com prazo ajustável e opção sob demanda. Dados antigos continuam legíveis.
- Exclusão tem espera de **7 a 30 dias**.
- Chaves são **regionais**. Para outra região, há chaves multirregião.
- Todo uso aparece no CloudTrail.
@@ Rotação de chaves|https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html
@@ Exclusão de chaves|https://docs.aws.amazon.com/kms/latest/developerguide/deleting-keys.html
@@ Chaves multirregião|https://docs.aws.amazon.com/kms/latest/developerguide/multi-region-keys-overview.html
## Criptografia no S3
| Opção | Quem cuida da chave | Destaque |
| SSE-S3 | S3 | Padrão automático |
| SSE-KMS | KMS | Controle e auditoria |
| DSSE-KMS | KMS | Duas camadas |
| SSE-C | Você envia | A AWS não guarda a chave. Desativado por padrão em buckets novos desde abril de 2026 |
| Client-side | Você | Cifra antes de enviar |
**S3 Bucket Keys** reduzem chamadas ao KMS e o custo.
@@ Criptografia padrão|https://docs.aws.amazon.com/AmazonS3/latest/userguide/default-bucket-encryption.html
@@ DSSE-KMS|https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingDSSEncryption.html
@@ SSE-C|https://docs.aws.amazon.com/AmazonS3/latest/userguide/ServerSideEncryptionCustomerKeys.html
@@ Bucket Keys|https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucket-key.html
## Entre contas
- Bucket policy permite a outra conta.
- Key policy da chave gerenciada por você permite a outra conta.
- IAM da outra conta permite bucket e chave.
@@ Chave KMS entre contas|https://docs.aws.amazon.com/kms/latest/developerguide/key-policy-modifying-external-accounts.html
## Em trânsito
- Use **TLS**. Para obrigar no S3, negue quando **aws:SecureTransport** for false.
- No Redshift, ative **require_ssl**.
- No EMR, uma **security configuration** cobre repouso e trânsito.
- No Glue, a security configuration cobre o **repouso**: dados no S3, logs e bookmarks.
- No Redshift, **enhanced VPC routing** força COPY e UNLOAD a passar pela sua VPC.
@@ TLS no S3|https://docs.aws.amazon.com/AmazonS3/latest/userguide/security-best-practices.html
@@ SSL no Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/connecting-ssl-support.html
@@ EMR|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-data-encryption-options.html
@@ Glue|https://docs.aws.amazon.com/glue/latest/dg/encryption-security-configuration.html
@@ Enhanced VPC routing|https://docs.aws.amazon.com/redshift/latest/mgmt/enhanced-vpc-routing.html
## Outros serviços
- **Redshift**: cifrado em repouso por padrão. Um cluster antigo sem criptografia pode ser modificado para usar KMS.
- **RDS**: definida na criação. Para cifrar um banco existente, copie o snapshot com criptografia e restaure.
- **DynamoDB**: sempre cifrado em repouso.
- **EBS e Kinesis**: integrados ao KMS.
@@ Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/working-with-db-encryption.html
@@ RDS|https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Overview.Encryption.html
@@ DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/EncryptionAtRest.html
## Mascarar
| Técnica | Reversível? | Uso |
| Mascaramento | Não na exibição | Mostrar parte do valor |
| Tokenização | Sim, com o cofre | Pagamentos |
| Hash com chave | Não | Joins sem expor o valor |
| Anonimização | Não | Publicar dados |
Ferramentas: **dynamic data masking** no Redshift, transformações de PII no **DataBrew** e **Detect PII** no Glue Studio.
> Dynamic data masking não altera o dado gravado. Ele muda o que cada role vê.
@@ Redshift|https://docs.aws.amazon.com/redshift/latest/dg/t_ddm.html
@@ DataBrew|https://docs.aws.amazon.com/databrew/latest/dg/personal-information-protection.html
@@ Detect PII no Glue|https://docs.aws.amazon.com/glue/latest/dg/detect-PII.html`,
  links: [['Conceitos do KMS', 'https://docs.aws.amazon.com/kms/latest/developerguide/overview.html'], ['Criptografia no S3', 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingEncryption.html']],
  cartoes: [
    ['Opção do S3 com controle e auditoria do uso da chave?', 'SSE-KMS.'],
    ['Por que aws/s3 não serve para acesso entre contas?', 'Porque a política dessa chave não pode ser editada.'],
    ['Como obrigar TLS no S3?', 'Bucket policy que nega quando aws:SecureTransport é false.'],
    ['O que é envelope encryption?', 'Cifrar os dados com uma chave de dados, que é cifrada por uma chave KMS.'],
    ['Como reduzir o custo de chamadas do S3 ao KMS?', 'Ativando S3 Bucket Keys.'],
    ['Como cifrar um RDS já existente?', 'Copiar um snapshot com criptografia e restaurar.'],
    ['Dynamic data masking altera o dado gravado?', 'Não. Muda só o que cada role vê.']
  ],
  quiz: [
    ['A conta B tem acesso ao bucket da conta A, mas recebe Access Denied em objetos SSE-KMS com chave gerenciada pelo cliente. O que falta?', ['Permitir a conta B na key policy e o uso da chave no IAM dela'], ['Ativar versionamento no bucket', 'Trocar a região da conta B', 'Compartilhar com a conta B a chave aws/s3 gerenciada pela AWS'], 'Para ler objetos SSE-KMS é preciso também kms:Decrypt, permitido dos dois lados.'],
    ['Uma empresa precisa rejeitar qualquer acesso sem HTTPS a um bucket. O que configurar?', ['Bucket policy com Deny quando aws:SecureTransport for false'], ['SSE-KMS como padrão, com chave gerenciada pelo cliente e rotação', 'Replicação entre regiões', 'S3 Object Lock'], 'SSE protege em repouso. A condição SecureTransport trata do trânsito.'],
    ['No Redshift, o suporte deve ver só os 4 últimos dígitos do cartão, e o financeiro o número inteiro, sem duplicar dados. O que usar?', ['Dynamic data masking por role'], ['Duas tabelas atualizadas por ETL', 'Criptografia do cluster com KMS', 'Distribuição ALL'], 'A política de mascaramento muda a exibição conforme a role e mantém um só dado.']
  ]
});

M({
  id: '4.4', dom: 4, titulo: 'Preparar logs para auditoria', conferido: '2026-12-25', horas: 3,
  hab: ['CloudTrail para chamadas de API', 'CloudWatch Logs para aplicações', 'CloudTrail Lake', 'Analisar logs', 'EMR para grandes volumes de log'],
  aula: `## A auditora chegou
Ela pergunta: "Quem leu o arquivo de salários em março?" A equipe abre o CloudTrail e encontra a criação do bucket, mas não a leitura do arquivo.
Isso acontece porque o CloudTrail registra por padrão os **eventos de gerenciamento**, como criar ou apagar um bucket. Ler um objeto é um **evento de dados**. Ele precisa ser ativado antes, e é cobrado. O que não foi registrado em março não pode ser recuperado agora.
## Prova que se sustenta
Um log só vale se ninguém pôde alterá-lo. A receita tem quatro ingredientes:
- uma **trilha da organização**, que cobre todas as contas;
- um bucket em uma **conta separada**, só de logs;
- **validação de integridade** dos arquivos;
- **Object Lock** para impedir exclusão.
## Encontrando a resposta
Com logs no S3, use **Athena** e SQL. Para consultar eventos sem montar tabelas, existe o **CloudTrail Lake**, hoje só para quem já era cliente. Para log de aplicação no CloudWatch, use **Logs Insights**.`,
  ex: { p: 'É preciso guardar logs de aplicação por 7 anos com baixo custo, mas pesquisar os últimos 30 dias com rapidez. Como desenhar?', r: 'Manter 30 dias no CloudWatch Logs, com retenção definida, e pesquisar com Logs Insights. Enviar uma cópia ao S3 pelo Firehose, com subscription filter, e usar lifecycle para Glacier Deep Archive. Object Lock se a regra exigir que não sejam alterados.' },
  apostila: `## Eventos do CloudTrail
| Tipo | Exemplo | Padrão |
| Gerenciamento | CreateBucket, DeleteTable | Registrado |
| Dados | GetObject no S3, Invoke na Lambda | Precisa ativar |
| Insights | Volume anormal de chamadas | Precisa ativar |
O **histórico de eventos** mostra 90 dias de eventos de gerenciamento, sem custo. Para guardar mais, crie uma **trilha** com destino no S3.
@@ Eventos de dados|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/logging-data-events-with-cloudtrail.html
@@ Histórico de eventos|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/view-cloudtrail-events.html
## Garantias
- **Log file validation** detecta alteração ou exclusão.
- Trilha **multirregião** e da **organização** evita pontos cegos.
- KMS cifra, Object Lock protege.
@@ Validação de integridade|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html
@@ Trilha da organização|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/creating-trail-organization.html
## CloudTrail Lake
Armazenamento de eventos consultável por **SQL**, com retenção longa e dados de várias contas e regiões. Dispensa criar tabelas no Athena.
**Não aceita novos clientes desde 31/05/2026.** A AWS indica o CloudWatch no lugar. O serviço continua na lista da prova, então saiba para que serve.
@@ CloudTrail Lake|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-lake.html
@@ Mudança de disponibilidade|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-lake-service-availability-change.html
## Fontes de log
| Log | Mostra |
| CloudTrail | Chamadas de API |
| CloudWatch Logs | Saída de Lambda, Glue e aplicações |
| S3 server access logs | Pedidos detalhados ao bucket, sem garantia de entrega completa |
| VPC Flow Logs | Tráfego de rede, sem conteúdo |
| Redshift audit logs | Conexões, usuários e consultas |
@@ Access logs do S3|https://docs.aws.amazon.com/AmazonS3/latest/userguide/ServerLogs.html
@@ VPC Flow Logs|https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs.html
## Ferramenta de análise
| Situação | Ferramenta |
| Logs no S3 com SQL eventual | Athena |
| Logs no CloudWatch | Logs Insights |
| Busca e painéis quase em tempo real | OpenSearch Service |
| Volume muito grande, processamento próprio | EMR |
| Eventos do CloudTrail centralizados | CloudTrail Lake (clientes atuais) ou CloudWatch |
No Athena, particione os logs do CloudTrail por conta, região e data. A **partition projection** ajuda muito.
@@ CloudTrail no Athena|https://docs.aws.amazon.com/athena/latest/ug/cloudtrail-logs.html
## Cuidados
- Não grave senhas nem dados pessoais em logs. O CloudWatch Logs tem **data protection policies** para mascarar.
- Restrinja quem lê os logs.
> "Quem fez" é CloudTrail. "O que a aplicação escreveu" é CloudWatch Logs. "Quem leu o objeto" são data events do CloudTrail.
@@ Mascarar logs|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/mask-sensitive-log-data.html`,
  links: [['Eventos do CloudTrail', 'https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-concepts.html'], ['Consultar CloudTrail com Athena', 'https://docs.aws.amazon.com/athena/latest/ug/cloudtrail-logs.html']],
  cartoes: [
    ['O CloudTrail registra GetObject por padrão?', 'Não. É um evento de dados e precisa ser ativado.'],
    ['Quantos dias mostra o histórico de eventos do CloudTrail?', '90 dias de eventos de gerenciamento.'],
    ['Como provar que um log do CloudTrail não foi alterado?', 'Com log file validation.'],
    ['Como consultar eventos do CloudTrail por SQL sem montar tabelas?', 'CloudTrail Lake.'],
    ['Qual log mostra tráfego de rede?', 'VPC Flow Logs.']
  ],
  quiz: [
    ['Uma auditoria exige saber quem leu cada objeto de um bucket daqui em diante. O que ativar?', ['Eventos de dados do S3 no CloudTrail'], ['Métricas de armazenamento do S3', 'Versionamento do bucket', 'AWS Trusted Advisor'], 'GetObject é um evento de dados, não registrado por padrão.'],
    ['Como garantir que os logs do CloudTrail no S3 não sejam alterados sem que se perceba?', ['Ativar log file validation'], ['Ativar Transfer Acceleration', 'Usar a classe One Zone-IA', 'Reduzir a retenção para 1 dia'], 'A validação usa arquivos de resumo assinados que revelam alterações e exclusões.'],
    ['Uma equipe precisa pesquisar textos em logs quase em tempo real, com painéis. O que é mais indicado?', ['Amazon OpenSearch Service'], ['Amazon Neptune', 'AWS Backup', 'Amazon AppFlow'], 'O OpenSearch indexa texto e oferece painéis para análise de logs.']
  ]
});

M({
  id: '4.5', dom: 4, titulo: 'Entender privacidade e governança de dados', conferido: '2026-12-25', horas: 4,
  hab: ['Compartilhamento com Redshift data sharing', 'Identificar PII com Macie', 'Impedir cópias em regiões não permitidas', 'Mudanças de configuração com AWS Config', 'Soberania de dados', 'Projetos do SageMaker Catalog', 'Frameworks de governança e padrões de compartilhamento'],
  aula: `## Você não protege o que não conhece
Uma empresa tem 4 mil buckets. Em algum deles há CPFs. O **Amazon Macie** examina o S3 e aponta onde existem dados pessoais. Com esse mapa, o **Lake Formation** restringe as colunas.
Macie **encontra**, Lake Formation **controla**. A prova gosta de misturar os dois.
## O dado que não pode viajar
Uma lei exige que os dados fiquem no Brasil. Não basta combinar com a equipe. Uma **SCP** no AWS Organizations pode negar ações fora de **sa-east-1**. Ninguém nas contas-membro consegue criar uma réplica fora, nem por engano. A conta de gerenciamento não é afetada, por isso não guarde dados nela. O **AWS Config** complementa: mostra o que mudou e aponta recursos fora da regra.
SCP **impede**. Config **detecta**.
## Compartilhar sem copiar
A área de finanças quer os dados de vendas. Copiar gera duas versões da verdade. Com **Redshift data sharing**, finanças lê os dados vivos do outro warehouse, sem cópia e com sua própria computação.
Em uma empresa grande, isso evolui para **data mesh**: cada área cuida dos seus dados como um produto, publica no catálogo, e as outras assinam.`,
  ex: { p: 'Um cliente pede a exclusão dos seus dados pessoais. Em quais lugares você precisa procurar?', r: 'Data lake (incluindo versões antigas e snapshots do Iceberg), Redshift, bancos operacionais, streams dentro da retenção, réplicas, backups e exportações para terceiros. Catálogo e linhagem mostram o caminho. Registre a exclusão para comprovar.' },
  apostila: `## Descobrir PII
| Serviço | Atua em |
| Amazon Macie | Objetos no S3 |
| Glue (Detect PII) | Dados dentro do ETL |
| Amazon Comprehend | Texto livre |
O Macie envia achados ao EventBridge, que pode acionar uma Lambda de correção.
@@ Macie|https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html
@@ Macie e EventBridge|https://docs.aws.amazon.com/macie/latest/user/findings-publish-event-schemas.html
@@ Comprehend|https://docs.aws.amazon.com/comprehend/latest/dg/what-is.html
## Compartilhar
| Forma | Característica |
| Redshift data sharing | Dados vivos entre warehouses, contas e regiões, sem cópia |
| Lake Formation entre contas | Tabelas do catálogo, por permissão ou LF-Tag |
| SageMaker Catalog | Publicar e assinar, com aprovação |
| AWS Data Exchange | Oferecer ou assinar dados de terceiros. Fecha para novos assinantes em 15/01/2027 e será encerrado em 28/02/2028 |
No data sharing, o **produtor** cria o datashare e o **consumidor** cria um banco a partir dele. A computação de cada lado é separada.
@@ Data sharing|https://docs.aws.amazon.com/redshift/latest/dg/datashare-overview.html
@@ Lake Formation entre contas|https://docs.aws.amazon.com/lake-formation/latest/dg/cross-account-permissions.html
@@ Data Exchange|https://docs.aws.amazon.com/data-exchange/latest/userguide/what-is.html
## Residência e soberania
- **SCP** com a condição **aws:RequestedRegion** nega regiões não permitidas.
- Regras valem também para **backups, snapshots e replicação**.
- **AWS Control Tower** traz controles prontos de região.
@@ Condições globais|https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html
@@ Controle de região|https://docs.aws.amazon.com/controltower/latest/controlreference/primary-region-deny-policy.html
## AWS Config
- Guarda o **histórico de configuração** dos recursos.
- **Regras** avaliam conformidade, como "buckets devem ser cifrados".
- A **remediação** pode ser automática, via Systems Manager.
| Ferramenta | Papel |
| SCP | Impede |
| Config | Detecta e registra |
| CloudTrail | Mostra quem fez |
@@ Regras|https://docs.aws.amazon.com/config/latest/developerguide/evaluate-config.html
@@ Remediação|https://docs.aws.amazon.com/config/latest/developerguide/remediation.html
## Governança
- **Dono do dado** decide. **Responsável (steward)** cuida da qualidade e das definições.
- Pilares: catálogo, qualidade, segurança, linhagem e ciclo de vida.
| Padrão | Ideia |
| Centralizado | Uma equipe controla tudo |
| Federado | Áreas decidem dentro de regras comuns |
| Data mesh | Domínios oferecem dados como produto |
## SageMaker Catalog
**Projetos** reúnem pessoas, dados e ferramentas. Um projeto publica um ativo e outro **assina**. Com a aprovação, o acesso é concedido de forma automática nos serviços suportados.
> Dado vivo entre Redshifts, sem cópia: data sharing. Achar CPF no S3: Macie. Histórico de configuração: Config.
@@ Catálogo de negócio|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/working-with-business-catalog.html`,
  links: [['Redshift data sharing', 'https://docs.aws.amazon.com/redshift/latest/dg/datashare-overview.html'], ['O que é o Amazon Macie', 'https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html']],
  cartoes: [
    ['Serviço que encontra dados pessoais no S3?', 'Amazon Macie.'],
    ['Como compartilhar dados vivos entre warehouses Redshift?', 'Com data sharing, sem cópia.'],
    ['Como impedir uso de regiões não permitidas?', 'Com SCP e a condição aws:RequestedRegion.'],
    ['Serviço com histórico de configuração dos recursos?', 'AWS Config.'],
    ['SCP e Config: qual impede e qual detecta?', 'SCP impede. Config detecta.'],
    ['O que é data mesh?', 'Modelo em que cada área oferece seus dados como produto, sob regras comuns.']
  ],
  quiz: [
    ['Uma empresa precisa descobrir quais buckets contêm números de cartão e CPFs, com o MENOR esforço. O que usar?', ['Amazon Macie'], ['AWS Config', 'Consultas manuais no Athena', 'AWS Shield'], 'O Macie faz a descoberta automatizada de dados sensíveis no S3.'],
    ['Como impedir que qualquer conta da organização replique dados para fora de sa-east-1?', ['SCP que nega ações fora da região permitida'], ['Alarme do CloudWatch para cada região não permitida', 'Regra do AWS Config sem remediação', 'Tag "região" nos buckets'], 'A SCP bloqueia a ação. Config e alarmes só avisam depois.'],
    ['Um warehouse de finanças precisa dos dados atuais de outro cluster Redshift RA3, sem ETL e sem cópia. O que usar?', ['Redshift data sharing'], ['UNLOAD e COPY a cada hora', 'Snapshot restaurado diariamente', 'AWS DMS com CDC'], 'O data sharing dá acesso de leitura aos dados vivos do produtor.']
  ]
});
