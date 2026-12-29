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
    ['Conexão com banco dá timeout: senha ou rede?', 'Normalmente rede: security group, rota ou sub-rede.'],
    ['Como bloquear um IP específico na VPC?', 'Com network ACL. Security group não tem regra de negação.'],
    ['ACCEPT na ida e REJECT na volta no Flow Logs indica o quê?', 'Network ACL sem as portas efêmeras liberadas.'],
    ['Como cortar o custo do NAT com tráfego do S3?', 'Com um gateway endpoint, que não tem custo.'],
    ['Rotação de senha sem interrupção: qual estratégia?', 'Alternating users, com dois usuários.'],
    ['A Lambda de rotação falha em setSecret. O que verificar?', 'Se ela alcança o banco: VPC e security group.'],
    ['Para que serve o sts:ExternalId?', 'Evitar que um terceiro use a sua role em nome de outro cliente (confused deputy).'],
    ['Permissions boundary concede permissão?', 'Não. Só limita. Vale a interseção com a política da role.'],
    ['Como acessar uma instância privada sem porta 22 nem bastion?', 'Com o Session Manager, do Systems Manager.'],
    ['No Unified Studio, o acesso aos dados pertence a quem?', 'Ao projeto. Quem sai dele perde o acesso.']
  ],
  quiz: [
    ['Senhas do RDS usadas por jobs do Glue precisam ser trocadas a cada 30 dias, sem intervenção. O que usar?', ['AWS Secrets Manager com rotação automática'], ['Variáveis do job atualizadas manualmente', 'Arquivo cifrado no S3', 'Tags no banco de dados'], 'O Secrets Manager troca a senha no banco e no segredo, e o job sempre busca a atual.'],
    ['Um job do Glue recebe timeout ao conectar em um RDS privado. As credenciais estão corretas. O que verificar primeiro?', ['As regras do security group e a sub-rede da conexão'], ['A sort key da tabela', 'A classe de armazenamento do S3', 'A política de senha do IAM e a validade da access key'], 'Timeout indica que o tráfego não chega ao banco.'],
    ['Um bucket só pode ser acessado por um VPC endpoint específico. Como impor isso?', ['Bucket policy com condição aws:SourceVpce'], ['Lifecycle com filtro por tag', 'Security group do endpoint anexado ao bucket', 'Versionamento com MFA Delete'], 'A condição nega o acesso que não venha do endpoint. Buckets não têm security group.'],
    ['Uma consultoria externa vai ler arquivos em um bucket da empresa a partir da própria conta da AWS. Essa consultoria atende muitos clientes com a mesma conta. Como dar o acesso com segurança e evitar que um cliente dela alcance os dados da empresa?', ['Uma role com trust para a conta da consultoria e um external ID'], ['Um usuário IAM com access key enviada à consultoria por e-mail', 'Uma role com trust para qualquer conta e permissão só de leitura', 'Uma bucket policy pública limitada ao horário comercial'], 'A role entrega credenciais temporárias, e o external ID, diferente para cada cliente, evita que a consultoria seja induzida a usar o acesso errado (confused deputy). Uma access key não expira sozinha e pode vazar. Um trust aberto permite que qualquer conta tente assumir a role. Uma política pública expõe os dados a todos.'],
    ['Um servidor no data center da empresa envia arquivos ao S3 com a access key de um usuário IAM. A auditoria exige o fim das chaves de longa duração. A empresa já emite certificados X.509 para os seus servidores. O que usar?', ['IAM Roles Anywhere com a autoridade certificadora da empresa'], ['A mesma access key, guardada em um arquivo com senha', 'Um instance profile do EC2 associado ao servidor local', 'A access key do usuário root, trocada todos os meses'], 'O IAM Roles Anywhere troca o certificado X.509 por credenciais temporárias de uma role, para cargas fora da AWS. Guardar a chave com senha mantém a chave de longa duração. O instance profile só existe para instâncias do EC2. Chaves do usuário root dão acesso total à conta e não devem ser usadas.'],
    ['Uma empresa tem 800 funcionários em um diretório corporativo e 25 contas na AWS. As pessoas devem entrar com o login corporativo e perder o acesso quando forem desligadas do diretório. Qual solução exige o MENOR esforço?', ['IAM Identity Center conectado ao diretório da empresa'], ['Um usuário IAM para cada pessoa em cada uma das contas', 'Um usuário IAM por equipe, com a senha compartilhada', 'Um grupo de usuários do Amazon Cognito em cada conta'], 'O IAM Identity Center usa o provedor de identidade existente e distribui o acesso às contas em um só lugar. Usuários IAM em 25 contas seriam milhares de cadastros para criar e remover à mão. Senhas compartilhadas impedem saber quem fez o quê. O Cognito é voltado a usuários de aplicativos, não ao acesso de funcionários às contas.'],
    ['Analistas acessam o Redshift por uma ferramenta SQL com um usuário de banco e senha fixos, iguais para todos. A empresa quer que cada um use sua identidade do IAM e que nenhuma senha de banco seja guardada. O que adotar?', ['Autenticação IAM, com credenciais temporárias do banco'], ['Uma senha mais longa, guardada na ferramenta de cada um', 'Um usuário de banco por analista, com senha sem expiração', 'Um security group que aceite só os IPs dos analistas'], 'Com a autenticação IAM, o driver obtém credenciais temporárias do Redshift para cada identidade, sem senha guardada. Uma senha longa continua fixa e compartilhada. Um usuário por analista identifica cada pessoa, mas mantém senhas para guardar. O security group limita de onde se conecta, sem dizer quem se conecta.'],
    ['Funções Lambda em sub-redes privadas, sem NAT gateway nem acesso à internet, precisam ler segredos do AWS Secrets Manager. As chamadas expiram. Quais DUAS configurações resolvem?', ['Criar um interface VPC endpoint para o Secrets Manager, com DNS privado', 'Liberar a porta 443 no security group do endpoint para as funções'], ['Criar um gateway VPC endpoint para o Secrets Manager', 'Associar um Elastic IP a cada função Lambda', 'Liberar a porta 5432 no security group das funções'], 'O interface endpoint cria interfaces de rede na VPC para chegar ao serviço por HTTPS, e o security group dele precisa aceitar a porta 443. Gateway endpoints existem só para S3 e DynamoDB. Uma função Lambda não aceita Elastic IP. A porta 5432 é do PostgreSQL, não das APIs da AWS.'],
    ['Um job na conta B precisa assumir uma role da conta A para ler um bucket. A chamada AssumeRole retorna AccessDenied. A role já tem permissão de leitura no bucket. Quais DUAS permissões devem ser verificadas?', ['A trust policy da role na conta A, que deve permitir a role da conta B', 'A política da role da conta B, que deve permitir sts:AssumeRole'], ['A bucket policy da conta A, que deve permitir acesso público', 'A política de senha da conta B, que deve exigir MFA', 'A política de Lifecycle do bucket, que deve incluir a conta B'], 'Entre contas, os dois lados precisam permitir: a role de destino confia em quem chama, e quem chama tem sts:AssumeRole. O erro acontece antes de qualquer acesso ao bucket, então a bucket policy ainda não entra em jogo, e torná-la pública seria inseguro. A política de senha vale para usuários do console. O Lifecycle trata de classes e expiração.'],
    ['Aplicações na AWS produzem e consomem tópicos de um cluster do Amazon MSK. A equipe quer autenticar as aplicações com as roles que elas já têm e definir, nas mesmas políticas, quais tópicos cada uma pode usar. Qual opção atende?', ['Controle de acesso do IAM para o Amazon MSK'], ['Usuários SASL/SCRAM guardados no Secrets Manager', 'Certificados TLS de cliente com ACLs do Kafka', 'Acesso sem autenticação, restrito por sub-rede'], 'O controle de acesso do IAM cuida da autenticação e da autorização do MSK com roles e políticas. O SASL/SCRAM usa nomes e senhas, e a autorização fica nas ACLs do Kafka. Certificados de cliente também dependem de ACLs e exigem emissão e renovação. Sem autenticação, qualquer aplicação da sub-rede teria acesso.']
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
    ['O que é ABAC?', 'Autorização que compara atributos, como tags da pessoa e do recurso.'],
    ['Por que o ARN do segredo termina com asterisco na política?', 'O Secrets Manager acrescenta seis caracteres aleatórios ao nome.'],
    ['Quanto tempo vale um token de autenticação do IAM no RDS?', '15 minutos, só para abrir a conexão.'],
    ['Como dar SELECT em tabelas atuais e futuras no Redshift?', 'GRANT SELECT FOR TABLES IN SCHEMA.'],
    ['Duas políticas de mascaramento valem para a mesma pessoa. Qual se aplica?', 'A de maior prioridade.'],
    ['Qual é a ordem certa ao adotar o Lake Formation?', 'Conceder as permissões primeiro e só depois retirar IAMAllowedPrincipals.'],
    ['LF-Tag e tag da AWS são a mesma coisa?', 'Não. A LF-Tag vale só no Lake Formation, para bancos, tabelas e colunas.'],
    ['Como descobrir as permissões que uma role usa de fato?', 'Com last accessed e a geração de políticas do Access Analyzer.'],
    ['Que permissão do IAM a pessoa precisa para ler dados pelo Lake Formation?', 'lakeformation:GetDataAccess.']
  ],
  quiz: [
    ['Analistas podem consultar uma tabela no Athena, mas não a coluna salario. Qual é a solução com menor esforço?', ['Conceder acesso às demais colunas no Lake Formation'], ['Criar cópias da tabela sem a coluna para cada equipe', 'Bloquear o prefixo do S3 com bucket policy', 'Cifrar o arquivo com outra chave'], 'O Lake Formation aplica permissão por coluna, sem duplicar dados.'],
    ['Uma usuária recebeu GRANT SELECT em uma tabela do Redshift e ainda vê "permission denied for schema". O que falta?', ['GRANT USAGE no schema'], ['VACUUM na tabela', 'Uma nova distribution key', 'Acesso ao console do S3'], 'É preciso USAGE no schema para acessar os objetos dentro dele.'],
    ['Uma empresa cria dezenas de tabelas por semana e não quer conceder acesso uma a uma. O que usar?', ['LF-Tags no Lake Formation'], ['Um usuário IAM por tabela', 'Uma chave KMS por coluna', 'Network ACLs por equipe'], 'Com LF-Tags, a permissão acompanha a etiqueta e vale para tabelas novas.'],
    ['Um data lake gerido pelo Lake Formation tem uma tabela de vendas de todo o país. Os analistas do Sul devem ver só as linhas da sua região e não podem ver a coluna de margem. Como atender sem duplicar dados?', ['Criar um data filter com filtro de linhas e colunas e concedê-lo ao grupo'], ['Criar uma cópia da tabela só com as linhas do Sul e sem a margem', 'Bloquear na bucket policy os arquivos Parquet que contêm a margem', 'Conceder SELECT na tabela inteira e pedir que usem um filtro'], 'O data filter do Lake Formation combina condição de linha com lista de colunas e vale nos serviços integrados, como o Athena. A cópia duplica dados e precisa ser atualizada. A bucket policy trabalha com objetos inteiros e não separa colunas dentro de um arquivo. Confiar no filtro de cada pessoa não é controle de acesso.'],
    ['Uma empresa cria novos projetos toda semana. Cada pessoa só pode acessar recursos do próprio projeto, e a equipe de segurança não quer editar políticas IAM a cada projeto novo. Qual abordagem usar?', ['Políticas que comparam a tag de projeto da pessoa com a do recurso'], ['Uma política gerenciada nova para cada projeto criado na semana', 'Uma política com acesso a tudo e auditoria mensal pelo CloudTrail', 'Uma lista de ARNs atualizada à mão em uma única política central'], 'No controle por atributos (ABAC), uma só política libera o acesso quando a tag da identidade é igual à do recurso, então projetos novos só precisam das tags. Uma política por projeto e uma lista de ARNs exigem edição constante. Acesso total com auditoria posterior fere o menor privilégio.'],
    ['Engenheiros de dados precisam criar as próprias roles para jobs do Glue. A segurança quer dar essa autonomia, mas impedir que alguém crie uma role com mais poder que o permitido à equipe. O que usar?', ['Exigir um permissions boundary em toda role criada por eles'], ['Dar a eles AdministratorAccess e revisar as roles por mês', 'Pedir que usem nomes padronizados nas roles que criarem', 'Anexar uma bucket policy restritiva a cada bucket da conta'], 'O permissions boundary define o máximo que a role pode ter, mesmo que alguém anexe uma política mais ampla. A permissão de criar roles pode exigir esse boundary por condição. AdministratorAccess dá poder total até a próxima revisão. Nomes padronizados organizam, sem limitar. A bucket policy protege só o S3.'],
    ['Um job do Glue roda há seis meses com uma role que permite s3:* e glue:*. A equipe quer reduzir as permissões ao que o job realmente usa, com base na atividade registrada. Qual é a forma MAIS prática?', ['Gerar uma política com o IAM Access Analyzer a partir do CloudTrail'], ['Remover todas as permissões e devolvê-las a cada erro em produção', 'Trocar os curingas pela política gerenciada AmazonS3FullAccess', 'Ler o código do job e supor quais chamadas de API são feitas'], 'O Access Analyzer lê a atividade da role no CloudTrail e gera um modelo de política para revisar e completar. Remover tudo derruba o job em produção. AmazonS3FullAccess continua ampla demais. Ler o código ajuda na revisão, mas é lento e deixa passar chamadas feitas por bibliotecas.'],
    ['No Redshift, o grupo de analistas recebeu SELECT em todas as tabelas do schema vendas. Toda semana o usuário etl cria tabelas novas ali, e os analistas não conseguem lê-las até alguém repetir o GRANT. Como resolver de forma permanente?', ['ALTER DEFAULT PRIVILEGES para as tabelas futuras do usuário etl'], ['GRANT USAGE no schema vendas para todo o grupo de analistas', 'Tornar superusuário cada um dos analistas do grupo', 'ALTER TABLE para trocar a DISTKEY das tabelas novas'], 'O ALTER DEFAULT PRIVILEGES define permissões para objetos que o usuário etl ainda vai criar. O USAGE dá acesso ao schema, que os analistas já têm, e não às tabelas. Superusuários leriam tudo, mas também poderiam alterar e apagar. A DISTKEY trata de distribuição de dados.'],
    ['Uma tabela do Redshift guarda contas de todos os gerentes. Cada gerente deve ver só as linhas das suas contas ao consultar a tabela, de qualquer ferramenta, e a regra deve ficar no próprio banco. O que configurar?', ['Uma política de row-level security anexada à tabela'], ['Uma política de mascaramento na coluna do gerente', 'Um filtro no painel do QuickSight de cada gerente', 'Um security group diferente para cada gerente'], 'A row-level security do Redshift filtra as linhas conforme o usuário ou a role, seja qual for a ferramenta. O mascaramento muda o valor mostrado em uma coluna, mas todas as linhas continuam visíveis. Um filtro no painel só vale naquele painel. O security group controla a rede.'],
    ['Um job na conta B precisa ler um segredo do Secrets Manager da conta A. O segredo usa a chave aws/secretsmanager. A role do job já permite secretsmanager:GetSecretValue. Quais DUAS mudanças na conta A são necessárias?', ['Anexar ao segredo uma política de recurso que permita a role da conta B', 'Cifrar o segredo com uma chave gerenciada pelo cliente que a conta B possa usar'], ['Copiar a senha para uma variável de ambiente do job', 'Editar a política da chave aws/secretsmanager para incluir a conta B', 'Desativar a rotação automática do segredo'], 'O acesso entre contas exige permissão no recurso e na identidade, além de uso da chave KMS. A chave gerenciada pela AWS não serve entre contas e sua política não pode ser editada. Copiar a senha para uma variável a expõe e quebra na próxima troca. A rotação não interfere no acesso.']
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
    ['Dynamic data masking altera o dado gravado?', 'Não. Muda só o que cada role vê.'],
    ['Por que hash simples de CPF é fraco?', 'Existem poucos CPFs possíveis, e dá para testar todos. Use HMAC com chave.'],
    ['O que é k-anonimidade?', 'Cada combinação de características aparece em pelo menos k pessoas.'],
    ['GetObject permitido, SSE-KMS e AccessDenied: o que falta?', 'kms:Decrypt, no IAM ou na key policy.'],
    ['Qual é o intervalo da rotação automática no KMS?', '365 dias por padrão, de 90 a 2.560.'],
    ['A rotação do KMS cifra de novo os dados antigos?', 'Não. Eles continuam legíveis com o material anterior.'],
    ['Como compartilhar um snapshot do RDS cifrado com aws/rds?', 'Copiar com uma chave própria e compartilhar a cópia e a chave.'],
    ['Nem o administrador do banco pode ler o cartão. Qual solução?', 'Criptografia no cliente, antes do envio.'],
    ['SSE-C em buckets novos do S3: qual é o padrão atual?', 'Desativado, desde abril de 2026.']
  ],
  quiz: [
    ['A conta B tem acesso ao bucket da conta A, mas recebe Access Denied em objetos SSE-KMS com chave gerenciada pelo cliente. O que falta?', ['Permitir a conta B na key policy e o uso da chave no IAM dela'], ['Ativar versionamento no bucket', 'Trocar a região da conta B', 'Compartilhar com a conta B a chave aws/s3 gerenciada pela AWS'], 'Para ler objetos SSE-KMS é preciso também kms:Decrypt, permitido dos dois lados.'],
    ['Uma empresa precisa rejeitar qualquer acesso sem HTTPS a um bucket. O que configurar?', ['Bucket policy com Deny quando aws:SecureTransport for false'], ['SSE-KMS como padrão, com chave gerenciada pelo cliente e rotação', 'Replicação entre regiões', 'S3 Object Lock'], 'SSE protege em repouso. A condição SecureTransport trata do trânsito.'],
    ['No Redshift, o suporte deve ver só os 4 últimos dígitos do cartão, e o financeiro o número inteiro, sem duplicar dados. O que usar?', ['Dynamic data masking por role'], ['Duas tabelas atualizadas por ETL', 'Criptografia do cluster com KMS', 'Distribuição ALL'], 'A política de mascaramento muda a exibição conforme a role e mantém um só dado.'],
    ['Todos os objetos de um bucket devem ser cifrados com uma chave KMS específica da empresa. Alguns aplicativos não informam criptografia ao gravar, e outros pedem uma chave diferente. Quais DUAS configurações garantem a regra?', ['Definir a chave da empresa na criptografia padrão do bucket', 'Negar na bucket policy os uploads que peçam outra chave'], ['Ativar o versionamento e o MFA Delete no bucket', 'Ativar o S3 Transfer Acceleration no bucket', 'Criar uma regra do Macie que apague objetos sem a chave'], 'A criptografia padrão cobre quem não informa nada, e o Deny barra quem pede outra chave, com a condição s3:x-amz-server-side-encryption-aws-kms-key-id. O versionamento e o MFA Delete protegem contra exclusão. O Transfer Acceleration acelera envios. O Macie descobre dados sensíveis e não apaga objetos.'],
    ['Uma norma exige que laudos médicos sejam cifrados antes de sair do servidor da clínica e que o Amazon S3 nunca receba o conteúdo legível. Qual abordagem atende?', ['Criptografia no cliente antes do envio ao S3'], ['SSE-KMS com uma chave gerenciada pelo cliente', 'SSE-S3 e uma bucket policy que exija HTTPS', 'SSE-C com a chave enviada em cada requisição'], 'Na criptografia no cliente, a clínica cifra os dados localmente, e o S3 só guarda o conteúdo cifrado. Em SSE-KMS, SSE-S3 e SSE-C, quem cifra é o S3, depois de receber os dados. O HTTPS protege o caminho, mas o conteúdo chega legível ao serviço.'],
    ['Uma política interna exige trocar todo ano o material criptográfico da chave KMS que protege um data lake de 2 PB. Os dados antigos devem continuar legíveis, sem regravação e sem mudança nas aplicações. O que fazer?', ['Ativar a rotação automática da chave gerenciada pelo cliente'], ['Criar uma chave nova por ano e agendar a exclusão da antiga', 'Regravar todos os objetos com uma chave nova a cada ano', 'Trocar o data lake para SSE-S3 e apagar a chave atual'], 'A rotação automática troca o material e guarda os anteriores, então o KMS decifra dados antigos com o mesmo ID de chave. Excluir a chave antiga torna ilegível tudo o que ela protege. Regravar 2 PB por ano é caro e desnecessário. Com SSE-S3 a empresa perde o controle da chave, e apagar a atual inutiliza os dados existentes.'],
    ['Uma aplicação cifra dados no cliente em us-east-1, e os arquivos são copiados para eu-west-1. Se a primeira região parar, a segunda precisa decifrar os arquivos sem chamar o KMS de us-east-1. O que usar?', ['Uma chave KMS multi-Region com réplica em eu-west-1'], ['Uma chave KMS de região única com alias nas duas regiões', 'Uma chave KMS nova em eu-west-1 com o mesmo nome', 'Um grant para eu-west-1 na chave de us-east-1'], 'Chaves multi-Region relacionadas têm o mesmo ID e o mesmo material, então uma decifra o que a outra cifrou, sem chamada entre regiões. Um alias só aponta para chaves da própria região. Uma chave nova com o mesmo nome tem outro material. Um grant dá permissão na chave original, que continua dependendo de us-east-1.'],
    ['Uma auditoria descobriu que algumas ferramentas se conectam a um cluster do Redshift sem criptografia em trânsito. A empresa quer que o cluster recuse essas conexões. O que configurar?', ['O parâmetro require_ssl como true no parameter group'], ['A criptografia do cluster com uma chave KMS própria', 'O enhanced VPC routing nas opções de rede do cluster', 'A porta 443 no lugar da 5439 no security group'], 'Com require_ssl ativo, o cluster só aceita conexões SSL. A chave KMS protege os dados em repouso. O enhanced VPC routing faz o tráfego de COPY e UNLOAD passar pela VPC, sem tratar da conexão dos clientes. Mudar a porta não cifra nada.'],
    ['Uma empresa precisa cifrar com sua chave KMS os dados que os jobs do Glue gravam no S3, os logs no CloudWatch e os job bookmarks. Ela quer definir isso uma vez e aplicar a todos os jobs. O que criar?', ['Uma security configuration do AWS Glue'], ['Uma conexão do AWS Glue com SSL', 'Uma bucket policy com aws:SecureTransport', 'Um classifier personalizado do AWS Glue'], 'A security configuration reúne as opções de criptografia para S3, CloudWatch Logs e bookmarks e é anexada aos jobs. Uma conexão guarda dados de acesso a uma fonte, e o SSL protege o trânsito até ela. O aws:SecureTransport exige HTTPS no bucket. O classifier reconhece formatos de arquivo.'],
    ['Um job do Glue recebe mensagens de clientes em texto livre, que às vezes trazem e-mails, telefones e números de cartão. Esses trechos devem ser mascarados durante o ETL, antes de gravar no data lake, com pouco código. O que usar?', ['A transformação Detect PII do AWS Glue'], ['Um job de descoberta do Amazon Macie', 'A criptografia SSE-KMS no bucket de destino', 'Uma regra IsComplete do Glue Data Quality'], 'O Detect PII identifica dados pessoais dentro do job e pode mascarar ou remover os trechos. O Macie encontra dados sensíveis em objetos que já estão no S3, sem alterá-los. O SSE-KMS cifra o arquivo, mas quem tem acesso lê tudo. O IsComplete só verifica se o campo está preenchido.']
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
    ['Qual log mostra tráfego de rede?', 'VPC Flow Logs.'],
    ['Quem não consegue desligar uma trilha da organização?', 'As contas membro.'],
    ['Por que não registrar eventos de dados do próprio bucket de logs?', 'Cada entrega gera um novo evento, em laço, com custo.'],
    ['A data protection policy mascara logs já gravados?', 'Não, só os que chegam depois.'],
    ['Que permissão permite ver o dado mascarado no CloudWatch Logs?', 'logs:Unmask.'],
    ['Trilha criada pela CLI não registra nada. O que faltou?', 'O comando start-logging.'],
    ['Logs do CloudTrail já estão no S3. Como consultar por SQL?', 'Com Athena e partition projection.'],
    ['Qual formato o Security Lake usa?', 'OCSF, em Parquet.'],
    ['Quantos dias de logs deixar no OpenSearch, se a lei exige anos?', 'Poucos. O restante fica no S3, mais barato.'],
    ['A chave de acesso vazou. O que fazer primeiro?', 'Desativar a chave. A investigação vem depois.'],
    ['O CloudTrail mostra o SQL executado no Redshift?', 'Não. Para isso, use o audit log do Redshift.']
  ],
  quiz: [
    ['Uma auditoria exige saber quem leu cada objeto de um bucket daqui em diante. O que ativar?', ['Eventos de dados do S3 no CloudTrail'], ['Métricas de armazenamento do S3', 'Versionamento do bucket', 'AWS Trusted Advisor'], 'GetObject é um evento de dados, não registrado por padrão.'],
    ['Como garantir que os logs do CloudTrail no S3 não sejam alterados sem que se perceba?', ['Ativar log file validation'], ['Ativar Transfer Acceleration', 'Usar a classe One Zone-IA', 'Reduzir a retenção para 1 dia'], 'A validação usa arquivos de resumo assinados que revelam alterações e exclusões.'],
    ['Uma equipe precisa pesquisar textos em logs quase em tempo real, com painéis. O que é mais indicado?', ['Amazon OpenSearch Service'], ['Amazon Neptune', 'AWS Backup', 'Amazon AppFlow'], 'O OpenSearch indexa texto e oferece painéis para análise de logs.'],
    ['Uma auditoria pede o texto das consultas executadas por cada usuário em um cluster provisionado do Redshift. A equipe ativou o audit logging, mas só aparecem conexões e mudanças de usuários. Qual ajuste falta?', ['Ativar enable_user_activity_logging no parameter group'], ['Ativar eventos de dados do S3 em uma trilha do CloudTrail', 'Aumentar a retenção dos snapshots automáticos do cluster', 'Executar ANALYZE em todas as tabelas do banco auditado'], 'O log de atividade, que traz o texto das consultas, depende desse parâmetro além do audit logging. Os eventos de dados do S3 registram acessos a objetos, não o SQL. Snapshots guardam cópias dos dados. O ANALYZE atualiza estatísticas para o planejador.'],
    ['Uma empresa com 45 contas no AWS Organizations quer registrar a atividade de API de todas, inclusive das que forem criadas depois, em um bucket central. As contas não devem conseguir desligar o registro. O que configurar?', ['Uma organization trail criada pela conta de gerenciamento'], ['Uma trilha criada por script em cada uma das 45 contas', 'O histórico de eventos do CloudTrail em cada uma das contas', 'Um painel do CloudWatch compartilhado entre as contas'], 'A organization trail registra todas as contas da organização, inclui as novas e não pode ser alterada pelas contas-membro. Uma trilha por conta exige repetir o trabalho, e o administrador de cada uma poderia desligá-la. O histórico de eventos guarda 90 dias, por conta e região. Um painel mostra métricas, não chamadas de API.'],
    ['A segurança quer ser avisada quando o volume de chamadas de API de gerenciamento fugir do padrão da conta, como centenas de DeleteTable em poucos minutos. A equipe não quer definir limites por operação. Qual recurso usar?', ['CloudTrail Insights na trilha existente'], ['Validação de arquivos de log do CloudTrail', 'VPC Flow Logs em todas as sub-redes', 'S3 Inventory no bucket da trilha'], 'O CloudTrail Insights aprende o volume normal de chamadas e erros e gera um evento quando há desvio. A validação de arquivos mostra se um log foi alterado. O VPC Flow Logs registra tráfego de rede, sem nomes de operações. O S3 Inventory lista os objetos de um bucket.'],
    ['O custo de armazenamento do CloudWatch Logs cresce todo mês. A equipe descobriu que os grupos de logs das funções Lambda guardam registros de anos atrás. A norma da empresa exige só 90 dias. O que fazer?', ['Definir a retenção de 90 dias nos grupos de logs'], ['Criar uma regra de S3 Lifecycle para os grupos de logs', 'Apagar as funções Lambda e publicá-las outra vez', 'Reduzir a memória e o timeout das funções Lambda'], 'Por padrão, os logs ficam guardados por tempo indeterminado. A retenção por grupo apaga o que passa do prazo. Regras do S3 Lifecycle valem para objetos em buckets, não para o CloudWatch. Apagar a função não apaga o grupo de logs. Memória e timeout não mudam o que já está guardado.'],
    ['Desenvolvedores consultam no CloudWatch os logs de uma aplicação que, por engano, registra e-mails de clientes. Até a correção do código, os e-mails devem aparecer ocultos para eles, e só a auditoria pode vê-los. Qual é a solução MAIS rápida?', ['Uma política de proteção de dados no grupo de logs'], ['Uma chave KMS nova para cifrar o grupo de logs', 'Uma política IAM que bloqueie todos os logs', 'Um job do Macie agendado para o grupo de logs'], 'A política de proteção de dados do CloudWatch Logs mascara os dados identificados, e só quem tem logs:Unmask vê o valor original. Ela vale para os eventos recebidos depois da sua criação. A chave KMS cifra em repouso, mas quem pode ler o log vê tudo. Bloquear todos os logs impede o trabalho dos desenvolvedores. O Macie analisa objetos no S3.'],
    ['A segurança precisa descobrir quais endereços IP tentaram se conectar à porta 5439 do Redshift na última semana e foram recusados pela rede. Os registros devem ser consultados com SQL. Qual combinação usar?', ['VPC Flow Logs gravados no S3 e consultas no Athena'], ['Eventos de gerenciamento do CloudTrail e consultas no Athena', 'Métricas de CPU do cluster e alarmes no CloudWatch', 'Log de consultas do Redshift e a tabela SVV_TABLE_INFO'], 'O VPC Flow Logs registra origem, destino, porta e se o tráfego foi aceito ou rejeitado, desde que já estivesse ativo no período. O CloudTrail registra chamadas de API, não conexões à porta do banco. Métricas de CPU não mostram endereços. O Redshift não registra conexões que a rede barrou antes de chegarem a ele.'],
    ['Aplicações enviam centenas de gigabytes de logs por dia ao CloudWatch Logs. A auditoria quer uma cópia contínua no S3, com poucos minutos de atraso, para guardar por 5 anos a baixo custo. A equipe não quer manter servidores. O que usar?', ['Subscription filter com entrega pelo Amazon Data Firehose'], ['Exportação manual do grupo de logs a cada fim de mês', 'Uma instância EC2 que lê os logs e grava arquivos no S3', 'Um metric filter que copia cada evento para um bucket'], 'O subscription filter envia os eventos ao Firehose assim que chegam, e o Firehose os agrupa e grava no S3 sem servidores. A exportação mensal não é contínua. A instância EC2 é um servidor para manter. O metric filter transforma ocorrências em números e não copia o conteúdo.']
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
    ['O que é data mesh?', 'Modelo em que cada área oferece seus dados como produto, sob regras comuns.'],
    ['O Macie lê tabelas do Redshift ou do DynamoDB?', 'Não. Só objetos do S3.'],
    ['O Macie reconhece CPF sem configuração própria?', 'Sim. CPF e CNPJ estão entre os identificadores gerenciados.'],
    ['A SCP vale para a conta de gerenciamento?', 'Não. Não guarde dados nela.'],
    ['Por que usar NotAction na SCP de regiões?', 'Para liberar serviços globais, como o IAM.'],
    ['CloudTrail ou Config: quem mudou e como estava antes?', 'CloudTrail diz quem mudou. Config mostra como estava.'],
    ['A chave não pode ficar na AWS. O que usar?', 'External Key Store (XKS).'],
    ['Duas empresas querem cruzar clientes sem mostrar as linhas. Qual serviço?', 'AWS Clean Rooms.'],
    ['Como aprovar uma assinatura sem liberar a coluna de CPF?', 'Com um asset filter no SageMaker Catalog.'],
    ['Residência e soberania: qual é a diferença?', 'Residência é onde o dado está. Soberania é quais leis valem e quem o controla.']
  ],
  quiz: [
    ['Uma empresa precisa descobrir quais buckets contêm números de cartão e CPFs, com o MENOR esforço. O que usar?', ['Amazon Macie'], ['AWS Config', 'Consultas manuais no Athena', 'AWS Shield'], 'O Macie faz a descoberta automatizada de dados sensíveis no S3.'],
    ['Como impedir que qualquer conta da organização replique dados para fora de sa-east-1?', ['SCP que nega ações fora da região permitida'], ['Alarme do CloudWatch para cada região não permitida', 'Regra do AWS Config sem remediação', 'Tag "região" nos buckets'], 'A SCP bloqueia a ação. Config e alarmes só avisam depois.'],
    ['Um warehouse de finanças precisa dos dados atuais de outro cluster Redshift RA3, sem ETL e sem cópia. O que usar?', ['Redshift data sharing'], ['UNLOAD e COPY a cada hora', 'Snapshot restaurado diariamente', 'AWS DMS com CDC'], 'O data sharing dá acesso de leitura aos dados vivos do produtor.'],
    ['Uma empresa usa o Amazon Macie, mas ele não reconhece a matrícula interna dos funcionários, no formato EMP- seguido de seis dígitos. Ela quer encontrar esses códigos em todos os buckets. O que fazer?', ['Criar um custom data identifier com expressão regular'], ['Renomear os arquivos que contêm as matrículas', 'Aumentar a frequência dos jobs do Macie', 'Criar uma regra gerenciada no AWS Config'], 'O custom data identifier acrescenta ao Macie um padrão próprio, com expressão regular e palavras próximas opcionais. Renomear arquivos exigiria já saber onde os códigos estão. Rodar mais vezes repete a busca pelos mesmos tipos. O AWS Config avalia a configuração dos recursos, não o conteúdo dos arquivos.'],
    ['Uma regra do AWS Config aponta buckets sem versionamento várias vezes por mês, e alguém corrige cada um à mão. A empresa quer que a correção aconteça sozinha logo após a detecção, sem código próprio. O que configurar?', ['Remediação automática do Config com um documento do Systems Manager'], ['Uma segunda regra do Config que avalie os mesmos buckets a cada hora', 'Um alarme do CloudWatch que envie um e-mail ao dono de cada bucket', 'Uma trilha do CloudTrail que registre a criação de todos os buckets'], 'O AWS Config pode associar à regra uma ação de remediação, executada por um documento do Systems Manager Automation, e há documentos prontos. Outra regra só aponta o mesmo problema. O e-mail mantém a correção manual. A trilha registra quem criou o bucket, sem corrigi-lo.'],
    ['A SCP de uma conta permite todas as ações do Amazon S3. Mesmo assim, uma analista dessa conta recebe Access Denied ao listar um bucket da própria conta. Ela não tem nenhuma política IAM. Qual é a explicação?', ['A SCP só limita o máximo, e falta uma política IAM que permita a ação'], ['A SCP demora 30 dias para valer depois de anexada a uma conta', 'A SCP só vale para o usuário root e não alcança outros usuários', 'A SCP precisa citar o nome do bucket para liberar a listagem'], 'SCPs definem o máximo de permissões da conta e nunca concedem acesso. A analista ainda precisa de uma política de identidade ou de recurso que permita a listagem. As SCPs não têm esse prazo de espera e valem para usuários e roles das contas-membro, inclusive o root. Citar o bucket na SCP também não concederia nada.'],
    ['Um varejista e uma marca querem cruzar suas bases de clientes na AWS para medir uma campanha. Nenhum dos dois pode ver os registros do outro, e só resultados agregados podem sair. O que usar?', ['AWS Clean Rooms com regras de análise'], ['Um bucket compartilhado entre as duas contas', 'Redshift data sharing com as tabelas completas', 'Uma troca de arquivos CSV por AWS Transfer Family'], 'O Clean Rooms permite que as partes analisem dados em conjunto sem expor os registros, com regras que limitam as consultas e os resultados. O bucket compartilhado e o data sharing das tabelas dariam acesso às linhas. A troca de arquivos entrega uma cópia completa à outra empresa.'],
    ['A conta A concedeu pelo Lake Formation acesso a uma tabela para a conta B, que pertence a outra organização. A tabela não aparece no Athena da conta B. Quais DUAS ações o administrador da conta B deve fazer?', ['Aceitar o convite de compartilhamento no AWS RAM', 'Criar um resource link para a tabela compartilhada'], ['Pedir a senha do usuário root da conta A', 'Criar um crawler no bucket da conta A', 'Copiar os arquivos da tabela para um bucket local'], 'Entre organizações diferentes, o compartilhamento só vale depois que o convite do RAM é aceito. O resource link faz a tabela aparecer no catálogo da conta B para uso no Athena. Credenciais do root nunca devem ser compartilhadas. O crawler e a cópia contornam o Lake Formation e criariam versões sem o controle da conta A.'],
    ['Uma conta tem 300 buckets de dados, criados por várias equipes. Nenhum deles pode ficar público, nem por engano em uma bucket policy ou ACL, e isso deve valer também para buckets futuros. Qual é a solução com MENOR esforço?', ['Ativar o S3 Block Public Access no nível da conta'], ['Revisar a bucket policy de cada bucket uma vez por mês', 'Ativar a criptografia SSE-KMS em cada um dos buckets', 'Ativar o S3 Versioning em todos os buckets da conta'], 'No nível da conta, o Block Public Access prevalece sobre políticas e ACLs de todos os buckets, atuais e futuros. A revisão mensal deixa o bucket exposto até ser notada. A criptografia protege o dado guardado, sem impedir uma política pública. O versionamento guarda versões antigas.'],
    ['Ontem alguém mudou uma regra de um security group e abriu o acesso a um banco. A empresa precisa saber como a regra era antes da mudança e quem a fez. O AWS Config e o CloudTrail já estavam ativos. Quais DUAS consultas respondem?', ['A linha do tempo de configuração do security group no AWS Config', 'O evento da alteração do security group no CloudTrail'], ['O relatório de dados sensíveis no Amazon Macie', 'As métricas de rede da instância no CloudWatch', 'A lista de objetos do bucket no S3 Inventory'], 'O AWS Config guarda como o recurso estava em cada momento, e o CloudTrail registra a chamada de API com a identidade e o horário. O Macie analisa o conteúdo de objetos do S3. As métricas de rede mostram volume de tráfego. O S3 Inventory lista objetos.']
  ]
});
