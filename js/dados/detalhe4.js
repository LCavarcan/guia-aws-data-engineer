// Teoria detalhada: habilidades oficiais do Domínio 4.
I('4.1.1', 'Atualizar security groups de VPC', T`Pense em um prédio. A **network ACL** é a portaria: vale para todo o andar e confere quem entra e quem sai. O **security group** é a porta do apartamento: cada recurso tem a sua, e quem entrou como convidado pode sair sem pedir de novo.
| | Security group | Network ACL |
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
**Caso resolvido**: um job do Glue dá **timeout** ao gravar no Redshift.
- Timeout indica rede. Se fosse senha, a resposta viria rápido, com erro de autenticação.
- O security group do Redshift aceita a porta 5439 só do IP de um escritório.
- Acrescente uma regra de entrada: porta 5439, origem **sg-glue**.
- O sg-glue tem a autorreferência? Sem ela, os workers não conversam entre si.
- As duas sub-redes têm rota entre si? Na mesma VPC, sempre têm.
- Rode de novo. A regra vale na hora.
**Ler uma linha do VPC Flow Logs**
| Campo | Valor | Significa |
| srcaddr | 10.0.1.25 | O worker do Glue |
| dstaddr | 10.0.2.40 | O Redshift |
| dstport | 5439 | A porta do banco |
| action | REJECT | Bloqueado por security group ou NACL |
Se não aparece **nenhuma** linha, o pacote nem saiu: veja a rota e a saída do security group de origem. Se há ACCEPT na ida e REJECT na volta, a culpa é da **NACL**, que não guarda estado.
**As portas efêmeras**: quem chama usa uma porta alta e aleatória para receber a resposta. Uma NACL restrita precisa liberar a faixa de 1024 a 65535 na volta. O security group dispensa isso.
**Bloquear um IP específico**: security group **não nega**. Use a network ACL, com uma regra de número menor que a regra que permite.
**Limpeza com cuidado**: antes de apagar uma regra antiga, veja nos Flow Logs se alguém ainda a usa. Descreva cada regra ao criar. Daqui a um ano, ninguém lembrará de quem era aquele IP.
> Abrir 0.0.0.0/0 na porta do banco "resolve" e é sempre a alternativa errada.
@@ Regras|https://docs.aws.amazon.com/vpc/latest/userguide/security-group-rules.html
@@ Reachability Analyzer|https://docs.aws.amazon.com/vpc/latest/reachability/what-is-reachability-analyzer.html`);

I('4.1.2', 'Criar grupos, roles, endpoints e serviços', T`Três perguntas organizam a identidade na AWS: **quem é** (usuário, serviço ou aplicação), **por onde entra** (console, código ou rede) e **por quanto tempo** (sempre ou por uma hora). A resposta preferida é quase sempre a temporária.
**Usuário, grupo ou role?**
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
**Caso resolvido**: montar o acesso de uma equipe de dados nova, com 12 pessoas.
- As pessoas entram pelo **IAM Identity Center**, com o login da empresa.
- Um **permission set** "Engenharia" define o que podem fazer. No fundo, ele vira uma role em cada conta.
- Cada job tem sua **própria role**: job-vendas, job-estoque. Se uma vaza, o dano é pequeno.
- Um programa no GitHub Actions publica o código por **OIDC**, sem chave guardada.
- Alguém saiu? Remova do diretório da empresa, e o acesso acaba em todas as contas.
**Por que não uma role única para todos os jobs?** Porque ela acumula tudo de que cada um precisa. O job de estoque passaria a ler salários. E, no CloudTrail, todos pareceriam a mesma pessoa.
**Gateway ou interface para o S3?**
| Situação | Escolha |
| Recursos dentro da VPC | **Gateway**, sem custo |
| Servidor no data center, por VPN ou Direct Connect | **Interface** |
| Outra VPC, por peering ou Transit Gateway | **Interface** |
**Conta do NAT**: 10 TB por mês do S3 passando por um NAT gateway pagam processamento por GB. O gateway endpoint elimina essa parcela, só acrescentando uma rota. "Reduzir o custo do NAT com tráfego de S3" é uma questão pronta.
**Criou o endpoint e não funciona?**
| Tipo | Verifique |
| Gateway | A tabela de rotas da **sub-rede certa** foi associada? |
| Interface | O security group do endpoint aceita **443**? O DNS privado está ligado? |
| Os dois | A endpoint policy permite aquele bucket? |
@@ Endpoints|https://docs.aws.amazon.com/vpc/latest/privatelink/concepts.html
@@ Boas práticas do IAM|https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html`);

I('4.1.3', 'Criar e trocar credenciais', T`Uma senha é um segredo que envelhece: quanto mais tempo existe, mais gente e mais sistemas a viram. **Rotacionar** é limitar a validade do que vazou sem você saber. O desafio é trocar sem derrubar quem está usando.
**Rotação no Secrets Manager, passo a passo** (com Lambda)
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
**Alternating users, com nomes**
| Momento | app_a | app_b | Segredo aponta para |
| Hoje | Senha 1, em uso | Senha antiga | app_a |
| Rotação 1 | Senha 1, ainda válida | Senha 2, nova | app_b |
| Rotação 2 | Senha 3, nova | Senha 2, ainda válida | app_a |
Quem buscou o segredo antes da troca continua conectado com o usuário anterior. Por isso não há queda.
**Código que aguenta a troca**
    def conectar():
        try:
            return abrir(ler_segredo(cache=True))
        except ErroDeAutenticacao:
            return abrir(ler_segredo(cache=False))
A senha guardada falhou? Busque a atual **uma vez** e tente de novo.
**Caso resolvido**: a rotação falha sempre na etapa setSecret.
- createSecret funcionou: a Lambda alcança o Secrets Manager.
- setSecret precisa entrar no **banco**. A Lambda está fora da VPC dele, ou o security group não a aceita.
- Coloque a Lambda na VPC, em sub-rede privada, e libere a porta do banco para o grupo dela.
- Agora createSecret passa a falhar? Dentro da VPC, falta o **interface endpoint** do Secrets Manager.
**Com que frequência?** O Secrets Manager aceita rotação a cada **4 horas**, no mínimo. O valor certo vem da norma da empresa.
**Trocar a access key de um usuário IAM**
- Criar a segunda chave.
- Atualizar todos os lugares que usam a primeira.
- Conferir no **last used** se a antiga parou de ser usada.
- **Desativar**, esperar alguns dias e só então apagar. Desativar tem volta, apagar não.
**Chave no repositório público?** Desative na hora, crie outra e veja no CloudTrail o que foi feito com ela. Apagar o commit não resolve: alguém já pode ter copiado.
> "Trocar senhas automaticamente, com menor esforço": Secrets Manager. Melhor ainda é **não ter senha**: autenticação por IAM.
@@ Rotação|https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotate-secrets_lambda.html
@@ Estratégias|https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotation-strategy.html
@@ Agenda da rotação|https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotate-secrets_schedule.html`);

I('4.1.4', 'Configurar roles para acesso', T`Uma role é um **uniforme**. Ninguém nasce com ele: veste, trabalha e devolve. A trust policy diz quem tem a chave do armário. A política de permissões diz quais portas o uniforme abre.
**Uma role tem dois lados.** A trust policy diz **quem assume**. A de permissões diz **o que faz**.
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
**O que acontece ao assumir uma role**
- Um serviço ou uma pessoa chama **sts:AssumeRole**.
- O STS lê a trust policy. O principal está nela? A condição bate?
- O STS devolve três valores: access key, secret key e **session token**, com hora para vencer.
- As chamadas seguintes usam **só** as permissões da role. As da pessoa ficam suspensas.
**Role entre contas, completa**. Uma empresa parceira (222222222222) precisa ler seu bucket:
    { "Version": "2012-10-17",
      "Statement": [{
        "Effect": "Allow",
        "Principal": { "AWS": "arn:aws:iam::222222222222:root" },
        "Action": "sts:AssumeRole",
        "Condition": { "StringEquals": { "sts:ExternalId": "contrato-8841" } } }] }
- Na sua conta: a role, com essa trust policy e s3:GetObject no bucket.
- Na conta da parceira: a pessoa precisa de permissão para sts:AssumeRole nesse ARN.
- Falta um dos lados? AccessDenied.
**Por que o ExternalId?** A parceira atende muitos clientes com o mesmo sistema. Um cliente mal-intencionado poderia informar o ARN da **sua** role como se fosse dele. O código único do contrato impede.
**Qual role falta?**
| Erro | Olhe |
| Não consigo criar o job: iam:PassRole | A permissão da **pessoa** |
| O job inicia e falha ao ler o S3 | A **role do job** |
| O serviço não pode assumir a role | A **trust policy** |
| COPY do Redshift falha com role correta | A role foi **associada** ao cluster? |
| Lambda não é chamada pelo S3 | A **resource-based policy** da função |
**EC2 sem chave**: o instance profile entrega credenciais pelo serviço de metadados. Exija o **IMDSv2**, que pede um token e dificulta o roubo por um site vulnerável na mesma máquina.
@@ PassRole|https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_passrole.html
@@ Confused deputy|https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html`);

I('4.1.5', 'Aplicar políticas a roles, endpoints e serviços', T`Uma permissão pode ser escrita em vários lugares: na pessoa, no recurso, na porta de rede e na organização. A decisão final junta todos. A regra de ouro: **um Deny explícito em qualquer lugar vence**, e sem nenhum Allow a resposta é não.
| Tipo | Fica em | Tem Principal? |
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
**Caso resolvido**: a pessoa tem s3:GetObject no IAM e recebe AccessDenied. Investigue em ordem:
| Pergunta | Onde |
| A SCP da organização permite? | Organizations |
| Há um permissions boundary? | Na role |
| A bucket policy tem um Deny? | S3 |
| O caminho passa por um VPC endpoint com política? | VPC |
| O objeto usa SSE-KMS? A key policy permite? | KMS |
| É outra conta? A bucket policy dela permite? | S3 |
A mensagem de erro costuma dizer se foi um Deny explícito e de que **tipo** de política. Leia até o fim.
**Boundary com números**: a role tem uma política com S3 e Glue, e o boundary permite S3 e Athena. O que ela pode? Só **S3**, que está nos dois. O boundary **não concede** nada: só limita.
**Access point ou uma bucket policy grande?** Dez equipes em um bucket geram uma política longa, que ninguém quer editar. Com access points, cada equipe tem um endereço e uma política de poucas linhas:
    { "Version": "2012-10-17", "Statement": [{
        "Effect": "Allow",
        "Principal": { "AWS": "arn:aws:iam::111111111111:role/Financeiro" },
        "Action": "s3:GetObject",
        "Resource": "arn:aws:s3:us-east-1:111111111111:accesspoint/financeiro/object/vendas/*" }] }
Repare em **/object/** no ARN. Esquecê-lo é um erro comum.
**S3 Access Grants**: quando o acesso é por **pessoa do diretório corporativo** e por prefixo, ele concede leitura ou gravação direto a usuários e grupos do Identity Center, sem uma role para cada um.
**Impedir vazamento**: uma pessoa com acesso legítimo copia dados para um bucket pessoal. O IAM dela permite. Quem barra é a **endpoint policy** com aws:ResourceOrgID, que só deixa falar com buckets da empresa.
@@ Tipos de política|https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies.html
@@ Access Points|https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-points-policies.html
@@ S3 Access Grants|https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-grants.html`);

I('4.1.6', 'Serviços gerenciados e não gerenciados', T`"Gerenciado" não quer dizer "seguro por completo". Quer dizer que **uma parte** do trabalho saiu das suas mãos. Saber exatamente qual parte evita dois erros: refazer o que a AWS já faz, e esperar dela o que é seu.
**Quem cuida de quê**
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
**Caso resolvido**: saiu uma falha grave no sistema operacional. O que você precisa fazer?
| Onde roda | Sua tarefa |
| PostgreSQL em EC2 | Aplicar a correção no sistema, reiniciar, testar |
| RDS | Conferir a janela de manutenção e aplicar a atualização pendente |
| EMR | Usar uma versão ou imagem corrigida, e recriar os clusters antigos |
| Contêiner no Fargate | O host é da AWS. A **imagem** é sua: reconstrua |
| Lambda com runtime da AWS | Nada no runtime. As **bibliotecas** que você empacotou são suas |
| S3, DynamoDB, Athena | Nada |
**Autenticação muda conforme o modelo**
| | Não gerenciado em EC2 | Gerenciado |
| Entrar na máquina | SSH ou, melhor, **Session Manager**, sem porta aberta | Em geral, não existe |
| Entrar no banco | Usuário e senha do banco | IAM, Secrets Manager, Identity Center |
| Quem registra o acesso | Você configura | CloudTrail para a API, e logs do serviço |
**Session Manager** abre um terminal na instância pelo IAM, sem porta 22, sem chave SSH e com registro da sessão. É a resposta para "acessar instâncias privadas sem bastion".
**Conta honesta**: um Kafka próprio em 3 máquinas custa 300 por mês, e o MSK, 500. A equipe gasta 10 horas por mês com correções, discos e incidentes. Se a hora custa 50, o próprio sai por **800**. Os números são inventados, mas a parcela esquecida é real.
**Migrar aos poucos**: um banco em EC2 pode ir para o RDS com DMS. A aplicação só troca o endereço. O código continua igual, porque o motor é o mesmo.
> "Minimizar esforço operacional" elimina quase sempre a alternativa com EC2.
@@ Responsabilidade compartilhada|https://docs.aws.amazon.com/whitepapers/latest/aws-risk-and-compliance/shared-responsibility-model.html
@@ RDS Custom|https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-custom.html`);

I('4.1.7', 'Domínios, unidades e projetos no Unified Studio', T`Em uma empresa grande, o problema não é falta de ferramenta: é cada equipe configurar a sua. O Unified Studio dá um **endereço único** e divide a organização em caixas, com regras em cada nível. Entender as caixas é entender o serviço.
**A hierarquia**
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
**Caso resolvido**: uma rede de lojas com áreas de Vendas e RH.
- **Um domínio**: Loja Brasil. Todos entram com o login da empresa.
- **Duas unidades**: Vendas e RH. No RH, só a coordenação pode criar projetos.
- **Projeto** Previsão de demanda, em Vendas: três analistas como contributors e uma pessoa como owner.
- O **project profile** entrega, já prontos, um banco no catálogo, acesso ao Athena e notebooks.
- O projeto precisa do número de funcionários por loja, que é do RH. Uma analista **assina** o ativo. O RH aprova sem a coluna de salário.
- O projeto acabou: remova o projeto, e os acessos dele vão junto.
**Por que o acesso é do projeto, e não da pessoa?**
| Situação | Acesso por pessoa | Acesso por projeto |
| Entra alguém | Refazer 15 permissões | Incluir como membro |
| Muda de área | Alguém precisa lembrar de tirar | Sai do projeto, perde tudo |
| Auditoria | 200 listas | Uma lista por projeto |
**Unidade ou projeto?** A unidade reflete o **organograma** e dura anos. O projeto reflete um **objetivo** e pode acabar. Criar uma unidade para cada iniciativa enche a árvore. Pôr a empresa toda em um projeto acaba com o isolamento.
**Por baixo do capô**: o projeto usa roles do IAM, Glue Data Catalog, Lake Formation e Redshift. As permissões continuam sendo as desses serviços. O estúdio as cria e organiza.
**Papéis**: owner administra membros e assinaturas. Contributor trabalha com os dados. Dê owner a **duas** pessoas, para o projeto não ficar sem dono nas férias de alguém.
> O domínio do SageMaker Unified Studio não é um domínio de DNS nem o domínio antigo do SageMaker Studio.
@@ Domínios|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/adminguide/working-with-domains.html
@@ Conceitos|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/concepts.html`);

I('4.2.1', 'Criar políticas IAM personalizadas', T`Uma política do IAM é uma frase: **quem** pode fazer **o quê**, em **qual recurso**, **sob que condição**. Escrever bem é completar as quatro partes. A maioria das políticas perigosas deixou alguma em branco, ou seja, com asterisco.
**Quando a política gerenciada não serve**: ela é ampla demais (AmazonS3FullAccess vale para todos os buckets) ou faltam ações.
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
**Escrever uma política do zero**: "analistas consultam a tabela vendas no Athena, só pelo workgroup deles".
- **Athena**: iniciar e ler consultas, no ARN do workgroup analistas.
- **Glue**: GetTable, GetDatabase e GetPartitions, no catálogo, no banco e na tabela.
- **S3 dos dados**: GetObject em dados/vendas/* e ListBucket no bucket.
- **S3 dos resultados**: GetObject, PutObject e ListBucket, mais GetBucketLocation.
- **KMS**: Decrypt e GenerateDataKey, se houver chave própria.
    { "Version": "2012-10-17", "Statement": [
      { "Sid": "Consultar", "Effect": "Allow",
        "Action": ["athena:StartQueryExecution", "athena:GetQueryExecution",
                   "athena:GetQueryResults", "athena:StopQueryExecution"],
        "Resource": "arn:aws:athena:us-east-1:111111111111:workgroup/analistas" },
      { "Sid": "Resultados", "Effect": "Allow",
        "Action": ["s3:GetObject", "s3:PutObject"],
        "Resource": "arn:aws:s3:::resultados/analistas/*" } ] }
Faltam os blocos do Glue, da listagem e dos dados. Tente escrevê-los antes de olhar o item 4.2.6.
**O ARN certo para cada ação**
| Ação | Recurso |
| s3:ListBucket | arn:aws:s3:::dados |
| s3:GetObject | arn:aws:s3:::dados/* |
| dynamodb:Query em um índice | O ARN da tabela **mais /index/nome** |
| kms:Decrypt | O ARN da chave, e não o alias |
**Limites de tamanho**: 6.144 caracteres em uma política gerenciada, e 10.240 no total das inline de uma role. Está estourando? Agrupe recursos por prefixo ou use tags, em vez de listar um a um.
**Gerenciada ou inline?** Prefira a **gerenciada por você**: tem versões e pode voltar atrás. A inline serve quando a permissão só faz sentido para aquela identidade e deve morrer com ela.
@@ Elementos|https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements.html
@@ Gerenciadas e inline|https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_managed-vs-inline.html
@@ Cotas do IAM|https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_iam-quotas.html`);

I('4.2.2', 'Guardar credenciais de aplicações e bancos', T`Senha no código é senha na mão de quem lê o código, o backup do código e o histórico do Git. Um **cofre** separa as duas coisas: o código sabe o **nome** do segredo, e só a role certa consegue o valor.
| | Secrets Manager | Parameter Store Standard | Parameter Store Advanced |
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
**Caso resolvido**: um job do Glue tem usuário e senha do banco nos parâmetros.
- Problema: quem pode ver o job lê a senha. Ela também pode aparecer em logs.
- Crie o segredo no Secrets Manager e **troque a senha**, porque a antiga já foi exposta.
- Na conexão do Glue, aponte para o ARN do segredo e apague os parâmetros.
- Dê à role do job só este acesso:
    { "Effect": "Allow", "Action": "secretsmanager:GetSecretValue",
      "Resource": "arn:aws:secretsmanager:us-east-1:111111111111:secret:prod/vendas-*" }
O asterisco no fim existe porque o Secrets Manager acrescenta seis caracteres aleatórios ao nome.
- Ligue a rotação e teste uma execução depois da primeira troca.
**Decidir pelo enunciado**
| O enunciado fala em | Resposta |
| Rotação automática, banco | Secrets Manager |
| Endereço, nome de tabela, configuração | Parameter Store |
| Menor custo, sem rotação, valor pequeno e secreto | Parameter Store com **SecureString** |
| Outra conta precisa ler | Secrets Manager, ou parâmetro Advanced pelo RAM |
| Nenhuma senha | Autenticação do IAM no RDS, ou role |
**Autenticação do IAM no RDS**: a aplicação pede um **token** que vale 15 minutos e o usa no lugar da senha. Não há segredo para guardar. Para muitas conexões por segundo, combine com o RDS Proxy.
**Token já conectado cai em 15 minutos?** Não. Ele só vale para **abrir** a conexão. A que está aberta continua.
**Onde segredos escapam**: prints em log, mensagens de erro com a string de conexão, notebooks salvos com o resultado e imagens de contêiner. Procure também nesses lugares.
> Configuração simples, sem custo: Parameter Store. Senha de banco com troca automática: Secrets Manager.
@@ Parameter Store|https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html
@@ Acesso entre contas|https://docs.aws.amazon.com/secretsmanager/latest/userguide/auth-and-access_examples_cross.html
@@ Autenticação do IAM no RDS|https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.IAMDBAuth.html`);

I('4.2.3', 'Dar acesso a usuários, grupos e roles no banco', T`O IAM leva a pessoa até a **porta** do banco. Dentro dele, quem manda são os comandos do próprio banco: GRANT e REVOKE. As duas camadas são separadas, e um acesso negado pode vir de qualquer uma.
**Redshift: quatro níveis**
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
**Caso resolvido**: montar os acessos de um schema de vendas.
    CREATE ROLE leitura_vendas;
    GRANT USAGE ON SCHEMA vendas TO ROLE leitura_vendas;
    GRANT SELECT FOR TABLES IN SCHEMA vendas TO ROLE leitura_vendas;
    CREATE ROLE analista;
    GRANT ROLE leitura_vendas TO ROLE analista;
    GRANT ROLE analista TO ana;
- Ana recebe analista, que herda leitura_vendas.
- Uma tabela nova já entra, por causa do FOR TABLES IN SCHEMA.
- Bruno mudou de área? REVOKE ROLE analista FROM bruno. Um comando.
**"Permission denied" no Redshift: qual?**
| Mensagem | Falta |
| permission denied for schema vendas | USAGE no schema |
| permission denied for relation pedidos | SELECT na tabela |
| permission denied for language ou function | EXECUTE ou USAGE na função |
O mais comum é dar SELECT e esquecer o **USAGE**.
**RLS, CLS e DDM juntos**: Ana, vendedora do Sul, consulta clientes.
| Recurso | O que muda para ela |
| Row-level security | Só vê linhas do Sul |
| Column-level (GRANT em colunas) | Não vê salário. SELECT * dá **erro** |
| Dynamic data masking | Vê o CPF como XXX.XXX.XXX-01 |
**Prioridade no mascaramento**: se duas políticas valem para a mesma pessoa, aplica-se a de **maior prioridade**. O padrão é 0. Dê uma prioridade maior à regra do cargo que pode ver mais.
**DynamoDB por usuário**: a condição LeadingKeys compara a partition key com quem está logado. Cada cliente só lê os próprios itens, mesmo com a mesma role. Para funcionar, a partition key precisa **ser** o id da pessoa. É mais um motivo para pensar em acesso ao modelar.
@@ GRANT|https://docs.aws.amazon.com/redshift/latest/dg/r_GRANT.html
@@ Segurança por linha|https://docs.aws.amazon.com/redshift/latest/dg/t_rls.html
@@ Acesso fino no DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/specifying-conditions.html`);

I('4.2.4', 'Gerenciar permissões com Lake Formation', T`No S3 puro, a permissão é por **arquivo**: ou a pessoa lê o Parquet inteiro, ou não lê nada. O Lake Formation sobe um nível e fala em **tabelas, colunas e linhas**. Ele é o GRANT do data lake.
**Como uma consulta é autorizada**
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
**Ligar o Lake Formation em um lago que já existe**
- Escolha um **administrador** do data lake.
- **Registre** o local do S3, com uma role que leia e grave ali.
- Conceda as permissões às pessoas e aos jobs que já usam as tabelas. Liste antes, para não esquecer ninguém.
- Só então retire **IAMAllowedPrincipals** das tabelas. Esse grupo significa "quem o IAM deixar, passa".
- Remova o s3:GetObject direto das pessoas.
- Teste com um usuário comum, e não com o administrador.
Inverter a ordem (retirar primeiro, conceder depois) derruba os jobs. O **modo híbrido** ajuda na transição: as pessoas escolhidas usam o Lake Formation, e as demais seguem com o IAM.
**Caso resolvido**: "analistas do Sul veem só pedidos do Sul, sem o CPF".
- Crie o data filter so_sul, como no exemplo, com o filtro de linha e a coluna excluída.
- Conceda SELECT com esse filtro à role AnalistaSul.
- A consulta SELECT * FROM pedidos funciona: devolve menos linhas e uma coluna a menos.
**Lake Formation, IAM ou bucket policy?**
| Necessidade | Use |
| Coluna, linha, tabela | Lake Formation |
| Arquivos que não são tabela, como imagens | IAM ou bucket policy |
| Quem pode usar o Athena | IAM |
| Negar acesso sem TLS | Bucket policy |
**Permissão que a pessoa tem sem você ter dado**: quem **cria** uma tabela ganha todas as permissões nela. Crie com a role do pipeline, e não com o usuário de alguém.
**DESCRIBE sem SELECT**: a pessoa vê que a tabela existe e suas colunas, mas não os dados. É útil para quem precisa descobrir o que pedir.
@@ Como funciona|https://docs.aws.amazon.com/lake-formation/latest/dg/how-it-works.html
@@ Filtros|https://docs.aws.amazon.com/lake-formation/latest/dg/data-filtering.html
@@ Referência|https://docs.aws.amazon.com/lake-formation/latest/dg/lf-permissions-reference.html
@@ Modo híbrido|https://docs.aws.amazon.com/lake-formation/latest/dg/hybrid-access-mode.html`);

I('4.2.5', 'Autorização por papel, etiqueta e atributo', T`RBAC pergunta **qual é o seu cargo**. TBAC pergunta **que etiqueta a tabela tem**. ABAC pergunta **se a sua etiqueta combina com a do recurso**. Os três dão o mesmo resultado no primeiro dia. A diferença aparece quando a empresa cresce.
**A mesma regra nos três modelos**: "analistas de vendas leem dados de vendas que não são pessoais".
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
**A conta do crescimento**: 20 equipes e 500 tabelas.
| Modelo | O que manter |
| Permissão por tabela | Até 20 x 500 = 10.000 concessões |
| LF-Tags, com 5 áreas e 2 níveis de sensibilidade | Etiquetas em 500 tabelas e cerca de 20 a 40 concessões |
Quando chega a tabela 501, ela herda as etiquetas do banco, e ninguém mexe em permissões.
**Herança na prática**
| Nível | Etiqueta | Vale |
| Banco vendas | area=vendas, pii=nao | Todas as tabelas |
| Tabela clientes | (nenhuma) | Herda as duas |
| Coluna cpf | pii=sim | **Substitui** só nessa coluna |
Quem tem a concessão area=vendas **e** pii=nao consulta clientes e não vê o cpf.
**Caso resolvido de ABAC**: cada equipe só liga e desliga os próprios jobs.
- As pessoas chegam com a etiqueta projeto=estoque, vinda do login corporativo.
- Os jobs têm a mesma chave de etiqueta.
- **Uma** política para todos: permitir glue:StartJobRun quando as etiquetas forem iguais.
- Projeto novo: etiquete as pessoas e os jobs. A política não muda.
- Exija a etiqueta na criação com **aws:RequestTag**, para ninguém criar um job sem dono.
**Confusão comum**: **LF-Tag** e **tag da AWS** são coisas diferentes. A LF-Tag vive no Lake Formation e vale para bancos, tabelas e colunas do catálogo. A tag comum fica em recursos da AWS e é usada pelo IAM e pelo faturamento.
**Podem conviver**: RBAC para cargos fixos, como auditoria. LF-Tags para o lago. ABAC para recursos por projeto.
**Cuidado com etiquetas livres**: Vendas, vendas e VENDAS são três valores. Defina uma lista permitida. As LF-Tags já exigem criar os valores antes.
@@ LF-Tags|https://docs.aws.amazon.com/lake-formation/latest/dg/tag-based-access-control.html
@@ ABAC|https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction_attribute-based-access-control.html`);

I('4.2.6', 'Escrever políticas de menor privilégio', T`Menor privilégio não é desconfiar das pessoas. É limitar o **tamanho do estrago** quando algo dá errado: uma chave vazada, um script com defeito, um clique no lugar errado. Se o job só lê vendas, o pior caso é alguém ler vendas.
Dar só o necessário, pelo tempo necessário.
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
**Caso resolvido**: um job usa uma role com AdministratorAccess "porque funcionou".
- Veja o **last accessed**: em 90 dias, ele usou S3, Glue, KMS e CloudWatch Logs. Os outros serviços podem sair já.
- **Gere a política** no Access Analyzer com o CloudTrail do período. Ela lista as ações usadas.
- Ajuste os **recursos** à mão, porque a geração pode deixar lacunas a preencher.
- Atenção: s3:GetObject é evento de dados. Confira à mão se ele aparece na política gerada.
- Troque em **teste**, rode o fluxo completo, inclusive a carga mensal e a de erro.
- Troque em produção, e mantenha a versão antiga da política por alguns dias.
**O job raro**: a política gerada com 30 dias de uso não vê o fechamento **anual**. Pergunte ao dono antes de cortar.
**Boundary: delegar sem perder o controle**. A equipe pode criar roles, com uma condição:
    { "Effect": "Allow", "Action": ["iam:CreateRole", "iam:PutRolePolicy", "iam:AttachRolePolicy"],
      "Resource": "arn:aws:iam::111111111111:role/dados-*",
      "Condition": { "StringEquals": {
        "iam:PermissionsBoundary": "arn:aws:iam::111111111111:policy/teto-dados" } } }
Uma role criada sem o teto é recusada. Mesmo que a equipe escreva uma política ampla, o que vale é a interseção com o teto.
**Sinais de alerta em uma alternativa**
| Trecho | Por que desconfiar |
| "Action": "*" ou "s3:*" | Inclui apagar e mudar políticas |
| AmazonS3FullAccess para ler um prefixo | Amplo demais |
| Usuário IAM com access key para um serviço | Deveria ser role |
| Bucket público "por um tempo" | Nunca é a resposta |
**Acesso de emergência**: tenha uma role poderosa, com MFA, sessão curta e um **alarme** a cada uso. É melhor que permissões altas permanentes "por garantia".
> Entre duas alternativas que funcionam, a certa tem Action e Resource específicos. Asterisco sozinho é sinal de alternativa errada.
@@ Gerar políticas|https://docs.aws.amazon.com/IAM/latest/UserGuide/access-analyzer-policy-generation.html
@@ Permissions boundaries|https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html`);

I('4.3.1', 'Mascarar e anonimizar', T`Proteger o dado pessoal é decidir **quanto** dele cada uso realmente precisa. O atendimento precisa dos quatro últimos dígitos. A análise precisa saber que são a mesma pessoa, e não quem ela é. O teste precisa só de algo com cara de CPF.
**CPF 123.456.789-01 em cada técnica**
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
**Caso resolvido**: enviar dados de vendas a uma consultoria.
| Coluna | Tratamento | Por quê |
| nome | Remover | A análise não usa |
| cpf | HMAC, com chave que não vai junto | Permite contar compras por pessoa |
| nascimento | Faixa de idade | Basta para o estudo |
| cep | Só os 3 primeiros dígitos | Reduz a reidentificação |
| valor | Manter | É o objeto da análise |
Depois, teste a **k-anonimidade**:
    SELECT faixa_idade, cep3, genero, count(DISTINCT pessoa) AS n
    FROM vendas_externa
    GROUP BY faixa_idade, cep3, genero HAVING count(DISTINCT pessoa) < 5;
Cada linha é um grupo com menos de 5 pessoas, fácil de identificar. Junte faixas ou remova essas linhas.
**HMAC em Python**
    import hmac, hashlib
    def token(cpf, chave):
        return hmac.new(chave, cpf.encode(), hashlib.sha256).hexdigest()
A chave fica no Secrets Manager. O mesmo CPF gera sempre o mesmo código, e o join funciona. Sem a chave, testar todos os CPFs não adianta.
**Padronize antes**: 123.456.789-01 e 12345678901 geram códigos diferentes. Remova pontos e traços primeiro.
**Mascarar no Redshift**
    CREATE MASKING POLICY cpf_parcial WITH (cpf varchar(14))
      USING ('XXX.XXX.XXX-' || right(cpf, 2));
    ATTACH MASKING POLICY cpf_parcial ON clientes(cpf) TO PUBLIC;
O dado gravado não muda. Para o cargo que pode ver tudo, crie outra política, com prioridade maior.
**O teste que falha em silêncio**: copiar a produção para o ambiente de teste. Lá, os controles são fracos e muita gente tem acesso. Mascare **na cópia**, antes de ela chegar.
@@ Dynamic data masking|https://docs.aws.amazon.com/redshift/latest/dg/t_ddm.html
@@ Detect PII|https://docs.aws.amazon.com/glue/latest/dg/detect-PII.html
@@ PII no DataBrew|https://docs.aws.amazon.com/databrew/latest/dg/personal-information-protection.html`);

I('4.3.2', 'Cifrar e decifrar com KMS', T`Guardar a chave ao lado do cofre não protege nada. O KMS existe para separar as duas coisas: o dado fica no S3, no Redshift ou no EBS, e a chave fica em outro serviço, com **outra lista de permissões** e um registro de cada uso.
**Envelope encryption, passo a passo**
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
**As chaves, do menor ao maior controle**
| Chave | Você vê? | Muda a política? | Audita o uso? |
| Da AWS (owned), como no SSE-S3 | Não | Não | Não |
| Gerenciada pela AWS, como aws/s3 | Sim | Não | Sim |
| **Gerenciada por você** (customer managed) | Sim | Sim | Sim |
"Controlar quem usa, auditar e poder desativar" pede a última.
**Caso resolvido**: uma analista tem s3:GetObject e recebe AccessDenied em um só bucket.
- O bucket usa SSE-KMS com chave própria.
- Para ler, o S3 pede ao KMS que decifre **em nome dela**. Ela não tem kms:Decrypt.
- Dê a permissão no IAM, no ARN da chave. A key policy delega à conta? Então basta. Se não, inclua-a na key policy.
**Um efeito útil**: quem administra o S3, mas não tem a chave, consegue apagar o objeto e **não consegue ler**. É uma separação de funções real.
**S3 Bucket Keys, com números**: ler 10 milhões de objetos com SSE-KMS gera até 10 milhões de chamadas ao KMS. A bucket key reaproveita uma chave por um tempo e reduz o custo dessas chamadas em até **99%**. Em troca, o CloudTrail registra o ARN do **bucket**, e não o de cada objeto.
**Rotação automática**: 365 dias por padrão, ajustável de **90 a 2.560 dias**. Também é possível rotacionar na hora (**on-demand**). Chaves assimétricas e HMAC exigem troca manual: crie outra chave e mude o **alias**.
**Excluir uma chave**: há espera de 7 a 30 dias. Nesse prazo, ela não funciona, e quem ainda depende dela vai reclamar. É de propósito. Crie um alarme para tentativas de uso nesse período.
**Mudou na AWS**: desde abril de 2026, o **SSE-C** (chave enviada por você em cada pedido) vem **desativado** em buckets novos. Use SSE-KMS.
> Suspeita de vazamento? **Desative** a chave, o que é reversível. Excluir torna os dados irrecuperáveis.
@@ Conceitos|https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html
@@ Rotação|https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html
@@ S3 Bucket Keys|https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucket-key.html
@@ SSE-C|https://docs.aws.amazon.com/AmazonS3/latest/userguide/ServerSideEncryptionCustomerKeys.html`);

I('4.3.3', 'Criptografia entre contas', T`Dentro de uma conta, o dono é um só. Entre contas, são **dois donos**, e os dois precisam dizer sim. Com criptografia, há um terceiro sim: o da **chave**. Quase todo problema deste item é um desses três que faltou.
**Cenário**: a conta B (222222222222) precisa ler um bucket da conta A (111111111111), cifrado com SSE-KMS.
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
**Diagnóstico rápido, da conta B lendo o bucket da A**
| Teste | Se falhar, falta |
| A role de B tem s3:GetObject? | IAM em B |
| A bucket policy de A cita a role ou a conta B? | Bucket policy em A |
| A key policy de A permite B? | Key policy em A |
| A role de B tem kms:Decrypt no ARN da chave? | IAM em B |
| A chave é aws/s3? | Trocar para uma chave própria |
**Assumir uma role evita metade disso**. Se a conta A cria uma role e B a **assume**, tudo passa a acontecer dentro da conta A. A bucket policy nem precisa citar B. A desvantagem: durante a sessão, a pessoa perde o acesso aos recursos da própria conta.
**Compartilhar um snapshot do RDS cifrado, passo a passo**
- Ele usa a chave padrão aws/rds? Não pode ser compartilhado. **Copie** com uma chave sua.
- Permita a conta B na key policy, com kms:Decrypt, DescribeKey e CreateGrant.
- Compartilhe o snapshot com a conta B.
- Em B, **copie** o snapshot, usando uma chave de B.
- Restaure a partir da cópia. Agora B não depende mais da chave de A.
**Regravar objetos com a chave nova**: mudar o padrão do bucket só afeta objetos **novos**. Para os antigos, use o **S3 Batch Operations** com uma cópia sobre si mesmos. Em bucket versionado, as versões antigas continuam com a chave anterior.
**Replicação entre contas com SSE-KMS**: a role da replicação precisa de Decrypt na chave de origem e Encrypt na de destino. Os objetos param em FAILED quando falta um dos dois.
**Chave multirregião**: cópias da mesma chave em regiões diferentes, com o mesmo id. O que foi cifrado em uma é decifrado na outra, sem chamada entre regiões. Serve para global tables e recuperação de desastres. Cada cópia tem a **própria key policy**.
> Se a questão diz "a bucket policy e o IAM estão certos, e ainda dá AccessDenied", a resposta é a **key policy**.
@@ KMS entre contas|https://docs.aws.amazon.com/kms/latest/developerguide/key-policy-modifying-external-accounts.html
@@ Dono dos objetos|https://docs.aws.amazon.com/AmazonS3/latest/userguide/about-object-ownership.html
@@ Compartilhar snapshots do RDS|https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ShareSnapshot.html
@@ Chaves multirregião|https://docs.aws.amazon.com/kms/latest/developerguide/multi-region-keys-overview.html`);

I('4.3.4', 'Cifrar em trânsito e antes do trânsito', T`Uma carta passa por três situações: guardada na gaveta (**em repouso**), na mão do carteiro (**em trânsito**) e, às vezes, escrita em código antes de sair de casa (**antes do trânsito**). Cada uma protege contra uma pessoa diferente.
| Momento | O que protege | Como |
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
**Caso resolvido**: "nem os administradores da AWS nem os do banco podem ler o número do cartão".
- SSE-KMS protege o disco, mas quem tem permissão lê o texto aberto. Não basta.
- TLS protege o caminho. Também não basta.
- **Cifre no cliente**, só essa coluna, com o AWS Encryption SDK ou o Database Encryption SDK.
- O banco guarda um texto ilegível. Só a aplicação, com acesso à chave, decifra.
- Preço a pagar: não dá para somar, ordenar nem buscar por parte do valor.
**Deny para obrigar SSE-KMS com uma chave específica**
    { "Effect": "Deny", "Principal": "*", "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::dados/*",
      "Condition": { "StringNotEqualsIfExists": {
        "s3:x-amz-server-side-encryption-aws-kms-key-id": "arn:aws:kms:us-east-1:111111111111:key/ID" } } }
O **IfExists** deixa passar quem não informa nada, e então vale o padrão do bucket. Configure os dois juntos.
**Ligar TLS no banco sem derrubar ninguém**
- Veja quais conexões ainda são abertas. No Redshift, a view SYS_CONNECTION_LOG mostra o uso de SSL.
- Atualize drivers e certificados dos clientes.
- Só depois ligue require_ssl ou rds.force_ssl. Alguns parâmetros exigem **reiniciar**.
**Cifrar o que já existe sem criptografia**
| Recurso | Caminho |
| RDS | Snapshot, cópia cifrada e restauração |
| Volume EBS | Snapshot, cópia cifrada e volume novo |
| Redshift | Alterar o cluster. Durante a migração, ele pode ficar **somente leitura** |
| EFS | Criar outro sistema de arquivos e copiar |
| S3 | Regravar os objetos |
**Certificado vencido** derruba conexões de uma vez. O ACM renova os seus. Para os bancos, acompanhe a troca do certificado da autoridade do RDS e atualize os clientes antes do prazo.
@@ Criptografia no cliente|https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingClientSideEncryption.html
@@ SSL no Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/connecting-ssl-support.html
@@ Mudar a criptografia do Redshift|https://docs.aws.amazon.com/redshift/latest/mgmt/changing-cluster-encryption.html`);

I('4.4.1', 'CloudTrail na auditoria', T`Se alguém pergunta "quem fez isso?", o CloudTrail responde. Para um **auditor**, há uma segunda pergunta: "como sei que esse registro não foi alterado?" Uma boa trilha responde às duas.
**Montar uma trilha que o auditor aceita**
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
**Caso resolvido**: uma pessoa com acesso de administrador apagou uma tabela e tentou apagar o rastro.
- StopLogging foi **negado** pela SCP. A tentativa também ficou registrada.
- Ela tentou apagar os arquivos do bucket. Eles estão em **outra conta**, com Object Lock.
- validate-logs confirma que nenhum arquivo foi alterado.
- O evento DeleteTable mostra a role, a sessão e o IP.
Cada camada cobre a falha da anterior. É isso que a prova chama de defesa em profundidade.
**Quanto custam os eventos de dados?** Um bucket com 1 bilhão de leituras por mês gera 1 bilhão de eventos cobrados. Escolha com **advanced event selectors**:
    [{
      "Name": "Leituras da folha",
      "FieldSelectors": [
        { "Field": "eventCategory", "Equals": ["Data"] },
        { "Field": "resources.type", "Equals": ["AWS::S3::Object"] },
        { "Field": "readOnly", "Equals": ["true"] },
        { "Field": "resources.ARN", "StartsWith": ["arn:aws:s3:::rh-folha/"] }
      ]
    }]
**A bucket policy da trilha**: o bucket precisa aceitar cloudtrail.amazonaws.com para s3:GetBucketAcl e s3:PutObject. Limite com **aws:SourceArn** igual ao ARN da trilha. Sem essa política, a criação falha.
**O laço que gera custo**: registrar eventos de dados do **próprio bucket de logs**. Cada entrega de log vira um evento, que gera outro log. Exclua esse bucket do seletor.
**Trilha da organização**: criada na conta de gerenciamento ou por uma conta administradora delegada. As contas membro a **veem**, mas não podem desligar nem mudar. Contas novas entram sozinhas.
**Não registra**: o SQL executado dentro do Redshift, o texto lido no arquivo e o que ocorreu dentro de uma instância. Para isso, use os logs de cada serviço.
> Ativar eventos de dados **hoje** não mostra quem leu **ontem**. Não há registro retroativo.
@@ Trilha da organização|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/creating-trail-organization.html
@@ Validação|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html`);

I('4.4.2', 'Guardar logs de aplicação no CloudWatch Logs', T`O log de aplicação é escrito por **você**, para você no futuro. Às três da manhã, com o pipeline parado, a diferença entre "erro ao processar" e "arquivo vendas-0914.csv, linha 88, valor vazio" é uma hora de trabalho.
**Retenção certa em cada camada**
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
**Bom e ruim**
| Ruim | Bom |
| Erro! | ERROR execucao=abc-123 arquivo=vendas-0914.csv linha=88 motivo=valor_vazio |
| Processando cliente 123.456.789-01 | Processando cliente id=8841 |
| Fim | INFO execucao=abc-123 lidas=5000 gravadas=4990 rejeitadas=10 segundos=42 |
**Caso resolvido**: descobriram CPFs nos logs de uma Lambda.
- Pare a origem: corrija o código para gravar só o id.
- Ative a **data protection policy** no log group, com o identificador adequado. Ela vale daqui para a frente.
- O que já foi gravado **não** é mascarado. Apague os log streams afetados, se a auditoria permitir.
- Havia envio ao S3 ou ao OpenSearch? As cópias também têm o dado.
- Crie um teste que falhe se um log tiver 11 dígitos seguidos.
**Um CPF é reconhecido sozinho?** Os identificadores gerenciados cobrem tipos e países específicos. Confira a lista e, se faltar, crie um **identificador personalizado** com expressão regular.
**A política da chave KMS para logs**
    { "Effect": "Allow",
      "Principal": { "Service": "logs.us-east-1.amazonaws.com" },
      "Action": ["kms:Encrypt*", "kms:Decrypt*", "kms:ReEncrypt*", "kms:GenerateDataKey*", "kms:Describe*"],
      "Resource": "*",
      "Condition": { "ArnLike": {
        "kms:EncryptionContext:aws:logs:arn": "arn:aws:logs:us-east-1:111111111111:log-group:*" } } }
**Quanto guardar?** Some as exigências: a operação pede 30 dias, a segurança pede 1 ano, a lei pode pedir 5. Guarde 30 dias no CloudWatch, envie tudo ao S3 e aplique lifecycle até o fim do prazo. Cada camada atende a um público.
**Relógio**: grave sempre em **UTC**, com fuso explícito. Cruzar logs de dois sistemas com horários locais é uma fonte clássica de conclusão errada.
@@ Proteção de dados|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/mask-sensitive-log-data.html
@@ Chave KMS|https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/encrypt-log-data-kms.html`);

I('4.4.3', 'Consultas centralizadas com CloudTrail Lake', T`Uma empresa com 60 contas tem 60 históricos separados. **Centralizar** é poder perguntar uma vez só: "em qualquer conta, quem criou uma chave de acesso ontem?" O CloudTrail Lake foi o serviço pronto para isso. O raciocínio vale para qualquer substituto.
> Não aceita novos clientes desde 31/05/2026, mas continua na lista oficial da prova. Aprenda o conceito.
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
**Como o Lake funciona, por dentro**
- Você cria um **event data store** e escolhe os eventos: gerenciamento, dados ou itens do Config.
- Marca a opção de incluir toda a **organização**.
- Os eventos chegam e são guardados em formato colunar (ORC), sem que você administre arquivos.
- Você escreve SQL, e a cobrança é por ingestão, guarda e dados lidos.
- Ninguém altera um evento. Há ainda uma **proteção contra exclusão** do repositório.
**Caso resolvido hoje, sem o Lake**: responder à pergunta das chaves de acesso.
- **Trilha da organização** grava as 60 contas em um bucket central.
- Uma tabela no Athena usa partition projection por conta, região e data.
    SELECT recipientaccountid, useridentity.arn, eventtime
    FROM cloudtrail_org
    WHERE eventname = 'CreateAccessKey' AND timestamp = '2026/09/14';
- Para ser avisado na hora, e não no dia seguinte, some uma regra do EventBridge.
**Na prova, como decidir?**
| Pista | Resposta |
| "Sem mover nem transformar dados", "SQL", "vários anos" e CloudTrail Lake entre as opções | CloudTrail Lake |
| "Os logs já estão no S3" | Athena |
| "Últimos 90 dias, uma conta, sem custo" | Event history |
| "Alerta em minutos" | EventBridge ou CloudWatch Logs |
| "Logs de segurança de muitas fontes" | Security Lake |
**Event data store ou trilha?** A trilha **entrega arquivos** a um bucket seu. O event data store **guarda e consulta** no próprio serviço. Os dois podem existir ao mesmo tempo, com custo dobrado.
**Quem ainda usa**: clientes antigos continuam. Se você encontrar o serviço em uma empresa, não é um erro. Só não proponha adotá-lo do zero.
@@ CloudTrail Lake|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-lake.html`);

I('4.4.4', 'Analisar logs para auditoria', T`Ter terabytes de log guardados não é auditoria. Auditoria é transformar uma pergunta em linguagem comum ("alguém viu o que não devia?") em uma **consulta**, com um resultado que outra pessoa consiga repetir.
**Athena sobre o CloudTrail, sem custo de crawler**: use **partition projection** por conta, região e data. Sem partição, cada consulta lê todos os anos de log.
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
**Caso resolvido**: suspeita de que uma credencial vazou. Siga em ordem.
- **O que ela fez?** Todas as ações da chave, por serviço:
    SELECT eventsource, eventname, count(*) AS vezes, min(eventtime) AS primeira, max(eventtime) AS ultima
    FROM cloudtrail_logs
    WHERE useridentity.accesskeyid = 'AKIAEXEMPLO'
      AND timestamp BETWEEN '2026/09/01' AND '2026/09/14'
    GROUP BY eventsource, eventname ORDER BY vezes DESC;
- **De onde?** Agrupe por sourceipaddress. Um país novo ou um horário incomum chama a atenção.
- **O que ela tentou e não conseguiu?** Filtre errorcode igual a AccessDenied. Muitas tentativas em serviços variados indicam alguém explorando.
- **Ela deixou uma porta aberta?** Procure CreateUser, CreateAccessKey, AttachRolePolicy e UpdateAssumeRolePolicy.
- **Leu dados?** Procure GetObject, se os eventos de dados estavam ligados.
Antes de tudo isso: **desative a chave**. Investigar com a porta aberta é um erro.
**Economia na consulta do Athena**, com 3 anos de logs de 10 GB por dia:
| Filtro | Lê |
| Nenhum | Cerca de 11 TB |
| Por mês, com partição | 300 GB |
| Por dia, conta e região | Menos de 10 GB |
**Consulta que vira rotina**: salve-a, agende com EventBridge e Lambda, e envie o resultado ao SNS. Uso do root, por exemplo, deve ser **zero** em um dia normal.
**Cuidado com a conclusão**: o nome no log é da **credencial**, e não de quem estava no teclado. Uma role compartilhada esconde a pessoa. Exija nomes de sessão individuais, e a auditoria futura fica mais fácil.
**Guarde a prova**: registre a consulta, o horário e o resultado, e proteja os arquivos originais com legal hold no Object Lock.
> Consulta do CloudTrail no Athena lenta e cara: a resposta é **particionar**, não trocar de ferramenta.
@@ Projection para CloudTrail|https://docs.aws.amazon.com/athena/latest/ug/create-cloudtrail-table-partition-projection.html
@@ Security Lake|https://docs.aws.amazon.com/security-lake/latest/userguide/what-is-security-lake.html`);

I('4.4.5', 'Integrar serviços para registrar em grande volume', T`Em grande volume, o log vira **um pipeline de dados como outro qualquer**: tem ingestão, transformação, formato, partição, qualidade e custo. Tudo o que você aprendeu para vendas vale aqui.
**Arquitetura de referência**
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
**Caso resolvido**: 200 servidores geram 2 TB por dia. A segurança quer buscar os últimos 7 dias, e a lei exige 5 anos.
- **Coleta**: um agente em cada servidor envia ao **Data Firehose**. Sem Kafka para manter.
- **Ajuste**: uma Lambda remove o nível DEBUG e mascara e-mails. Caem para 1,2 TB.
- **Dois destinos**: S3 em Parquet, para tudo, e OpenSearch, só para eventos de segurança.
- **Vida**: no OpenSearch, 7 dias. No S3, Standard por 30 dias e Deep Archive até 5 anos.
- **Consulta antiga**: Athena no S3, enquanto não for para o Deep Archive.
**Por que não mandar tudo ao OpenSearch?** 1,2 TB por dia em 5 anos passam de **2 PB**, em discos de um cluster ligado o tempo todo. No S3 em Deep Archive, o mesmo volume custa uma pequena fração.
**Tamanho do buffer do Firehose**: ele entrega quando enche **ou** quando o tempo acaba, o que vier primeiro. Buffer pequeno gera milhões de arquivinhos. Para arquivo e análise, prefira 128 MB e alguns minutos. Para painel ao vivo, segundos.
**EMR ou Athena para os logs?**
| Necessidade | Escolha |
| Uma pergunta em SQL | Athena |
| Reconstruir sessões de bilhões de eventos | EMR com Spark |
| Rotina diária de 50 TB | EMR, com Spot |
| Sem ninguém para cuidar de cluster | Athena ou Glue |
**Log que falta**: um agente parado não avisa. Monitore o **volume por servidor**. Zero linhas de uma máquina que gravava mil por minuto é um incidente, técnico ou de segurança.
**Falhas no Firehose**: registros que a Lambda não consegue tratar vão para um prefixo de erro no S3. Crie um alarme sobre ele. Em auditoria, perder linhas em silêncio é pior que atrasar.
> OpenSearch para guardar anos de logs é caro. Mantenha poucos dias nele e o resto no S3.
@@ Logs no EMR|https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-plan-debugging.html
@@ Flow Logs no S3|https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs-s3.html`);

I('4.5.1', 'Dar permissão para compartilhar dados', T`Compartilhar por **cópia** cria duas verdades: a cópia envelhece, e ninguém sabe quem a tem. Compartilhar por **permissão** mantém um dado só, vivo, que o dono pode revogar. Quase todos os serviços deste item seguem a segunda ideia.
**Redshift data sharing, os comandos**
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
**Caso resolvido**: o financeiro, em outra conta, precisa das vendas do Redshift. Hoje recebe um arquivo por noite.
- O produtor cria o datashare e inclui uma **view** sem o CPF.
- Concede o uso à **conta** do financeiro e autoriza no console.
- O financeiro associa o datashare ao seu namespace e cria o banco.
- As consultas rodam na computação **do financeiro**, sobre dados do momento.
- O arquivo noturno é aposentado. Uma cópia a menos para proteger e apagar.
- O projeto acabou? O produtor revoga, e o acesso termina na hora.
**Escolher o mecanismo**
| Quem recebe | O que é | Use |
| Outro Redshift | Tabelas e views | Data sharing |
| Athena, Glue ou EMR em outra conta | Tabelas do lago | Lake Formation |
| Sistema externo, sem AWS | Um arquivo | URL pré-assinada ou Transfer Family |
| Cliente que paga pelos dados | Produto | AWS Marketplace. O **AWS Data Exchange**, citado em materiais, encerra em 28/02/2028 |
| Empresa parceira, sem mostrar as linhas | Cruzamento | Clean Rooms |
**Clean Rooms, com exemplo**: uma loja e uma marca querem saber quantos clientes têm em comum. Cada uma deixa os dados na própria conta. As regras só permitem **agregações** com um número mínimo de pessoas. Sai a contagem, e nunca a lista.
**URL pré-assinada**: vale com as permissões de **quem a gerou** e até a credencial dela vencer. Se uma role com sessão de 1 hora gera uma URL de 7 dias, ela para em 1 hora. Quem tiver o link acessa, então use prazos curtos.
**Erros frequentes no data sharing**
| Sintoma | Causa |
| O consumidor não vê uma tabela nova | Falta INCLUDENEW ou ADD TABLE |
| Não consegue associar entre contas | O produtor não autorizou, ou falta criptografia em um dos lados |
| Permission denied no consumidor | Falta GRANT USAGE no banco criado |
**Dentro da organização**, o Lake Formation e o RAM dispensam aceitar convites se o compartilhamento com a organização estiver ativado.
@@ Data sharing|https://docs.aws.amazon.com/redshift/latest/dg/datashare-overview.html
@@ Lake Formation entre contas|https://docs.aws.amazon.com/lake-formation/latest/dg/cross-account-permissions.html
@@ AWS Data Exchange|https://docs.aws.amazon.com/data-exchange/latest/userguide/what-is.html`);

I('4.5.2', 'Identificar dados pessoais', T`Você não protege o que não sabe que tem. Dados pessoais aparecem onde ninguém espera: no campo "observações", em um CSV de teste, no nome do arquivo. **Identificar** vem antes de qualquer controle.
**Macie**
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
**Caso resolvido**: descobrir CPFs em um lago com 400 buckets.
- Ligue a **descoberta automática** do Macie. Em alguns dias, ela pontua os buckets por amostra.
- Ordene pela nota. 380 parecem limpos, e 20 merecem atenção.
- Crie um **job** completo só nesses 20. É a forma de controlar o custo, que depende do volume analisado.
- CPF e CNPJ já estão entre os **identificadores gerenciados**. Para um código só da sua empresa, como a matrícula, crie um **identificador personalizado**:
| Campo | Valor |
| Regex | MAT-[0-9]{6} |
| Palavras próximas | matricula, funcionario |
| Distância máxima | 50 caracteres |
- Trate cada achado: apagar, mascarar ou restringir.
- Deixe o job agendado, porque dados novos chegam todo dia.
**O que o Macie não lê**: objetos no Glacier Flexible Retrieval e no Deep Archive, e formatos sem suporte. Ele lê CSV, JSON, Parquet, Avro, PDF, Office e arquivos compactados comuns. Objetos cifrados com SSE-C ou no cliente também ficam de fora.
**Fora do Macie**, em um job seu, validar o dígito verificador separa um CPF de um número qualquer:
    def cpf_valido(c):
        d = [int(x) for x in c if x.isdigit()]
        if len(d) != 11 or len(set(d)) == 1:
            return False
        for n in (9, 10):
            s = sum(v * (n + 1 - i) for i, v in enumerate(d[:n]))
            if (s * 10 % 11) % 10 != d[n]:
                return False
        return True
De 100 números aleatórios com 11 dígitos, só cerca de 1 passa nesse teste.
**Dado pessoal indireto**: placa do carro, IP, id do celular e localização também podem identificar alguém. Uma busca por CPF não os encontra. Inclua-os no inventário com ajuda de quem conhece o negócio.
**Depois de achar, registre**: marque no catálogo (LF-Tag, classificação), com dono e finalidade. Um achado que fica só no painel do Macie não protege nada.
> "Descobrir quais buckets têm dados pessoais": Macie. "Remover durante o ETL": Glue Detect PII.
@@ Macie|https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html
@@ Identificadores próprios|https://docs.aws.amazon.com/macie/latest/user/custom-data-identifiers.html
@@ Dados pessoais que o Macie reconhece|https://docs.aws.amazon.com/macie/latest/user/mdis-reference-pii.html`);

I('4.5.3', 'Impedir cópias em regiões não permitidas', T`Uma lei ou um contrato diz: "estes dados não saem do país". Em nuvem, sair é fácil demais: uma caixa marcada na replicação, um snapshot copiado, um teste em outra região. O controle precisa valer **mesmo para quem se engana**.
**Impedir vale mais que detectar.** A SCP bloqueia antes de acontecer:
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
**Três camadas**
| Camada | Exemplo | Quando age |
| Prevenir | SCP com aws:RequestedRegion | Antes: a chamada falha |
| Detectar | Regra do Config sobre replicação | Minutos depois |
| Corrigir | Remediação automática, que desfaz | Em seguida |
**Caso resolvido**: "nenhum dado pode sair de sa-east-1, inclusive por administradores das contas".
- **SCP** na raiz da organização, com a política acima. Uma política do IAM não serviria: um administrador a removeria.
- Teste: criar um bucket em us-east-1 devolve AccessDenied.
- **Regiões opcionais**: mantenha desativadas as que exigem ativação.
- Reveja o que **já existe**: a SCP não desfaz uma replicação antiga. Consulte o Config por buckets com replicação e por snapshots em outras regiões.
- **Dados na conta de gerenciamento?** Mova-os. A SCP não a alcança.
**Uma cópia dentro da região permitida escapa?** A SCP olha a região **chamada**. A cópia de um snapshot é pedida na região de **destino**, e por isso é bloqueada. Já a replicação do S3 é configurada na origem: negue também s3:PutReplicationConfiguration.
**Exceção controlada**: a equipe de recuperação de desastres precisa de uma segunda região. Acrescente essa região à lista **só** na unidade organizacional dela, ou abra exceção para uma role com aws:PrincipalArn.
**IA generativa conta**: a inferência entre regiões do Bedrock pode enviar o texto da pergunta para processar em outro lugar. Se a pergunta leva dado pessoal, ele saiu. Verifique quais regiões o perfil escolhido usa.
**O que a SCP não vê**: uma pessoa que baixa o arquivo no notebook e o envia por e-mail. Para isso: menos acesso direto, mascaramento e auditoria de leitura.
> A SCP não vale para a **conta de gerenciamento**. Não coloque dados nela.
@@ Exemplo de SCP por região|https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps_examples.html
@@ RequestedRegion|https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html`);

I('4.5.4', 'Ver mudanças de configuração', T`CloudTrail e Config são confundidos o tempo todo. O **CloudTrail** é um diário de **ações**: "Marina mudou a regra às 14h". O **Config** é um álbum de **fotos**: "às 13h a regra era assim, e às 14h ficou assim". A investigação completa usa os dois.
**AWS Config**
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
**Caso resolvido**: às 15h, o banco de produção parou de aceitar conexões do Glue.
- **Config**, timeline do security group: às 14h02, a regra da porta 5439 sumiu. A foto anterior mostra como ela era.
- **CloudTrail**, a partir do link: RevokeSecurityGroupIngress, pela role Rede, sessão bruno.
- Corrija recriando a regra **exatamente** como na foto anterior.
- Evite a repetição: mudanças de rede só por CloudFormation, com revisão.
**Impedir, detectar ou corrigir?**
| Pedido no enunciado | Resposta |
| "Evitar que alguém crie" | SCP, IAM ou Block Public Access |
| "Identificar recursos fora do padrão" | Regra do Config |
| "Corrigir automaticamente" | Config com remediação pelo Systems Manager |
| "Ver o estado em uma data passada" | Timeline do Config |
| "Saber quem mudou" | CloudTrail |
| "Aplicar 50 regras em todas as contas" | **Conformance pack** pela organização |
**Remediação com segurança**: comece no modo **manual**. Uma correção automática mal planejada pode bloquear um bucket público que era público de propósito, como o de um site. Trate exceções com uma tag e teste em uma conta de desenvolvimento.
**Primeira semana com o Config**
- Ligue o gravador nas regiões usadas, com destino em um bucket central.
- Restrinja os tipos de recurso, se o custo preocupa. Recursos que mudam toda hora geram muitos itens.
- Comece com cinco regras que importam: bucket público, criptografia em repouso, trilha ativa, security group aberto e root sem MFA.
- Só acrescente mais quando essas estiverem em dia.
**Config não é monitoramento de desempenho**: CPU, filas e erros são com o CloudWatch.
@@ Conceitos|https://docs.aws.amazon.com/config/latest/developerguide/config-concepts.html
@@ Regras gerenciadas|https://docs.aws.amazon.com/config/latest/developerguide/managed-rules-by-aws-config.html`);

I('4.5.5', 'Manter a soberania dos dados', T`Residência é **onde** o dado está. Soberania é **quem manda** nele. É possível cumprir a primeira e falhar na segunda: um servidor no Brasil, com a chave nas mãos de outra empresa, está aqui, mas não está sob o seu controle.
| Termo | Pergunta |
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
**Caso resolvido**: um órgão público quer usar a nuvem com três exigências.
| Exigência | Solução |
| Os dados não saem do país | Região sa-east-1, com SCP |
| O provedor não decifra sozinho | KMS com **XKS**: a chave fica no gerenciador do órgão |
| Provar isso todo ano | CloudTrail, Config e relatórios do **AWS Artifact** |
Preço da segunda linha: se o gerenciador externo cair, os dados ficam **inacessíveis**. É preciso cuidar dele com alta disponibilidade. Se a norma aceita um HSM dedicado dentro da AWS, o CloudHSM dá menos trabalho.
**Escada de controle da chave**
| Opção | Onde está a chave | Trabalho |
| Chave gerenciada pela AWS | KMS | Nenhum |
| Customer managed | KMS, com sua política | Baixo |
| Material importado (BYOK) | KMS, com cópia sua | Médio |
| Custom key store no CloudHSM | HSM só seu, na AWS | Alto |
| **XKS** | Fora da AWS | O maior |
Suba só até o degrau que a norma exige.
**Backup também tem endereço**: a empresa manteve tudo em São Paulo e copiava o backup para a Virgínia. Os dados saíram. Uma solução é copiar para **outra conta na mesma região**. Ela protege contra exclusão, mas não contra a perda da região. Registre esse risco e quem o aceitou.
**Perguntas para um fornecedor de SaaS**
- Em que país ficam os dados e os backups?
- Quem do suporte acessa, e de onde?
- O que acontece com os dados no fim do contrato?
- Há subcontratados?
**A responsabilidade continua sua.** A AWS não move o seu conteúdo de região sem você configurar isso. Mas também não impede, por conta própria, que alguém da sua equipe o mova.
> "O provedor não pode ter acesso técnico às chaves": XKS. "Dados precisam ficar no prédio da empresa": Outposts.
@@ External key store|https://docs.aws.amazon.com/kms/latest/developerguide/keystore-external.html
@@ Residência com Control Tower|https://docs.aws.amazon.com/controltower/latest/controlreference/data-residency-controls.html`);

I('4.5.6', 'Acesso por projetos no SageMaker Catalog', T`Pedir acesso por e-mail cria um rastro que ninguém consegue auditar: quem aprovou, para quê, até quando? No SageMaker Catalog, o pedido, a justificativa, a decisão e a permissão ficam no **mesmo lugar**.
**Do pedido ao acesso**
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
**Caso resolvido**: o projeto Previsão precisa da tabela clientes, do projeto CRM.
- O CRM publicou clientes com descrição, glossário e dono.
- Previsão busca "cliente ativo", acha o ativo e lê as colunas, sem ver nenhum dado.
- Assina, com a justificativa: "prever demanda por região, até dezembro".
- A dona do ativo abre o pedido. O projeto não precisa de CPF.
- Ela aprova com um **filtro**: sem as colunas cpf e email, e só clientes do Brasil.
- O catálogo concede no Lake Formation. Em instantes, a tabela aparece no projeto.
- Em dezembro, a dona **revoga**. O acesso acaba para todos os membros.
**Quem pode o quê**
| Papel | Publicar | Pedir | Aprovar |
| Owner do projeto produtor | Sim | Sim | Sim |
| Contributor do produtor | Sim, conforme as regras | Sim | Não |
| Membro do consumidor | Não naquele ativo | Sim | Não |
**A assinatura foi aprovada, mas o acesso não veio**
| Causa | Correção |
| A tabela não é gerenciada pelo Lake Formation | Registrar o local e ajustar IAMAllowedPrincipals ou o modo híbrido |
| A role do catálogo não pode conceder | Dar a ela permissão com **grant option** |
| O ativo não é gerenciado, como um arquivo no S3 | Reagir ao evento no EventBridge e conceder |
| O projeto não tem ambiente para consultar | Conferir o project profile |
**Automatizar os ativos não gerenciados**: uma regra do EventBridge recebe o evento de assinatura aprovada e chama uma Lambda. Ela acrescenta a permissão na bucket policy ou no Access Grants. Faça também o caminho de volta, para a **revogação**.
**Aprovação automática, quando?** Para dados públicos ou internos, sem informação pessoal. Se todo pedido espera uma pessoa, a fila cresce e as equipes voltam a copiar planilhas. Guarde a análise humana para o que é confidencial.
> Lake Formation é o **mecanismo** da permissão. O SageMaker Catalog é o **processo** em volta: descobrir, pedir, aprovar.
@@ Assinar e aprovar|https://docs.aws.amazon.com/sagemaker-unified-studio/latest/userguide/discover-data.html`);

I('4.5.7', 'Governança e padrões de compartilhamento', T`Governança tem fama de burocracia. Na prática, ela responde a uma pergunta de quem trabalha: **"posso usar este dado?"** Sem regras, a resposta depende de quem você conhece. Com boas regras, está escrita ao lado do dado.
**Um framework de governança responde**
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
**Caso resolvido**: uma empresa com 8 áreas e um time central de 5 pessoas. Cada tabela nova leva seis semanas.
- O modelo é **centralizado**, e o time virou gargalo.
- Passo 1: cada área assume seus dados, na própria conta, com um dono indicado.
- Passo 2: o time central vira **plataforma**. Entrega modelos prontos de pipeline, catálogo e permissões.
- Passo 3: regras comuns viram código: LF-Tags obrigatórias, criptografia, qualidade mínima para publicar.
- Passo 4: uma conta de governança guarda o catálogo central, e o Lake Formation distribui o acesso.
- Resultado: a área publica em dias, e as regras são as mesmas para todos.
Isso é um **data mesh** com governança **federada**: decisões locais, padrões comuns.
**Quando não adotar data mesh**: empresa pequena, áreas sem ninguém técnico ou dados simples. Um time central resolve melhor. O padrão resolve um problema de **escala** e, sem escala, só acrescenta custo.
**Ligar a classificação a controles**
| Nível | Exemplo | Controles |
| Público | Catálogo de produtos | Integridade |
| Interno | Vendas por região | Login da empresa |
| Confidencial | Cadastro de clientes | LF-Tag, mascaramento, eventos de dados |
| Restrito | Saúde, salários | Tudo isso, chave KMS própria e aprovação individual |
**O contrato de dados** entre produtor e consumidor registra: schema, significado, horário de entrega, qualidade mínima, prazo para avisar mudanças e contato. Mudou uma coluna? O contrato diz com quantos dias de antecedência avisar.
**Medir a governança**: percentual de tabelas com dono, com descrição e com classificação. Tempo médio para conseguir um acesso. Número de cópias não oficiais. O que não se mede vira só um documento.
**Mudou na AWS**: o **Audit Manager**, que coleta evidências do Config e do CloudTrail para o auditor, não aceita novos clientes. Ainda pode aparecer em questões. Para começar agora, use conformance packs do Config e os relatórios do AWS Artifact.
> "Várias áreas, cada uma dona dos seus dados, com regras centrais": data mesh com Lake Formation e SageMaker Catalog.
@@ Data mesh na AWS|https://docs.aws.amazon.com/prescriptive-guidance/latest/strategy-data-mesh/introduction.html
@@ Disponibilidade do Audit Manager|https://docs.aws.amazon.com/audit-manager/latest/userguide/audit-manager-availability-change.html`);
