// Teoria detalhada: habilidades oficiais do Domínio 4.
I('4.1.1', 'Atualizar security groups de VPC', T`| | Security group | Network ACL |
| Protege | A interface de rede do recurso | A sub-rede |
| Estado | **Stateful**: a resposta volta sozinha | **Stateless**: precisa liberar ida e volta |
| Regras | Só permitir | Permitir e negar |
| Avaliação | Todas juntas | Em ordem de número |
| Padrão ao criar | Nega entrada, libera saída | A personalizada nega tudo |
**Portas que aparecem**
| Serviço | Porta |
| Redshift | 5439 |
| PostgreSQL | 5432 |
| MySQL e Aurora MySQL | 3306 |
| SQL Server | 1433 |
| Oracle | 1521 |
| EFS (NFS) | 2049 |
| MSK com TLS, SASL/SCRAM ou IAM | 9094, 9096, 9098 |
| HTTPS | 443 |
**Referenciar outro security group** é melhor que IP: "aceite a porta 5439 de quem está no grupo sg-glue". Continua valendo quando os IPs mudam.
    aws ec2 authorize-security-group-ingress --group-id sg-redshift \
      --protocol tcp --port 5439 --source-group sg-glue
**Autorreferência para o Glue**: regra de entrada com todas as portas TCP e o próprio grupo como origem. Os workers conversam entre si, e a rede não fica aberta para fora.
**A mudança vale na hora**, sem reiniciar.
**Diagnóstico**
| Sintoma | Pista |
| Timeout | Bloqueio de rede: security group, NACL ou rota |
| Connection refused | Chegou, mas não há serviço na porta |
| Access denied | A rede funciona. O problema é a credencial |
O **Reachability Analyzer** mostra em que ponto o caminho é bloqueado. O **VPC Flow Logs** mostra ACCEPT e REJECT.
> Abrir 0.0.0.0/0 na porta do banco "resolve" e é sempre a alternativa errada.
@@ Regras|https://docs.aws.amazon.com/vpc/latest/userguide/security-group-rules.html
@@ Reachability Analyzer|https://docs.aws.amazon.com/vpc/latest/reachability/what-is-reachability-analyzer.html`);

I('4.1.2', 'Criar grupos, roles, endpoints e serviços', T`**Usuário, grupo ou role?**
| Necessidade | Use |
| Pessoas da empresa | IAM Identity Center, com grupos |
| Um serviço da AWS | Role |
| Programa fora da AWS | Role com **IAM Roles Anywhere** ou OIDC. Chave fixa só em último caso |
| Outra conta | Role com trust para ela |
Um grupo **não** pode ser principal em uma política nem conter outro grupo.
**Criar uma role para o Glue**
    aws iam create-role --role-name job-vendas --assume-role-policy-document '{
      "Version": "2012-10-17",
      "Statement": [{ "Effect": "Allow",
        "Principal": { "Service": "glue.amazonaws.com" },
        "Action": "sts:AssumeRole" }] }'
    aws iam attach-role-policy --role-name job-vendas \
      --policy-arn arn:aws:iam::aws:policy/service-role/AWSGlueServiceRole
**Service-linked role**: criada e controlada pelo próprio serviço. Você não edita as permissões.
**VPC endpoints**
| | Gateway | Interface (PrivateLink) |
| Serviços | S3 e DynamoDB | A maioria, inclusive S3 |
| Como funciona | Rota na tabela | Interface com IP privado |
| Custo | Nenhum | Por hora e por GB |
| Security group | Não usa | Usa |
| Acesso a partir do data center | Não | Sim, por VPN ou Direct Connect |
| DNS privado | Não precisa | Faz o nome normal do serviço apontar para dentro |
**Um job do Glue em VPC sem internet** costuma precisar de: gateway do S3, e interfaces do Glue, CloudWatch Logs, Secrets Manager, KMS e STS, conforme o que usa.
**PrivateLink para o seu serviço**: publique atrás de um Network Load Balancer e outras contas criam um endpoint, sem peering e sem expor a rede toda.
@@ Endpoints|https://docs.aws.amazon.com/vpc/latest/privatelink/concepts.html
@@ Boas práticas do IAM|https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html`);

I('4.1.3', 'Criar e trocar credenciais', T`**Rotação no Secrets Manager, passo a passo** (com Lambda)
| Etapa | O que faz |
| createSecret | Gera a nova senha com a etiqueta AWSPENDING |
| setSecret | Aplica no banco |
| testSecret | Testa a nova |
| finishSecret | Move AWSCURRENT para a nova. A antiga vira AWSPREVIOUS |
**Duas estratégias**
| Estratégia | Como | Efeito |
| Single user | Troca a senha do mesmo usuário | Pode haver falha breve |
| **Alternating users** | Alterna entre dois usuários | Sem interrupção. Exige um segredo de administrador |
**Buscar o segredo**
    import boto3, json
    sm = boto3.client("secretsmanager")
    cred = json.loads(sm.get_secret_value(SecretId="prod/vendas")["SecretString"])
Se o código guarda a senha em memória para sempre, ele quebra depois da troca. Use as **bibliotecas de cache** ou a extensão da Lambda, que renovam, e busque de novo quando a autenticação falhar.
**A rotação falha?** A Lambda precisa alcançar o **banco** (security group) e o **Secrets Manager** (NAT ou interface endpoint). Esse é o motivo mais comum em VPC privada.
**Managed rotation**: em segredos que o próprio RDS, Aurora ou Redshift gerencia, não há Lambda para manter.
**Outros cuidados**
- **Replicar** o segredo para outras regiões serve a recuperação de desastres.
- Excluir tem espera de **7 a 30 dias**, para dar tempo de recuperar.
- Chaves de acesso de usuários IAM: até **duas** por usuário, o que permite trocar sem parar. Crie a nova, mude a aplicação, desative a antiga e só depois apague.
- O **credential report** mostra a idade das chaves.
> "Trocar senhas automaticamente, com menor esforço": Secrets Manager. Melhor ainda é **não ter senha**: autenticação por IAM.
@@ Rotação|https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotate-secrets_lambda.html
@@ Estratégias|https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotation-strategy.html`);

I('4.1.4', 'Configurar roles para acesso', T`**Uma role tem dois lados.** A trust policy diz **quem assume**. A de permissões diz **o que faz**.
| Serviço | Principal na trust policy | Detalhe |
| Lambda | lambda.amazonaws.com | Precisa de permissão de logs |
| API Gateway | apigateway.amazonaws.com | Role para integrar direto com outros serviços |
| CloudFormation | cloudformation.amazonaws.com | Sem role, usa as permissões de quem executa |
| Step Functions | states.amazonaws.com | |
| Redshift | redshift.amazonaws.com | Associe ao cluster ou namespace |
| EC2 e nós do EMR | ec2.amazonaws.com | Por meio de um **instance profile** |
**Lambda tem duas políticas diferentes**
| Política | Responde |
| Execution role | O que a função pode acessar |
| Resource-based policy | Quem pode **chamar** a função |
API Gateway recebe erro ao chamar a Lambda? Falta permissão na **resource-based policy**.
**CLI com role**, em ~/.aws/config:
    [profile dados]
    role_arn = arn:aws:iam::222222222222:role/Engenharia
    source_profile = base
    aws s3 ls --profile dados
**CloudFormation e menor privilégio**: a pessoa recebe só cloudformation:* e **iam:PassRole** para a service role. A role cria os recursos. Assim, a pessoa não cria nada fora do template.
**iam:PassRole sem limite é perigoso**: quem passa uma role de administrador a um job ganha poderes de administrador. Restrinja por ARN e por serviço:
    { "Effect": "Allow", "Action": "iam:PassRole",
      "Resource": "arn:aws:iam::111111111111:role/job-*",
      "Condition": { "StringEquals": { "iam:PassedToService": "glue.amazonaws.com" } } }
**Confused deputy**: um terceiro usa o serviço para agir em sua conta. Contra isso, use **aws:SourceArn** ou **aws:SourceAccount** para serviços e **sts:ExternalId** para empresas externas.
**Sessão**: 1 hora por padrão, até 12. Em roles encadeadas, no máximo **1 hora**.
@@ PassRole|https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_passrole.html
@@ Confused deputy|https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html`);

I('4.1.5', 'Aplicar políticas a roles, endpoints e serviços', T`| Tipo | Fica em | Tem Principal? |
| Identity-based | Usuário, grupo, role | Não |
| Resource-based | Bucket, fila, chave KMS, Lambda | **Sim** |
| Endpoint policy | VPC endpoint | Sim |
| Access point policy | S3 Access Point | Sim |
| SCP e RCP | Organização | SCP não, RCP sim |
| Permissions boundary | Usuário ou role | Não |
| Session policy | A sessão assumida | Não |
**Mesma conta**: basta **um** lado permitir (identidade ou recurso). **Contas diferentes**: os dois. **Chave KMS**: a key policy sempre precisa participar.
**S3 Access Points**
    aws s3api get-object --key vendas/a.csv \
      --bucket arn:aws:s3:us-east-1:111111111111:accesspoint/financeiro a.csv
- Cada equipe tem seu ponto, com política curta.
- O ponto pode aceitar só uma **VPC**.
- A **bucket policy** precisa delegar aos access points, por exemplo com a condição s3:DataAccessPointAccount.
- **Multi-Region Access Point**: um endereço que leva ao bucket mais próximo.
**Limitar o endpoint** aos buckets da empresa evita vazamento:
    { "Statement": [{ "Effect": "Allow", "Principal": "*", "Action": "s3:*",
        "Resource": "*",
        "Condition": { "StringEquals": { "aws:ResourceOrgID": "o-exemplo" } } }] }
**Limitar o bucket** ao endpoint:
    "Condition": { "StringNotEquals": { "aws:SourceVpce": "vpce-0abc" } }
com Effect Deny. **Cuidado**: isso bloqueia também o console e a sua própria administração, se você não acessar por esse endpoint.
| Condição | Restringe por |
| aws:PrincipalOrgID | Organização de quem pede |
| aws:SourceVpce | Endpoint |
| aws:SecureTransport | Uso de TLS |
| aws:PrincipalTag | Etiqueta de quem pede |
| aws:CalledVia | Serviço intermediário, como o Athena |
@@ Tipos de política|https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies.html
@@ Access Points|https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-points-policies.html`);

I('4.1.6', 'Serviços gerenciados e não gerenciados', T`**Quem cuida de quê**
| Tarefa | EC2 (não gerenciado) | RDS, EMR, MSK (gerenciado) | Lambda, S3, DynamoDB (serverless) |
| Hardware e data center | AWS | AWS | AWS |
| Sistema operacional | **Você** | AWS | AWS |
| Instalar e atualizar o programa | **Você** | AWS, com janela sua | AWS |
| Alta disponibilidade | **Você** | AWS, se você ativar | AWS |
| Backup | **Você** | Automático e configurável | Você ativa recursos |
| Escala | **Você** | Você decide o tamanho | AWS |
| Dados, acessos e criptografia | **Você** | **Você** | **Você** |
A última linha é a que mais cai: em nenhum modelo a AWS decide quem pode ver seus dados.
**EMR é um caso no meio**: a AWS monta o cluster, mas os nós são instâncias EC2 na sua conta, com security groups e acesso por SSH sob sua responsabilidade.
**Quando o não gerenciado se justifica**
- Um programa ou versão que o serviço não oferece.
- Acesso ao sistema operacional.
- Licença presa ao servidor.
- Extensão ou ajuste não permitido.
O **RDS Custom** fica entre os dois: gerenciado, com acesso ao sistema, para Oracle e SQL Server.
**Comparar o custo de verdade**: o preço por hora do EC2 parece menor, mas não inclui o tempo de aplicar correções, montar replicação e atender de madrugada.
| Próprio em EC2 | Gerenciado |
| Kafka | MSK |
| Airflow | MWAA |
| Hadoop e Spark | EMR ou Glue |
| PostgreSQL | RDS ou Aurora |
| Elasticsearch | OpenSearch Service |
| Cassandra | Keyspaces |
> "Minimizar esforço operacional" elimina quase sempre a alternativa com EC2.
@@ Responsabilidade compartilhada|https://docs.aws.amazon.com/whitepapers/latest/aws-risk-and-compliance/shared-responsibility-model.html
@@ RDS Custom|https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-custom.html`);

I('4.1.7', 'Domínios, unidades e projetos no Unified Studio', T`**A hierarquia**
| Nível | O que é | Exemplo |
| Domínio | A organização inteira, com seus usuários e contas | Loja Brasil |
| Unidade de domínio | Área de negócio, pode ter subunidades | Vendas, Logística |
| Projeto | Equipe com objetivo, dados e ferramentas | Previsão de demanda |
| Membro | Pessoa ou grupo no projeto, com papel | Owner ou contributor |
**Quem faz o quê**
- O **administrador do domínio** liga contas da AWS, usuários e project profiles.
- O **dono da unidade** define quem pode criar projetos e publicar ali.
- O **dono do projeto** cuida de membros e aprova pedidos.
**Authorization policies** ficam nas unidades e controlam ações como criar projetos, criar glossários e assumir a posse de ativos. As subunidades podem herdar.
**Project profile**: modelo que diz o que o projeto recebe ao nascer, como Lakehouse, Redshift Serverless ou EMR. Padroniza e evita que cada equipe configure tudo.
**Login**: IAM Identity Center (SSO corporativo) ou IAM.
**Contas associadas**: o domínio fica em uma conta, e projetos podem usar recursos de outras.
**Isolamento**: cada projeto tem uma **role própria**. Pessoas do mesmo projeto compartilham o acesso. Outros projetos só entram por **assinatura**.
| Necessidade | Recurso |
| Separar áreas com regras próprias | Unidade de domínio |
| Equipe temporária com dados comuns | Projeto |
| Usar dados de outra equipe | Assinatura no catálogo |
| Padronizar ferramentas | Project profile |
> O domínio do SageMaker Unified Studio não é um domínio de DNS nem o domínio antigo do SageMaker Studio.
@@ Domínios|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/adminguide/working-with-domains.html
@@ Conceitos|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/concepts.html`);

I('4.2.1', 'Criar políticas IAM personalizadas', T`**Quando a política gerenciada não serve**: ela é ampla demais (AmazonS3FullAccess vale para todos os buckets) ou faltam ações.
| Tipo | Quem mantém | Reuso |
| Gerenciada pela AWS | AWS, muda sozinha | Sim |
| Gerenciada por você | Você, com até 5 versões | Sim |
| Inline | Presa a uma identidade | Não |
**Anatomia**
    {
      "Version": "2012-10-17",
      "Statement": [{
        "Sid": "LerVendas",
        "Effect": "Allow",
        "Action": ["s3:GetObject"],
        "Resource": "arn:aws:s3:::dados/vendas/*",
        "Condition": { "Bool": { "aws:SecureTransport": "true" } }
      }, {
        "Sid": "ListarSoVendas",
        "Effect": "Allow",
        "Action": "s3:ListBucket",
        "Resource": "arn:aws:s3:::dados",
        "Condition": { "StringLike": { "s3:prefix": "vendas/*" } }
      }]
    }
**Version** é a da linguagem, não a da sua política. Use sempre 2012-10-17. Sem ela, variáveis não funcionam.
| Elemento | Cuidado |
| NotAction com Allow | Libera **tudo** menos o citado. Raramente é o que você quer |
| NotResource | Mesmo risco |
| Várias condições | Todas precisam valer (E) |
| Vários valores | Basta um (OU) |
**Variáveis** deixam uma política valer para todos: arn:aws:s3:::casa/${'$'}{aws:username}/* dá a cada pessoa sua pasta.
**Ações que andam juntas**
| Tarefa | Ações |
| Consultar no Athena | athena:StartQueryExecution, GetQueryExecution, GetQueryResults, mais Glue e S3 dos dados **e dos resultados** |
| Ler objeto com SSE-KMS | s3:GetObject e **kms:Decrypt** |
| Gravar com SSE-KMS | s3:PutObject e **kms:GenerateDataKey** |
**Testar**: IAM Policy Simulator e validação do Access Analyzer.
@@ Elementos|https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements.html
@@ Gerenciadas e inline|https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_managed-vs-inline.html`);

I('4.2.2', 'Guardar credenciais de aplicações e bancos', T`| | Secrets Manager | Parameter Store Standard | Parameter Store Advanced |
| Tamanho | 64 KB | 4 KB | 8 KB |
| Rotação | Nativa | Não | Não, mas há políticas de expiração |
| Custo | Por segredo e chamadas | Sem custo adicional | Por parâmetro |
| Entre contas | Resource policy | Não | Compartilhamento pelo RAM |
| Réplica entre regiões | Sim | Não | Não |
| Criptografia | Sempre | Com SecureString | Com SecureString |
**Hierarquia no Parameter Store**
    aws ssm put-parameter --name /vendas/prod/db/host --value banco.exemplo --type String
    aws ssm get-parameters-by-path --path /vendas/prod --recursive --with-decryption
A política pode liberar só /vendas/prod/*. Um parâmetro também pode **apontar** para um segredo do Secrets Manager.
**Usar sem expor**
| Serviço | Como |
| Lambda | Buscar no código, ou extensão com cache |
| ECS | Campo secrets na task definition. A **execution role** precisa ler |
| Glue | Campo da conexão com o ARN do segredo |
| Redshift Data API | --secret-arn |
| CloudFormation | Referência dinâmica |
| MWAA | Secrets Manager como backend de conexões e variáveis |
**Variável de ambiente da Lambda não é cofre**: qualquer pessoa com permissão de ver a configuração lê o valor. Guarde ali só o **nome** do segredo.
**Acesso entre contas a um segredo**: resource policy no segredo, permissão na identidade e uma chave KMS **gerenciada por você**, porque a chave aws/secretsmanager não pode ser compartilhada.
**Vazou?** Troque o segredo primeiro. Investigue o uso no CloudTrail depois.
> Configuração simples, sem custo: Parameter Store. Senha de banco com troca automática: Secrets Manager.
@@ Parameter Store|https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html
@@ Acesso entre contas|https://docs.aws.amazon.com/secretsmanager/latest/userguide/auth-and-access_examples_cross.html`);

I('4.2.3', 'Dar acesso a usuários, grupos e roles no banco', T`**Redshift: quatro níveis**
| Nível | Exemplo |
| Banco | GRANT CREATE ON DATABASE |
| Schema | GRANT USAGE ON SCHEMA |
| Tabela | GRANT SELECT, INSERT |
| Coluna | GRANT SELECT (nome, uf) ON clientes |
**Tabelas futuras** não são cobertas por ALL TABLES. Use uma destas:
    ALTER DEFAULT PRIVILEGES IN SCHEMA vendas GRANT SELECT ON TABLES TO ROLE analista;
    GRANT SELECT FOR TABLES IN SCHEMA vendas TO ROLE analista;
A segunda é uma **scoped permission**: vale para as que existem e as que vierem.
**Grupo ou role?** Roles são mais novas: aceitam **hierarquia** (uma role recebe outra) e permissões de sistema. Prefira roles.
| Role pronta | Pode |
| sys:operator | Encerrar consultas, VACUUM, ANALYZE |
| sys:dba | Criar schemas e tabelas |
| sys:secadmin | Criar usuários e políticas de segurança |
| sys:monitor | Ver tabelas de sistema |
**Segurança por linha**
    CREATE RLS POLICY so_minha_uf WITH (uf varchar(2))
      USING (uf = current_setting('app.uf', FALSE));
    ATTACH RLS POLICY so_minha_uf ON vendas TO ROLE vendedor;
    ALTER TABLE vendas ROW LEVEL SECURITY ON;
Sem o último comando, a política **não tem efeito**.
**Autenticar sem senha fixa**: credenciais temporárias por IAM (GetClusterCredentialsWithIAM), ou Identity Center com o usuário corporativo.
**Outros bancos**
| Serviço | Mecanismo |
| RDS e Aurora | GRANT nativo e, para login, token do IAM |
| DynamoDB | IAM com **dynamodb:LeadingKeys** (por item) e dynamodb:Attributes (por atributo) |
| OpenSearch | Fine-grained access control: índice, documento e campo |
**Conferir**: SVV_RELATION_PRIVILEGES e has_table_privilege().
@@ GRANT|https://docs.aws.amazon.com/redshift/latest/dg/r_GRANT.html
@@ Segurança por linha|https://docs.aws.amazon.com/redshift/latest/dg/t_rls.html
@@ Acesso fino no DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/specifying-conditions.html`);

I('4.2.4', 'Gerenciar permissões com Lake Formation', T`**Como uma consulta é autorizada**
- A pessoa consulta no Athena.
- O Athena pergunta ao Lake Formation o que ela pode ver.
- O Lake Formation entrega **credenciais temporárias** só para aqueles dados.
- O motor aplica o filtro de linhas e colunas.
A pessoa não precisa de s3:GetObject. Se tiver, ela pode **contornar** o controle lendo o S3 direto. Retire.
**IAM e Lake Formation somam**: é preciso passar nos dois. No IAM, a pessoa precisa de **lakeformation:GetDataAccess** e das ações do Glue e do Athena.
**Data filter: linhas e colunas**
    aws lakeformation create-data-cells-filter --table-data '{
      "TableCatalogId":"111111111111","DatabaseName":"vendas","TableName":"pedidos",
      "Name":"so_sul","RowFilter":{"FilterExpression":"regiao = '"'"'Sul'"'"'"},
      "ColumnWildcard":{"ExcludedColumnNames":["cpf"]}}'
| Permissão | Permite |
| SELECT, INSERT, DELETE | Dados |
| DESCRIBE | Ver que a tabela existe |
| ALTER, DROP | Mudar a estrutura |
| CREATE_TABLE, CREATE_DATABASE | Criar |
| DATA_LOCATION_ACCESS | Criar tabela que aponte para um local registrado |
| Com grant option | Repassar a outros |
**Por serviço**
| Serviço | Observação |
| Athena | Linhas, colunas e células |
| Redshift Spectrum | Aplica as permissões na leitura do lago |
| Redshift data sharing | Lake Formation pode administrar o compartilhamento |
| EMR | Precisa ativar a integração, com **runtime roles** para separar pessoas |
| Glue ETL | Acesso à tabela inteira ou fino, conforme a versão |
| S3 | O local precisa ser **registrado** |
| Erro | Causa |
| Insufficient Lake Formation permission(s) | Falta grant na tabela ou no local |
| Todos veem tudo | IAMAllowedPrincipals ainda presente |
| Outra conta não vê a tabela | Convite do RAM não aceito, ou falta o resource link |
@@ Como funciona|https://docs.aws.amazon.com/lake-formation/latest/dg/how-it-works.html
@@ Filtros|https://docs.aws.amazon.com/lake-formation/latest/dg/data-filtering.html
@@ Referência|https://docs.aws.amazon.com/lake-formation/latest/dg/lf-permissions-reference.html`);

I('4.2.5', 'Autorização por papel, etiqueta e atributo', T`**A mesma regra nos três modelos**: "analistas de vendas leem dados de vendas que não são pessoais".
| Modelo | Como fica |
| RBAC | Role AnalistaVendas com acesso a 40 tabelas, listadas |
| TBAC (LF-Tags) | Quem tem a concessão area=vendas e pii=nao lê toda tabela com essas etiquetas |
| ABAC | A etiqueta area da pessoa precisa ser igual à do recurso |
**O teste do crescimento**: chega a tabela 41. No RBAC, alguém altera a permissão. No TBAC, basta etiquetar a tabela. Chega a equipe 12: no ABAC, basta etiquetar as pessoas.
**LF-Tags na prática**
    aws lakeformation create-lf-tag --tag-key pii --tag-values sim nao
    aws lakeformation add-lf-tags-to-resource \
      --resource '{"Table":{"DatabaseName":"vendas","Name":"pedidos"}}' \
      --lf-tags TagKey=pii,TagValues=nao
    aws lakeformation grant-permissions --permissions SELECT \
      --principal DataLakePrincipalIdentifier=arn:aws:iam::111111111111:role/Analista \
      --resource '{"LFTagPolicy":{"ResourceType":"TABLE","Expression":[{"TagKey":"pii","TagValues":["nao"]}]}}'
- A etiqueta do **banco** é herdada pelas tabelas, e a da tabela pelas colunas. Uma definida mais abaixo substitui.
- Chaves diferentes na expressão combinam com **E**. Valores da mesma chave, com **OU**.
**ABAC no IAM**
    "Condition": { "StringEquals": {
      "aws:ResourceTag/projeto": "${'$'}{aws:PrincipalTag/projeto}" } }
As etiquetas da pessoa podem vir do login corporativo (**session tags**).
**Risco do ABAC**: quem pode mudar etiquetas pode ganhar acesso. Restrinja iam:TagRole, iam:TagUser e as ações de etiquetar recursos.
| Sinal no enunciado | Modelo |
| Poucos cargos fixos | RBAC |
| Centenas de tabelas, novas toda semana | LF-Tags |
| Muitos projetos com as mesmas regras | ABAC |
@@ LF-Tags|https://docs.aws.amazon.com/lake-formation/latest/dg/tag-based-access-control.html
@@ ABAC|https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction_attribute-based-access-control.html`);

I('4.2.6', 'Escrever políticas de menor privilégio', T`Dar só o necessário, pelo tempo necessário.
**De ampla a mínima**
| Versão | Problema |
| s3:* em * | Apaga qualquer bucket |
| s3:* em dados/* | Ainda apaga e muda permissões de objetos |
| s3:GetObject em dados/* | Lê também o RH |
| s3:GetObject em dados/vendas/* | Certo para quem só lê vendas |
| ... com aws:SourceVpce | Certo, e só de dentro da rede |
**Um job do Glue que lê vendas e grava relatórios**
    { "Version": "2012-10-17", "Statement": [
      { "Effect": "Allow", "Action": "s3:GetObject",
        "Resource": "arn:aws:s3:::dados/vendas/*" },
      { "Effect": "Allow", "Action": ["s3:PutObject", "s3:DeleteObject"],
        "Resource": "arn:aws:s3:::dados/relatorios/*" },
      { "Effect": "Allow", "Action": "s3:ListBucket",
        "Resource": "arn:aws:s3:::dados",
        "Condition": { "StringLike": { "s3:prefix": ["vendas/*", "relatorios/*"] } } },
      { "Effect": "Allow", "Action": ["glue:GetTable", "glue:GetPartitions"],
        "Resource": ["arn:aws:glue:us-east-1:111111111111:catalog",
                     "arn:aws:glue:us-east-1:111111111111:database/vendas",
                     "arn:aws:glue:us-east-1:111111111111:table/vendas/*"] } ] }
No Glue, a permissão de uma tabela exige também os ARNs do **banco** e do **catálogo**.
**Chegar ao mínimo sem adivinhar**
- Comece com uma política conhecida em **teste**.
- Rode o fluxo real.
- Use o Access Analyzer para **gerar a política** a partir do CloudTrail.
- Remova o que ficou sem uso, vendo o **last accessed**.
**Barreiras de cima**
| Barreira | Quem define |
| SCP | Organização, sobre contas |
| RCP | Organização, sobre recursos |
| Permissions boundary | Quem delega a criação de roles |
Exemplo de boundary: a equipe cria roles sozinha, mas nenhuma passa do teto.
**Acesso temporário** vale mais que permanente: roles, sessões curtas e aprovação.
> Entre duas alternativas que funcionam, a certa tem Action e Resource específicos. Asterisco sozinho é sinal de alternativa errada.
@@ Gerar políticas|https://docs.aws.amazon.com/IAM/latest/UserGuide/access-analyzer-policy-generation.html
@@ Permissions boundaries|https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html`);

I('4.3.1', 'Mascarar e anonimizar', T`**CPF 123.456.789-01 em cada técnica**
| Técnica | Resultado | Dá para voltar? | Dá para fazer join? |
| Redação | (vazio) | Não | Não |
| Mascaramento parcial | XXX.XXX.XXX-01 | Não | Não |
| Substituição | Outro CPF fictício | Não | Só se consistente |
| Hash simples | a3f5... | **Quebrável** por tentativa | Sim |
| Hash com chave (HMAC) | 9c1e... | Não, sem a chave | Sim |
| Tokenização | tok_8841 | Sim, no cofre | Sim |
| Criptografia determinística | Texto cifrado sempre igual | Sim, com a chave | Sim |
| Generalização | Idade 37 vira 30 a 39 | Não | Por grupo |
**Por que hash simples é fraco?** Existem só cerca de 1 bilhão de CPFs válidos. Um computador testa todos em pouco tempo. Use **HMAC** com chave secreta.
**Pseudonimizado ou anonimizado?** Pseudonimizado ainda permite chegar à pessoa com informação extra, e continua sendo **dado pessoal** na LGPD e no GDPR. Anonimizado de verdade não permite.
**Reidentificação**: CEP, data de nascimento e gênero juntos costumam identificar alguém, mesmo sem nome. A **k-anonimidade** exige que cada combinação apareça em pelo menos k pessoas.
**Dinâmico ou estático?**
| | Dinâmico | Estático |
| Quando age | Na consulta | Na cópia |
| Dado original | Continua lá | Não vai junto |
| Uso | Produção com vários perfis | Ambiente de teste, parceiros |
| Ferramenta | Redshift DDM, Lake Formation (excluir coluna) | DataBrew, Glue |
**Glue Detect PII**: procura por linha ou coluna, e pode mascarar, aplicar hash ou só marcar.
**S3 Object Lambda** já foi usado para mascarar na leitura, mas não aceita novos clientes. Conheça a ideia.
@@ Dynamic data masking|https://docs.aws.amazon.com/redshift/latest/dg/t_ddm.html
@@ Detect PII|https://docs.aws.amazon.com/glue/latest/dg/detect-PII.html
@@ PII no DataBrew|https://docs.aws.amazon.com/databrew/latest/dg/personal-information-protection.html`);

I('4.3.2', 'Cifrar e decifrar com KMS', T`**Envelope encryption, passo a passo**
- Você chama **GenerateDataKey** e recebe a chave de dados em dois formatos: aberta e cifrada.
- Cifra o arquivo com a aberta e a apaga da memória.
- Guarda o arquivo junto com a chave **cifrada**.
- Para ler, envia a chave cifrada ao KMS (**Decrypt**) e decifra localmente.
Motivo: o KMS cifra diretamente no máximo **4 KB**. E o arquivo grande não precisa viajar até ele.
| Chave | Uso |
| Simétrica (AES-256) | Padrão. Nunca sai do KMS |
| Assimétrica (RSA, ECC) | Cifrar fora da AWS com a chave pública, ou assinar |
| HMAC | Gerar e verificar códigos |
| Permissão | Para |
| kms:Decrypt | Ler dados |
| kms:GenerateDataKey | Gravar dados |
| kms:CreateGrant | Deixar um serviço usar a chave por você |
| kms:DescribeKey | Consultar |
**Key policy manda**: sem uma linha que delegue à conta, nem um administrador do IAM acessa a chave. A key policy padrão faz essa delegação.
**kms:ViaService** limita a chave ao uso por um serviço, como o S3. **Encryption context** acrescenta dados que precisam bater na leitura e aparecem no CloudTrail.
**Rotação**: troca só o material interno. O **ARN não muda**, e dados antigos continuam legíveis. Ela **não** cifra de novo o que já existe. Chaves importadas não têm rotação automática. Nelas, a troca é sob sua iniciativa.
| Erro | Causa |
| AccessDenied no S3 com GetObject permitido | Falta kms:Decrypt |
| ThrottlingException | Muitas chamadas. Ative S3 Bucket Keys |
| KMSInvalidStateException | Chave desativada ou marcada para exclusão |
**CloudHSM**: hardware dedicado, com as chaves só sob seu controle. Escolha quando a norma exige HSM de um único cliente.
> Suspeita de vazamento? **Desative** a chave, o que é reversível. Excluir torna os dados irrecuperáveis.
@@ Conceitos|https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html
@@ Rotação|https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html`);

I('4.3.3', 'Criptografia entre contas', T`**Cenário**: a conta B (222222222222) precisa ler um bucket da conta A (111111111111), cifrado com SSE-KMS.
**1. Key policy na conta A**
    { "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::222222222222:root" },
      "Action": ["kms:Decrypt", "kms:DescribeKey"],
      "Resource": "*" }
Aqui, root significa "a conta B pode delegar", e não o usuário root.
**2. Bucket policy na conta A**
    { "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::222222222222:role/Leitor" },
      "Action": ["s3:GetObject", "s3:ListBucket"],
      "Resource": ["arn:aws:s3:::dados-a", "arn:aws:s3:::dados-a/*"] }
**3. IAM na conta B**: a role Leitor recebe s3:GetObject no bucket e kms:Decrypt no **ARN completo** da chave da conta A. O alias não serve.
**A chave aws/s3 não funciona entre contas**, porque a política dela não pode ser editada. Cifre com uma chave **gerenciada por você**. Isso exige regravar os objetos antigos.
| Recurso | Como compartilhar cifrado |
| Snapshot do RDS | Compartilhar snapshot e chave. A outra conta copia com a própria chave |
| Snapshot do Redshift | Autorizar a conta e a chave |
| AMI e snapshot EBS | Compartilhar e dar kms:CreateGrant |
| Redshift lendo S3 de outra conta | Encadeamento de roles |
| Data Catalog cifrado | Permissão na chave do catálogo |
**Quem é o dono do objeto?** Quando outra conta grava no seu bucket, a opção **Bucket owner enforced** (padrão em buckets novos) faz os objetos serem seus e desliga as ACLs.
**Entre regiões**: o destino precisa de uma chave da **região dele**, ou de uma chave multirregião. A replicação do S3 decifra com uma e cifra com a outra.
> Se a questão diz "a bucket policy e o IAM estão certos, e ainda dá AccessDenied", a resposta é a **key policy**.
@@ KMS entre contas|https://docs.aws.amazon.com/kms/latest/developerguide/key-policy-modifying-external-accounts.html
@@ Dono dos objetos|https://docs.aws.amazon.com/AmazonS3/latest/userguide/about-object-ownership.html`);

I('4.3.4', 'Cifrar em trânsito e antes do trânsito', T`| Momento | O que protege | Como |
| Em repouso | Disco roubado | SSE-S3, SSE-KMS |
| Em trânsito | Escuta na rede | TLS |
| **Antes do trânsito** | Todos no caminho, inclusive a AWS | Criptografia no **cliente** |
**Criptografia no cliente**: a aplicação cifra e só então envia. Ferramentas: **AWS Encryption SDK**, **S3 Encryption Client** e **Database Encryption SDK** (atributos do DynamoDB). Consequência: Athena e Redshift Spectrum podem não conseguir ler ou filtrar esse conteúdo.
**Exigir TLS**
| Serviço | Como |
| S3 | Deny quando aws:SecureTransport é false |
| Redshift | Parâmetro require_ssl = true |
| RDS PostgreSQL | rds.force_ssl = 1 |
| RDS MySQL | require_secure_transport = ON |
| MSK | Só TLS entre clientes e brokers |
| EMR | Security configuration com certificados |
| OpenSearch | Require HTTPS e node-to-node encryption |
| ElastiCache e MemoryDB | TLS ativado no cluster |
| DMS | ssl-mode no endpoint: require, verify-ca ou verify-full |
**verify-full** confere também o nome do servidor. **require** só cifra, sem provar com quem você fala.
**TLS não é o mesmo que rede privada**: um VPC endpoint evita a internet, e o TLS cifra. São proteções diferentes e podem ser usadas juntas.
| Ligação com o data center | Cifrada? |
| VPN Site-to-Site | Sim, IPsec |
| Direct Connect | **Não por padrão**. Use MACsec, VPN por cima ou TLS |
**ACM** emite e renova certificados para balanceadores, CloudFront e API Gateway.
**Exigir criptografia no upload**: hoje todo objeto novo já recebe ao menos SSE-S3. Para obrigar **SSE-KMS**, negue s3:PutObject quando s3:x-amz-server-side-encryption for diferente de aws:kms, ou configure o padrão do bucket.
@@ Criptografia no cliente|https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingClientSideEncryption.html
@@ SSL no Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/connecting-ssl-support.html`);

I('4.4.1', 'CloudTrail na auditoria', T`**Montar uma trilha que o auditor aceita**
    aws cloudtrail create-trail --name auditoria --s3-bucket-name logs-auditoria \
      --is-multi-region-trail --is-organization-trail \
      --enable-log-file-validation --kms-key-id alias/auditoria
    aws cloudtrail start-logging --name auditoria
A trilha criada pela CLI **não começa sozinha**. Falta o start-logging.
| Requisito | Configuração |
| Todas as contas | Trilha da organização |
| Todas as regiões | Multirregião |
| Ninguém altera | Object Lock, conta separada, validação |
| Leitura de dados sensíveis | Eventos de dados nos buckets certos |
| Aviso imediato | EventBridge ou CloudWatch Logs |
**Validar a integridade**
    aws cloudtrail validate-logs --trail-arn ARN --start-time 2026-09-01T00:00:00Z
O CloudTrail grava a cada hora um **digest** assinado com os hashes dos arquivos. Se alguém apagar ou editar um log, a validação acusa.
**Eventos de dados úteis para engenharia de dados**
| Recurso | Ações |
| S3 | GetObject, PutObject, DeleteObject |
| Lambda | Invoke |
| DynamoDB | GetItem, PutItem e outras |
| Glue e Lake Formation | Acesso a tabelas, conforme o tipo de recurso |
**Insights** aponta volume anormal de chamadas ou de erros. Não analisa cada evento.
**Eventos que merecem alarme**: StopLogging, DeleteTrail, PutBucketPolicy, ScheduleKeyDeletion, login do usuário root e CreateAccessKey.
**Uma SCP** pode negar cloudtrail:StopLogging e DeleteTrail em todas as contas membro.
> Ativar eventos de dados **hoje** não mostra quem leu **ontem**. Não há registro retroativo.
@@ Trilha da organização|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/creating-trail-organization.html
@@ Validação|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html`);

I('4.4.2', 'Guardar logs de aplicação no CloudWatch Logs', T`**Retenção certa em cada camada**
| Camada | Prazo típico | Onde |
| Investigação | 7 a 30 dias | CloudWatch Logs |
| Análise | Meses | S3 Standard-IA com Athena |
| Exigência legal | Anos | S3 Glacier com Object Lock |
O envio contínuo ao S3 usa **subscription filter com Data Firehose**.
**O que registrar em um job de dados**
- Quem ou o que iniciou, e com quais parâmetros.
- Arquivos lidos e gravados, com contagens.
- Versão do código.
- Linhas rejeitadas e o motivo, **sem** o conteúdo pessoal.
- Início, fim e resultado.
**Proteger**
| Risco | Controle |
| Dado pessoal no log | **Data protection policy**: detecta e mascara. Ver o original exige logs:Unmask |
| Leitura indevida | IAM por log group |
| Exclusão | Negar DeleteLogGroup e PutRetentionPolicy |
| Chave própria | KMS associada ao grupo |
A política de proteção age sobre o que chega **depois** de criada. O que já foi gravado não é mascarado.
**Chave KMS no log group**: a key policy precisa permitir o serviço logs.REGIAO.amazonaws.com.
**Centralizar várias contas**
| Forma | Como |
| Observabilidade entre contas | Consulta central, dados ficam na origem |
| Destino entre contas | Subscription filter envia ao Kinesis ou Firehose central |
| Centralização de logs da organização | Regras que copiam os logs para uma conta |
**Log da aplicação não substitui o CloudTrail**: a aplicação registra o que o programador lembrou. O CloudTrail registra as chamadas de API, queira a aplicação ou não.
@@ Proteção de dados|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/mask-sensitive-log-data.html
@@ Chave KMS|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/encrypt-log-data-kms.html`);

I('4.4.3', 'Consultas centralizadas com CloudTrail Lake', T`> Não aceita novos clientes desde 31/05/2026, mas continua na lista oficial da prova. Aprenda o conceito.
**Peças**
| Peça | O que é |
| Event data store | Repositório **imutável** de eventos |
| Consulta | SQL sobre o repositório |
| Dashboard | Painéis prontos |
| Channel | Entrada de eventos de fora da AWS |
**Opções de retenção**: uma opção de preço permite guardar por cerca de **10 anos**, e outra por cerca de **7 anos**.
    SELECT eventTime, userIdentity.arn, eventName, sourceIPAddress
    FROM ID_DO_EVENT_DATA_STORE
    WHERE eventName = 'DeleteBucket' AND eventTime > '2026-09-01 00:00:00'
    ORDER BY eventTime DESC
**Comparar**
| | Event history | Trilha, S3 e Athena | CloudTrail Lake |
| Prazo | 90 dias | O que você quiser | Anos |
| Eventos | Gerenciamento | Todos os que ativar | Todos os que ativar |
| Várias contas | Não | Sim, com trilha da organização | Sim |
| Preparo | Nenhum | Tabela e partições | Criar o repositório |
| Consulta | Filtros simples | SQL | SQL |
| Outros logs juntos | Não | Sim | Eventos do Config e externos |
**Quando a prova espera CloudTrail Lake**: "consultar com SQL a atividade de várias contas e regiões, por anos, com o **menor esforço**, sem montar tabelas".
**Quando espera Athena**: os logs **já estão** no S3, ou é preciso cruzar com outros dados.
**Importar**: era possível copiar eventos de uma trilha existente no S3 para o repositório.
**Substitutos hoje**: levar os eventos do CloudTrail ao **CloudWatch Logs**, que a AWS indica, ou usar trilha da organização com S3 e Athena.
@@ CloudTrail Lake|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-lake.html`);

I('4.4.4', 'Analisar logs para auditoria', T`**Athena sobre o CloudTrail, sem custo de crawler**: use **partition projection** por conta, região e data. Sem partição, cada consulta lê todos os anos de log.
**Perguntas de auditoria em SQL**
    -- Quem leu arquivos de folha de pagamento em setembro?
    SELECT useridentity.arn, count(*) AS leituras
    FROM cloudtrail_logs
    WHERE eventname = 'GetObject'
      AND json_extract_scalar(requestparameters, '$.bucketName') = 'rh-folha'
      AND timestamp BETWEEN '2026/09/01' AND '2026/09/30'
    GROUP BY useridentity.arn ORDER BY leituras DESC;
    -- Uso do usuario root
    SELECT eventtime, eventname, sourceipaddress
    FROM cloudtrail_logs WHERE useridentity.type = 'Root';
**Logs Insights, para eventos no CloudWatch**
    filter eventName = "ConsoleLogin" and errorMessage = "Failed authentication"
    | stats count(*) as tentativas by sourceIPAddress
    | sort tentativas desc
**OpenSearch**: busca livre, painéis e alertas sobre vários tipos de log. O **Security Analytics** traz regras prontas de detecção.
**Security Lake**: centraliza logs de segurança (CloudTrail, VPC Flow Logs, Route 53 e outros) no S3, no formato aberto **OCSF** em Parquet, prontos para Athena e OpenSearch.
| Escolha por | Resposta |
| Eventual, muitos meses, menor custo | Athena |
| Dados já no CloudWatch, resposta em segundos | Logs Insights |
| Busca textual, painel sempre aberto | OpenSearch |
| Muitas fontes de segurança padronizadas | Security Lake |
**GuardDuty** analisa CloudTrail, DNS e Flow Logs sozinho e aponta ameaças. Ele **detecta**, e não substitui a guarda dos logs.
> Consulta do CloudTrail no Athena lenta e cara: a resposta é **particionar**, não trocar de ferramenta.
@@ Projection para CloudTrail|https://docs.aws.amazon.com/athena/latest/ug/create-cloudtrail-table-partition-projection.html
@@ Security Lake|https://docs.aws.amazon.com/security-lake/latest/userguide/what-is-security-lake.html`);

I('4.4.5', 'Integrar serviços para registrar em grande volume', T`**Arquitetura de referência**
| Etapa | Serviço | Papel |
| Coleta | CloudWatch agent, Fluent Bit, CloudTrail | Pegar na origem |
| Transporte | Data Firehose, Kinesis | Absorver picos |
| Ajuste | Lambda no Firehose | Limpar, mascarar, converter |
| Guarda | S3 em Parquet, por data | Barato e durável |
| Consulta | Athena, OpenSearch, EMR | Conforme a pergunta |
| Arquivo | Glacier com Object Lock | Exigência legal |
**Quando o EMR entra**: dezenas de terabytes por dia, com cruzamentos pesados, sessões ou ML. O Spark lê tudo em paralelo, com nós Spot.
    logs = spark.read.json("s3://logs/app/2026/09/*/")
    (logs.filter("status >= 500")
         .groupBy("servico", "dia").count()
         .write.mode("overwrite").partitionBy("dia").parquet("s3://logs/resumo/"))
**Logs do próprio EMR**: defina o **log URI** ao criar o cluster. Sem isso, os logs somem com ele. Os arquivos vão para o S3 a cada poucos minutos. O **S3DistCp** junta arquivos pequenos.
| Origem | Caminho pronto para o S3 |
| CloudTrail | Trilha |
| VPC Flow Logs | Direto, em texto ou **Parquet** |
| S3 access logs | Direto, com prefixo por data opcional |
| Redshift | Audit logging |
| Load Balancer | Access logs |
| CloudWatch Logs | Subscription filter com Firehose |
| WAF | Direto, ou por Firehose |
**Reduzir custo**
- Converter JSON em Parquet no Firehose.
- Compactar e particionar por dia, não por minuto.
- Filtrar na origem: não envie DEBUG de produção.
- Classe Essentials (antes, Infrequent Access) para logs pouco lidos.
> OpenSearch para guardar anos de logs é caro. Mantenha poucos dias nele e o resto no S3.
@@ Logs no EMR|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-plan-debugging.html
@@ Flow Logs no S3|https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs-s3.html`);

I('4.5.1', 'Dar permissão para compartilhar dados', T`**Redshift data sharing, os comandos**
    -- Produtor
    CREATE DATASHARE vendas_share;
    ALTER DATASHARE vendas_share ADD SCHEMA vendas;
    ALTER DATASHARE vendas_share ADD ALL TABLES IN SCHEMA vendas;
    GRANT USAGE ON DATASHARE vendas_share TO NAMESPACE 'id-do-consumidor';
    -- Consumidor
    CREATE DATABASE vendas_db FROM DATASHARE vendas_share OF NAMESPACE 'id-do-produtor';
    GRANT USAGE ON DATABASE vendas_db TO ROLE analista;
    SELECT * FROM vendas_db.vendas.pedidos;
| Alcance | Passo extra |
| Mesma conta | Nenhum |
| Outra conta | GRANT ... TO ACCOUNT, o produtor **autoriza** e o consumidor **associa** |
| Outra região | Também, com custo de transferência |
- Funciona em nós RA3, RG e Serverless. Entre contas, os dois lados precisam estar **cifrados**.
- Tabelas novas só entram sozinhas com **SET INCLUDENEW = TRUE**.
- O compartilhamento também pode permitir **gravação**, se concedida.
- O produtor pode compartilhar uma **view** para expor só parte dos dados.
- O consumidor usa a própria computação e não pesa no produtor.
**Lake Formation entre contas**
- Conceda à conta, à organização ou direto a uma role externa.
- O **RAM** envia o convite. Dentro da mesma organização, pode ser aceito automaticamente.
- O consumidor cria um **resource link** e concede aos seus usuários.
**S3 entre contas**: bucket policy ou access point.
| Pedido | Resposta |
| Dado do Redshift, vivo, em outra conta | Data sharing |
| Tabelas do lago, só algumas colunas | Lake Formation |
| Arquivo único por 1 hora | URL pré-assinada |
| Pessoas pedem e o dono aprova | SageMaker Catalog |
| Colaborar sem ver o dado bruto do outro | **AWS Clean Rooms** |
@@ Data sharing|https://docs.aws.amazon.com/redshift/latest/dg/datashare-overview.html
@@ Lake Formation entre contas|https://docs.aws.amazon.com/lake-formation/latest/dg/cross-account-permissions.html`);

I('4.5.2', 'Identificar dados pessoais', T`**Macie**
| Recurso | O que faz |
| Descoberta automática | Analisa amostras todos os dias e dá uma nota de sensibilidade a cada bucket |
| Job de descoberta | Análise completa, única ou agendada, no que você escolher |
| Identificadores gerenciados | Cartão, credencial, documentos de vários países |
| Identificador personalizado | Sua regex, com palavras próximas para reduzir engano |
| Allow list | Ignora valores conhecidos |
| Achados | De **dados sensíveis** e de **política**, como bucket público |
Limites: só o **S3**. Não lê Redshift, RDS nem DynamoDB. Para eles, exporte para o S3 ou use o Glue. Se o objeto usa SSE-KMS com chave sua, dê acesso à role do Macie.
**Macie com Lake Formation, de ponta a ponta**
- O Macie acha CPF em clientes.parquet.
- O achado vai ao **EventBridge**.
- Uma **Lambda** aplica a LF-Tag pii=sim na tabela ou coluna.
- Quem só tem concessão para pii=nao **perde o acesso** na hora.
| Ferramenta | Onde | Quando |
| Macie | S3 parado | Varredura contínua do lago |
| Glue Detect PII | No ETL | Tratar **antes** de gravar |
| Comprehend | Texto livre | Nomes em comentários |
| CloudWatch Logs data protection | Logs | Mascarar |
| DataBrew | Perfil e receita | Analistas |
| Bedrock Guardrails | Entrada e saída de LLM | Aplicações de IA |
**PII e dado sensível**: a LGPD chama de **sensível** o que trata de saúde, religião, origem racial, biometria e outros. Exige mais cuidado que um e-mail.
**Falso positivo existe**: um número de pedido com 11 dígitos parece CPF. Exija palavras próximas ou valide o dígito verificador.
> "Descobrir quais buckets têm dados pessoais": Macie. "Remover durante o ETL": Glue Detect PII.
@@ Macie|https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html
@@ Identificadores próprios|https://docs.aws.amazon.com/macie/latest/user/custom-data-identifiers.html`);

I('4.5.3', 'Impedir cópias em regiões não permitidas', T`**Impedir vale mais que detectar.** A SCP bloqueia antes de acontecer:
    {
      "Version": "2012-10-17",
      "Statement": [{
        "Sid": "SoBrasil",
        "Effect": "Deny",
        "NotAction": ["iam:*", "organizations:*", "sts:*", "route53:*", "cloudfront:*", "support:*"],
        "Resource": "*",
        "Condition": { "StringNotEquals": { "aws:RequestedRegion": ["sa-east-1"] } }
      }]
    }
O **NotAction** libera serviços **globais**, que respondem em us-east-1. Sem ele, o IAM para de funcionar.
**Toda porta de saída de dados**
| Recurso | O que pode copiar para fora | Controle |
| S3 | Replicação CRR, cópia manual | Negar s3:PutReplicationConfiguration, SCP de região |
| RDS e Aurora | Snapshot copiado, réplica, Global Database | SCP de região |
| DynamoDB | Global tables, export, restauração | SCP de região |
| Redshift | Cópia de snapshot, data sharing entre regiões | SCP, negar redshift:EnableSnapshotCopy |
| AWS Backup | Copy action para outra região | Política de backup e SCP |
| Secrets Manager | Réplica | SCP |
| Bedrock | **Cross-region inference** processa em outra região | Usar modelo na região, ou perfil geográfico adequado |
| Kinesis, Lambda | Código que envia para fora | Endpoint policy e revisão |
**Condições úteis**: aws:RequestedRegion (região chamada), aws:ResourceOrgID (só recursos da empresa) e s3:LocationConstraint (onde criar buckets).
**Detectar o que escapou**: regras do AWS Config sobre replicação e snapshots, e CloudTrail para CopySnapshot e CreateGlobalTable.
**Control Tower**: o controle de **Region deny** aplica isso pronto. **Backup policies** do Organizations padronizam as cópias.
> A SCP não vale para a **conta de gerenciamento**. Não coloque dados nela.
@@ Exemplo de SCP por região|https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps_examples.html
@@ RequestedRegion|https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html`);

I('4.5.4', 'Ver mudanças de configuração', T`**AWS Config**
| Peça | O que é |
| Configuration recorder | Grava as mudanças. Precisa estar **ligado** |
| Configuration item | A foto do recurso em um momento |
| Timeline | A sequência de mudanças |
| Regra gerenciada | Pronta, como s3-bucket-server-side-encryption-enabled |
| Regra personalizada | Com Lambda ou **Guard** |
| Conformance pack | Conjunto de regras para uma norma |
| Aggregator | Visão de várias contas e regiões |
| Remediação | Documento do Systems Manager, manual ou automática |
**Quando a regra avalia**: a cada **mudança** do recurso, ou **periodicamente**.
**Perguntas e respostas**
| Pergunta | Serviço |
| Como estava o security group em 3 de setembro? | Config, timeline |
| Quem o alterou? | CloudTrail, com atalho na timeline |
| Quais buckets estão públicos agora? | Config, regra ou consulta avançada |
| Impedir que fique público | S3 Block Public Access, SCP |
**Consulta avançada**
    SELECT resourceId, awsRegion, configuration.storageEncrypted
    WHERE resourceType = 'AWS::RDS::DBInstance'
      AND configuration.storageEncrypted = false
**Regras úteis em dados**
| Regra | Verifica |
| s3-bucket-public-read-prohibited | Leitura pública |
| s3-bucket-versioning-enabled | Versionamento |
| rds-storage-encrypted | Criptografia |
| redshift-cluster-configuration-check | Criptografia e auditoria |
| cloudtrail-enabled | Trilha ativa |
**Exemplo de ponta a ponta**: alguém remove a criptografia obrigatória, a regra marca NON_COMPLIANT, o Config aciona a remediação, o Systems Manager corrige e o SNS avisa.
**O Config não impede**: a mudança acontece e é apontada depois. Ele também **não registra o conteúdo** dos dados.
**Custo**: por item registrado e por avaliação. Você pode escolher só alguns tipos de recurso.
@@ Conceitos|https://docs.aws.amazon.com/config/latest/developerguide/config-concepts.html
@@ Regras gerenciadas|https://docs.aws.amazon.com/config/latest/developerguide/managed-rules-by-aws-config.html`);

I('4.5.5', 'Manter a soberania dos dados', T`| Termo | Pergunta |
| **Residência** | Em que lugar o dado fica guardado? |
| **Soberania** | Que leis valem sobre ele, e quem o controla? |
| **Localização** | A lei obriga a manter no país? |
Um dado pode **residir** no Brasil e ainda assim estar sujeito a exigências de outro país.
**Quatro controles que se somam**
| Controle | Como |
| Onde fica | Escolher a região, SCP, Control Tower |
| Quem acessa | IAM, Lake Formation, sem acesso de operadores externos |
| Quem tem a chave | KMS com chave sua, **External Key Store (XKS)** ou CloudHSM |
| Como provar | CloudTrail, Config, **AWS Artifact** (relatórios de conformidade) |
**XKS**: a chave fica em um gerenciador **fora da AWS**. Se você desligar o acesso, ninguém decifra. Em troca, a disponibilidade e a latência passam a depender do seu sistema.
**Opções de infraestrutura**
| Opção | Para |
| Região | O caso comum |
| Local Zone | Mais perto do usuário |
| **Outposts** | Equipamento da AWS no seu prédio |
| Dedicated Local Zones | Infraestrutura exclusiva para um cliente |
| AWS European Sovereign Cloud | Nuvem separada, na União Europeia |
| GovCloud | Governo dos Estados Unidos |
**O que é fácil esquecer**
- **Backups, réplicas e logs** também são dados.
- **Metadados**: nomes de tabelas e etiquetas não devem conter dados pessoais.
- **Serviços globais** guardam configuração fora da região.
- **Equipe de suporte** em outro país acessando o dado.
- **Terceiros** e SaaS para onde você exporta.
**Transferência entre países**: LGPD e GDPR não proíbem sempre. Exigem base legal e garantias, como cláusulas contratuais. A decisão é jurídica.
> "O provedor não pode ter acesso técnico às chaves": XKS. "Dados precisam ficar no prédio da empresa": Outposts.
@@ External key store|https://docs.aws.amazon.com/kms/latest/developerguide/keystore-external.html
@@ Residência com Control Tower|https://docs.aws.amazon.com/controltower/latest/controlreference/data-residency-controls.html`);

I('4.5.6', 'Acesso por projetos no SageMaker Catalog', T`**Do pedido ao acesso**
| Passo | Quem | O que acontece |
| 1. Publicar | Projeto produtor | O ativo aparece na busca |
| 2. Buscar | Projeto consumidor | Vê a descrição, **não os dados** |
| 3. Assinar | Consumidor | Informa a justificativa |
| 4. Decidir | Dono do ativo | Aprova, aprova com filtro ou recusa |
| 5. Conceder (**fulfillment**) | Automático | Permissão no Lake Formation ou no Redshift |
| 6. Usar | Consumidor | Consulta no Athena ou no Redshift |
| 7. Revogar | Dono | O acesso é retirado |
**O acesso é do projeto**, não da pessoa. Quem entra no projeto recebe. Quem sai perde. Isso resolve o caso de "a pessoa mudou de área e continuou com acesso".
**Aprovar só uma parte**: o produtor cria **asset filters** de linhas e colunas e os aplica na aprovação.
**Ativos gerenciados e não gerenciados**
| | Gerenciado | Não gerenciado |
| Exemplos | Tabelas do Glue com Lake Formation, tabelas e views do Redshift | Arquivo solto, painel externo |
| Concessão | Automática | Um evento no EventBridge avisa, e **você** concede |
**Pré-requisito comum**: para a concessão automática, a tabela do Glue precisa ser administrada pelo **Lake Formation**. Com IAMAllowedPrincipals, use o modo híbrido ou remova-o.
**Aprovação automática**: pode ser ativada por ativo, para dados sem risco.
**Regras de metadados**: obrigam a preencher campos, como finalidade, ao publicar ou assinar.
| Problema | Solução |
| Analista não acha o dado | Publicar com glossário |
| Pedido de acesso por e-mail | Assinatura |
| Dado sensível em parte da tabela | Asset filter |
| Saber quem usa o quê | Lista de assinaturas |
> Lake Formation é o **mecanismo** da permissão. O SageMaker Catalog é o **processo** em volta: descobrir, pedir, aprovar.
@@ Assinar e aprovar|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/discover-data.html`);

I('4.5.7', 'Governança e padrões de compartilhamento', T`**Um framework de governança responde**
| Pilar | Pergunta | Na AWS |
| Propriedade | Quem responde por este dado? | SageMaker Catalog |
| Catálogo | O que existe e o que significa? | Glue Data Catalog, SageMaker Catalog |
| Qualidade | Dá para confiar? | Glue Data Quality |
| Segurança | Quem pode ver? | Lake Formation, IAM, KMS |
| Privacidade | Há dado pessoal? | Macie |
| Linhagem | De onde veio? | SageMaker Catalog |
| Ciclo de vida | Até quando guardar? | S3 Lifecycle, Backup |
| Auditoria | Como provar? | CloudTrail, Config, Audit Manager |
**Papéis**
| Papel | Responsabilidade |
| Data owner | Decide acesso e uso |
| Data steward | Definições e qualidade no dia a dia |
| Data custodian | Opera e protege: a engenharia |
| Consumidor | Usa conforme as regras |
**Padrões de compartilhamento**
| Padrão | Como | Troca |
| Centralizado | Uma conta com dados e permissões | Controle forte, vira gargalo |
| **Hub and spoke** | Conta central com o catálogo e as permissões. Dados nas contas produtoras | Equilíbrio, o mais comum com Lake Formation |
| Data mesh | Cada domínio cuida do seu produto de dados | Escala, exige maturidade |
| Ponto a ponto | Cada par combina entre si | Rápido no início, confuso com muitos |
**Quatro princípios do data mesh**: propriedade por domínio, dado como produto, plataforma self-service e governança **federada**.
**Lago, warehouse ou lakehouse?**
| | Data lake | Warehouse | Lakehouse |
| Dados | Qualquer formato | Estruturados | Os dois |
| Schema | Na leitura | Na gravação | Tabelas abertas (Iceberg) |
| AWS | S3, Glue, Athena | Redshift | SageMaker lakehouse, com S3 Tables e Redshift |
**Classificar** em público, interno, confidencial e restrito, e ligar cada nível a controles concretos, evita discutir caso a caso.
> "Várias áreas, cada uma dona dos seus dados, com regras centrais": data mesh com Lake Formation e SageMaker Catalog.
@@ Data mesh na AWS|https://docs.aws.amazon.com/prescriptive-guidance/latest/strategy-data-mesh/introduction.html`);
