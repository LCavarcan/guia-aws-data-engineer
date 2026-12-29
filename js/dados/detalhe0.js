// Teoria detalhada do módulo de base (0.1). Carregado depois de detalhe1.js, que define I().
// Estes itens não fazem parte do guia oficial: contam para o módulo e o XP, mas não para o roteiro da prova.
I('0.1.1', 'Regiões, zonas e alcance dos serviços', T`A AWS é um conjunto de data centers espalhados pelo mundo. Eles são organizados em camadas:
| Camada | O que é | Exemplo |
| **Região** | Área geográfica independente, com pelo menos três zonas | us-east-1 (Virgínia), sa-east-1 (São Paulo) |
| **Zona de disponibilidade (AZ)** | Um ou mais data centers com energia e rede próprias, dentro da região | us-east-1a, us-east-1b |
| **Ponto de presença (edge)** | Local menor, perto do usuário, usado para cache | Rede do CloudFront |
As zonas de uma região são ligadas por rede rápida, mas ficam separadas o bastante para que um incêndio ou uma falta de energia não derrube todas.
**Cada serviço tem um alcance.** Saber qual é evita muita confusão:
| Alcance | Significa | Exemplos |
| Global | Um só para a conta inteira | IAM, Organizations, CloudFront, Route 53 |
| Regional | Você escolhe a região, e o serviço usa várias zonas por você | S3, Lambda, DynamoDB, Glue, Athena, SQS |
| Zonal | O recurso fica em uma zona só | Instância EC2, disco EBS, sub-rede |
Na prática: uma tabela do Glue criada em us-east-1 **não aparece** no console de sa-east-1. Se um recurso "sumiu", confira primeiro a região no canto do console.
**Como escolher a região**
- **Lei e contrato**: se o dado precisa ficar no Brasil, isso decide antes de tudo.
- **Latência**: perto de quem usa.
- **Serviços**: nem toda região tem todos os serviços e recursos.
- **Preço**: o mesmo serviço custa valores diferentes em cada região.
**Multi-AZ ou multi-região?**
| | Várias zonas | Várias regiões |
| Protege contra | Queda de um data center | Queda ou desastre de uma região inteira |
| Custo e trabalho | Menor. Muitos serviços já fazem sozinhos | Maior: copiar dados, pagar transferência, planejar a troca |
| Resposta típica para | "Alta disponibilidade" | "Recuperação de desastre em outra região" |
**Transferência de dados custa.** Entrar na AWS pela internet em geral é gratuito. Sair para a internet, ir para outra região e, em muitos casos, cruzar zonas é cobrado. Por isso, processe os dados na mesma região em que estão guardados.
**Regiões desativadas**: as lançadas depois de 20/03/2019 precisam ser ativadas na conta antes do uso.
> Os dados ficam na região que você escolheu. Eles só vão para outra se alguém configurar, por exemplo com replicação do S3.
@@ Regiões|https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html
@@ Zonas de disponibilidade|https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-availability-zones.html
@@ Serviços globais|https://docs.aws.amazon.com/whitepapers/latest/aws-fault-isolation-boundaries/global-services.html`);

I('0.1.2', 'Conta, formas de acesso e ARN', T`**A conta** é a fronteira de tudo: recursos, permissões e fatura. Ela tem um número de 12 dígitos. Empresas costumam ter várias, por exemplo uma de desenvolvimento e uma de produção, reunidas no **AWS Organizations**. Assim, um erro em desenvolvimento não alcança a produção.
**Quatro formas de falar com a AWS**
| Forma | O que é | Quando usar |
| Console | O site | Explorar, aprender, ver gráficos |
| CLI | Comandos no terminal, como aws s3 ls | Tarefas repetidas e scripts curtos |
| SDK | Biblioteca para uma linguagem. Em Python é a **boto3** | Dentro do seu código |
| IaC (CloudFormation, CDK) | Arquivo que descreve os recursos | Criar ambientes iguais, com histórico |
Por baixo, todas fazem o mesmo: uma **chamada de API**. Clicar em "Criar bucket" e rodar aws s3 mb terminam na ação CreateBucket. É por isso que as permissões têm nomes como s3:CreateBucket, e que o CloudTrail registra as duas do mesmo jeito.
**ARN: o endereço completo de um recurso.** Você vai vê-lo em políticas, comandos e questões.
    arn:particao:servico:regiao:conta:recurso
| ARN | Leitura |
| arn:aws:glue:us-east-1:111111111111:table/vendas/pedidos | Tabela pedidos, do banco vendas, no Glue |
| arn:aws:iam::111111111111:role/job-vendas | Role. A região está vazia porque o IAM é global |
| arn:aws:s3:::dados | O bucket dados, sem região nem conta |
| arn:aws:s3:::dados/vendas/* | Todos os objetos que começam com vendas/ |
A **partição** é quase sempre aws. A China e o governo dos EUA usam outras.
**Tags** são etiquetas de chave e valor, como equipe=dados. Servem para separar custos, organizar e até controlar acesso.
**Custo sob controle**: o **AWS Budgets** avisa quando o gasto passa de um limite, e o **Cost Explorer** mostra para onde foi o dinheiro.
> arn:aws:s3:::dados e arn:aws:s3:::dados/* são recursos diferentes: o primeiro é o bucket, o segundo são os objetos. Muita permissão falha por causa disso.
@@ Formato do ARN|https://docs.aws.amazon.com/IAM/latest/UserGuide/reference-arns.html`);

I('0.1.3', 'Responsabilidade compartilhada', T`A segurança é dividida entre a AWS e você:
- **Da nuvem (AWS)**: prédios, hardware, rede física, virtualização e o software dos serviços gerenciados.
- **Na nuvem (você)**: seus dados, quem tem acesso, a configuração e a criptografia escolhida.
A linha muda conforme o serviço. Quanto mais gerenciado, menos sobra para você:
| Tarefa | EC2 | RDS | S3, Lambda, Athena |
| Cuidar do hardware | AWS | AWS | AWS |
| Atualizar o sistema operacional | **Você** | AWS | AWS |
| Instalar e atualizar o banco | **Você** | AWS, na janela que você define | Não se aplica |
| Configurar rede e security group | **Você** | **Você** | Pouco ou nada |
| Definir quem acessa | **Você** | **Você** | **Você** |
| Classificar e proteger os dados | **Você** | **Você** | **Você** |
Repare nas duas últimas linhas: **permissões e dados são sempre seus**. Se um bucket foi aberto ao público por engano, a falha é de quem configurou, mesmo sendo um serviço gerenciado.
**O que isso tem a ver com a prova?** Quando a questão pede "menor esforço operacional", ela está pedindo para passar mais tarefas para a AWS. Entre um Kafka instalado em EC2 e o Amazon MSK, o MSK tira de você a troca de servidores e a instalação.
> Serviço gerenciado reduz a operação, mas nunca tira de você o controle de acesso.
@@ Modelo de responsabilidade compartilhada|https://aws.amazon.com/compliance/shared-responsibility-model/`);

I('0.1.4', 'IAM: root, usuários, grupos e credenciais', T`O **IAM** (Identity and Access Management) responde a duas perguntas em cada chamada:
- **Autenticação**: quem é você?
- **Autorização**: você pode fazer isto?
Quem faz o pedido é chamado de **principal**. Pode ser uma pessoa, um serviço ou um programa.
| Identidade | O que é | Uso certo |
| **Usuário root** | O dono, criado junto com a conta. Pode tudo | Quase nunca. Ative MFA, não crie chaves e guarde |
| **Usuário IAM** | Identidade fixa, com senha ou chaves próprias | Exceção, quando não há como usar role |
| **Grupo** | Conjunto de usuários que recebem as mesmas políticas | Organizar permissões por função |
| **Role** | Identidade sem senha, assumida por um tempo | O padrão para serviços, aplicações e outras contas |
| **IAM Identity Center** | Login único das pessoas da empresa em várias contas | O padrão para pessoas |
Detalhes do grupo que confundem: ele **não** faz login, **não** contém outro grupo e **não** pode ser o principal de uma política.
**Dois tipos de credencial**
| | Longa duração | Temporária |
| Composta de | Access key e secret key | Access key, secret key e **token de sessão** |
| Vence? | Não, até alguém apagar | Sim, em minutos ou horas |
| De onde vem | Usuário IAM | **AWS STS**, quando uma role é assumida |
| Se vazar | Funciona até alguém perceber | Para de funcionar sozinha |
O **STS** (Security Token Service) é quem emite as credenciais temporárias. Você quase nunca o chama diretamente: a Lambda, o Glue e o EC2 fazem isso e renovam por você.
**MFA** pede um segundo fator além da senha, como o código do celular. É a primeira proteção para o root e para qualquer pessoa com poder.
**Menor privilégio** é a regra que resume o IAM: dar só as ações necessárias, só nos recursos necessários.
> Se uma alternativa guarda access key no código, em variável de ambiente ou em arquivo no S3, desconfie. A resposta certa costuma ser uma role.
@@ Boas práticas do IAM|https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
@@ Credenciais temporárias|https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp.html`);

I('0.1.5', 'IAM roles: a peça que liga os serviços', T`Pense na role como um **crachá de visitante**: ele não pertence a ninguém, dá certos acessos e vale por um tempo. Quem pode pegar o crachá e o que ele abre são duas coisas separadas.
**Toda role tem duas partes**
| Parte | Pergunta | Exemplo |
| **Trust policy** (confiança) | Quem pode assumir? | O serviço Glue |
| **Políticas de permissão** | O que pode fazer depois? | Ler dados/vendas/ no S3 |
Uma trust policy que deixa o Glue assumir a role:
    {
      "Version": "2012-10-17",
      "Statement": [{
        "Effect": "Allow",
        "Principal": { "Service": "glue.amazonaws.com" },
        "Action": "sts:AssumeRole"
      }]
    }
**O que acontece quando o job roda**
- O Glue pede ao STS para assumir a role do job.
- O STS confere a trust policy e devolve credenciais temporárias.
- O job usa essas credenciais para ler e gravar no S3.
- A AWS avalia as permissões **da role**, não as de quem clicou em "Executar".
**Nomes que são todos roles**
| Nome | Onde aparece |
| Execution role | Lambda: o que a função pode acessar |
| Service role | Role que um serviço assume para agir por você, como a do Glue |
| Service-linked role | Criada pelo próprio serviço. Você vê, mas não edita as permissões |
| Instance profile | O envelope que entrega uma role a uma instância EC2 |
**iam:PassRole**: para criar um job com uma role, a pessoa precisa de permissão para **passar** essa role ao serviço. Sem esse controle, alguém com pouco acesso criaria um job com role de administrador e ganharia poderes que não tem. Se a criação de um job falha com erro de PassRole, falta permissão a quem **cria**, não ao job.
**Acesso entre contas**: a conta B cria uma role que confia na conta A. Alguém em A, com permissão para sts:AssumeRole nessa role, a assume e passa a agir dentro de B. Ninguém troca senhas.
**Duração da sessão**: 1 hora por padrão, de 15 minutos até 12 horas, conforme o máximo da role. Se uma role assume outra (role chaining), o limite é 1 hora.
> "Access Denied" em um job? Olhe a role do job. Falha ao assumir a role? Olhe a trust policy.
@@ Roles|https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html
@@ Duração das sessões|https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_manage-assume.html
@@ PassRole|https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_passrole.html`);

I('0.1.6', 'Ler uma política IAM linha por linha', T`Uma política é um JSON com uma lista de regras (**statements**). Esta deixa ler os arquivos de vendas:
    {
      "Version": "2012-10-17",
      "Statement": [
        {
          "Sid": "ListarBucket",
          "Effect": "Allow",
          "Action": "s3:ListBucket",
          "Resource": "arn:aws:s3:::dados"
        },
        {
          "Sid": "LerVendas",
          "Effect": "Allow",
          "Action": "s3:GetObject",
          "Resource": "arn:aws:s3:::dados/vendas/*",
          "Condition": { "Bool": { "aws:SecureTransport": "true" } }
        }
      ]
    }
| Campo | O que diz | No exemplo |
| Version | Versão da linguagem de políticas. Use sempre 2012-10-17 | Não é a data da sua política |
| Sid | Um nome para a regra, opcional | LerVendas |
| Effect | Allow (permite) ou Deny (nega) | Allow |
| Action | Serviço e ação de API | s3:GetObject |
| Resource | ARN do alvo | Objetos em vendas/ |
| Condition | Só vale se a condição for verdadeira, opcional | Exige conexão TLS |
| Principal | Quem recebe a regra | Não aparece: esta política é presa a uma role |
**Por que duas regras?** Listar é uma ação sobre o **bucket**. Ler é uma ação sobre os **objetos**. Cada uma pede um ARN diferente.
| Quero | Ação | Resource |
| Listar arquivos | s3:ListBucket | arn:aws:s3:::dados |
| Baixar | s3:GetObject | arn:aws:s3:::dados/* |
| Gravar | s3:PutObject | arn:aws:s3:::dados/* |
| Apagar | s3:DeleteObject | arn:aws:s3:::dados/* |
**Onde a política fica presa**
| Tipo | Fica em | Tem Principal? | Pergunta |
| Baseada em identidade | Usuário, grupo ou role | Não | O que esta identidade pode fazer? |
| Baseada em recurso | Bucket, fila SQS, chave KMS, Lambda | Sim | Quem pode mexer neste recurso? |
A **bucket policy** é a baseada em recurso mais conhecida. Esta nega qualquer acesso sem TLS:
    {
      "Version": "2012-10-17",
      "Statement": [{
        "Effect": "Deny",
        "Principal": "*",
        "Action": "s3:*",
        "Resource": ["arn:aws:s3:::dados", "arn:aws:s3:::dados/*"],
        "Condition": { "Bool": { "aws:SecureTransport": "false" } }
      }]
    }
**Gerenciada ou inline**: a política **gerenciada pela AWS** vem pronta e costuma ser ampla. A **gerenciada por você** pode ser usada em várias roles. A **inline** vive dentro de uma identidade só e some com ela.
> Leia toda política nesta ordem: Effect, Principal, Action, Resource, Condition. Vira uma frase: "permite que fulano faça isto, aqui, se...".
@@ Elementos da política|https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements.html
@@ Tipos de política|https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies.html`);

I('0.1.7', 'Como a AWS decide se permite ou nega', T`Em cada chamada, a AWS junta todas as políticas que se aplicam e decide assim:
- Existe um **Deny explícito** em qualquer uma? Negado, fim.
- As barreiras (SCP, RCP, permissions boundary, quando existem) deixam passar? Se não, negado.
- Existe um **Allow**? Permitido.
- Ninguém falou nada? Negado. É o **deny implícito**, o padrão de tudo.
**Deny implícito e explícito são diferentes.** O implícito é só falta de permissão, e um Allow resolve. O explícito está escrito, e nenhum Allow vence.
**Mesma conta ou contas diferentes**
| Situação | O que precisa |
| Mesma conta | Allow na identidade **ou** no recurso. Um basta |
| Contas diferentes | Allow na identidade, na conta A, **e** no recurso, na conta B |
Duas exceções: a **trust policy** de uma role e a **key policy** de uma chave KMS sempre precisam autorizar, mesmo dentro da conta.
**Barreiras limitam, mas não dão permissão**
| Barreira | Onde se aplica | Efeito |
| SCP | Contas de uma organização | Teto do que as identidades da conta podem fazer |
| RCP | Contas de uma organização | Teto do que se pode fazer com os recursos da conta |
| Permissions boundary | Um usuário ou uma role | Teto daquela identidade |
| Session policy | Uma sessão temporária | Reduz ainda mais, só naquela sessão |
O resultado é a **interseção**: a ação precisa estar permitida na política **e** dentro do teto.
**Treine com estes casos**
| Caso | Resultado | Por quê |
| Role com Allow s3:*, bucket sem política, mesma conta | Permitido | A identidade basta |
| Role sem nada, bucket policy com Allow para ela, mesma conta | Permitido | O recurso basta |
| Role com Allow, bucket de outra conta sem política | Negado | Falta o lado do recurso |
| Role de administrador, bucket policy com Deny | Negado | Deny explícito vence |
| Política com Allow s3:*, boundary só com s3:GetObject, ação PutObject | Negado | Fora do teto |
| SCP permite s3:*, role sem política | Negado | SCP não dá permissão |
**Roteiro para um Access Denied**
- Quem fez o pedido? Rode aws sts get-caller-identity ou veja o CloudTrail.
- A identidade tem a ação certa no ARN certo (bucket ou objeto)?
- Há Deny na bucket policy, na SCP ou na política do VPC endpoint?
- O objeto usa SSE-KMS? Então falta conferir kms:Decrypt.
- É outra conta? Confira os dois lados.
> Ordem para decorar: Deny explícito vence, depois o Allow, e o silêncio nega.
@@ Lógica de avaliação|https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html
@@ Entre contas|https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html`);

I('0.1.8', 'VPC, sub-redes e rotas', T`A **VPC** (Virtual Private Cloud) é a sua rede particular dentro de uma região. Imagine um condomínio: a VPC é o terreno, as sub-redes são os blocos, a tabela de rotas é a placa que indica o caminho e o internet gateway é o portão da rua.
| Peça | O que faz |
| **VPC** | Rede isolada, em uma região |
| **Sub-rede** | Pedaço da VPC, em **uma única zona** |
| **Tabela de rotas** | Diz para onde vai o tráfego que sai da sub-rede |
| **Internet gateway** | Porta entre a VPC e a internet |
| **ENI** | Placa de rede virtual, com IP privado. É ela que põe um recurso na sub-rede |
**CIDR: o tamanho da rede.** Em 10.0.0.0/16, o número depois da barra diz quantos bits são fixos. Quanto maior ele for, menor é a rede:
| Bloco | Endereços | Livres em uma sub-rede |
| /16 (maior permitido) | 65.536 | 65.531 |
| /24 | 256 | 251 |
| /28 (menor permitido) | 16 | 11 |
A AWS reserva **cinco** endereços em cada sub-rede. Isso importa para dados: cada worker do Glue ligado à VPC consome IPs, e uma sub-rede pequena demais faz o job falhar por falta de endereço.
**O que torna uma sub-rede pública?** Só a rota. Não existe um botão "pública".
| Sub-rede | Rota para 0.0.0.0/0 (qualquer destino) | O que colocar |
| Pública | Internet gateway | NAT gateway, balanceador de carga |
| Privada | NAT gateway, ou nenhuma | Bancos, Redshift, jobs, workers |
Se há mais de uma rota possível, vale a **mais específica**. Todas as VPCs têm a rota local, que liga as sub-redes entre si.
**Quais serviços de dados vivem na VPC?**
| Dentro da VPC | Fora, acessados por API |
| EC2, RDS, Redshift, EMR em EC2, MSK, OpenSearch (opcional) | S3, DynamoDB, Athena, Kinesis, SQS, SNS |
**Lambda** e **Glue** rodam em rede da AWS. Você só os conecta à VPC quando precisam alcançar algo privado, como um RDS. A partir daí, eles seguem as regras da VPC: sem NAT ou endpoint, uma Lambda perde o acesso à internet, **mesmo em sub-rede pública**.
**Ligar redes**
| Necessidade | Use |
| Duas VPCs | VPC peering. Não é transitivo: A-B e B-C não liga A a C |
| Muitas VPCs e o data center | Transit Gateway |
| Data center pela internet, cifrado, rápido de criar | Site-to-Site VPN |
| Data center por linha dedicada, com banda estável | Direct Connect |
> Banco de dados fica em sub-rede privada. Alternativa que põe o banco em sub-rede pública quase sempre está errada.
@@ Sub-redes|https://docs.aws.amazon.com/vpc/latest/userguide/configure-subnets.html
@@ Tamanho das sub-redes|https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html
@@ Lambda na VPC|https://docs.aws.amazon.com/lambda/latest/dg/configuration-vpc.html`);

I('0.1.9', 'NAT gateway: sair sem deixar entrar', T`Um recurso privado às vezes precisa da internet, por exemplo para baixar um pacote ou chamar a API de um parceiro. O **NAT gateway** permite a saída e a resposta, mas ninguém de fora consegue iniciar uma conexão.
**O caminho com um NAT zonal, o formato clássico**
- O job, na sub-rede privada, chama uma API externa.
- A tabela de rotas privada manda 0.0.0.0/0 para o NAT gateway.
- O NAT, em uma sub-rede **pública**, troca o IP privado pelo seu IP público fixo (**Elastic IP**).
- O internet gateway leva o pedido para fora. A resposta volta pelo mesmo caminho.
| | Internet gateway | NAT gateway |
| Conexão iniciada de dentro | Sim | Sim |
| Conexão iniciada de fora | Sim, se o recurso tiver IP público | **Não** |
| Fica em | VPC | Sub-rede pública (zonal) ou VPC (regional) |
| Cobrança própria | Não | Por hora **e por GB processado** |
**Disponibilidade**: o NAT zonal vive em uma zona. Se ela cair, as sub-redes de outras zonas que dependem dele perdem a internet. Há duas saídas:
- Um NAT zonal **por zona**, cada sub-rede usando o da sua.
- Um **NAT regional**, que se expande sozinho pelas zonas e dispensa a sub-rede pública.
**O IP fixo ajuda**: se o parceiro só aceita IPs cadastrados, informe o Elastic IP do NAT.
**Armadilha de custo**: ler terabytes do S3 pelo NAT cobra por cada GB, sem necessidade. O **gateway endpoint** do S3 faz o mesmo caminho sem essa cobrança, e é o assunto do item 0.1.11.
| Sintoma | Verifique |
| Recurso privado sem internet | Rota 0.0.0.0/0 para o NAT na tabela da sub-rede **privada** |
| NAT zonal existe, mas nada sai | O NAT está em sub-rede com rota para o internet gateway? |
| Conta de NAT alta | Tráfego de S3 ou DynamoDB passando por ele |
> NAT gateway não tem security group. Controle o tráfego nos recursos ou na network ACL.
@@ NAT gateway|https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html
@@ Conceitos básicos|https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-basics.html
@@ NAT regional|https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateways-regional.html`);

I('0.1.10', 'Security groups e network ACLs', T`São dois firewalls em camadas. O **security group** é o porteiro do apartamento. A **network ACL** é a guarita do bloco.
| | Security group | Network ACL |
| Protege | O recurso (a interface de rede) | A sub-rede inteira |
| Estado | **Stateful** | **Stateless** |
| Regras | Só permitir | Permitir e negar |
| Avaliação | Todas as regras juntas | Por número, do menor para o maior. A primeira que casa vale |
| Quantos | Vários por recurso | Uma por sub-rede |
| Padrão ao criar | Nega entrada, libera saída | A padrão da VPC libera tudo. A personalizada nega tudo |
| Custo | Nenhum | Nenhum |
**Stateful na prática**: você libera a entrada na porta 5439, e a resposta sai sozinha. O firewall lembra da conversa.
**Stateless na prática**: a network ACL não lembra. Se você libera a entrada na porta 5439, precisa liberar também a **saída** nas portas altas (1024 a 65535), por onde a resposta volta. Esquecer isso causa timeout.
**Exemplo: uma Lambda consulta um RDS PostgreSQL**
| Security group | Regra |
| sg-lambda (saída) | TCP 5432 para sg-rds |
| sg-rds (entrada) | TCP 5432 vindo de sg-lambda |
A origem é **outro security group**, não um IP. Assim, a regra continua certa quando os IPs mudam.
**Glue na VPC**: o security group dos workers precisa de uma regra de entrada que aceite todas as portas TCP vindas **do próprio grupo** (autorreferência), porque os workers conversam entre si.
**Qual usar?**
| Pedido | Resposta |
| Liberar o banco só para a aplicação | Security group |
| **Bloquear** um IP específico | Network ACL, porque o security group não nega |
| Regra única para tudo em uma sub-rede | Network ACL |
> Timeout sugere rede bloqueada. Access Denied sugere que a rede funciona e o problema é permissão.
@@ Security groups|https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html
@@ Network ACLs|https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html
@@ Rede do Glue|https://docs.aws.amazon.com/glue/latest/dg/setup-vpc-for-glue-access.html`);

I('0.1.11', 'VPC endpoints: chegar aos serviços por dentro', T`O S3 não fica dentro da sua VPC. Para um recurso privado alcançá-lo, há dois caminhos: sair por um NAT gateway ou abrir uma porta interna, o **VPC endpoint**.
| | Gateway endpoint | Interface endpoint |
| Serviços | **S3 e DynamoDB** | A maioria, inclusive S3 e DynamoDB |
| Como funciona | Uma rota na tabela de rotas | Uma placa de rede (ENI) com IP privado na sub-rede |
| Tecnologia | Própria | **AWS PrivateLink** |
| Custo | **Sem cobrança adicional** | Por hora em cada zona e por GB |
| Security group | Não tem | Tem. Libere a porta 443 |
| Acesso a partir do data center | Não | Sim, por VPN ou Direct Connect |
| Outra região | Não | Possível em alguns cenários |
**Gateway endpoint, passo a passo**
- Crie o endpoint do S3 na VPC, na **mesma região** do bucket.
- Escolha as **tabelas de rotas** das sub-redes privadas. A AWS acrescenta a rota sozinha.
- Pronto: nem o código nem o endereço do bucket mudam.
Para o S3 da mesma região, essa rota é mais específica que 0.0.0.0/0. Por isso o tráfego deixa o NAT mesmo que ele continue existindo.
**Se não funcionar**
- A tabela de rotas da sub-rede foi associada ao endpoint?
- O security group do recurso deixa **sair** na porta 443?
- A **política do endpoint** permite aquele bucket? O padrão é liberar tudo.
- O bucket está em outra região?
**Interface endpoint** serve para os demais serviços: Secrets Manager, KMS, Glue, CloudWatch Logs, Kinesis, STS. Com o **DNS privado** ativo, o nome normal do serviço já aponta para o IP interno, e o código não muda.
**Decida pela frase do enunciado**
| Enunciado | Resposta |
| Reduzir o custo do NAT com tráfego do S3 | Gateway endpoint |
| Acessar o DynamoDB sem internet, a partir da VPC | Gateway endpoint |
| Acessar o S3 de forma privada a partir do data center | Interface endpoint |
| Lambda em VPC privada busca senha no Secrets Manager | Interface endpoint |
| Aceitar acesso ao bucket só pela VPC | Bucket policy com aws:SourceVpce |
> S3 ou DynamoDB de dentro da VPC e na mesma região: gateway. Qualquer outro caso: interface.
@@ Gateway endpoints|https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html
@@ Endpoints do S3|https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-s3.html
@@ Conceitos do PrivateLink|https://docs.aws.amazon.com/vpc/latest/privatelink/concepts.html`);

I('0.1.12', 'S3 por dentro: buckets, objetos e chaves', T`O **S3** guarda **objetos** (arquivos) em **buckets**. Não é um disco nem um banco: você grava, lê e apaga objetos inteiros por API.
| Termo | Significa |
| Bucket | O recipiente. Fica em uma região. No modo padrão, o nome é único entre todas as contas |
| Objeto | O conteúdo e seus metadados |
| Chave (key) | O nome completo: vendas/ano=2026/mes=07/a.parquet |
| Prefixo | O começo da chave: vendas/ano=2026/ |
**Pasta não existe de verdade.** O console desenha pastas a partir das barras, mas a estrutura é plana. Três consequências:
- "Renomear uma pasta" é **copiar e apagar** cada objeto.
- Listar um prefixo com milhões de arquivos demora.
- Athena e Glue usam prefixos como ano=2026/mes=07/ para criar **partições** e ler menos.
**Objeto não se edita.** Para mudar uma linha de um CSV, você regrava o arquivo. Por isso existem formatos de tabela como o **Apache Iceberg**, que organizam arquivos para permitir UPDATE e DELETE.
**Consistência forte**: depois que uma gravação termina com sucesso, a próxima leitura já vê o objeto novo. Não é preciso esperar.
**Tamanho e envio**
| Limite | Valor |
| Um único PUT | Até 5 GB |
| Um objeto, com multipart upload | Até 50 TB |
| Partes por envio | Até 10.000 |
| Quando usar multipart | A partir de 100 MB |
O **multipart upload** divide o arquivo, envia as partes em paralelo e repete só a que falhar. A CLI e o boto3 já fazem isso em arquivos grandes. Um envio abandonado **continua sendo cobrado**: crie uma regra de Lifecycle para limpar uploads incompletos.
**Desempenho**: cada prefixo particionado aguenta pelo menos **3.500** gravações e **11.000** leituras por segundo, e o S3 cresce sozinho com a demanda. Material mais antigo cita 5.500 leituras. Durante o crescimento podem surgir erros **503 Slow Down**: repita com espera crescente e espalhe as chaves em mais prefixos.
**Quatro tipos de bucket**
| Tipo | Para que serve |
| Uso geral | Quase tudo, inclusive data lakes |
| Diretório | Latência muito baixa, com S3 Express One Zone |
| Tabela (S3 Tables) | Tabelas Apache Iceberg com manutenção automática |
| Vetor (S3 Vectors) | Guardar e buscar embeddings |
**O que você paga**: GB guardados por mês, número de requisições, transferência para fora e, em algumas classes, leitura. Milhões de arquivos minúsculos encarecem as requisições e deixam as consultas lentas.
> Arquivos pequenos demais são um problema recorrente na prova. A resposta costuma ser compactar em arquivos maiores, em Parquet.
@@ Visão geral do S3|https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html
@@ Chaves|https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-keys.html
@@ Desempenho|https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html
@@ Limites do multipart|https://docs.aws.amazon.com/AmazonS3/latest/userguide/qfacts.html`);

I('0.1.13', 'Proteger um bucket do S3', T`Um bucket novo já nasce **privado**, com bloqueio de acesso público e criptografia. Seu trabalho é não desfazer isso e acrescentar o que o caso pede.
| Proteção | Contra o quê |
| Block Public Access | Alguém abrir o bucket para a internet por engano. Vale acima das políticas |
| Bucket policy e IAM | Acesso de quem não deveria |
| Criptografia | Leitura do dado guardado sem autorização |
| Versionamento | Apagar ou sobrescrever sem querer |
| Object Lock | Apagar antes do prazo legal, até por administradores (modo compliance) |
| Replicação | Perda de uma região, ou exigência de cópia em outro lugar |
**Criptografia em repouso: quem cuida da chave?**
| Opção | Chave | Escolha quando |
| **SSE-S3** | Da AWS, invisível para você | Basta estar cifrado. É o padrão, sem custo |
| **SSE-KMS** | No AWS KMS | Precisa controlar quem usa a chave e auditar cada uso |
| DSSE-KMS | No KMS, com duas camadas | Uma norma exige camada dupla |
| SSE-C | Você envia em cada pedido | Caso raro |
| No cliente | Você cifra antes de enviar | Nem a AWS pode ver o conteúdo |
Desde 05/01/2023, todo objeto novo é cifrado com SSE-S3, no mínimo. Objetos anteriores que não eram cifrados continuam como estavam, até serem copiados de novo.
**Com SSE-KMS, são duas permissões**: a do S3 e a da chave.
| Para | S3 | KMS |
| Ler | s3:GetObject | kms:Decrypt |
| Gravar | s3:PutObject | kms:GenerateDataKey |
**S3 Bucket Keys** reduz as chamadas ao KMS e, com isso, o custo.
**Em trânsito**: os serviços usam TLS (HTTPS). Para **exigir**, negue na bucket policy os pedidos com aws:SecureTransport igual a false.
**Versionamento**: cada gravação cria uma versão, e apagar só coloca um **marcador de exclusão** por cima. Para recuperar, remova o marcador. As versões antigas **são cobradas**, então combine com uma regra de Lifecycle.
> "Controlar e auditar o uso da chave" aponta para SSE-KMS. "Menor esforço para cifrar" aponta para SSE-S3, que já está ligado.
@@ Criptografia padrão|https://docs.aws.amazon.com/AmazonS3/latest/userguide/default-encryption-faq.html
@@ Block Public Access|https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html
@@ O que é o KMS|https://docs.aws.amazon.com/kms/latest/developerguide/overview.html`);

I('0.1.14', 'Classes do S3 em detalhes', T`A classe é definida **por objeto**. O mesmo bucket pode ter várias. A troca é sempre a mesma: guardar mais barato em troca de ler mais caro, mais devagar ou com menos proteção.
| Classe | Acesso pensado para | Leitura | Zonas | Mínimo cobrado |
| Standard | Mais de uma vez por mês | Milissegundos | 3 ou mais | Nenhum |
| Intelligent-Tiering | Desconhecido ou variável | Milissegundos* | 3 ou mais | Nenhum |
| Standard-IA | Uma vez por mês | Milissegundos | 3 ou mais | 30 dias e 128 KB |
| One Zone-IA | Uma vez por mês, dado recriável | Milissegundos | **1** | 30 dias e 128 KB |
| Glacier Instant Retrieval | Uma vez por trimestre | Milissegundos | 3 ou mais | 90 dias e 128 KB |
| Glacier Flexible Retrieval | Uma vez por ano | Minutos a horas | 3 ou mais | 90 dias |
| Glacier Deep Archive | Menos de uma vez por ano | Horas | 3 ou mais | 180 dias |
| Express One Zone | Muito frequente, latência mínima | Milissegundos de um dígito | **1** | Nenhum |
*Se você ativar as camadas de arquivo opcionais, a leitura delas leva horas.
**Durabilidade e disponibilidade não são a mesma coisa**
- **Durabilidade** é a chance de não perder o dado: 99,999999999% (onze noves) em todas as classes da tabela.
- **Disponibilidade** é a chance de conseguir ler agora: 99,99% na Standard, 99,9% na Standard-IA e 99,5% na One Zone-IA.
- Nas classes de uma zona, a **destruição física da zona** leva os dados junto.
**Os dois mínimos que mudam a conta**
- **Tempo**: um objeto apagado da Standard-IA no dia 10 paga os 30 dias.
- **Tamanho**: um arquivo de 10 KB paga como se tivesse 128 KB. Dez milhões deles somam 100 GB, mas são cobrados como cerca de 1,28 TB.
Além disso, as classes IA e Glacier cobram **por GB lido**. Dado lido toda semana pode sair mais caro em Standard-IA que em Standard.
**Como o Intelligent-Tiering se comporta**
| Dias sem acesso | Camada |
| 0 | Frequent Access |
| 30 | Infrequent Access |
| 90 | Archive Instant Access |
| 90 ou mais, opcional | Archive Access |
| 180 ou mais, opcional | Deep Archive Access |
Nas três camadas automáticas, uma leitura devolve o objeto à primeira. Não há taxa de leitura, só uma pequena taxa mensal de monitoramento por objeto. Arquivos com menos de 128 KB não são monitorados e ficam na camada frequente.
**Tirar do Glacier exige restaurar** (menos no Instant Retrieval). Você pede a restauração, espera e lê uma cópia temporária.
| Opção | Flexible Retrieval | Deep Archive |
| Expedited | 1 a 5 minutos (até 250 MB) | Não existe |
| Standard | 3 a 5 horas | Até 12 horas |
| Bulk, a mais barata | 5 a 12 horas | Até 48 horas |
**Mudar de classe sozinho**: regras de **S3 Lifecycle** movem por idade, por exemplo Standard, depois de 30 dias Standard-IA, depois de 365 dias Deep Archive. O caminho só desce. Por padrão, objetos com menos de 128 KB não são movidos.
**Decida por perguntas**
- Não sei como será o acesso: **Intelligent-Tiering**.
- Preciso ler na hora? Sim: Standard, IA ou Glacier Instant, conforme a frequência. Não: Flexible ou Deep Archive.
- Dá para recriar o dado? Sim: One Zone-IA entra na lista.
- Qual é o prazo para ler? Até 5 horas: Flexible. Até 12 horas: Deep Archive.
> Pegadinha: Glacier não quer dizer lento. O Glacier Instant Retrieval lê em milissegundos.
@@ Classes de armazenamento|https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html
@@ Opções de restauração|https://docs.aws.amazon.com/AmazonS3/latest/userguide/restoring-objects-retrieval-options.html
@@ Intelligent-Tiering|https://docs.aws.amazon.com/AmazonS3/latest/userguide/intelligent-tiering-overview.html
@@ Regras de transição|https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-transition-general-considerations.html`);

I('0.1.15', 'Serverless ou provisionado', T`**Provisionado**: você escolhe quantas máquinas e de que tamanho, e paga enquanto estiverem ligadas, com ou sem uso. **Serverless**: você entrega o código ou a consulta, a AWS cuida das máquinas e a conta segue o uso.
É como transporte: provisionado é ter um carro, serverless é chamar um táxi. Para rodar o dia inteiro, o carro compensa. Para duas viagens por semana, o táxi.
| | Serverless | Provisionado |
| Capacidade | Ajusta sozinha | Você define e ajusta |
| Parado | Custa pouco ou nada de computação | Continua cobrando |
| Controle | Menor | Maior: versões, tipos de máquina, rede |
| Operação | Pouca | Mais: tamanho, atualização, monitoramento |
| Início | Pode demorar um pouco (cold start) | Já está ligado |
| Melhor para | Carga irregular, imprevisível ou curta | Carga constante e previsível |
**O mesmo trabalho nos dois modelos**
| Função | Serverless | Provisionado |
| Código | Lambda | EC2 |
| Contêiner | ECS ou EKS com **Fargate** | ECS ou EKS em EC2 |
| Spark | Glue, EMR Serverless | EMR em EC2 |
| Data warehouse | Redshift Serverless | Cluster Redshift |
| SQL sobre o S3 | Athena | Trino no EMR |
| Kafka | MSK Serverless | MSK provisionado |
| Kinesis Data Streams | Modo on-demand | Modo provisionado, por shard |
| DynamoDB | Modo on-demand (padrão) | Modo provisionado, em RCU e WCU |
**Como cada serverless cobra**
| Serviço | Unidade | Mínimo |
| Athena | TB lido por consulta | 10 MB por consulta |
| Glue | DPU por hora, contada por segundo | 1 minuto (Glue 2.0 ou mais novo) |
| Lambda | Requisições e memória vezes duração | |
| Redshift Serverless | RPU por hora, contada por segundo | 60 segundos |
Repare no Athena: ele cobra pelo que **lê**, não pelo que devolve. Parquet, compressão e partições baixam a conta porque ele lê menos.
**Limites da Lambda para guardar**
| Limite | Valor |
| Duração | 30 minutos. Material mais antigo cita 15 |
| Memória | 128 MB a 10.240 MB. A CPU cresce junto |
| Disco temporário (/tmp) | 512 MB a 10.240 MB |
| Execuções ao mesmo tempo | 1.000 por região, ampliável. Contas novas começam com menos |
Um ETL que passa disso vai para Glue ou EMR.
**Pagar menos no provisionado (EC2)**
| Compra | Como é | Para |
| On-Demand | Por segundo, sem compromisso | Teste e carga imprevisível |
| Savings Plans e Reserved | Compromisso de 1 ou 3 anos, com desconto | Carga constante |
| **Spot** | Sobra de capacidade, com grande desconto. A AWS pode tomar de volta com 2 minutos de aviso | Tarefas que podem ser interrompidas, como nós task do EMR |
**O que o enunciado está pedindo?**
| Frase | Tende para |
| "Least operational overhead" | Serverless ou mais gerenciado |
| "Unpredictable", "intermittent", "spiky" | Serverless |
| "Steady", "24/7", "predictable" | Provisionado com compromisso |
| "Custom libraries", "full control" | Provisionado, como EMR em EC2 |
> Serverless não é sempre mais barato. Com carga alta e constante, o provisionado com desconto costuma ganhar.
@@ Limites da Lambda|https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html
@@ Compra de EC2|https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-purchasing-options.html
@@ Cobrança do Redshift Serverless|https://docs.aws.amazon.com/redshift/latest/mgmt/serverless-billing.html
@@ Modos do DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/capacity-mode.html`);

I('0.1.16', 'Os serviços que você vai encontrar, em uma frase', T`Use como mapa. Cada um volta em detalhes nos próximos módulos.
**Receber dados**
| Serviço | Em uma frase |
| Kinesis Data Streams | Fila de eventos em tempo real, que guarda e permite reler |
| Data Firehose | Entrega o stream pronto no S3, Redshift e outros, sem código |
| Amazon MSK | Apache Kafka gerenciado |
| AWS DMS | Copia bancos e acompanha as mudanças (CDC) |
| Amazon AppFlow | Traz dados de SaaS, como o Salesforce |
| AWS DataSync | Move arquivos entre o data center e a AWS |
**Guardar**
| Serviço | Em uma frase |
| Amazon S3 | Arquivos de qualquer tipo. A base do data lake |
| Amazon Redshift | Data warehouse em colunas, para análise com SQL |
| Amazon RDS e Aurora | Bancos relacionais para aplicações |
| Amazon DynamoDB | Chave e valor, com resposta em milissegundos em qualquer escala |
| Amazon OpenSearch Service | Busca em texto e análise de logs |
| EBS e EFS | Disco de uma instância e pasta de rede compartilhada |
**Transformar e consultar**
| Serviço | Em uma frase |
| AWS Glue | Spark serverless para ETL, mais o catálogo de tabelas |
| Amazon EMR | Spark, Hive, Trino e outros com mais controle |
| AWS Lambda | Funções curtas, acionadas por evento |
| Amazon Athena | SQL direto nos arquivos do S3 |
| Managed Service for Apache Flink | Cálculos sobre streams, com janelas de tempo |
| Amazon QuickSight (Quick Sight) | Painéis e gráficos |
**Coordenar**
| Serviço | Em uma frase |
| AWS Step Functions | Fluxos com etapas, desvios e novas tentativas |
| Amazon MWAA | Apache Airflow gerenciado |
| Amazon EventBridge | Reage a eventos e agenda tarefas |
| Amazon SQS | Fila: cada mensagem é processada por **um** consumidor |
| Amazon SNS | Aviso: a mesma mensagem vai para **vários** assinantes |
**Proteger e observar**
| Serviço | Responde a |
| AWS KMS | Quem pode usar a chave que cifra o dado? |
| Secrets Manager | Onde fica a senha do banco, e quem a troca? |
| Lake Formation | Quem vê qual tabela, coluna ou linha do data lake? |
| Amazon Macie | Há dados pessoais neste bucket? |
| **CloudWatch** | Como está o desempenho? O que diz o log? |
| **CloudTrail** | **Quem** fez **qual** chamada, e quando? |
| AWS Config | Como estava a configuração deste recurso ontem? |
**Pares que a prova mistura**
| Par | Diferença |
| CloudWatch e CloudTrail | Funcionamento e logs, contra autoria das chamadas |
| SQS e SNS | Um consumidor por mensagem, contra vários assinantes |
| Data Streams e Firehose | Você escreve o consumidor, contra entrega pronta |
| Athena e Redshift | Consulta eventual no S3, contra warehouse para uso intenso |
| Glue e EMR | Menos operação, contra mais controle |
| Secrets Manager e KMS | Guarda a senha, contra guarda a chave que cifra |
O CloudTrail mostra os últimos **90 dias** de eventos de gerenciamento sem configurar nada. Para guardar mais, ou para registrar leituras de objetos do S3, crie uma **trilha**.
> Quando a alternativa trouxer um serviço que você não reconhece, volte aqui e diga em voz alta o que ele faz em uma frase.
@@ Como funciona o CloudTrail|https://docs.aws.amazon.com/awscloudtrail/latest/userguide/how-cloudtrail-works.html
@@ O que é o Athena|https://docs.aws.amazon.com/athena/latest/ug/what-is.html`);

I('0.1.17', 'Juntando tudo em um pipeline', T`**Cenário**: todo dia, uma loja envia um CSV ao S3. Um job do Glue cruza esse arquivo com o cadastro de clientes, que está em um **RDS em sub-rede privada**, e grava Parquet. Analistas consultam pelo Athena.
**O caminho e as peças**
| Etapa | Identidade | Rede | Armazenamento |
| Loja envia o CSV | Role assumida pela conta da loja | HTTPS | dados/entrada/, S3 Standard |
| EventBridge inicia o fluxo do Glue | Role do EventBridge | Dentro da AWS | |
| Glue lê o CSV | Role do job: s3:GetObject | Gateway endpoint do S3 | dados/entrada/ |
| Glue lê o RDS | Senha no Secrets Manager | Security group: porta do banco aberta para o grupo do Glue | RDS |
| Glue grava Parquet | Role do job: s3:PutObject | Gateway endpoint do S3 | dados/tratado/ano=2026/mes=07/ |
| Analista consulta | Role do analista, pelo Identity Center | HTTPS | Lê tratado/ e grava em resultados/ |
**A role do job precisa de**
- s3:ListBucket no bucket, s3:GetObject em entrada/ e s3:PutObject em tratado/.
- Leitura do segredo: secretsmanager:GetSecretValue naquele segredo.
- Gravar logs no CloudWatch e atualizar o Data Catalog.
- Permissões de rede do EC2, para criar as ENIs na VPC.
- kms:Decrypt e kms:GenerateDataKey, se o bucket usa SSE-KMS.
**A rede precisa de**
- Sub-rede privada com IPs livres para os workers.
- Security group do Glue com autorreferência.
- Security group do RDS aceitando o do Glue.
- Gateway endpoint do S3 na tabela de rotas dessa sub-rede.
- Interface endpoint, ou NAT, para o Secrets Manager e os demais serviços que o job chama.
**O custo cai com**
- Parquet particionado por data: o Athena lê só o mês pedido.
- Gateway endpoint no lugar do NAT para o S3.
- Lifecycle levando os CSVs antigos de entrada/ para uma classe Glacier.
**Diagnostique pelo sintoma**
| Sintoma | Causa provável | Onde rever |
| Access Denied ao gravar em tratado/ | Falta s3:PutObject na role do job | 0.1.6 |
| Access Denied só em arquivos cifrados com KMS | Falta kms:Decrypt | 0.1.13 |
| Timeout ao conectar no RDS | Security group ou rota | 0.1.10 |
| Erro de rede ao chamar o S3 | Falta o gateway endpoint na tabela de rotas | 0.1.11 |
| Erro de PassRole ao criar o job | Falta permissão a quem cria | 0.1.5 |
| Tabela não aparece no console | Região errada | 0.1.1 |
| Athena lê muito mais do que devia | CSV ou falta de filtro pela partição | 0.1.12 |
**Teste final**: feche esta página e desenhe o pipeline em um papel. Em cada seta, responda **quem** (role), **por onde** (rede) e **onde fica** (S3). Se conseguir, você está pronto para o Domínio 1.
> Quase toda questão de base é uma destas setas com defeito.
@@ Configurar a VPC para o Glue|https://docs.aws.amazon.com/glue/latest/dg/setup-vpc-for-glue-access.html`);
