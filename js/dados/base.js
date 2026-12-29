// Estrutura comum dos dados. Carregado antes de todos os outros arquivos de conteúdo.
const G = { modulos: [], diag: [], sim: [], sim2: [], glossario: [] };

const DOMINIOS = {
  0: { nome: 'Base', peso: 0 },
  1: { nome: 'Ingestão e transformação de dados', peso: 34 },
  2: { nome: 'Gerenciamento de armazenamentos de dados', peso: 26 },
  3: { nome: 'Operações e suporte de dados', peso: 22 },
  4: { nome: 'Segurança e governança de dados', peso: 18 }
};

// Questão: módulo, pergunta, [corretas], [erradas], explicação.
// As alternativas são embaralhadas na tela, então a explicação nunca deve citar letras.
const Q = (m, p, c, e, x) => ({ m, p, c, e, x });

// Módulo: ver exemplos em dominio1.js. O quiz recebe [pergunta, corretas, erradas, explicação].
const M = (mod) => {
  mod.quiz = mod.quiz.map(q => Q(mod.id, ...q));
  G.modulos.push(mod);
};
