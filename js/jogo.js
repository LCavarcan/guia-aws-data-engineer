'use strict';
/* Parte de jogo do guia: XP, níveis, sequência de dias, conquistas, mascote e tema.
   O XP é sempre calculado a partir do progresso salvo, então o que já foi estudado também conta.
   As funções usam S, G, QUESTOES etc. de app.js, que é carregado depois. */

// ---------- XP e níveis ----------
const XP = { aula: 30, apostila: 30, cartoes: 30, quiz: 50, item: 10, passo: 15, cartao: 2, acerto: 5, repetido: 1 };
const META_DIA = 60;
const NIVEIS = [[0, 'Gota de dado'], [100, 'Arquivo CSV'], [250, 'Parquet caprichado'], [500, 'Riacho de eventos'], [850, 'Pipeline de pé'],
  [1300, 'Lago organizado'], [1900, 'Catálogo afiado'], [2700, 'Warehouse veloz'], [3700, 'Guarda do lakehouse'], [5000, 'Lenda dos dados']];

// Quantas vezes a questão já foi acertada. Progresso antigo só guardava a última tentativa.
const acertosDe = r => r ? r.c ?? +r.ok : 0;
function xp() {
  let n = S.rev * XP.cartao + dominados(TEORIA) * XP.item;
  G.modulos.forEach(m => { const e = S.mod[m.id] || {}; ['aula', 'apostila', 'cartoes', 'quiz'].forEach(a => { if (e[a]) n += XP[a]; }); });
  G.labs.forEach(l => { n += passosFeitos(l) * XP.passo; });
  Object.keys(S.q).forEach(id => { const c = QUESTOES[id] ? acertosDe(S.q[id]) : 0; if (c) n += XP.acerto + (c - 1) * XP.repetido; });
  return n;
}
function nivel(total = xp()) {
  const i = NIVEIS.findLastIndex(x => total >= x[0]);
  return { n: i + 1, nome: NIVEIS[i][1], total, de: NIVEIS[i][0], ate: NIVEIS[i + 1]?.[0] };
}

// ---------- Sequência de dias ----------
const xpDoDia = d => S.dias[d] || 0;
function sequencia() {
  let d = hoje(), n = 0;
  if (!xpDoDia(d)) d = somaDias(d, -1); // o dia de hoje ainda pode ser feito
  while (xpDoDia(d)) { n++; d = somaDias(d, -1); }
  return n;
}
function maiorSequencia() {
  let maior = 0, n = 0, ant = null;
  Object.keys(S.dias).filter(xpDoDia).sort().forEach(d => { n = ant && somaDias(ant, 1) === d ? n + 1 : 1; ant = d; maior = Math.max(maior, n); });
  return maior;
}

// ---------- Conquistas: [id, nome, como ganhar, ícone, cor, feito agora, meta] ----------
function conquistas() {
  const dom = d => { const l = G.modulos.filter(m => m.dom === d); return [l.filter(m => situacao(m.id) === 'feito').length, l.length]; };
  const labs = G.labs.filter(l => l.plano === 'gratuito' && l.mods.length);
  const labsFeitos = labs.filter(l => sitLab(l) === 'feito').length;
  const seq = maiorSequencia(), itens = dominados(ITENS);
  const nota = Math.max(0, ...S.hist.filter(h => h.n === 65).map(h => pct(h.ok, h.n)));
  return [
    ['inicio', 'Linha de partida', 'Faça a provinha inicial', 'checklist', 0, +!!S.diag, 1],
    ['quiz', 'Gabaritei', 'Acerte tudo em um quiz de módulo', 'star', 1, +G.modulos.some(m => S.mod[m.id]?.quiz), 1],
    ['seq3', 'Peguei o ritmo', 'Estude 3 dias seguidos', 'local_fire_department', 1, seq, 3],
    ['seq7', 'Semana inteira', 'Estude 7 dias seguidos', 'local_fire_department', 4, seq, 7],
    ['seq30', 'Mês em chamas', 'Estude 30 dias seguidos', 'local_fire_department', 2, seq, 30],
    ['cart', 'Memória boa', 'Lembre 100 cartões', 'style', 4, S.rev, 100],
    ['itens50', 'Quase na metade', 'Domine 50 itens da prova', 'checklist', 3, itens, 50],
    ['itens', 'Sei tudo isso', `Domine os ${ITENS.length} itens da prova`, 'auto_stories', 0, itens, ITENS.length],
    ...[1, 2, 3, 4].map(d => ['dom' + d, `Mundo ${d} completo`, `Conclua ${DOMINIOS[d].nome}`, ICONE_DOM[d], d, ...dom(d)]),
    ['lab1', 'Mão na massa', 'Termine um laboratório', 'science', 2, Math.min(1, G.labs.filter(l => sitLab(l) === 'feito').length), 1],
    ['labs', 'Data lake no ar', `Termine os ${labs.length} laboratórios de estudo do plano gratuito`, 'cloud', 2, labsFeitos, labs.length],
    ['sim', 'Fôlego de prova', 'Entregue um simulado de 65 questões', 'timer', 3, Math.min(1, S.hist.filter(h => h.n === 65).length), 1],
    ['sim80', 'Quase certificação', 'Faça 80% em um simulado de 65 questões', 'trophy', 0, nota, 80]
  ].map(([id, nome, como, icone, cor, tem, meta]) => ({ id, nome, como, icone, cor, tem: Math.min(tem, meta), meta, ok: tem >= meta }));
}

// ---------- Mascote: um banco de dados com carinha ----------
function mascote(humor = 'feliz') {
  const festa = humor === 'festa', calma = humor === 'calma';
  return `<svg class="mascote ${humor}" viewBox="0 0 160 170" aria-hidden="true">
    <ellipse class="m-sombra" cx="80" cy="162" rx="46" ry="6"/>
    <g class="m-corpo">
      <path class="m-traco" d="M62 144v12M98 144v12"/>
      <path class="m-traco" d="${festa ? 'M34 88Q14 74 12 52M126 88q20-14 22-36' : 'M34 92q-18 6-20 24M126 92q18 6 20 24'}"/>
      <path class="m-a" d="M32 40v88c0 12 21 21 48 21s48-9 48-21V40Z"/>
      <path class="m-b" d="M32 106v22c0 12 21 21 48 21s48-9 48-21v-22c0 12-21 21-48 21s-48-9-48-21Z"/>
      <ellipse class="m-topo" cx="80" cy="40" rx="48" ry="19"/>
      <path class="m-folha" d="M80 38c-2-12 0-20 2-24-14-6-22 0-24 6 8 6 18 4 24-6 4-10 14-14 24-9-2 11-14 15-24 9"/>
      ${calma ? '<path class="m-rosto" d="M54 84q7 6 14 0M92 84q7 6 14 0"/>'
    : festa ? '<path class="m-rosto" d="M54 86q7-10 14 0M92 86q7-10 14 0"/>'
      : '<g class="m-olhos"><ellipse cx="61" cy="83" rx="6" ry="7.5"/><ellipse cx="99" cy="83" rx="6" ry="7.5"/><circle class="m-brilho" cx="63" cy="80" r="2.2"/><circle class="m-brilho" cx="101" cy="80" r="2.2"/></g>'}
      <ellipse class="m-bochecha" cx="48" cy="97" rx="7" ry="4.5"/><ellipse class="m-bochecha" cx="112" cy="97" rx="7" ry="4.5"/>
      ${festa ? '<path class="m-boca" d="M69 93h22c0 16-22 16-22 0Z"/>' : `<path class="m-rosto" d="${calma ? 'M75 97q5 3 10 0' : 'M71 94q9 10 18 0'}"/>`}
    </g></svg>`;
}

// ---------- Recompensas na tela ----------
const recados = document.createElement('div');
recados.id = 'recados';
recados.setAttribute('role', 'status');
document.body.append(recados);
function recado(html, classe = '', ms = 4500) {
  if (classe === 'ganho') $$('.ganho', recados).forEach(x => x.remove());
  const d = document.createElement('div');
  d.className = 'recado ' + classe;
  d.innerHTML = html;
  recados.append(d);
  setTimeout(() => d.remove(), ms);
}
function confete() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('div');
  c.className = 'confete';
  c.innerHTML = Array.from({ length: 48 }, (_, i) => `<i class="cor${i % 5}" style="left:${Math.random() * 100}%;animation-delay:${Math.random() * .5}s;--giro:${Math.random() * 900 - 450}deg;--lado:${Math.random() * 160 - 80}px"></i>`).join('');
  document.body.append(c);
  setTimeout(() => c.remove(), 3200);
}

let xpAntes = 0, ganhas = new Set();
// Guarda o ponto de partida, sem comemorar. Usado ao abrir, importar e apagar o progresso.
function sincronizarJogo() { xpAntes = xp(); ganhas = new Set(conquistas().filter(c => c.ok).map(c => c.id)); }
// Chamado por salvar(), antes de gravar: soma o ganho no dia e comemora
function atualizarJogo() {
  const agora = xp(), ganho = agora - xpAntes, antes = nivel(xpAntes);
  if (ganho) {
    const era = xpDoDia(hoje());
    S.dias[hoje()] = Math.max(0, era + ganho);
    if (ganho > 0) {
      recado(`${ic('bolt')}<b>+${ganho} XP</b>`, 'ganho', 2200);
      if (era < META_DIA && xpDoDia(hoje()) >= META_DIA) recado(`${ic('local_fire_department')}<span><b>Meta do dia batida!</b>O que vier agora é bônus.</span>`);
      const n = nivel(agora);
      if (n.n > antes.n) { recado(`${mascote('festa')}<span><b>Nível ${n.n}!</b>${n.nome}</span>`, 'subiu', 6000); confete(); }
    }
    xpAntes = agora;
  }
  const lista = conquistas(), novas = lista.filter(c => c.ok && !ganhas.has(c.id));
  novas.forEach(c => recado(`<span class="medalha cor${c.cor}">${ic(c.icone)}</span><span><b>Conquista: ${c.nome}</b>${esc(c.como)}</span>`, '', 6000));
  if (novas.length) confete();
  ganhas = new Set(lista.filter(c => c.ok).map(c => c.id));
  pintarJogador();
}

// ---------- Painel do menu ----------
const barraXp = n => `<progress max="${n.ate ? n.ate - n.de : 1}" value="${n.ate ? n.total - n.de : 1}" aria-label="XP neste nível"></progress>`;
const faltaXp = n => n.ate ? `Faltam ${n.ate - n.total} XP para o nível ${n.n + 1}` : 'Nível máximo';
function pintarJogador() {
  const el = $('#jogador');
  if (!el) return;
  const n = nivel(), s = sequencia();
  el.innerHTML = `<span class="linha entre"><b>Nível ${n.n}</b><span class="fogo ${xpDoDia(hoje()) ? 'aceso' : ''}" title="Dias seguidos de estudo">${ic('local_fire_department')}${s}<span class="so-leitor"> dias seguidos</span></span></span><span class="nome-nivel">${n.nome}</span>${barraXp(n)}<small>${n.total} XP</small>`;
}

// ---------- Tela de conquistas ----------
function telaConquistas() {
  const l = conquistas(), n = nivel(), ok = l.filter(c => c.ok).length;
  tela.innerHTML = `<h1>Conquistas</h1>
    <section class="caixa nivel"><div class="escudo">${n.n}</div><div><h2>${n.nome}</h2>${barraXp(n)}<p class="suave">${n.total} XP. ${faltaXp(n)}.</p></div></section>
    <h2>Medalhas <span class="suave">${ok} de ${l.length}</span></h2>
    <ul class="medalhas">${l.map(c => `<li class="${c.ok ? 'ganha' : ''}"><span class="medalha cor${c.cor}">${ic(c.ok ? c.icone : 'lock')}</span><strong>${c.nome}</strong><span class="suave">${esc(c.como)}</span>${c.ok ? '<span class="selo feito">Conquistada</span>' : c.meta > 1 ? `<progress max="${c.meta}" value="${c.tem}" aria-label="${c.nome}"></progress><small class="suave">${c.tem} de ${c.meta}${c.id === 'sim80' ? '%' : ''}</small>` : ''}</li>`).join('')}</ul>
    <h2>Níveis</h2><ol class="niveis">${NIVEIS.map(([x, nome], i) => `<li class="${i + 1 < n.n ? 'passou' : i + 1 === n.n ? 'atual' : ''}"><b>${i + 1}</b><span>${nome}${i + 1 === n.n ? ' <span class="selo andando">você está aqui</span>' : ''}</span><span class="suave">${x} XP</span></li>`).join('')}</ol>
    <h2>Como ganhar XP</h2><div class="rolar"><table><tr><th>O que fazer</th><th>XP</th></tr>${[
      ['Terminar a aula, a apostila ou os cartões de um módulo', XP.aula], ['Acertar o quiz inteiro de um módulo', XP.quiz], ['Dominar um item da teoria detalhada', XP.item],
      ['Concluir um passo de laboratório', XP.passo], ['Acertar uma questão pela primeira vez', XP.acerto], ['Acertar de novo', XP.repetido], ['Lembrar um cartão', XP.cartao]
    ].map(x => `<tr><td>${x[0]}</td><td><strong>+${x[1]}</strong></td></tr>`).join('')}</table></div>`;
}

// ---------- Tema claro ou escuro ----------
// A escolha fica fora do progresso, porque é deste navegador. Sem escolha, segue o sistema.
const TEMA = 'guia-dea-tema';
const temaEscuro = matchMedia('(prefers-color-scheme: dark)');
const lerTema = () => { try { return localStorage.getItem(TEMA); } catch { return null; } };
const aplicarTema = t => {
  document.documentElement.dataset.tema = t;
  $$('.tema').forEach(b => b.setAttribute('aria-checked', t === 'escuro'));
};
const temaAtual = () => document.documentElement.dataset.tema;
temaEscuro.addEventListener('change', ev => { if (!lerTema()) aplicarTema(ev.matches ? 'escuro' : 'claro'); });
document.addEventListener('click', ev => {
  if (!ev.target.closest('.tema')) return;
  const t = temaAtual() === 'escuro' ? 'claro' : 'escuro';
  aplicarTema(t);
  try { localStorage.setItem(TEMA, t); } catch { /* sem armazenamento, vale só até fechar */ }
});
const botaoTema = () => `<button class="tema" role="switch" aria-checked="${temaAtual() === 'escuro'}">${ic('dark_mode')}<span>Modo escuro</span><i aria-hidden="true"></i></button>`;
