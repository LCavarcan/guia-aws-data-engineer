// Laboratórios guiados. String.raw preserva as barras dos comandos. Não use crase nem cifrão seguido de chave nos textos.
// Os passos marcados são salvos pela posição: acrescente passos e laboratórios sempre no fim.
const T = String.raw;
G.labs = [
{
  id: '1', titulo: 'Preparar a conta e o ambiente', mods: ['0.1'], min: 45, plano: 'gratuito',
  custo: 'Quase nada: alguns arquivos pequenos no S3.',
  objetivo: 'Abrir a conta no plano gratuito, usar o terminal da AWS e criar os dados de vendas que os outros laboratórios usam.',
  passos: [
    ['Escolher a hora certa de abrir a conta', T`O plano gratuito dura **6 meses** ou até os créditos acabarem, o que vier primeiro. Abra a conta só quando for começar os laboratórios, para o prazo cobrir seus estudos até a prova.
- Só vale para quem **nunca teve** conta na AWS.
- Você recebe US$ 100 em créditos e pode ganhar até mais US$ 100 com atividades.
- O cadastro pode pedir um cartão e reservar cerca de US$ 1 por alguns dias, para verificação.
@@ Planos da conta gratuita|https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html
@@ Perguntas frequentes|https://aws.amazon.com/free/faqs/`],
    ['Abrir a conta no plano gratuito', T`Siga a página oficial de cadastro, na opção **Sign up for AWS (new)**, e confirme que a conta ficou no **Free plan**.
> Se a AWS colocar sua conta no Paid plan, pare aqui: nele, o uso acima dos créditos é cobrado no cartão. Só continue se aceitar esse risco.
@@ Como se cadastrar|https://docs.aws.amazon.com/accounts/latest/reference/sign-in-new.html
@@ Comparar os tipos de cadastro|https://docs.aws.amazon.com/accounts/latest/reference/sign-up-for-aws.html`],
    ['Abrir o CloudShell', T`No console da AWS, procure **CloudShell** na busca do topo. É um terminal no navegador, já conectado à sua conta. Cole nele os comandos dos laboratórios.
Os arquivos da pasta pessoal ficam guardados entre uma sessão e outra. Use sempre a **mesma região**.
Teste com este comando. Ele deve mostrar o número da sua conta:
    aws sts get-caller-identity
@@ AWS CloudShell|https://docs.aws.amazon.com/cloudshell/latest/userguide/welcome.html`],
    ['Criar o arquivo de variáveis', T`Todos os laboratórios começam carregando este arquivo.
    mkdir -p ~/lab && cd ~/lab
    cat > lab.sh <<'EOF'
    export CONTA=$(aws sts get-caller-identity --query Account --output text)
    export BUCKET=guia-dea-$CONTA
    export AWS_PAGER=""
    cd ~/lab
    EOF
    source ~/lab/lab.sh
    echo $BUCKET`],
    ['Criar o bucket', T`O nome de um bucket é único no mundo inteiro. Por isso ele leva o número da conta.
    aws s3 mb s3://$BUCKET`],
    ['Gerar os dados de vendas', T`Este programa cria três meses de vendas **fictícias**, com dois defeitos de propósito: valores vazios e pedidos repetidos.
    cat > gerar.py <<'EOF'
    import csv, random
    random.seed(7)
    REGIOES = ["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"]
    PRODUTOS = [("livro", 45), ("caneca", 30), ("mochila", 150), ("fone", 220)]
    n = 0
    for mes in ("2026-07", "2026-08", "2026-09"):
        with open(f"vendas-{mes}.csv", "w", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(["pedido_id", "data_venda", "regiao", "cpf", "produto", "valor"])
            for _ in range(20000):
                n += 1
                produto, preco = random.choice(PRODUTOS)
                linha = [n, f"{mes}-{random.randint(1, 28):02d}", random.choice(REGIOES),
                         f"000{random.randint(0, 2000):08d}", produto,
                         round(preco * random.uniform(0.8, 1.2), 2)]
                if n % 500 == 0:
                    linha[5] = ""
                w.writerow(linha)
                if n % 700 == 0:
                    w.writerow(linha)
    EOF
    python3 gerar.py
    head -3 vendas-2026-07.csv
    cat vendas-*.csv | wc -l
O total deve ser de **60088** linhas, contando os três cabeçalhos.`],
    ['Enviar para o S3', T`    aws s3 cp . s3://$BUCKET/vendas/ --recursive --exclude "*" --include "vendas-*.csv"
    aws s3 ls s3://$BUCKET/vendas/ --human-readable
Devem aparecer três arquivos.`]
  ],
  desafio: { p: 'Por que os arquivos ficam em um prefixo próprio (vendas/) e não na raiz do bucket?', r: 'O prefixo separa os dados por assunto. Com ele você restringe permissões, cria regras de lifecycle e aponta jobs e tabelas só para aquela parte do bucket.' }
},
{
  id: '2', titulo: 'Proteger e economizar no S3', mods: ['2.3', '4.3'], min: 40, plano: 'gratuito',
  custo: 'Quase nada: poucos pedidos ao S3.',
  antes: '1',
  objetivo: 'Recuperar um arquivo apagado, automatizar a troca de classe e recusar acesso sem HTTPS.',
  passos: [
    ['Ativar o versionamento', T`    source ~/lab/lab.sh
    aws s3api put-bucket-versioning --bucket $BUCKET --versioning-configuration Status=Enabled
    aws s3api get-bucket-versioning --bucket $BUCKET`],
    ['Apagar e recuperar um arquivo', T`Primeiro, crie e apague um arquivo:
    echo "importante" > nota.txt
    aws s3 cp nota.txt s3://$BUCKET/teste/nota.txt
    aws s3 rm s3://$BUCKET/teste/nota.txt
    aws s3 ls s3://$BUCKET/teste/
A listagem vem vazia, mas nada foi destruído. O S3 só pôs um **delete marker** por cima. Remova o marcador:
    MARCA=$(aws s3api list-object-versions --bucket $BUCKET --prefix teste/nota.txt --query 'DeleteMarkers[0].VersionId' --output text)
    aws s3api delete-object --bucket $BUCKET --key teste/nota.txt --version-id $MARCA
    aws s3 ls s3://$BUCKET/teste/
O arquivo voltou.`],
    ['Criar uma regra de lifecycle', T`A regra move os dados antigos para uma classe mais barata e apaga versões velhas.
    cat > lifecycle.json <<'EOF'
    {
      "Rules": [
        {
          "ID": "vendas-antigas",
          "Status": "Enabled",
          "Filter": { "Prefix": "vendas/" },
          "Transitions": [ { "Days": 90, "StorageClass": "GLACIER_IR" } ],
          "NoncurrentVersionExpiration": { "NoncurrentDays": 30 }
        }
      ]
    }
    EOF
    aws s3api put-bucket-lifecycle-configuration --bucket $BUCKET --lifecycle-configuration file://lifecycle.json
    aws s3api get-bucket-lifecycle-configuration --bucket $BUCKET
@@ Regras de lifecycle|https://docs.aws.amazon.com/AmazonS3/latest/userguide/intro-lifecycle-rules.html`],
    ['Recusar acesso sem HTTPS', T`    cat > tls.json <<EOF
    {
      "Version": "2012-10-17",
      "Statement": [
        {
          "Sid": "SoComTLS",
          "Effect": "Deny",
          "Principal": "*",
          "Action": "s3:*",
          "Resource": ["arn:aws:s3:::$BUCKET", "arn:aws:s3:::$BUCKET/*"],
          "Condition": { "Bool": { "aws:SecureTransport": "false" } }
        }
      ]
    }
    EOF
    aws s3api put-bucket-policy --bucket $BUCKET --policy file://tls.json
Agora teste dos dois jeitos. O primeiro comando usa HTTP e deve dar **AccessDenied**. O segundo usa HTTPS e deve funcionar.
    aws s3 ls s3://$BUCKET --endpoint-url http://s3.$AWS_REGION.amazonaws.com
    aws s3 ls s3://$BUCKET
@@ Boas práticas de segurança do S3|https://docs.aws.amazon.com/AmazonS3/latest/userguide/security-best-practices.html`],
    ['Ver a criptografia padrão', T`Você não configurou nada, mas o bucket já cifra os objetos:
    aws s3api get-bucket-encryption --bucket $BUCKET
**AES256** significa SSE-S3.`]
  ],
  desafio: { p: 'A regra apaga versões antigas após 30 dias. Ela também apaga o arquivo atual?', r: 'Não. NoncurrentVersionExpiration só age sobre versões não atuais. Para expirar a versão atual, seria preciso uma regra Expiration.' }
},
{
  id: '3', titulo: 'Validar arquivos na chegada com Lambda', mods: ['1.1', '1.4', '4.1'], min: 60, plano: 'gratuito',
  custo: 'Dentro do limite sempre gratuito da Lambda.',
  antes: '1',
  objetivo: 'Criar uma role com menor privilégio e uma função que separa arquivos bons e ruins assim que chegam.',
  passos: [
    ['Criar a role', T`A **trust policy** diz quem assume a role. A política de permissões diz o que ela pode fazer.
    source ~/lab/lab.sh
    cat > confia-lambda.json <<'EOF'
    { "Version": "2012-10-17",
      "Statement": [ { "Effect": "Allow", "Principal": { "Service": "lambda.amazonaws.com" }, "Action": "sts:AssumeRole" } ] }
    EOF
    cat > pode-lambda.json <<EOF
    { "Version": "2012-10-17",
      "Statement": [
        { "Effect": "Allow", "Action": "s3:GetObject", "Resource": "arn:aws:s3:::$BUCKET/entrada/*" },
        { "Effect": "Allow", "Action": "s3:PutObject", "Resource": ["arn:aws:s3:::$BUCKET/aceitos/*", "arn:aws:s3:::$BUCKET/recusados/*"] }
      ] }
    EOF
    aws iam create-role --role-name guia-lambda --assume-role-policy-document file://confia-lambda.json
    aws iam put-role-policy --role-name guia-lambda --policy-name s3 --policy-document file://pode-lambda.json
    aws iam attach-role-policy --role-name guia-lambda --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
    sleep 10
A pausa dá tempo para a role nova valer em toda a AWS.`],
    ['Escrever a função', T`Ela confere o cabeçalho do arquivo e o copia para o destino certo.
    cat > valida.py <<'EOF'
    import boto3
    from urllib.parse import unquote_plus
    s3 = boto3.client("s3")
    ESPERADO = "pedido_id,data_venda,regiao,cpf,produto,valor"
    def handler(event, context):
        for r in event["Records"]:
            bucket = r["s3"]["bucket"]["name"]
            chave = unquote_plus(r["s3"]["object"]["key"])
            corpo = s3.get_object(Bucket=bucket, Key=chave)["Body"].read()
            cabecalho = corpo.decode("utf-8", "replace").split("\n")[0].strip()
            destino = "aceitos" if cabecalho == ESPERADO else "recusados"
            nome = chave.split("/")[-1]
            s3.put_object(Bucket=bucket, Key=f"{destino}/{nome}", Body=corpo)
            print(f"{destino.upper()} arquivo={nome} cabecalho={cabecalho}")
    EOF
    zip -q valida.zip valida.py
    aws lambda create-function --function-name guia-valida --runtime python3.13 --handler valida.handler --role arn:aws:iam::$CONTA:role/guia-lambda --zip-file fileb://valida.zip --timeout 30`],
    ['Ligar o S3 à função', T`O S3 precisa de **permissão para chamar** a função. Só depois o evento pode ser ligado.
    aws lambda add-permission --function-name guia-valida --statement-id s3 --action lambda:InvokeFunction --principal s3.amazonaws.com --source-arn arn:aws:s3:::$BUCKET --source-account $CONTA
    ARN=$(aws lambda get-function --function-name guia-valida --query Configuration.FunctionArn --output text)
    cat > evento.json <<EOF
    { "LambdaFunctionConfigurations": [ {
        "LambdaFunctionArn": "$ARN",
        "Events": ["s3:ObjectCreated:*"],
        "Filter": { "Key": { "FilterRules": [ { "Name": "prefix", "Value": "entrada/" } ] } }
    } ] }
    EOF
    aws s3api put-bucket-notification-configuration --bucket $BUCKET --notification-configuration file://evento.json
> O filtro em entrada/ é essencial. Sem ele, cada arquivo gravado pela função chamaria a função de novo, sem parar.
@@ Tutorial de S3 com Lambda|https://docs.aws.amazon.com/lambda/latest/dg/with-s3-example.html`],
    ['Testar com um arquivo bom e um ruim', T`    echo "coluna_errada,valor" > ruim.csv
    aws s3 cp vendas-2026-07.csv s3://$BUCKET/entrada/bom.csv
    aws s3 cp ruim.csv s3://$BUCKET/entrada/ruim.csv
    sleep 15
    aws s3 ls s3://$BUCKET/aceitos/
    aws s3 ls s3://$BUCKET/recusados/
Deve haver um arquivo em cada pasta.`],
    ['Ler o log', T`    aws logs tail /aws/lambda/guia-valida --since 10m
Devem aparecer uma linha ACEITOS e uma RECUSADOS.`]
  ],
  desafio: { p: 'A função tenta ler um arquivo em vendas/ e recebe Access Denied. O que explica: a trust policy ou a política de permissões?', r: 'A política de permissões, que só libera leitura em entrada/. A trust policy está certa, porque a função conseguiu assumir a role. Esse bloqueio é o menor privilégio funcionando.' }
},
{
  id: '4', titulo: 'Transformar CSV em Parquet com Glue', mods: ['1.2', '2.2', '2.4'], min: 75, plano: 'gratuito',
  custo: 'Usa créditos: cada execução leva poucos minutos com 2 workers e deve custar centavos de dólar.',
  antes: '1',
  objetivo: 'Limpar os dados com Spark, gravar Parquet particionado e atualizar o Data Catalog.',
  passos: [
    ['Criar a role do Glue', T`    source ~/lab/lab.sh
    cat > confia-glue.json <<'EOF'
    { "Version": "2012-10-17",
      "Statement": [ { "Effect": "Allow", "Principal": { "Service": "glue.amazonaws.com" }, "Action": "sts:AssumeRole" } ] }
    EOF
    cat > pode-glue.json <<EOF
    { "Version": "2012-10-17",
      "Statement": [
        { "Effect": "Allow", "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"], "Resource": "arn:aws:s3:::$BUCKET/*" },
        { "Effect": "Allow", "Action": "s3:ListBucket", "Resource": "arn:aws:s3:::$BUCKET" }
      ] }
    EOF
    aws iam create-role --role-name guia-glue --assume-role-policy-document file://confia-glue.json
    aws iam put-role-policy --role-name guia-glue --policy-name s3 --policy-document file://pode-glue.json
    aws iam attach-role-policy --role-name guia-glue --policy-arn arn:aws:iam::aws:policy/service-role/AWSGlueServiceRole
Repare: **ListBucket** usa o ARN do bucket, e **GetObject** usa o dos objetos.`],
    ['Criar o banco no Data Catalog', T`    aws glue create-database --database-input Name=guia`],
    ['Escrever o script', T`Leia antes de colar. O script separa as linhas sem valor, remove pedidos repetidos e grava os dados divididos por mês.
    cat > vendas_job.py <<'EOF'
    import sys
    from awsglue.context import GlueContext
    from awsglue.dynamicframe import DynamicFrame
    from awsglue.job import Job
    from awsglue.utils import getResolvedOptions
    from pyspark.context import SparkContext
    from pyspark.sql import functions as F
    args = getResolvedOptions(sys.argv, ["JOB_NAME", "BUCKET", "ORIGEM"])
    glue = GlueContext(SparkContext.getOrCreate())
    spark = glue.spark_session
    job = Job(glue)
    job.init(args["JOB_NAME"], args)
    base = "s3://" + args["BUCKET"]
    destino = base + "/vendas_parquet/"
    schema = "pedido_id bigint, data_venda date, regiao string, cpf string, produto string, valor decimal(10,2)"
    vendas = spark.read.option("header", True).schema(schema).csv(base + "/" + args["ORIGEM"] + "/")
    ruins = vendas.filter("valor IS NULL")
    boas = (vendas.filter("valor IS NOT NULL")
            .dropDuplicates(["pedido_id"])
            .withColumn("mes", F.date_format("data_venda", "yyyy-MM"))
            .repartition(3, "mes"))
    print("LINHAS total=%d boas=%d ruins=%d" % (vendas.count(), boas.count(), ruins.count()))
    ruins.write.mode("overwrite").option("header", True).csv(base + "/quarentena/")
    # Apaga a saída anterior: rodar de novo não duplica os dados
    glue.purge_s3_path(destino, {"retentionPeriod": 0})
    saida = glue.getSink(connection_type="s3", path=destino, enableUpdateCatalog=True,
                         updateBehavior="UPDATE_IN_DATABASE", partitionKeys=["mes"])
    saida.setCatalogInfo(catalogDatabase="guia", catalogTableName="vendas")
    saida.setFormat("parquet", useGlueParquetWriter=True)
    saida.writeFrame(DynamicFrame.fromDF(boas, glue, "boas"))
    job.commit()
    EOF
    aws s3 cp vendas_job.py s3://$BUCKET/scripts/
@@ Atualizar o catálogo pelo job|https://docs.aws.amazon.com/glue/latest/dg/update-from-job.html`],
    ['Criar e iniciar o job', T`    aws glue create-job --name guia-vendas --role guia-glue --glue-version 5.0 --worker-type G.1X --number-of-workers 2 --timeout 10 --command Name=glueetl,ScriptLocation=s3://$BUCKET/scripts/vendas_job.py,PythonVersion=3 --default-arguments "{\"--BUCKET\":\"$BUCKET\",\"--ORIGEM\":\"vendas\"}"
    RUN=$(aws glue start-job-run --job-name guia-vendas --query JobRunId --output text)
> O limite de 10 minutos em --timeout protege seus créditos se algo travar.`],
    ['Acompanhar até terminar', T`Repita o comando até o estado virar **SUCCEEDED**. Leva alguns minutos.
    aws glue get-job-run --job-name guia-vendas --run-id $RUN --query 'JobRun.[JobRunState,ExecutionTime,ErrorMessage]'
Se der **FAILED**, a mensagem aparece aí. O log completo fica no console do Glue, na aba Runs do job.`],
    ['Conferir o resultado', T`    aws logs filter-log-events --log-group-name /aws-glue/jobs/output --filter-pattern LINHAS --query 'events[].message' --output text
    aws glue get-partitions --database-name guia --table-name vendas --query 'Partitions[].Values[0]'
    aws s3 ls s3://$BUCKET/vendas_parquet/ --recursive --human-readable
O esperado é total=60085, boas=59880 e ruins=137, com três partições. Faltam 68 linhas na soma: são os pedidos repetidos que o script removeu.
Compare o tamanho com os CSV de vendas/. O Parquet deve ser menor.`]
  ],
  desafio: { p: 'Se o script não apagasse a saída anterior, o que aconteceria ao rodar o job duas vezes?', r: 'Os dados ficariam duplicados, porque o Glue acrescentaria arquivos novos ao lado dos antigos. Apagar o destino antes de gravar torna o job idempotente: rodar uma ou dez vezes dá o mesmo resultado. Um job bookmark ou uma tabela Iceberg com MERGE seriam outras saídas.' }
},
{
  id: '5', titulo: 'Testar a qualidade com Glue Data Quality', mods: ['3.4'], min: 35, plano: 'gratuito',
  custo: 'Usa créditos: uma avaliação curta com 2 workers, centavos de dólar.',
  antes: '4',
  objetivo: 'Escrever regras em DQDL, ver uma delas falhar e entender o motivo.',
  passos: [
    ['Escrever as regras', T`A última regra tem um erro de propósito.
    source ~/lab/lab.sh
    cat > regras.txt <<'EOF'
    Rules = [
      IsComplete "valor",
      IsUnique "pedido_id",
      ColumnValues "valor" > 0,
      RowCount > 50000,
      ColumnValues "regiao" in ["Norte", "Nordeste", "Sudeste", "Sul"]
    ]
    EOF
    aws glue create-data-quality-ruleset --name guia-regras --ruleset file://regras.txt --target-table TableName=vendas,DatabaseName=guia`],
    ['Avaliar a tabela', T`    AVAL=$(aws glue start-data-quality-ruleset-evaluation-run --role guia-glue --number-of-workers 2 --timeout 10 --ruleset-names guia-regras --data-source "GlueTable={DatabaseName=guia,TableName=vendas}" --query RunId --output text)
Repita até aparecer **SUCCEEDED**:
    aws glue get-data-quality-ruleset-evaluation-run --run-id $AVAL --query '[Status,ErrorString]'`],
    ['Ler o resultado', T`    RES=$(aws glue get-data-quality-ruleset-evaluation-run --run-id $AVAL --query 'ResultIds[0]' --output text)
    aws glue get-data-quality-result --result-id $RES --query '[Score,RuleResults[].[Description,Result,EvaluationMessage]]'
Quatro regras devem passar e uma falhar. A execução terminou com SUCCEEDED mesmo assim: esse estado fala da **execução**, não da qualidade dos dados.`],
    ['Corrigir a regra', T`Os dados estão certos. Quem errou foi a regra, que esqueceu o Centro-Oeste.
    sed -i 's/"Nordeste", /"Nordeste", "Centro-Oeste", /' regras.txt
    aws glue update-data-quality-ruleset --name guia-regras --ruleset file://regras.txt
Se quiser confirmar, repita os passos 2 e 3. Isso gasta um pouco mais de créditos.
@@ Regras DQDL|https://docs.aws.amazon.com/glue/latest/dg/dqdl.html`]
  ],
  desafio: { p: 'Onde é melhor verificar a qualidade: na tabela pronta, como aqui, ou dentro do job?', r: 'Dentro do job você barra o dado ruim antes de publicar. Na tabela pronta você monitora o que já está no ar. Muitos pipelines fazem os dois.' }
},
{
  id: '6', titulo: 'Orquestrar com Step Functions', mods: ['1.3', '3.1'], min: 60, plano: 'gratuito',
  custo: 'Usa créditos: duas execuções do job do Glue. O Step Functions fica no limite sempre gratuito.',
  antes: '4',
  objetivo: 'Montar um fluxo que espera o job, trata falhas e pode ser agendado.',
  passos: [
    ['Criar a role do fluxo', T`    source ~/lab/lab.sh
    cat > confia-sfn.json <<'EOF'
    { "Version": "2012-10-17",
      "Statement": [ { "Effect": "Allow", "Principal": { "Service": "states.amazonaws.com" }, "Action": "sts:AssumeRole" } ] }
    EOF
    cat > pode-sfn.json <<'EOF'
    { "Version": "2012-10-17",
      "Statement": [ { "Effect": "Allow",
        "Action": ["glue:StartJobRun", "glue:GetJobRun", "glue:GetJobRuns", "glue:BatchStopJobRun"],
        "Resource": "*" } ] }
    EOF
    aws iam create-role --role-name guia-sfn --assume-role-policy-document file://confia-sfn.json
    aws iam put-role-policy --role-name guia-sfn --policy-name glue --policy-document file://pode-sfn.json
    sleep 10`],
    ['Definir o fluxo', T`O final **.sync** faz o fluxo esperar o job terminar. O **Catch** desvia qualquer erro.
    cat > fluxo.json <<'EOF'
    {
      "StartAt": "TransformarVendas",
      "States": {
        "TransformarVendas": {
          "Type": "Task",
          "Resource": "arn:aws:states:::glue:startJobRun.sync",
          "Parameters": {
            "JobName": "guia-vendas",
            "Arguments": { "--ORIGEM.$": "$.origem" }
          },
          "Retry": [ { "ErrorEquals": ["Glue.ConcurrentRunsExceededException"], "IntervalSeconds": 60, "MaxAttempts": 2, "BackoffRate": 2 } ],
          "Catch": [ { "ErrorEquals": ["States.ALL"], "ResultPath": "$.erro", "Next": "Falhou" } ],
          "Next": "Pronto"
        },
        "Pronto": { "Type": "Succeed" },
        "Falhou": { "Type": "Fail", "Error": "JobFalhou", "Cause": "O job do Glue falhou. Veja o log." }
      }
    }
    EOF
    MAQ=$(aws stepfunctions create-state-machine --name guia-fluxo --definition file://fluxo.json --role-arn arn:aws:iam::$CONTA:role/guia-sfn --query stateMachineArn --output text)
    echo $MAQ`],
    ['Executar com sucesso e com falha', T`O job não aceita duas execuções ao mesmo tempo, então espere a primeira terminar.
    E1=$(aws stepfunctions start-execution --state-machine-arn $MAQ --input '{"origem":"vendas"}' --query executionArn --output text)
    aws stepfunctions describe-execution --execution-arn $E1 --query status
Quando a primeira mostrar **SUCCEEDED**, inicie a segunda. Ela aponta para uma pasta que não existe.
    E2=$(aws stepfunctions start-execution --state-machine-arn $MAQ --input '{"origem":"nao-existe"}' --query executionArn --output text)
    aws stepfunctions describe-execution --execution-arn $E2 --query status
A segunda deve terminar em **FAILED**. No console do Step Functions, abra as duas e veja o desenho do caminho percorrido.`],
    ['Agendar, mas desligado', T`Crie o agendamento para as 6h de Brasília em estado **DISABLED**, para não gastar créditos todo dia.
    cat > confia-agenda.json <<'EOF'
    { "Version": "2012-10-17",
      "Statement": [ { "Effect": "Allow", "Principal": { "Service": "scheduler.amazonaws.com" }, "Action": "sts:AssumeRole" } ] }
    EOF
    cat > pode-agenda.json <<EOF
    { "Version": "2012-10-17",
      "Statement": [ { "Effect": "Allow", "Action": "states:StartExecution", "Resource": "$MAQ" } ] }
    EOF
    aws iam create-role --role-name guia-agenda --assume-role-policy-document file://confia-agenda.json
    aws iam put-role-policy --role-name guia-agenda --policy-name sfn --policy-document file://pode-agenda.json
    sleep 10
    cat > alvo.json <<EOF
    { "Arn": "$MAQ", "RoleArn": "arn:aws:iam::$CONTA:role/guia-agenda", "Input": "{\"origem\":\"vendas\"}" }
    EOF
    aws scheduler create-schedule --name guia-diario --schedule-expression "cron(0 6 * * ? *)" --schedule-expression-timezone America/Sao_Paulo --flexible-time-window Mode=OFF --state DISABLED --target file://alvo.json
@@ Glue no Step Functions|https://docs.aws.amazon.com/step-functions/latest/dg/connect-glue.html
@@ EventBridge Scheduler|https://docs.aws.amazon.com/scheduler/latest/UserGuide/getting-started.html`]
  ],
  desafio: { p: 'O que mudaria se você tirasse o .sync do Resource?', r: 'O fluxo iniciaria o job e seguiria na hora para Pronto, sem esperar. Uma falha no job não chegaria ao Catch, e o fluxo pareceria ter dado certo.' }
},
{
  id: '7', titulo: 'Modelar uma tabela no DynamoDB', mods: ['2.1', '2.3', '2.4'], min: 45, plano: 'gratuito',
  custo: 'Dentro do limite sempre gratuito do DynamoDB.',
  antes: '1',
  objetivo: 'Comparar query e scan, criar um índice e configurar expiração.',
  passos: [
    ['Criar a tabela', T`A partition key é o cliente, e a sort key é a data com o número do pedido.
    source ~/lab/lab.sh
    aws dynamodb create-table --table-name guia-pedidos --attribute-definitions AttributeName=cliente,AttributeType=S AttributeName=pedido,AttributeType=S --key-schema AttributeName=cliente,KeyType=HASH AttributeName=pedido,KeyType=RANGE --billing-mode PROVISIONED --provisioned-throughput ReadCapacityUnits=5,WriteCapacityUnits=5
    aws dynamodb wait table-exists --table-name guia-pedidos`],
    ['Gravar 300 pedidos', T`    cat > pedidos.py <<'EOF'
    import csv, itertools, time
    from decimal import Decimal
    import boto3
    tabela = boto3.resource("dynamodb").Table("guia-pedidos")
    with open("vendas-2026-09.csv") as f, tabela.batch_writer(overwrite_by_pkeys=["cliente", "pedido"]) as lote:
        for v in itertools.islice(csv.DictReader(f), 300):
            lote.put_item(Item={
                "cliente": "C" + str(int(v["pedido_id"]) % 20),
                "pedido": v["data_venda"] + "#" + v["pedido_id"],
                "regiao": v["regiao"],
                "valor": Decimal(v["valor"] or "0"),
                "expira_em": int(time.time()) + 86400})
    print("ok")
    EOF
    python3 pedidos.py`],
    ['Comparar query e scan', T`As duas consultas buscam os pedidos do mesmo cliente. Compare o consumo.
    aws dynamodb query --table-name guia-pedidos --key-condition-expression "cliente = :c" --expression-attribute-values '{":c":{"S":"C7"}}' --select COUNT --return-consumed-capacity TOTAL
    aws dynamodb scan --table-name guia-pedidos --filter-expression "cliente = :c" --expression-attribute-values '{":c":{"S":"C7"}}' --select COUNT --return-consumed-capacity TOTAL
As duas acham 15 itens, mas o scan leu os 300 (**ScannedCount**) e consumiu mais. O filtro só age **depois** da leitura.`],
    ['Criar um índice por região', T`Um GSI pode ser criado depois da tabela. Um LSI, não.
    aws dynamodb update-table --table-name guia-pedidos --attribute-definitions AttributeName=regiao,AttributeType=S AttributeName=pedido,AttributeType=S --global-secondary-index-updates '[{"Create":{"IndexName":"por-regiao","KeySchema":[{"AttributeName":"regiao","KeyType":"HASH"},{"AttributeName":"pedido","KeyType":"RANGE"}],"Projection":{"ProjectionType":"ALL"},"ProvisionedThroughput":{"ReadCapacityUnits":5,"WriteCapacityUnits":5}}}]'
Repita até o índice ficar **ACTIVE**. Pode levar alguns minutos.
    aws dynamodb describe-table --table-name guia-pedidos --query 'Table.GlobalSecondaryIndexes[0].IndexStatus'
Depois, consulte por ele:
    aws dynamodb query --table-name guia-pedidos --index-name por-regiao --key-condition-expression "regiao = :r AND begins_with(pedido, :m)" --expression-attribute-values '{":r":{"S":"Sul"},":m":{"S":"2026-09"}}' --select COUNT`],
    ['Ativar o TTL', T`    aws dynamodb update-time-to-live --table-name guia-pedidos --time-to-live-specification Enabled=true,AttributeName=expira_em
Os itens vencem em um dia, mas a exclusão pode levar **alguns dias**. Ela não consome capacidade de escrita.
@@ TTL no DynamoDB|https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html`]
  ],
  desafio: { p: 'A partition key do índice é a região, com só cinco valores. Isso seria um problema com muito tráfego?', r: 'Sim. Poucos valores concentram leituras e gravações em poucas partições, o que cria hot partitions. Um GSI sobrecarregado pode até limitar as gravações da tabela. Saídas: chave composta, como região e mês, ou write sharding.' }
},
{
  id: '8', titulo: 'Investigar com CloudTrail e CloudWatch', mods: ['3.3', '4.4'], min: 40, plano: 'gratuito',
  custo: 'Dentro do limite sempre gratuito, com um alarme.',
  antes: '3',
  objetivo: 'Descobrir quem fez o quê, pesquisar logs e criar um alarme a partir de texto.',
  passos: [
    ['Descobrir quem criou a função', T`O histórico do CloudTrail guarda 90 dias de eventos de gerenciamento. Um evento pode levar alguns minutos para aparecer.
    source ~/lab/lab.sh
    aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventSource,AttributeValue=lambda.amazonaws.com --max-results 10 --query 'Events[].[EventTime,EventName,Username]' --output table`],
    ['Procurar quem leu um arquivo', T`    aws s3 cp s3://$BUCKET/vendas/vendas-2026-07.csv copia.csv
    aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=GetObject --max-results 5 --query 'Events[].EventName'
A lista vem **vazia**. Ler um objeto é um evento de dados, que não é registrado por padrão. Essa é uma pegadinha comum em questões de auditoria.`],
    ['Pesquisar com Logs Insights', T`    LOG=/aws/lambda/guia-valida
    Q=$(aws logs start-query --log-group-name $LOG --start-time $(date -d '-7 days' +%s) --end-time $(date +%s) --query-string 'fields @timestamp, @message | filter @message like /arquivo=/ | sort @timestamp desc | limit 10' --query queryId --output text)
    sleep 5
    aws logs get-query-results --query-id $Q --query "results[*][?field=='@message'].value[]" --output text`],
    ['Definir a retenção', T`Sem isso, os logs ficam guardados para sempre.
    aws logs put-retention-policy --log-group-name $LOG --retention-in-days 7`],
    ['Criar um alarme para arquivos recusados', T`O **metric filter** transforma texto em número, e o **alarme** vigia o número.
    aws logs put-metric-filter --log-group-name $LOG --filter-name recusados --filter-pattern RECUSADOS --metric-transformations metricName=Recusados,metricNamespace=Guia,metricValue=1
    aws cloudwatch put-metric-alarm --alarm-name guia-recusados --namespace Guia --metric-name Recusados --statistic Sum --period 60 --evaluation-periods 1 --threshold 1 --comparison-operator GreaterThanOrEqualToThreshold --treat-missing-data notBreaching
    aws s3 cp ruim.csv s3://$BUCKET/entrada/ruim2.csv
Espere uns três minutos e veja o histórico. O estado deve passar por **ALARM** e depois voltar para OK:
    aws cloudwatch describe-alarm-history --alarm-name guia-recusados --history-item-type StateUpdate --query 'AlarmHistoryItems[].[Timestamp,HistorySummary]' --output table`]
  ],
  desafio: { p: 'Como fazer o alarme avisar quando nenhum arquivo chegar em um dia?', r: 'Crie um metric filter para as linhas ACEITOS, com período de um dia e limite menor que 1, e use treat-missing-data como breaching. Assim, a falta de dados também dispara o alarme. Uma ação no SNS envia o e-mail.' }
},
{
  id: '12', titulo: 'Achar e proteger dados pessoais', mods: ['4.5', '4.2', '4.3'], min: 60, plano: 'gratuito',
  custo: 'Quase nada: poucos pedidos ao S3 e um parâmetro sem custo adicional.',
  antes: '2',
  objetivo: 'Encontrar CPFs em um arquivo, trocar por códigos, liberar só a versão segura e atender a um pedido de exclusão.',
  passos: [
    ['Procurar CPFs no arquivo', T`Antes de proteger, é preciso achar. Este programa lê cada coluna e conta os valores com 11 dígitos seguidos. É a mesma ideia do **Amazon Macie**, em miniatura.
    source ~/lab/lab.sh
    cat > achar.py <<'EOF'
    import csv, re, sys
    from collections import Counter
    achados, total = Counter(), 0
    with open(sys.argv[1], newline="") as f:
        for linha in csv.DictReader(f):
            total += 1
            for coluna, valor in linha.items():
                if re.fullmatch(r"[0-9]{11}", valor or ""):
                    achados[coluna] += 1
    print("linhas:", total)
    for coluna, n in achados.items():
        print(f"coluna {coluna}: {100 * n / total:.0f}% parecem CPF")
    if not achados:
        print("nenhum CPF encontrado")
    EOF
    python3 achar.py vendas-2026-07.csv
O resultado deve apontar só a coluna **cpf**, com 100%.
> O Macie faz isso em todos os buckets e já reconhece CPF e CNPJ. Ele não entra aqui porque pode gerar custo depois do período de teste.
@@ Dados pessoais que o Macie reconhece|https://docs.aws.amazon.com/macie/latest/user/mdis-reference-pii.html`],
    ['Guardar uma chave secreta', T`A chave transforma o CPF em código. Ela fica cifrada no **Parameter Store**, longe dos dados.
    aws ssm put-parameter --name /guia/chave-hmac --type SecureString --value $(python3 -c "import secrets; print(secrets.token_hex(32))")
    aws ssm get-parameter --name /guia/chave-hmac --query Parameter.Value --output text
O segundo comando mostra um texto **cifrado**. Para ver a chave, seria preciso acrescentar --with-decryption e ter permissão no KMS.
> Se você repetir o primeiro comando, a AWS recusa, porque o parâmetro já existe. Isso é bom: trocar a chave mudaria todos os códigos.
@@ SecureString|https://docs.aws.amazon.com/systems-manager/latest/userguide/secure-string-parameter-kms-encryption.html`],
    ['Trocar o CPF por um código', T`    cat > trocar.py <<'EOF'
    import boto3, csv, hashlib, hmac
    chave = boto3.client("ssm").get_parameter(Name="/guia/chave-hmac", WithDecryption=True)["Parameter"]["Value"].encode()
    cpfs, codigos = set(), set()
    with open("vendas-2026-07.csv", newline="") as e, open("vendas-seguras.csv", "w", newline="") as s:
        leitor = csv.DictReader(e)
        campos = ["pessoa" if c == "cpf" else c for c in leitor.fieldnames]
        saida = csv.DictWriter(s, campos, lineterminator="\n")
        saida.writeheader()
        for linha in leitor:
            cpf = linha.pop("cpf")
            linha["pessoa"] = hmac.new(chave, cpf.encode(), hashlib.sha256).hexdigest()[:20]
            cpfs.add(cpf)
            codigos.add(linha["pessoa"])
            saida.writerow(linha)
    print("pessoas antes:", len(cpfs), "| depois:", len(codigos))
    EOF
    python3 trocar.py
    head -3 vendas-seguras.csv
    python3 achar.py vendas-seguras.csv
Os dois números devem ser **iguais**. Ainda dá para contar clientes e fazer joins, mas o CPF não aparece mais.
Isso é **pseudonimização**. Quem tiver a chave consegue refazer a ligação, e por isso o arquivo ainda é dado pessoal.`],
    ['Enviar com etiquetas', T`O original vai com pii=sim. A versão segura, com pii=nao.
    aws s3api put-object --bucket $BUCKET --key clientes/original.csv --body vendas-2026-07.csv --tagging "pii=sim"
    aws s3api put-object --bucket $BUCKET --key clientes/seguro.csv --body vendas-seguras.csv --tagging "pii=nao"
    aws s3api get-object-tagging --bucket $BUCKET --key clientes/original.csv`],
    ['Criar uma role que só lê o que é seguro', T`A política libera a pasta só para objetos com pii=nao. Ela também nega qualquer pedido ao S3 em outra região.
    cat > confianca.json <<EOF
    { "Version": "2012-10-17",
      "Statement": [ { "Effect": "Allow", "Principal": { "AWS": "arn:aws:iam::$CONTA:root" }, "Action": "sts:AssumeRole" } ] }
    EOF
    cat > leitor.json <<EOF
    {
      "Version": "2012-10-17",
      "Statement": [
        {
          "Sid": "SoSemDadosPessoais",
          "Effect": "Allow",
          "Action": "s3:GetObject",
          "Resource": "arn:aws:s3:::$BUCKET/clientes/*",
          "Condition": { "StringEquals": { "s3:ExistingObjectTag/pii": "nao" } }
        },
        {
          "Sid": "SoNestaRegiao",
          "Effect": "Deny",
          "Action": "s3:*",
          "Resource": "*",
          "Condition": { "StringNotEquals": { "aws:RequestedRegion": "$AWS_REGION" } }
        }
      ]
    }
    EOF
    aws iam create-role --role-name guia-leitor --assume-role-policy-document file://confianca.json --query Role.Arn
    aws iam put-role-policy --role-name guia-leitor --policy-name leitura --policy-document file://leitor.json
@@ Etiquetas de objetos em políticas|https://docs.aws.amazon.com/AmazonS3/latest/userguide/tagging-and-policies.html`],
    ['Testar sem adivinhar', T`O **simulador de políticas** responde o que a role pode fazer, sem ler nada de verdade. Você informa a etiqueta e a região do pedido.
    simular() {
      aws iam simulate-principal-policy --policy-source-arn arn:aws:iam::$CONTA:role/guia-leitor \
        --action-names s3:GetObject --resource-arns arn:aws:s3:::$BUCKET/clientes/arquivo.csv \
        --context-entries ContextKeyName=s3:ExistingObjectTag/pii,ContextKeyValues=$1,ContextKeyType=string \
                          ContextKeyName=aws:RequestedRegion,ContextKeyValues=$2,ContextKeyType=string \
        --query 'EvaluationResults[0].EvalDecision' --output text
    }
    simular nao $AWS_REGION
    simular sim $AWS_REGION
    simular nao regiao-proibida
As respostas esperadas são, nesta ordem:
- **allowed**: a etiqueta é a certa, e a região também.
- **implicitDeny**: nenhuma regra permite. É a falta de um Allow.
- **explicitDeny**: a segunda regra proíbe, mesmo com a etiqueta certa.
@@ Simulador de políticas|https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_testing-policies.html`],
    ['Conferir o bloqueio de acesso público', T`    aws s3api get-public-access-block --bucket $BUCKET
Os quatro valores devem ser **true**, o padrão em buckets novos. Com eles, uma política pública é recusada, mesmo que alguém a escreva por engano.
@@ Block Public Access|https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html`],
    ['Atender a um pedido de exclusão', T`Uma pessoa pediu para ser esquecida. Aqui, é a da primeira linha do arquivo. O programa regrava o original sem ela e apaga as **versões antigas**, porque o laboratório 2 ligou o versionamento.
    cat > esquecer.py <<'EOF'
    import boto3, csv, io, os
    bucket = boto3.resource("s3").Bucket(os.environ["BUCKET"])
    chave = "clientes/original.csv"
    linhas = list(csv.DictReader(io.StringIO(bucket.Object(chave).get()["Body"].read().decode())))
    alvo = linhas[0]["cpf"]
    ficam = [l for l in linhas if l["cpf"] != alvo]
    texto = io.StringIO()
    saida = csv.DictWriter(texto, linhas[0].keys(), lineterminator="\n")
    saida.writeheader()
    saida.writerows(ficam)
    bucket.put_object(Key=chave, Body=texto.getvalue().encode(), Tagging="pii=sim")
    print("linhas removidas:", len(linhas) - len(ficam))
    versoes = [v for v in bucket.object_versions.filter(Prefix=chave) if v.object_key == chave]
    print("versoes antes:", len(versoes))
    for v in versoes:
        if not v.is_latest:
            v.delete()
    print("versoes depois:", len([v for v in bucket.object_versions.filter(Prefix=chave) if v.object_key == chave]))
    EOF
    python3 esquecer.py
O número de versões deve terminar em **1**. Sem apagar as antigas, o CPF continuaria no bucket.
> O programa não mostra o CPF na tela de propósito. O registro de uma exclusão não deve repetir o dado excluído.`]
  ],
  desafio: { p: 'O pedido de exclusão foi mesmo cumprido? Onde o CPF dessa pessoa ainda está?', r: 'Ainda não. Ele continua em vendas/, nos arquivos da pasta ~/lab e nas cópias criadas por outros laboratórios, como o Parquet do Glue e a tabela do Redshift. O código dela também segue em clientes/seguro.csv. Por isso um inventário de onde cada dado pessoal fica é o primeiro passo da governança.' }
},
{
  id: '9', titulo: 'Consultar o data lake com Athena', mods: ['3.1', '3.2', '2.4'], min: 60, plano: 'pago',
  custo: 'Frações de centavo: cada consulta é cobrada por no mínimo 10 MB lidos.',
  antes: '4',
  objetivo: 'Comparar a leitura de CSV e Parquet, filtrar partições e criar tabelas com CTAS.',
  passos: [
    ['Decidir se vale mudar de plano', T`O **Athena não faz parte do plano gratuito**. Para usá-lo, é preciso mudar para o Paid plan.
- Os créditos que sobraram continuam valendo e são usados primeiro.
- O que passar dos créditos é **cobrado no cartão**.
- **Não dá para voltar** ao plano gratuito.
> Os oito primeiros laboratórios já dão boa prática sem esse risco. Se preferir não mudar, leia os passos e estude os resultados descritos.
@@ Mudar de plano|https://docs.aws.amazon.com/accounts/latest/reference/upgrade-account.html`],
    ['Criar um limite de gasto', T`Logo depois da mudança, crie um **spend limit** em AWS Settings. Ao chegar ao limite, a AWS pausa o projeto. O menor valor aceito é de US$ 20 por mês. É um teto, não uma taxa.
Essa opção só existe no cadastro novo da AWS. No cadastro avançado, crie um alerta no **AWS Budgets**, que avisa, mas não bloqueia.
@@ Criar um limite de gasto|https://docs.aws.amazon.com/accounts/latest/reference/create-spend-limit.html`],
    ['Criar um workgroup com limite de leitura', T`Uma consulta que tentar ler mais de 100 MB será cancelada.
    source ~/lab/lab.sh
    aws athena create-work-group --name guia --configuration "ResultConfiguration={OutputLocation=s3://$BUCKET/athena/},EnforceWorkGroupConfiguration=true,BytesScannedCutoffPerQuery=100000000"
Crie também um atalho que executa a consulta, mostra o estado e os bytes lidos:
    cat > athena.sh <<'EOF'
    consulta() {
      local id estado
      id=$(aws athena start-query-execution --work-group guia --query-string "$1" --query QueryExecutionId --output text) || return
      while true; do
        estado=$(aws athena get-query-execution --query-execution-id $id --query QueryExecution.Status.State --output text)
        case $estado in SUCCEEDED|FAILED|CANCELLED) break ;; esac
        sleep 2
      done
      aws athena get-query-execution --query-execution-id $id --query 'QueryExecution.[Status.State,Status.StateChangeReason,Statistics.DataScannedInBytes]' --output text
      if [ $estado = SUCCEEDED ]; then
        aws athena get-query-results --query-execution-id $id --query 'ResultSet.Rows[*].Data[*].VarCharValue' --output text
      fi
    }
    EOF
    source athena.sh`],
    ['Criar a tabela dos CSV', T`    consulta "CREATE EXTERNAL TABLE guia.vendas_csv (pedido_id bigint, data_venda date, regiao string, cpf string, produto string, valor decimal(10,2)) ROW FORMAT DELIMITED FIELDS TERMINATED BY ',' LOCATION 's3://$BUCKET/vendas/' TBLPROPERTIES ('skip.header.line.count'='1')"`],
    ['Comparar os bytes lidos', T`Na primeira linha de cada resultado, o último número é a quantidade de bytes lidos.
    consulta "SELECT regiao, sum(valor) AS total FROM guia.vendas_csv GROUP BY regiao"
    consulta "SELECT regiao, sum(valor) AS total FROM guia.vendas GROUP BY regiao"
    consulta "SELECT regiao, sum(valor) AS total FROM guia.vendas WHERE mes = '2026-09' GROUP BY regiao"
O Parquet lê menos, porque só abre as colunas usadas. O filtro por **mes** lê menos ainda, porque pula partições. Os totais do CSV são um pouco maiores: ele ainda tem os pedidos repetidos.`],
    ['Usar uma window function', T`O total acumulado mantém todas as linhas:
    consulta "SELECT mes, total, sum(total) OVER (ORDER BY mes) AS acumulado FROM (SELECT mes, sum(valor) AS total FROM guia.vendas GROUP BY mes)"`],
    ['Criar uma tabela com CTAS', T`    consulta "CREATE TABLE guia.resumo WITH (format = 'PARQUET', external_location = 's3://$BUCKET/resumo/', partitioned_by = ARRAY['mes']) AS SELECT regiao, produto, count(*) AS pedidos, sum(valor) AS total, mes FROM guia.vendas GROUP BY regiao, produto, mes"
    consulta "SELECT * FROM guia.resumo WHERE mes = '2026-09' ORDER BY total DESC LIMIT 5"
A coluna de partição vem por **último** no SELECT.
@@ Exemplos de CTAS|https://docs.aws.amazon.com/athena/latest/ug/ctas-examples.html`]
  ],
  desafio: { p: 'Com arquivos tão pequenos, o Parquet reduziu o custo destas consultas?', r: 'Não. Todas leram menos de 10 MB, e esse é o mínimo cobrado por consulta. A economia aparece com volumes maiores. Os bytes lidos, porém, já mostram a diferença.' }
},
{
  id: '10', titulo: 'Carregar e mascarar dados no Redshift', mods: ['2.1', '2.3', '4.2', '4.3'], min: 75, plano: 'pago',
  custo: 'O laboratório mais caro: cobra por segundo de uso, com mínimo de 60 segundos. Com a menor capacidade, a estimativa é de até cerca de US$ 1. Apague no mesmo dia.',
  antes: '4',
  objetivo: 'Usar COPY com Parquet, escolher a distribuição e esconder o CPF de quem não precisa ver.',
  passos: [
    ['Conferir o plano e o limite', T`Este laboratório também exige o **Paid plan**. Faça antes os dois primeiros passos do laboratório 9 e reserve um dia para começar e terminar.
@@ Capacidade do Redshift Serverless|https://docs.aws.amazon.com/redshift/latest/mgmt/serverless-capacity.html`],
    ['Criar a role de leitura', T`    source ~/lab/lab.sh
    cat > confia-rs.json <<'EOF'
    { "Version": "2012-10-17",
      "Statement": [ { "Effect": "Allow", "Principal": { "Service": ["redshift.amazonaws.com", "redshift-serverless.amazonaws.com"] }, "Action": "sts:AssumeRole" } ] }
    EOF
    cat > pode-rs.json <<EOF
    { "Version": "2012-10-17",
      "Statement": [
        { "Effect": "Allow", "Action": "s3:GetObject", "Resource": "arn:aws:s3:::$BUCKET/vendas_parquet/*" },
        { "Effect": "Allow", "Action": "s3:ListBucket", "Resource": "arn:aws:s3:::$BUCKET" }
      ] }
    EOF
    aws iam create-role --role-name guia-redshift --assume-role-policy-document file://confia-rs.json
    aws iam put-role-policy --role-name guia-redshift --policy-name s3 --policy-document file://pode-rs.json
    sleep 10`],
    ['Criar o warehouse com trava de uso', T`A capacidade 4 é a menor. O limite diário **desliga** as consultas depois de 4 RPU-horas.
    ROLE=arn:aws:iam::$CONTA:role/guia-redshift
    aws redshift-serverless create-namespace --namespace-name guia --db-name dev --manage-admin-password --iam-roles $ROLE --default-iam-role-arn $ROLE
    aws redshift-serverless create-workgroup --workgroup-name guia --namespace-name guia --base-capacity 4
    WG=$(aws redshift-serverless get-workgroup --workgroup-name guia --query workgroup.workgroupArn --output text)
    aws redshift-serverless create-usage-limit --resource-arn $WG --usage-type serverless-compute --amount 4 --period daily --breach-action deactivate
Se a região não aceitar capacidade 4, use 8. Repita até o estado virar **AVAILABLE**:
    aws redshift-serverless get-workgroup --workgroup-name guia --query workgroup.status`],
    ['Criar o atalho de consulta', T`A **Data API** executa SQL sem driver nem conexão aberta. A senha fica no Secrets Manager, e você nem precisa vê-la.
    cat > redshift.sh <<'EOF'
    SEGREDO=$(aws redshift-serverless get-namespace --namespace-name guia --query namespace.adminPasswordSecretArn --output text)
    rs() {
      local id estado sub
      id=$(aws redshift-data batch-execute-statement --workgroup-name guia --database dev --secret-arn "$SEGREDO" --sqls "$@" --query Id --output text) || return
      while true; do
        estado=$(aws redshift-data describe-statement --id $id --query Status --output text)
        case $estado in FINISHED|FAILED|ABORTED) break ;; esac
        sleep 2
      done
      aws redshift-data describe-statement --id $id --query '[Status,Error]' --output text
      sub=$(aws redshift-data describe-statement --id $id --query 'SubStatements[-1].[HasResultSet,Id]' --output text)
      set -- $sub
      if [ "$1" = True ]; then
        aws redshift-data get-statement-result --id "$2" --query 'Records[*][*].[stringValue||longValue][]' --output text
      fi
    }
    EOF
    source redshift.sh`],
    ['Criar a tabela e carregar', T`    rs "CREATE TABLE vendas (pedido_id bigint, data_venda date, regiao varchar(20), cpf varchar(11), produto varchar(20), valor decimal(10,2)) DISTKEY(pedido_id) SORTKEY(data_venda)"
    rs "COPY vendas FROM 's3://$BUCKET/vendas_parquet/' IAM_ROLE default FORMAT AS PARQUET"
    rs "SELECT count(*) FROM vendas"
Devem ser 59880 linhas. A coluna **mes** não veio, porque no S3 ela existe só no nome da pasta.`],
    ['Ver a distribuição', T`    rs "SELECT skew_rows::varchar FROM svv_table_info WHERE \"table\" = 'vendas'"
Um valor perto de 1 significa linhas bem divididas. Agora imagine a DISTKEY em regiao, com só cinco valores.`],
    ['Esconder o CPF', T`    rs "CREATE USER analista PASSWORD DISABLE" "GRANT USAGE ON SCHEMA public TO analista" "GRANT SELECT ON vendas TO analista"
    rs "CREATE MASKING POLICY esconde_cpf WITH (cpf varchar(11)) USING (('*********' || RIGHT(cpf, 2))::varchar(11))"
    rs "ATTACH MASKING POLICY esconde_cpf ON vendas(cpf) TO analista"
Compare o que cada pessoa vê:
    rs "SELECT cpf FROM vendas ORDER BY pedido_id LIMIT 3"
    rs "SET SESSION AUTHORIZATION analista" "SELECT cpf FROM vendas ORDER BY pedido_id LIMIT 3"
O dado gravado é o mesmo. Muda só a exibição.
@@ Dynamic data masking|https://docs.aws.amazon.com/redshift/latest/dg/t_ddm.html`],
    ['Apagar agora', T`Não deixe para depois:
    aws redshift-serverless delete-workgroup --workgroup-name guia
    sleep 90
    aws redshift-serverless delete-namespace --namespace-name guia
Se o segundo comando disser que o workgroup ainda existe, espere um minuto e repita só ele. Confirme que guia não aparece mais na lista:
    aws redshift-serverless list-namespaces --query 'namespaces[].namespaceName'`]
  ],
  desafio: { p: 'O analista tem SELECT na tabela. O que aconteceria sem o GRANT USAGE no schema?', r: 'Em um schema comum, a consulta falharia com permission denied for schema, porque é preciso USAGE no schema e SELECT na tabela. No schema public, o acesso costuma vir liberado por padrão, mas declarar é uma boa prática.' }
},
{
  id: '11', titulo: 'Apagar tudo', mods: [], min: 15, plano: 'gratuito',
  custo: 'Nada. Este laboratório evita gastos.',
  objetivo: 'Remover o que os laboratórios criaram. Faça quando terminar ou quando for dar uma pausa longa.',
  passos: [
    ['Apagar jobs, fluxos e funções', T`Os comandos só apagam recursos dos laboratórios, com nomes que contêm **guia**. Mensagens de "não encontrado" são normais para o que você não chegou a criar.
    source ~/lab/lab.sh
    aws scheduler delete-schedule --name guia-diario
    aws stepfunctions delete-state-machine --state-machine-arn $(aws stepfunctions list-state-machines --query "stateMachines[?name=='guia-fluxo'].stateMachineArn" --output text)
    aws glue delete-data-quality-ruleset --name guia-regras
    aws glue delete-job --job-name guia-vendas
    aws glue delete-database --name guia
    aws lambda delete-function --function-name guia-valida
    aws dynamodb delete-table --table-name guia-pedidos
    aws cloudwatch delete-alarms --alarm-names guia-recusados
    aws logs delete-log-group --log-group-name /aws/lambda/guia-valida
    aws ssm delete-parameter --name /guia/chave-hmac`],
    ['Apagar o que é do plano pago', T`Só se você fez os laboratórios 9 e 10:
    aws athena delete-work-group --work-group guia --recursive-delete-option
    aws redshift-serverless delete-workgroup --workgroup-name guia
    sleep 90
    aws redshift-serverless delete-namespace --namespace-name guia`],
    ['Apagar as roles', T`    for r in guia-lambda guia-glue guia-sfn guia-agenda guia-redshift guia-leitor; do
      for p in $(aws iam list-role-policies --role-name $r --query 'PolicyNames[]' --output text); do aws iam delete-role-policy --role-name $r --policy-name $p; done
      for a in $(aws iam list-attached-role-policies --role-name $r --query 'AttachedPolicies[].PolicyArn' --output text); do aws iam detach-role-policy --role-name $r --policy-arn $a; done
      aws iam delete-role --role-name $r
    done`],
    ['Apagar o bucket', T`O bucket tem versionamento, então é preciso apagar **todas as versões**. Isso não tem volta. Confira se o nome começa com guia-dea:
    echo $BUCKET
Se estiver certo, apague:
    python3 -c "import boto3, sys; boto3.resource('s3').Bucket(sys.argv[1]).object_versions.delete()" $BUCKET
    aws s3 rb s3://$BUCKET`],
    ['Conferir os gastos', T`Abra **Billing and Cost Management** no console e veja os créditos restantes. Repita no dia seguinte, porque os valores demoram a aparecer.
Se não for mais usar a AWS, feche a conta.
@@ Acompanhar o uso gratuito|https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/tracking-free-tier-usage.html
@@ Fechar a conta|https://docs.aws.amazon.com/accounts/latest/reference/manage-acct-closing.html`]
  ],
  desafio: { p: 'Por que um simples aws s3 rm --recursive não basta para apagar este bucket?', r: 'Com versionamento, ele só cria delete markers. As versões antigas continuam guardadas e cobradas, e o bucket não pode ser removido enquanto houver alguma.' }
}
];
