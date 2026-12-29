# Guia de estudos: AWS Certified Data Engineer - Associate (DEA-C01)

Site de estudos em português que abre direto no navegador. Não usa servidor, conta, instalação nem serviço pago.

## Como usar

1. Baixe o projeto (no GitHub: **Code > Download ZIP**) e extraia a pasta.
2. Abra o arquivo `index.html` com dois cliques.
3. Faça a provinha inicial. Ela mostra por qual módulo começar.

Para continuar em outro computador, use **Salvar progresso**: baixe o arquivo em um e abra no outro. O progresso não vai para o GitHub.

## O que tem

- 18 módulos: 1 de base e os 17 tópicos do guia oficial
- Em cada módulo: aula com leitura em voz alta, apostila que pode virar PDF, cartões e quiz
- Teoria detalhada e lista de verificação para cada um dos 120 itens do guia oficial da prova, mais 17 itens de fundamentos no módulo de base
- Provinha inicial de 36 questões
- Dois simulados de 65 questões inéditas em 130 minutos, mais simulados sorteados
- Resumos de véspera, um por domínio, que podem virar PDF
- Questões em inglês, como na prova, com botão de tradução e explicação em português
- 12 laboratórios guiados na AWS: 9 no plano gratuito, 2 opcionais no plano pago e 1 de limpeza
- XP, níveis, meta do dia, sequência de dias e conquistas
- Modo claro e modo escuro
- Caderno de erros, cronograma e glossário do inglês da prova

## Como acrescentar conteúdo

Os textos e as questões ficam em `js/dados/`. Acrescente questões e cartões sempre **no fim** de cada lista, porque o progresso é ligado à posição.

```js
Q('1.1', 'Pergunta?', ['Correta'], ['Errada 1', 'Errada 2', 'Errada 3'], 'Explicação.')
```

As alternativas são embaralhadas na tela. A versão em inglês fica em `js/dados/ingles.js`, com as alternativas na mesma ordem. Sem ela, a questão aparece em português.

## Fontes e limites

As fontes Fredoka e Nunito (licença OFL) e os ícones Material Symbols (licença Apache 2.0) estão incluídos no projeto. O mascote foi desenhado para este guia.

A estrutura segue o [guia oficial da prova](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01.html), consultado em 25/12/2026. Os principais fatos de todas as apostilas foram conferidos com a documentação em 25/12/2026. Seções sem fonte trazem conceitos gerais, ainda não conferidos. A teoria detalhada foi escrita em 26/12/2026: os limites e comportamentos mais importantes foram conferidos com a documentação, mas não cada frase. A do módulo de base e a ampliação dos Domínios 1 a 4 foram escritas em 29/12/2026, com o mesmo critério. As questões são autorais e não são questões reais da prova. Todos os quizzes têm 10 questões por módulo, e os fatos centrais das 119 acrescentadas em 26/12/2026 foram conferidos com a documentação. As 7 acrescentadas ao módulo de base em 29/12/2026 seguiram o mesmo critério. Os serviços da AWS mudam, então confira a documentação em caso de dúvida.

Os comandos dos laboratórios foram testados em um simulador da AWS (moto), que não cobre todos os serviços, e não em uma conta real. As regras do plano gratuito foram consultadas em 25/12/2026.

Projeto pessoal, sem vínculo com a AWS.
