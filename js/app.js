'use strict';
/* Guia de estudos DEA-C01. Sem bibliotecas, sem servidor: abre direto do index.html. */

// ---------- Utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const embaralhar = lista => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const ic = n => `<svg class="ic" viewBox="0 -960 960 960" aria-hidden="true"><path d="${ICONES[n]}"/></svg>`;
// Diálogo de confirmação. Resolve true só quando a pessoa confirma.
const perguntar = (titulo, texto, sim) => new Promise(resolve => {
  const d = document.createElement('dialog');
  d.innerHTML = `<h2 id="dlg">${titulo}</h2><p>${texto}</p><form method="dialog"><button class="texto-botao" value="">Cancelar</button><button class="pri" value="sim">${sim}</button></form>`;
  d.setAttribute('aria-labelledby', 'dlg');
  d.onclose = () => { d.remove(); resolve(d.returnValue === 'sim'); };
  document.body.append(d);
  d.showModal();
});
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
// Datas em AAAA-MM-DD no fuso local
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const somaDias = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };
const entreDatas = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
const dataBR = s => new Date(s + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
const hoje = () => iso(new Date());

// Marcação simples usada nas aulas: ##, listas, tabelas, citação, código (4 espaços) e **negrito**
function md(txt) {
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  const tipo = l => l.startsWith('@@ ') ? 'fonte' : l.startsWith('    ') ? 'pre' : l.startsWith('- ') ? 'ul' : l.startsWith('|') ? 'tab' : l.startsWith('> ') ? 'cit' : l.startsWith('## ') ? 'h' : 'p';
  const linhas = txt.split('\n').filter(l => l.trim());
  let html = '';
  for (let i = 0; i < linhas.length;) {
    const t = tipo(linhas[i]), bloco = [linhas[i++]];
    if (t === 'pre' || t === 'ul' || t === 'tab' || t === 'fonte') while (i < linhas.length && tipo(linhas[i]) === t) bloco.push(linhas[i++]);
    if (t === 'h') html += `<h2>${inline(bloco[0].slice(3))}</h2>`;
    else if (t === 'fonte') html += `<p class="fonte">Fonte: ${bloco.map(b => {
      const [nome, url] = b.slice(3).split('|');
      return `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(nome)}</a>`;
    }).join(', ')}</p>`;
    else if (t === 'cit') html += `<blockquote>${inline(bloco[0].slice(2))}</blockquote>`;
    else if (t === 'ul') html += `<ul>${bloco.map(b => `<li>${inline(b.slice(2))}</li>`).join('')}</ul>`;
    else if (t === 'pre') html += `<pre>${esc(bloco.map(b => b.slice(4)).join('\n'))}</pre>`;
    else if (t === 'tab') html += '<div class="rolar"><table>' + bloco.map((b, n) => {
      const tag = n ? 'td' : 'th';
      return '<tr>' + b.trim().slice(1, -1).split('|').map(c => `<${tag}>${inline(c.trim())}</${tag}>`).join('') + '</tr>';
    }).join('') + '</table></div>';
    else html += `<p>${inline(bloco[0])}</p>`;
  }
  return html;
}

// Mostra se o conteúdo já foi comparado com a documentação oficial
const selo = m => m.conferido
  ? `<p class="suave">Principais fatos conferidos com a documentação oficial em ${dataBR(m.conferido)}. Seções sem fonte trazem conceitos gerais, ainda não conferidos.</p>`
  : '<p class="aviso">Esta apostila ainda não foi conferida com a documentação oficial. Em caso de dúvida, vale a documentação da AWS.</p>';

// ---------- Questões e cartões, com identificadores estáveis ----------
// Para não perder progresso, acrescente itens novos sempre no FIM de cada lista.
const QUESTOES = {}, CARTOES = {};
G.diag.forEach((q, i) => { q.id = 'd' + i; QUESTOES[q.id] = q; });
G.sim.forEach((q, i) => { q.id = 's' + i; QUESTOES[q.id] = q; });
G.sim2.forEach((q, i) => { q.id = 't' + i; QUESTOES[q.id] = q; });
G.modulos.forEach(m => {
  m.quiz.forEach((q, i) => { q.id = `m${m.id}-${i}`; QUESTOES[q.id] = q; });
  m.cartoes.forEach((c, i) => { CARTOES[`${m.id}-${i}`] = { id: `${m.id}-${i}`, m: m.id, f: c[0], v: c[1] }; });
});
const MOD = Object.fromEntries(G.modulos.map(m => [m.id, m]));
const domDe = q => +q.m[0];

// ---------- Progresso ----------
const CHAVE = 'guia-dea-c01';
const PADRAO = () => ({ v: 1, mod: {}, cart: {}, q: {}, diag: null, hist: [], lab: {}, item: {}, prova: null, inicio: null, exame: null, rev: 0, dias: {} });
// Progresso salvo antes de existir XP: cada cartão já visto conta como uma revisão
const carregar = o => Object.assign(PADRAO(), o, o.rev === undefined ? { rev: Object.keys(o.cart || {}).length } : null);
let S = PADRAO();
let semArmazenamento = false;
try { S = carregar(JSON.parse(localStorage.getItem(CHAVE) || '{}')); } catch { semArmazenamento = true; }
const salvar = () => {
  atualizarJogo();
  try { localStorage.setItem(CHAVE, JSON.stringify(S)); semArmazenamento = false; } catch { semArmazenamento = true; }
};
// Teoria detalhada: cada item segue o número da habilidade no guia oficial da prova.
// Os do módulo de base (0.x) são só deste guia e ficam fora do roteiro da prova.
const TEORIA = Object.values(G.itens);
const ITENS = TEORIA.filter(i => !i.n.startsWith('0.'));
G.modulos.forEach(m => {
  m.itens = TEORIA.filter(i => i.n.startsWith(m.id + '.'));
  m.horas += Math.round(m.itens.reduce((a, i) => a + i.x.split(/\s+/).length, 0) / 1000); // cerca de 15 minutos a cada 250 palavras
});
const dominados = l => l.filter(i => S.item[i.n]).length;
const detalheFeito = id => { const l = G.modulos.find(m => m.id === id).itens; return dominados(l) === l.length; };
const etapas = id => S.mod[id] || (S.mod[id] = {});

function situacao(id) {
  const e = S.mod[id] || {};
  if (e.dispensado || (e.aula && e.apostila && e.cartoes && e.quiz && detalheFeito(id))) return 'feito';
  return e.aula || e.apostila || e.cartoes || e.quiz || dominados(G.modulos.find(m => m.id === id).itens) ? 'andando' : 'novo';
}
const ICONE_SIT = { feito: 'check_circle', andando: 'pending', novo: 'radio_button_unchecked' };
const NOME_SIT = { feito: 'Concluído', andando: 'Em andamento', novo: 'Falta estudar' };
const feitos = () => G.modulos.filter(m => situacao(m.id) === 'feito').length;

// Primeiro o que está em andamento, depois o primeiro módulo pendente que o diagnóstico não considerou dominado
function proximo() {
  const pend = G.modulos.filter(m => situacao(m.id) !== 'feito');
  return pend.find(m => situacao(m.id) === 'andando')
    || pend.find(m => !S.diag || S.diag.mod[m.id] < 2)
    || pend[0];
}

const registrar = (q, ok) => { const ant = S.q[q.id]; S.q[q.id] = { ok, n: (ant?.n || 0) + 1, c: acertosDe(ant) + ok }; };
const erros = () => Object.keys(S.q).filter(id => QUESTOES[id] && !S.q[id].ok);

// ---------- Cartões: caixas de Leitner ----------
const INTERVALO = [0, 1, 3, 7, 15, 30]; // dias até a próxima revisão, por caixa
const vencidos = () => Object.values(CARTOES).filter(c => S.cart[c.id] && S.cart[c.id].em <= hoje());

// ---------- Telas ----------
const tela = $('#conteudo');
let limpar = () => {};

const MENU = [['', 'Início', 'home'], ['modulos', 'Módulos', 'menu_book'], ['roteiro', 'Roteiro da prova', 'checklist'], ['conquistas', 'Conquistas', 'trophy'], ['laboratorios', 'Laboratórios', 'science'], ['cartoes', 'Cartões', 'style'], ['simulados', 'Simulados', 'quiz'], ['erros', 'Caderno de erros', 'assignment_late'], ['resumos', 'Resumos de véspera', 'bolt'], ['cronograma', 'Cronograma', 'calendar_month'], ['glossario', 'Inglês da prova', 'translate'], ['apostila', 'Apostila completa', 'auto_stories'], ['dados', 'Salvar progresso', 'save']];
const ICONE_DOM = ['cloud', 'move_to_inbox', 'database', 'monitoring', 'shield'];
function menu(rota) {
  const rolagem = $('#menu > div')?.scrollTop || 0;
  $('#menu').innerHTML = `<div><div class="marca">${mascote()}<span>Data Engineer Associate<small>Prova DEA-C01</small></span></div><a class="jogador" id="jogador" href="#/conquistas"></a>${botaoTema()}` + MENU.map(([r, n, i]) => {
    const atual = r === rota || (r === 'modulos' && rota === 'modulo') || (r === 'laboratorios' && rota === 'laboratorio') || (r === 'simulados' && ['prova', 'resultado'].includes(rota)) || (r === '' && rota === 'diagnostico');
    return `<a href="#/${r}" ${atual ? 'aria-current="page"' : ''}>${ic(i)}${n}</a>`;
  }).join('') + '</div>';
  pintarJogador();
  $('#menu > div').scrollTop = rolagem;
}

// ---------- Trilha de módulos ----------
const partesDe = m => { const e = S.mod[m.id] || {}; return [e.aula, e.apostila, ...(m.itens.length ? [detalheFeito(m.id)] : []), e.cartoes, e.quiz].map(x => !!(x || e.dispensado)); };
const CURVA = [0, 1, 2, 1]; // posição horizontal de cada parada
const parada = (m, i, l) => {
  const s = situacao(m.id), p = partesDe(m), a = CURVA[i % 4], b = CURVA[(i + 1) % 4], aqui = proximo() === m;
  return `<li class="${s} ${aqui ? 'aqui' : ''}" style="--x:${a}">
    ${i < l.length - 1 ? `<svg class="caminho" viewBox="0 0 2 1" preserveAspectRatio="none" aria-hidden="true"><path d="M${a} 0C${a} .5 ${b} .5 ${b} 1"/></svg>` : ''}
    <a href="#/modulo/${m.id}"><span class="no">${s === 'feito' ? ic('star') : m.id}</span><span class="info">${aqui ? '<span class="selo andando">Você está aqui</span>' : ''}<strong>${s === 'feito' ? m.id + ' ' : ''}${esc(m.titulo)}</strong>
    <span class="partes" aria-hidden="true">${p.map(x => `<i class="${x ? 'ok' : ''}"></i>`).join('')}</span><small class="suave">${s === 'feito' ? 'Concluído' : `${p.filter(Boolean).length} de ${p.length} partes, cerca de ${m.horas} horas`}</small></span>${aqui ? mascote() : ''}</a></li>`;
};

function inicio() {
  const f = feitos(), total = G.modulos.length, p = proximo(), v = vencidos().length;
  const dias = S.exame ? entreDatas(hoje(), S.exame) : null;
  const n = nivel(), seq = sequencia(), xpHoje = xpDoDia(hoje());
  const seg = somaDias(hoje(), -((new Date().getDay() + 6) % 7)); // segunda-feira desta semana
  const heroi = (titulo, texto, botoes, humor) => `<section class="heroi">${mascote(humor)}<div><h2>${titulo}</h2><p>${texto}</p><div class="linha">${botoes}</div></div></section>`;
  tela.innerHTML = `
    <h1>${xpHoje >= META_DIA ? 'Meta de hoje batida!' : 'Bora estudar?'}</h1>
    ${semArmazenamento ? '<p class="aviso">Este navegador não está salvando o progresso. Saia do modo anônimo ou use o Chrome, Edge ou Firefox.</p>' : ''}
    ${S.prova ? `<div class="caixa escolha">${ic('timer')}<div>Você tem um simulado em andamento.</div><a class="botao pri" href="#/prova">Continuar simulado</a></div>` : ''}
    ${!S.diag ? heroi('Comece pela provinha inicial', `São ${G.diag.length} questões curtas em inglês, duas por módulo, com tradução ao lado. No fim, você vê por onde começar.`, `<a class="botao pri" href="#/diagnostico">Fazer a provinha${ic('arrow_forward')}</a><a class="botao" href="#/modulos">Ir direto aos módulos</a>`)
    : p ? heroi('Próxima parada', `Módulo ${p.id}: ${esc(p.titulo)}`, `<a class="botao pri" href="#/modulo/${p.id}">Abrir módulo${ic('arrow_forward')}</a><a class="botao" href="#/diagnostico">Ver resultado da provinha</a>`)
    : heroi('Todos os módulos concluídos', 'Agora vale treinar com simulados e revisar o caderno de erros.', '<a class="botao pri" href="#/simulados">Fazer simulado</a>', 'festa')}
    <div class="placar">
      <section class="caixa"><h2>Meta de hoje</h2><p><b class="grande">${xpHoje}</b> de ${META_DIA} XP</p><progress class="p0" max="${META_DIA}" value="${Math.min(xpHoje, META_DIA)}" aria-label="Meta de hoje"></progress></section>
      <section class="caixa"><h2>Sequência</h2><p><b class="grande">${seq}</b> ${seq === 1 ? 'dia' : 'dias'}</p>
        <ol class="semana">${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((nome, i) => { const d = somaDias(seg, i), ok = xpDoDia(d); return `<li class="${ok ? 'ok' : ''} ${d === hoje() ? 'hoje' : ''}">${ic('local_fire_department')}<span>${nome}</span>${ok ? '<span class="so-leitor">estudado</span>' : ''}</li>`; }).join('')}</ol></section>
      <a class="caixa" href="#/conquistas"><h2>Nível ${n.n}</h2><p><b class="grande">${n.nome}</b></p>${barraXp(n)}<small class="suave">${faltaXp(n)}</small></a>
    </div>
    <ul class="atalhos">
      <li><a href="#/cartoes">${ic('style')}<span><b>${v}</b> ${v === 1 ? 'cartão' : 'cartões'} para revisar hoje</span></a></li>
      <li><a href="#/roteiro">${ic('checklist')}<span><b>${dominados(ITENS)} de ${ITENS.length}</b> itens da prova dominados</span></a></li>
      <li><a href="#/cronograma">${ic('calendar_month')}<span>${dias === null ? 'Definir data da prova' : dias < 0 ? 'A data da prova já passou' : `<b>${dias}</b> ${dias === 1 ? 'dia' : 'dias'} até a prova`}</span></a></li>
    </ul>
    <h2>Seus mundos <span class="suave">${f} de ${total} módulos</span></h2>
    <div class="dominios">${[0, 1, 2, 3, 4].map(d => {
      const ms = G.modulos.filter(m => m.dom === d), ok = ms.filter(m => situacao(m.id) === 'feito').length;
      return `<a class="dominio cor${d}" href="#/modulos/${d}"><span class="forma">${ic(ICONE_DOM[d])}</span><strong>${DOMINIOS[d].nome}</strong><span>${d ? `${DOMINIOS[d].peso}% da prova` : 'Aquecimento'}</span><span class="pontos"><span class="so-leitor">${ok} de ${ms.length} módulos</span>${ms.map((_, i) => `<i class="${i < ok ? 'ok' : ''}">${ic('star')}</i>`).join('')}</span></a>`;
    }).join('')}</div>`;
}

function modulos(alvo) {
  tela.innerHTML = '<h1>Trilha de módulos</h1><p class="suave">Cada módulo tem aula, apostila, teoria detalhada, cartões e quiz. Termine tudo para ganhar a estrela. Você pode entrar em qualquer parada, na ordem que quiser.</p>' +
    [0, 1, 2, 3, 4].map(d => `<section class="mundo cor${d}" id="mundo${d}"><header><span class="forma">${ic(ICONE_DOM[d])}</span><div><h2>${d ? `Domínio ${d}: ` : ''}${DOMINIOS[d].nome}</h2>${d ? `${DOMINIOS[d].peso}% da prova` : 'Aquecimento antes dos domínios da prova'}</div></header><ol class="trilha">${G.modulos.filter(m => m.dom === d).map(parada).join('')}</ol></section>`).join('');
  if (alvo) setTimeout(() => document.getElementById('mundo' + alvo)?.scrollIntoView(), 0);
}

function roteiro() {
  const n = dominados(ITENS);
  tela.innerHTML = `<h1>Roteiro da prova</h1>
    <p>Estes são os ${ITENS.length} itens do <a href="https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01.html" target="_blank" rel="noopener">guia oficial da prova</a>, com a mesma numeração. Cada um tem sua teoria detalhada. Marque quando souber explicar o item sem consultar.</p>
    <p><strong>${n} de ${ITENS.length} dominados</strong></p><progress max="${ITENS.length}" value="${n}" aria-label="Itens dominados"></progress>
    <p><label><input type="checkbox" id="falta"> Mostrar só o que falta</label></p>
    ${G.modulos.filter(m => m.dom && m.itens.length).map(m => `<section class="grupo"><h2>${m.id} ${esc(m.titulo)} <span class="suave">${dominados(m.itens)} de ${m.itens.length}</span></h2><ul class="itens">${m.itens.map(i => `<li class="${S.item[i.n] ? 'ok' : ''}"><a href="#/modulo/${m.id}/detalhe/${i.n}">${ic(S.item[i.n] ? 'check_circle' : 'radio_button_unchecked')}<span>${i.n} ${esc(i.t)}${S.item[i.n] ? '<span class="so-leitor"> (dominado)</span>' : ''}</span></a></li>`).join('')}</ul></section>`).join('')}`;
  $('#falta').onchange = ev => {
    $$('.itens .ok').forEach(l => { l.hidden = ev.target.checked; });
    $$('.grupo').forEach(g => { g.hidden = ev.target.checked && !$$('li:not(.ok)', g).length; });
  };
}

function modulo(id, aba = 'aula', alvo) {
  const m = MOD[id];
  if (!m) return naoAchei();
  const e = etapas(id);
  const praticas = G.labs.filter(l => l.mods.includes(id));
  const ABAS = [['aula', 'Aula'], ['apostila', 'Apostila'], ...(m.itens.length ? [['detalhe', 'Teoria detalhada']] : []), ['cartoes', 'Cartões'], ['quiz', 'Quiz']];
  const pronta = a => a === 'detalhe' ? detalheFeito(id) : e[a];
  if (!ABAS.some(a => a[0] === aba)) return naoAchei();
  tela.innerHTML = `
    <p class="suave">${m.dom ? `Domínio ${m.dom}: ` : ''}${DOMINIOS[m.dom].nome}. Cerca de ${m.horas} horas de estudo.</p>
    <h1>${m.id} ${esc(m.titulo)}</h1>
    <details class="nao-imprime"><summary>O que a prova cobra neste módulo</summary><ul>${m.hab.map(h => `<li>${esc(h)}</li>`).join('')}</ul></details>
    <nav class="abas" aria-label="Partes do módulo">${ABAS.map(([a, n]) => `<a href="#/modulo/${id}/${a}" ${a === aba ? 'aria-current="page"' : ''}>${pronta(a) ? ic('check_circle') : ''}${n}</a>`).join('')}</nav>
    <div id="parte"></div>
    ${praticas.length ? `<section class="caixa nao-imprime"><h3 style="margin-top:0">Pratique este módulo</h3><ul>${praticas.map(l => `<li><a href="#/laboratorio/${l.id}">Laboratório ${l.id}: ${esc(l.titulo)}</a>${l.plano === 'pago' ? ' (exige plano pago)' : ''}</li>`).join('')}</ul></section>` : ''}
    <hr class="nao-imprime" style="border:0;border-top:1px solid var(--outline-variant);margin:2.5rem 0 1rem">
    <label class="nao-imprime"><input type="checkbox" id="dispensa" ${e.dispensado ? 'checked' : ''}> Já domino este módulo, marcar como concluído</label>`;
  $('#dispensa').onchange = ev => { e.dispensado = ev.target.checked; salvar(); };
  const parte = $('#parte');
  const depois = ABAS[ABAS.findIndex(a => a[0] === aba) + 1];
  const botaoConcluir = () => `<p class="linha nao-imprime"><button class="pri" id="concluir">${e[aba] ? 'Próxima parte' : `Concluí esta parte <span class="mais">+${XP[aba]} XP</span>`}</button>${e[aba] ? '<button id="desfazer">Desmarcar</button>' : ''}</p>`;
  const ligarConcluir = () => {
    $('#concluir').onclick = () => { e[aba] = true; salvar(); location.hash = `#/modulo/${id}/${depois[0]}`; };
    if ($('#desfazer')) $('#desfazer').onclick = () => { e[aba] = false; salvar(); rotear(); };
  };

  if (aba === 'aula') {
    parte.innerHTML = `<p class="nao-imprime"><button id="ouvir">${ic('volume_up')}Ouvir a aula</button></p>
      <article class="texto" id="aula">${md(m.aula)}</article>
      <section class="caixa texto"><h3 style="margin-top:0">Pense antes de abrir</h3><p>${esc(m.ex.p)}</p><details><summary>Ver resposta</summary><p>${esc(m.ex.r)}</p></details></section>
      <h3>Referências opcionais, se tiver curiosidade</h3><ul>${m.links.map(l => `<li><a href="${l[1]}" target="_blank" rel="noopener">${esc(l[0])}</a></li>`).join('')}
      <li><a href="https://www.youtube.com/results?search_query=${encodeURIComponent('DEA-C01 ' + m.titulo + ' AWS')}" target="_blank" rel="noopener">Buscar videoaulas gratuitas no YouTube</a></li></ul>${botaoConcluir()}`;
    ligarConcluir();
    ligarVoz($('#ouvir'), $('#aula'));
  } else if (aba === 'apostila') {
    parte.innerHTML = `<p class="nao-imprime"><button id="imprimir">${ic('print')}Imprimir ou salvar em PDF</button></p>${selo(m)}<article class="texto">${md(m.apostila)}</article>${botaoConcluir()}`;
    $('#imprimir').onclick = () => window.print();
    ligarConcluir();
  } else if (aba === 'detalhe') {
    parte.innerHTML = `<p>${m.dom ? 'Um texto para cada item que o guia oficial lista neste módulo.' : 'Tudo o que você precisa da base, sem sair do guia. Os links de fonte são opcionais.'} <strong id="cont"></strong></p>
      <p class="linha nao-imprime"><button id="abrir">Abrir todos</button><button id="imprimir">${ic('print')}Imprimir ou salvar em PDF</button></p>
      ${m.itens.map(i => `<details class="item" id="i${i.n}" ${i.n === alvo ? 'open' : ''}><summary><span class="marca-item"></span>${i.n} ${esc(i.t)}</summary><article class="texto">${md(i.x)}</article><label class="nao-imprime"><input type="checkbox" data-item="${i.n}" ${S.item[i.n] ? 'checked' : ''}> Sei explicar este item sem consultar</label></details>`).join('')}
      <p class="linha nao-imprime"><a class="botao pri" href="#/modulo/${id}/${depois[0]}">Próxima parte</a>${m.dom ? '<a class="botao" href="#/roteiro">Ver o roteiro completo</a>' : ''}</p>`;
    const pinta = () => {
      $('#cont').textContent = `${dominados(m.itens)} de ${m.itens.length} dominados.`;
      $$('.item', parte).forEach(d => { const f = !!S.item[d.id.slice(1)]; $('.marca-item', d).innerHTML = ic(f ? 'check_circle' : 'radio_button_unchecked'); });
    };
    const abrir = () => $$('.item', parte).forEach(d => { d.open = true; });
    pinta();
    $$('[data-item]', parte).forEach(c => c.onchange = () => { if (c.checked) S.item[c.dataset.item] = true; else delete S.item[c.dataset.item]; salvar(); pinta(); });
    $('#abrir').onclick = abrir;
    $('#imprimir').onclick = () => { abrir(); window.print(); };
    if (alvo) setTimeout(() => document.getElementById('i' + alvo)?.scrollIntoView(), 0);
  } else if (aba === 'cartoes') {
    baralho(parte, Object.values(CARTOES).filter(c => c.m === id), () => { e.cartoes = true; salvar(); }, `#/modulo/${id}/quiz`);
  } else {
    treino(parte, m.quiz, (certas, total) => {
      const passou = certas === total;
      if (passou) { e.quiz = true; salvar(); }
      return passou ? 'Quiz concluído.' : 'Para concluir o quiz, acerte todas. Releia as explicações e tente de novo.';
    });
  }
}

function ligarVoz(botao, artigo) {
  if (!('speechSynthesis' in window)) { botao.remove(); return; }
  let falando = false;
  const parar = () => { falando = false; speechSynthesis.cancel(); botao.innerHTML = ic('volume_up') + 'Ouvir a aula'; };
  botao.onclick = () => {
    if (falando) return parar();
    speechSynthesis.cancel();
    falando = true;
    botao.innerHTML = ic('stop_circle') + 'Parar a leitura';
    const voz = speechSynthesis.getVoices().find(v => /^pt[-_]BR/i.test(v.lang));
    const trechos = $$('h2, p, li, tr', artigo).map(el => el.tagName === 'TR' ? $$('th, td', el).map(c => c.textContent).join(': ') : el.textContent);
    trechos.forEach((t, i) => {
      const u = new SpeechSynthesisUtterance(t);
      u.lang = 'pt-BR';
      if (voz) u.voice = voz;
      if (i === trechos.length - 1) u.onend = () => { if (falando) parar(); };
      speechSynthesis.speak(u);
    });
  };
  limpar = parar;
}

// ---------- Baralho ----------
function baralho(el, cartas, aoFim, proxima) {
  let fila = embaralhar(cartas), vistos = 0;
  const total = fila.length;
  const mostrar = () => {
    if (!fila.length) {
      aoFim?.();
      el.innerHTML = `<div class="caixa fim">${mascote('festa')}<div><h2>Revisão terminada</h2><p>${total} ${total === 1 ? 'cartão revisado' : 'cartões revisados'}. Eles voltam na data certa em "Cartões".</p><p><a class="botao pri" href="${proxima}">Continuar</a></p></div></div>`;
      return;
    }
    const c = fila[0];
    let virado = false;
    el.innerHTML = `<p class="suave">${vistos} de ${total} lembrados. Módulo ${c.m}.</p><progress max="${total}" value="${vistos}" aria-label="Cartões lembrados"></progress>
      <button class="cartao" id="carta" aria-live="polite"><span>${esc(c.f)}</span><small>Clique para ver a resposta</small></button>
      <div class="linha" id="acoes" hidden><button id="nao">Não lembrei</button><button class="pri" id="sim">Lembrei</button></div>`;
    $('#carta').onclick = () => {
      virado = !virado;
      $('#carta').classList.toggle('virado', virado);
      $('#carta').innerHTML = `<span>${esc(virado ? c.v : c.f)}</span><small>${virado ? 'Clique para voltar à pergunta' : 'Clique para ver a resposta'}</small>`;
      $('#acoes').hidden = false;
    };
    const responder = lembrou => {
      const ant = S.cart[c.id];
      if (lembrou) {
        // Quem errou nesta rodada volta amanhã, mesmo que lembre na repetição
        const cx = c.errou ? 1 : Math.min((ant?.cx || 0) + 1, 5);
        S.cart[c.id] = { cx, em: somaDias(hoje(), INTERVALO[cx]) };
        S.rev++; fila.shift(); vistos++;
      } else {
        S.cart[c.id] = { cx: 0, em: hoje() };
        fila.push({ ...fila.shift(), errou: true });
      }
      salvar(); mostrar(); $('#carta')?.focus();
    };
    $('#sim').onclick = () => responder(true);
    $('#nao').onclick = () => responder(false);
  };
  mostrar();
}

function cartoes() {
  const v = vencidos(), vistos = Object.keys(S.cart).filter(i => CARTOES[i]).length;
  tela.innerHTML = `<h1>Cartões de revisão</h1>
    <p>Cada cartão lembrado demora mais para voltar: 1, 3, 7, 15 e 30 dias. O que você não lembrou volta logo.</p>
    <div class="numeros"><div><b>${v.length}</b>para revisar hoje</div><div><b>${vistos} de ${Object.keys(CARTOES).length}</b>cartões já estudados</div></div>
    <div id="area"></div>
    <h2 class="opcoes">Praticar por domínio</h2><div class="linha opcoes">${[0, 1, 2, 3, 4].map(d => `<button data-d="${d}">${d ? 'Domínio ' + d : 'Base'}</button>`).join('')}</div>`;
  const abrir = lista => { $$('.opcoes').forEach(x => x.remove()); baralho($('#area'), lista, null, '#/'); };
  if (v.length) {
    $('#area').innerHTML = '<button class="pri" id="revisar">Revisar os de hoje</button>';
    $('#revisar').onclick = () => abrir(v);
  } else $('#area').innerHTML = `<p class="caixa">${vistos ? 'Nada para revisar hoje.' : 'Os cartões entram na revisão quando você os estuda dentro de um módulo ou por domínio.'}</p>`;
  $$('[data-d]').forEach(b => b.onclick = () => abrir(Object.values(CARTOES).filter(c => c.m[0] === b.dataset.d)));
}

// ---------- Questões ----------
const opcoesDe = q => embaralhar([...q.c, ...q.e]);
const acertou = (q, r) => !!r && r.length === q.c.length && r.every(x => q.c.includes(x));
const NUM = ['', 'UMA', 'DUAS', 'TRÊS'], NUM_EN = ['', 'ONE', 'TWO', 'THREE'];

// As respostas são sempre comparadas pelo texto em português. O inglês é só exibição.
const emPt = new Set(); // questões que a pessoa abriu em português
const duplo = (en, pt) => en ? `<span class="en" lang="en">${esc(en)}</span><span class="pt">${esc(pt)}</span>` : esc(pt);
const opcaoEn = (q, o) => {
  const t = EN[q.id], i = q.c.indexOf(o);
  return t && (i >= 0 ? t[1][i] : t[2][q.e.indexOf(o)]);
};
const rotuloTraduz = pt => `${ic('translate')}${pt ? 'Ver em inglês' : 'Ver em português'}`;
document.addEventListener('click', ev => {
  const b = ev.target.closest('.traduz');
  if (!b) return;
  const pt = !emPt.has(b.dataset.q);
  emPt[pt ? 'add' : 'delete'](b.dataset.q);
  b.closest('.questao').classList.toggle('em-pt', pt);
  b.innerHTML = rotuloTraduz(pt);
});

function htmlQuestao(q, ops, resp = [], revelar = false, naoSei = false) {
  const varias = q.c.length > 1;
  const pt = emPt.has(q.id), n = q.c.length;
  return `<fieldset class="questao ${pt ? 'em-pt' : ''}"><legend>${duplo(EN[q.id]?.[0], q.p)}${varias ? ` <span class="suave">${duplo(`(Select ${NUM_EN[n]}.)`, `(Escolha ${NUM[n]}.)`)}</span>` : ''}</legend>
    ${EN[q.id] ? `<button type="button" class="texto-botao traduz" data-q="${q.id}">${rotuloTraduz(pt)}</button>` : ''}
    ${ops.map((o, i) => {
      const certa = q.c.includes(o), sel = resp.includes(o);
      const cls = revelar ? (certa ? 'certo' : sel ? 'errado' : '') : '';
      const nota = revelar ? (certa ? ' (correta)' : sel ? ' (sua resposta)' : '') : '';
      return `<label class="alt ${cls}"><input type="${varias ? 'checkbox' : 'radio'}" name="r" value="${i}" ${sel ? 'checked' : ''} ${revelar ? 'disabled' : ''}><span>${duplo(opcaoEn(q, o), o)}${nota}</span></label>`;
    }).join('')}
    ${naoSei ? '<label class="alt"><input type="radio" name="r" value="-1"><span>Não sei</span></label>' : ''}</fieldset>`;
}
const lerResposta = (el, ops) => $$('input[name=r]:checked', el).map(i => ops[+i.value]).filter(x => x !== undefined);
// Impede marcar mais alternativas do que o pedido
const limitar = (el, q) => {
  if (q.c.length < 2) return;
  const cx = $$('input[name=r]', el);
  const f = () => { const n = cx.filter(c => c.checked).length; cx.forEach(c => { c.disabled = !c.checked && n >= q.c.length; }); };
  cx.forEach(c => c.addEventListener('change', f)); f();
};

// Treino com correção imediata
function treino(el, lista, aoFim) {
  let i = 0, certas = 0, seguidas = 0;
  const mostrar = () => {
    if (i >= lista.length) {
      const msg = aoFim?.(certas, lista.length) || '';
      el.innerHTML = `<div class="caixa fim">${mascote(certas === lista.length ? 'festa' : certas * 2 >= lista.length ? 'feliz' : 'calma')}<div><h2>${certas} de ${lista.length} corretas</h2><p>${msg}</p><p class="linha"><button id="denovo">Refazer</button><a class="botao pri" href="#/">Ir para o início</a></p></div></div>`;
      $('#denovo').onclick = () => { i = 0; certas = 0; seguidas = 0; mostrar(); };
      return;
    }
    const q = lista[i], ops = opcoesDe(q);
    el.innerHTML = `<p class="suave">Questão ${i + 1} de ${lista.length}. Módulo ${q.m}.</p><progress max="${lista.length}" value="${i}" aria-label="Progresso do treino"></progress><div id="q">${htmlQuestao(q, ops)}</div><button class="pri" id="ok">Responder</button>`;
    limitar($('#q'), q);
    $('#ok').onclick = () => {
      const r = lerResposta($('#q'), ops);
      if (r.length !== q.c.length) return aviso($('#ok'), q.c.length > 1 ? `Escolha ${NUM[q.c.length].toLowerCase()} alternativas.` : 'Escolha uma alternativa.');
      const ok = acertou(q, r);
      if (ok) { certas++; seguidas++; } else seguidas = 0;
      registrar(q, ok); salvar();
      $('#q').innerHTML = htmlQuestao(q, ops, r, true) + `<div class="caixa retorno ${ok ? 'acerto' : 'erro'}" role="status">${mascote(ok ? 'festa' : 'calma')}<div><strong>${ok ? `Correto!${seguidas > 1 ? ` ${seguidas} seguidas.` : ''}` : 'Não foi dessa vez.'}</strong><br>${esc(q.x)}</div></div>`;
      $$('.msg', el).forEach(x => x.remove());
      $('#ok').textContent = i + 1 < lista.length ? 'Próxima' : 'Ver resultado';
      $('#ok').onclick = () => { i++; mostrar(); };
    };
  };
  mostrar();
}
function aviso(botao, texto) {
  botao.parentNode.querySelector('.msg')?.remove();
  botao.insertAdjacentHTML('afterend', `<p class="msg aviso" role="alert">${texto}</p>`);
}

// ---------- Provinha inicial ----------
function diagnostico(sub) {
  if (S.diag && sub !== 'refazer') return resultadoDiag();
  let i = 0;
  const placar = Object.fromEntries(G.modulos.map(m => [m.id, 0]));
  const mostrar = () => {
    if (i >= G.diag.length) {
      S.diag = { em: hoje(), mod: placar }; salvar();
      if (sub) location.hash = '#/diagnostico'; else rotear();
      return;
    }
    const q = G.diag[i], ops = opcoesDe(q);
    tela.innerHTML = `<h1>Provinha inicial</h1><p class="suave">Questão ${i + 1} de ${G.diag.length}. Marque "Não sei" em vez de chutar: o resultado fica mais útil.</p>
      <progress max="${G.diag.length}" value="${i}" aria-label="Progresso da provinha"></progress>
      <div id="q">${htmlQuestao(q, ops, [], false, true)}</div><button class="pri" id="ok">${i + 1 < G.diag.length ? 'Próxima' : 'Ver resultado'}</button>`;
    $('#ok').onclick = () => {
      if (!$('input[name=r]:checked')) return aviso($('#ok'), 'Escolha uma alternativa ou "Não sei".');
      const ok = acertou(q, lerResposta($('#q'), ops));
      if (ok) placar[q.m]++;
      registrar(q, ok); i++; mostrar();
    };
  };
  mostrar();
}
function resultadoDiag() {
  const NIVEL = [['falta', 'Estudar desde o começo'], ['andando', 'Revisar com atenção'], ['feito', 'Confirmar com o quiz']];
  const total = Object.values(S.diag.mod).reduce((a, b) => a + b, 0);
  const p = G.modulos.find(m => S.diag.mod[m.id] < 2);
  tela.innerHTML = `<h1>Resultado da provinha</h1>
    <p>Você acertou ${total} de ${G.diag.length} em ${dataBR(S.diag.em)}. ${p ? `O melhor ponto de partida é o módulo ${p.id}, ${esc(p.titulo)}.` : 'Você acertou tudo. Confirme cada módulo pelo quiz e parta para os simulados.'}</p>
    <p class="suave">São só duas questões por módulo, e parte dos erros pode vir do inglês. Use como orientação, não como nota.</p>
    <p class="linha">${p ? `<a class="botao pri" href="#/modulo/${p.id}">Começar pelo ${p.id}</a>` : ''}<a class="botao" href="#/erros">Ver o que errei</a><a class="botao" href="#/diagnostico/refazer">Refazer a provinha</a></p>
    <ul class="modulos">${G.modulos.map(m => {
      const n = S.diag.mod[m.id] || 0;
      return `<li><a href="#/modulo/${m.id}"><span>${m.id}</span><span>${esc(m.titulo)} <span class="suave">${n} de 2</span></span><span class="selo ${NIVEL[n][0]}">${NIVEL[n][1]}</span></a></li>`;
    }).join('')}</ul>`;
}

// ---------- Laboratórios ----------
const LAB = Object.fromEntries(G.labs.map(l => [l.id, l]));
const passosFeitos = l => l.passos.filter((_, i) => S.lab[l.id]?.[i]).length;
const sitLab = l => { const n = passosFeitos(l); return n === l.passos.length ? 'feito' : n ? 'andando' : 'novo'; };
const NOME_LAB = { feito: 'Concluído', andando: 'Em andamento', novo: 'Falta fazer' };
const itemLab = l => {
  const s = sitLab(l);
  return `<li><a href="#/laboratorio/${l.id}"><span>${l.id}</span><span>${esc(l.titulo)}<br><small class="suave">Cerca de ${l.min} minutos${l.mods.length ? `. Módulos ${l.mods.join(', ')}` : ''}</small></span><span class="selo ${s === 'novo' ? '' : s}">${ic(ICONE_SIT[s])}${NOME_LAB[s]}</span></a></li>`;
};
function laboratorios() {
  const lista = f => `<ul class="modulos">${G.labs.filter(f).map(itemLab).join('')}</ul>`;
  tela.innerHTML = `<h1>Laboratórios guiados</h1>
    <p>Você monta um pequeno data lake de vendas na sua própria conta da AWS, copiando comandos para o terminal do navegador. Um laboratório usa o que o outro criou, então siga a ordem.</p>
    <div class="aviso"><strong>Antes de começar</strong><br>No plano gratuito da AWS, você não é cobrado: o uso sai dos créditos. Ele dura 6 meses e só vale para quem nunca teve conta. No plano pago, o que passar dos créditos vai para o cartão.</div>
    <p class="suave">Os comandos foram testados em um simulador da AWS, que não imita todos os serviços. Na conta real, uma tela ou mensagem pode ser diferente.</p>
    <h2>No plano gratuito</h2>${lista(l => l.plano === 'gratuito' && l.mods.length)}
    <h2>Opcionais, no plano pago</h2><p>Athena e Redshift não fazem parte do plano gratuito. Leia o primeiro passo do laboratório 9 antes de decidir.</p>${lista(l => l.plano === 'pago')}
    <h2>Para encerrar</h2>${lista(l => !l.mods.length)}`;
}
function laboratorio(id) {
  if (!Object.hasOwn(LAB, id)) return naoAchei();
  const l = LAB[id], prox = G.labs[G.labs.indexOf(l) + 1];
  const feitos = S.lab[id] || (S.lab[id] = {});
  tela.innerHTML = `<p class="suave"><a href="#/laboratorios">Laboratórios</a>. Cerca de ${l.min} minutos.</p>
    <h1>${l.id}. ${esc(l.titulo)}</h1><p>${esc(l.objetivo)}</p>
    <p class="${l.plano === 'pago' ? 'aviso' : 'caixa'}"><strong>${l.plano === 'pago' ? 'Exige o plano pago.' : 'Cabe no plano gratuito.'}</strong> ${esc(l.custo)}</p>
    ${l.antes ? `<p>Faça antes o <a href="#/laboratorio/${l.antes}">laboratório ${l.antes}</a>.</p>` : ''}
    ${l.mods.length ? `<p class="suave">Pratica ${l.mods.length > 1 ? 'os módulos' : 'o módulo'} ${l.mods.map(m => `<a href="#/modulo/${m}">${m}</a>`).join(', ')}.</p>` : ''}
    <progress max="${l.passos.length}" value="${passosFeitos(l)}" aria-label="Passos concluídos"></progress>
    <article class="texto">${l.passos.map(([t, x], i) => `<section class="passo"><h2>Passo ${i + 1}: ${esc(t)}</h2>${md(x)}<label><input type="checkbox" data-passo="${i}" ${feitos[i] ? 'checked' : ''}> Concluí este passo</label></section>`).join('')}</article>
    <section class="caixa texto"><h3 style="margin-top:0">Pense antes de abrir</h3><p>${esc(l.desafio.p)}</p><details><summary>Ver resposta</summary><p>${esc(l.desafio.r)}</p></details></section>
    ${id !== '11' ? '<p>Vai parar por um bom tempo? Faça o <a href="#/laboratorio/11">laboratório 11</a> para apagar tudo.</p>' : ''}
    <p class="linha"><a class="botao" href="#/laboratorios">Todos os laboratórios</a>${prox ? `<a class="botao pri" href="#/laboratorio/${prox.id}">Próximo: ${esc(prox.titulo)}</a>` : ''}</p>`;
  $$('[data-passo]').forEach(c => c.onchange = () => { feitos[c.dataset.passo] = c.checked; salvar(); $('progress').value = passosFeitos(l); });
  $$('.passo pre').forEach(p => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'texto-botao'; b.innerHTML = ic('content_copy') + 'Copiar comandos';
    b.onclick = async () => {
      try { await navigator.clipboard.writeText(p.textContent + '\n'); b.innerHTML = ic('check_circle') + 'Copiado'; }
      catch { getSelection().selectAllChildren(p); b.innerHTML = ic('content_copy') + 'Selecionado, use Ctrl+C'; }
      setTimeout(() => { b.innerHTML = ic('content_copy') + 'Copiar comandos'; }, 2500);
    };
    p.after(b);
  });
}

// ---------- Simulados ----------
const COTA = { 65: [22, 17, 14, 12], 20: [7, 5, 4, 4] };
function sortear(n) {
  // Questões dos Simulados 1 e 2 só entram depois de respondidas neles, para continuarem inéditas
  const banco = Object.values(QUESTOES).filter(q => domDe(q) > 0 && (!'st'.includes(q.id[0]) || S.q[q.id]));
  // Prefere as menos respondidas, com sorteio entre empates
  return embaralhar(COTA[n].flatMap((k, d) =>
    embaralhar(banco.filter(q => domDe(q) === d + 1)).sort((a, b) => (S.q[a.id]?.n || 0) - (S.q[b.id]?.n || 0)).slice(0, k)));
}
const TIPOS = {
  um: { nome: 'Simulado 1', min: 130, lista: () => embaralhar(G.sim) },
  dois: { nome: 'Simulado 2', min: 130, lista: () => embaralhar(G.sim2) },
  misto: { nome: 'Simulado misto', min: 130, lista: () => sortear(65) },
  rapido: { nome: 'Simulado rápido', min: 40, lista: () => sortear(20) }
};
function simulados() {
  tela.innerHTML = `<h1>Simulados</h1>
    <p>O formato segue a prova: 65 questões em 130 minutos, na proporção oficial dos domínios. As questões estão em inglês, como na prova, e cada uma tem um botão de tradução. Elas foram escritas para este guia e não são da prova real.</p>
    ${S.prova ? '<p class="aviso">Há um simulado em andamento. <a href="#/prova">Continuar</a>. Começar outro descarta esse.</p>' : ''}
    <div class="caixa escolha"><span class="forma cor1">${ic('assignment')}</span><div><strong>Simulado 1</strong><br>65 questões inéditas, 130 minutos</div><button class="pri" data-t="um">Começar</button></div>
    <div class="caixa escolha"><span class="forma cor2">${ic('assignment')}</span><div><strong>Simulado 2</strong><br>65 questões inéditas, 130 minutos. Tem mais questões de duas respostas.</div><button class="pri" data-t="dois">Começar</button></div>
    <div class="caixa escolha"><span class="forma cor4">${ic('shuffle')}</span><div><strong>Simulado misto</strong><br>65 questões sorteadas de todo o guia, 130 minutos. Pode repetir o que você já viu.</div><button data-t="misto">Começar</button></div>
    <div class="caixa escolha"><span class="forma cor3">${ic('bolt')}</span><div><strong>Simulado rápido</strong><br>20 questões sorteadas, 40 minutos</div><button data-t="rapido">Começar</button></div>
    <p class="suave">Faça o Simulado 1 depois de estudar os módulos e o Simulado 2 cerca de duas semanas antes da prova. Eles medem melhor quando as questões ainda são novas, por isso só entram nos sorteios depois que você os fizer.</p>
    <h2>Seus resultados</h2>${S.hist.length ? `<div class="rolar"><table><tr><th>Data</th><th>Simulado</th><th>Acertos</th><th>D1</th><th>D2</th><th>D3</th><th>D4</th></tr>${[...S.hist].reverse().map(h =>
      `<tr><td>${dataBR(h.em)}</td><td>${TIPOS[h.t].nome}</td><td><strong>${pct(h.ok, h.n)}%</strong> (${h.ok} de ${h.n})</td>${h.d.map(x => `<td>${pct(x[0], x[1])}%</td>`).join('')}</tr>`).join('')}</table></div>` : '<p class="suave">Nenhum simulado feito ainda.</p>'}`;
  $$('[data-t]').forEach(b => b.onclick = async () => {
    if (S.prova && !await perguntar('Começar outro simulado?', 'O simulado em andamento será descartado.', 'Começar outro')) return;
    const t = TIPOS[b.dataset.t];
    S.prova = { t: b.dataset.t, fim: Date.now() + t.min * 6e4, i: 0, itens: t.lista().map(q => ({ id: q.id, ops: opcoesDe(q), r: [], m: false })) };
    salvar(); location.hash = '#/prova';
  });
}

function prova() {
  const P = S.prova;
  if (!P) { location.hash = '#/simulados'; return; }
  if (P.itens.some(x => !QUESTOES[x.id])) { S.prova = null; salvar(); location.hash = '#/simulados'; return; }
  const encerrar = () => {
    if (S.prova !== P) return; // o tempo pode acabar com o diálogo aberto
    clearInterval(rel);
    const d = [[0, 0], [0, 0], [0, 0], [0, 0]];
    let ok = 0;
    P.itens.forEach(x => {
      const q = QUESTOES[x.id], c = acertou(q, x.r);
      registrar(q, c); d[domDe(q) - 1][1]++;
      if (c) { ok++; d[domDe(q) - 1][0]++; }
    });
    S.hist.push({ em: hoje(), t: P.t, ok, n: P.itens.length, d });
    S.ultima = P.itens; S.prova = null; salvar();
    location.hash = '#/resultado';
  };
  const relogio = () => {
    const s = Math.max(0, Math.round((P.fim - Date.now()) / 1000));
    if ($('#rel')) $('#rel').textContent = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    if (!s) encerrar();
  };
  const mostrar = () => {
    const x = P.itens[P.i], q = QUESTOES[x.id], n = P.itens.length;
    tela.innerHTML = `<div class="barra linha entre"><strong>${TIPOS[P.t].nome}</strong><span>Tempo restante <span class="relogio" id="rel"></span></span><button id="fim">Entregar</button></div>
      <p class="suave">Questão ${P.i + 1} de ${n}</p><div id="q">${htmlQuestao(q, x.ops, x.r)}</div>
      <label><input type="checkbox" id="marca" ${x.m ? 'checked' : ''}> Marcar para revisar</label>
      <p class="linha"><button id="ant" ${P.i ? '' : 'disabled'}>Anterior</button><button class="pri" id="prox" ${P.i < n - 1 ? '' : 'disabled'}>Próxima</button></p>
      <div class="grade" aria-label="Questões">${P.itens.map((y, k) => `<button data-k="${k}" class="${y.m ? 'marc' : y.r.length ? 'resp' : ''}" ${k === P.i ? 'aria-current="true"' : ''} aria-label="Questão ${k + 1}${y.r.length ? ', respondida' : ', em branco'}${y.m ? ', marcada' : ''}">${k + 1}</button>`).join('')}</div>
      <p class="suave">Fundo colorido: respondida. Amarelo: marcada para revisar.</p>`;
    limitar($('#q'), q); relogio();
    const cor = () => { $(`[data-k="${P.i}"]`).className = x.m ? 'marc' : x.r.length ? 'resp' : ''; };
    $('#q').addEventListener('change', () => { x.r = lerResposta($('#q'), x.ops); salvar(); cor(); });
    $('#marca').onchange = ev => { x.m = ev.target.checked; salvar(); cor(); };
    const ir = k => { P.i = k; salvar(); mostrar(); window.scrollTo(0, 0); };
    $('#ant').onclick = () => ir(P.i - 1);
    $('#prox').onclick = () => ir(P.i + 1);
    $$('[data-k]').forEach(b => b.onclick = () => ir(+b.dataset.k));
    $('#fim').onclick = async () => {
      const faltam = P.itens.filter(y => y.r.length !== QUESTOES[y.id].c.length).length;
      if (await perguntar('Entregar o simulado?', faltam ? `Questões sem resposta completa: ${faltam}. Elas contam como erro.` : 'Você respondeu todas as questões.', 'Entregar')) encerrar();
    };
  };
  const rel = setInterval(relogio, 1000);
  limpar = () => clearInterval(rel);
  if (P.fim <= Date.now()) encerrar(); else mostrar();
}

function resultado() {
  const h = S.hist.at(-1);
  if (!h || !S.ultima) { location.hash = '#/simulados'; return; }
  const nota = pct(h.ok, h.n);
  const ord = h.d.map((x, i) => [pct(x[0], x[1]), i + 1]).sort((a, b) => a[0] - b[0]);
  tela.innerHTML = `<div class="fim">${mascote(nota >= 80 ? 'festa' : 'feliz')}<h1>${nota}% de acertos</h1></div>
    <p>${h.ok} de ${h.n} no ${TIPOS[h.t].nome}. ${nota >= 80 ? 'Bom sinal: repita esse resultado em outro simulado antes de marcar a prova.' : 'Procure chegar a 80% de forma constante antes de marcar a prova.'}</p>
    <p class="suave">A prova real exige 720 pontos em uma escala de 100 a 1.000. A AWS não publica a conversão, então esta porcentagem não equivale à nota oficial.</p>
    <h2>Por domínio</h2>${h.d.map((x, i) => `<div style="margin:1rem 0"><div class="linha entre"><span>${DOMINIOS[i + 1].nome}</span><span>${x[0]} de ${x[1]} (${pct(x[0], x[1])}%)</span></div><progress max="${x[1]}" value="${x[0]}" aria-label="${DOMINIOS[i + 1].nome}"></progress></div>`).join('')}
    ${nota < 100 ? `<p>Comece a revisão por <strong>${DOMINIOS[ord[0][1]].nome}</strong>.</p>` : ''}
    <h2>Correção</h2><label><input type="checkbox" id="so" ${nota < 100 ? 'checked' : ''}> Mostrar só as que errei</label><div id="lista"></div>`;
  const listar = () => {
    $('#lista').innerHTML = S.ultima.map((x, k) => {
      const q = QUESTOES[x.id];
      if (!q || ($('#so').checked && acertou(q, x.r))) return '';
      return `<div class="caixa"><p class="suave">Questão ${k + 1}, <a href="#/modulo/${q.m}/apostila">módulo ${q.m}</a>${x.r.length ? '' : ', em branco'}</p>${htmlQuestao(q, x.ops, x.r, true).replaceAll('name="r"', `name="r${k}"`)}<p><strong>Por quê:</strong> ${esc(q.x)}</p></div>`;
    }).join('');
  };
  $('#so').onchange = listar; listar();
}

function cadernoErros() {
  const l = erros();
  const porMod = {};
  l.forEach(id => { const m = QUESTOES[id].m; porMod[m] = (porMod[m] || 0) + 1; });
  tela.innerHTML = `<h1>Caderno de erros</h1><p>Aqui ficam as questões que você errou na última tentativa. Ao acertar, a questão sai da lista.</p>
    <div id="area">${l.length ? `<p><button class="pri" id="treinar">Treinar ${l.length === 1 ? 'a questão' : `as ${l.length} questões`}</button></p>
    <ul class="modulos">${G.modulos.filter(m => porMod[m.id]).map(m => `<li><a href="#/modulo/${m.id}/apostila"><span>${m.id}</span><span>${esc(m.titulo)}</span><span class="selo falta">${porMod[m.id]} ${porMod[m.id] > 1 ? 'erros' : 'erro'}</span></a></li>`).join('')}</ul>` : `<div class="caixa fim">${mascote('festa')}<p>Nenhum erro pendente.</p></div>`}</div>`;
  if (l.length) $('#treinar').onclick = () => treino($('#area'), embaralhar(l.map(id => QUESTOES[id])));
}

// ---------- Cronograma ----------
function cronograma() {
  const ini = S.inicio || hoje(), fim = S.exame || somaDias(ini, 105);
  const semanas = Math.max(1, Math.floor(entreDatas(ini, fim) / 7));
  const pend = G.modulos.filter(m => situacao(m.id) !== 'feito');
  const horas = pend.reduce((a, m) => a + m.horas, 0);
  // Cerca de 70% do tempo para os módulos, o resto para revisão e simulados
  const sEst = Math.max(1, Math.round(semanas * 0.7));
  const plano = Array.from({ length: semanas }, () => []);
  let ac = 0;
  pend.forEach(m => { plano[Math.min(sEst - 1, Math.floor((ac + m.horas / 2) / horas * sEst))].push(m); ac += m.horas; });
  const nRev = semanas - sEst;
  const rev = k => k === nRev - 1 ? 'Revisão leve: <a href="#/resumos">resumos de véspera</a>, cartões, glossário e caderno de erros'
    : k === 0 ? 'Simulado 1 e correção completa'
    : k === 2 ? 'Simulado 2 e correção completa'
    : k % 2 ? 'Reforço do domínio mais fraco e caderno de erros' : 'Simulado misto e correção';
  tela.innerHTML = `<h1>Cronograma</h1>
    <div class="linha"><label>Início <input type="date" id="ini" value="${ini}"></label><label>Data da prova <input type="date" id="fim" value="${fim}"></label><button class="pri" id="ok">Salvar datas</button></div>
    ${S.exame ? '' : '<p class="suave">Sugestão de 15 semanas, dentro dos seus 3 a 4 meses. Ajuste e salve.</p>'}
    <p>Faltam ${pend.length} módulos, cerca de ${horas} horas. São ${Math.ceil(horas / sEst)} horas por semana nas ${sEst} primeiras semanas, mais os cartões do dia.</p>
    <p class="suave">Ao concluir módulos, eles saem do plano. Se atrasar, mude o início para hoje e salve.</p>
    <div class="rolar"><table><tr><th>Semana</th><th>O que fazer</th></tr>${plano.map((ms, k) => {
      const a = somaDias(ini, k * 7), agora = hoje() >= a && hoje() <= somaDias(a, 6);
      return `<tr><td>${k + 1}${agora ? ' <span class="selo andando">agora</span>' : ''}<br><span class="suave">${dataBR(a)}</span></td><td>${k < sEst ? (ms.length ? ms.map(m => `<a href="#/modulo/${m.id}">${m.id} ${esc(m.titulo)}</a>`).join('<br>') : 'Continuar o módulo anterior e revisar cartões') : rev(k - sEst)}</td></tr>`;
    }).join('')}</table></div>`;
  $('#ok').onclick = () => {
    const a = $('#ini').value, b = $('#fim').value;
    if (!a || !b || entreDatas(a, b) < 7) return aviso($('#ok').parentNode, 'A prova precisa ser pelo menos 7 dias depois do início.');
    S.inicio = a; S.exame = b; salvar(); rotear();
  };
}

function glossario() {
  tela.innerHTML = `<h1>Inglês da prova</h1><p>A prova não é oferecida em português. Estas expressões aparecem muito no estilo de questão da AWS e apontam para a resposta.</p>
    <div class="rolar"><table><tr><th>Expressão</th><th>Tradução</th><th>O que costuma indicar</th></tr>${G.glossario.map(g => `<tr><td lang="en"><strong>${esc(g[0])}</strong></td><td>${esc(g[1])}</td><td>${esc(g[2])}</td></tr>`).join('')}</table></div>`;
}

function apostilaCompleta() {
  tela.innerHTML = `<h1>Apostila completa</h1><p class="nao-imprime"><button class="pri" id="imprimir">${ic('print')}Imprimir ou salvar em PDF</button></p>` +
    G.modulos.map((m, i) => `<article class="texto ${i ? 'quebra' : ''}"><h1 style="margin-top:3rem">${m.id} ${esc(m.titulo)}</h1>${selo(m)}${md(m.apostila)}${m.itens.map(i => `<h2>${i.n} ${esc(i.t)}</h2>${md(i.x)}`).join('')}</article>`).join('');
  $('#imprimir').onclick = () => window.print();
}

function resumos(d = '1') {
  if (!G.resumos[d]) return naoAchei();
  tela.innerHTML = `<h1>Resumos de véspera</h1>
    <p class="nao-imprime">Uma página por domínio, para revisar na última semana. Se algo não fizer sentido, volte à teoria do módulo.</p>
    <nav class="abas" aria-label="Domínios">${Object.keys(G.resumos).map(n => `<a href="#/resumos/${n}" ${n === d ? 'aria-current="page"' : ''}>Domínio ${n}</a>`).join('')}</nav>
    <h2>Domínio ${d}: ${DOMINIOS[d].nome} (${DOMINIOS[d].peso}% da prova)</h2>
    <p class="nao-imprime"><button id="imprimir">${ic('print')}Imprimir ou salvar em PDF</button></p>
    <article class="texto">${md(G.resumos[d])}</article>`;
  $('#imprimir').onclick = () => window.print();
}

// ---------- Backup ----------
function dados() {
  tela.innerHTML = `<h1>Salvar progresso</h1>
    <p>Seu progresso fica guardado neste navegador, neste computador. Para continuar em outro, baixe o arquivo aqui e abra-o lá.</p>
    <div class="caixa"><h3 style="margin-top:0">1. Neste computador</h3><button class="pri" id="baixar">Baixar meu progresso</button></div>
    <div class="caixa"><h3 style="margin-top:0">2. No outro computador</h3><label>Abrir arquivo de progresso <input type="file" id="arq" accept=".json,application/json"></label><p class="suave">Isso substitui o progresso que estiver lá.</p><div id="msg" role="status"></div></div>
    <details><summary>Apagar tudo e recomeçar</summary><p><button id="zerar">Apagar meu progresso</button></p></details>`;
  $('#baixar').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
    a.download = `progresso-dea-${hoje()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#arq').onchange = async ev => {
    try {
      const n = JSON.parse(await ev.target.files[0].text());
      if (n.v !== 1 || !n.mod || !n.q || !n.cart || !Array.isArray(n.hist)) throw 0;
      if (!await perguntar('Substituir o progresso?', 'O progresso deste computador será trocado pelo do arquivo.', 'Substituir')) return;
      S = carregar(n); sincronizarJogo(); salvar();
      $('#msg').innerHTML = '<p>Progresso carregado. <a href="#/">Ir para o início</a></p>';
    } catch { $('#msg').innerHTML = '<p class="aviso">Este arquivo não é um progresso válido deste guia.</p>'; }
  };
  $('#zerar').onclick = async () => {
    if (await perguntar('Apagar todo o progresso?', 'Não dá para desfazer.', 'Apagar')) { S = PADRAO(); sincronizarJogo(); salvar(); location.hash = '#/'; }
  };
}

function naoAchei() { tela.innerHTML = '<h1>Página não encontrada</h1><p><a href="#/">Voltar ao início</a></p>'; }

// ---------- Rotas ----------
const ROTAS = { '': inicio, roteiro, modulos, modulo, cartoes, laboratorios, laboratorio, simulados, prova, resultado, conquistas: telaConquistas, erros: cadernoErros, cronograma, glossario, resumos, apostila: apostilaCompleta, dados, diagnostico };
const abrirMenu = sim => {
  document.body.classList.toggle('menu-aberto', sim);
  $('#abrir-menu').setAttribute('aria-expanded', sim);
};
$('#abrir-menu').innerHTML = ic('menu');
$('#abrir-menu').onclick = ev => { ev.stopPropagation(); abrirMenu(true); $('#menu a')?.focus(); };
document.addEventListener('click', ev => { if (!ev.target.closest('#menu') || ev.target.closest('#menu a')) abrirMenu(false); });
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && document.body.classList.contains('menu-aberto')) { abrirMenu(false); $('#abrir-menu').focus(); }
});

function rotear() {
  limpar(); limpar = () => {};
  $$('dialog').forEach(d => d.close());
  const [rota, ...args] = location.hash.replace(/^#\/?/, '').split('/');
  menu(rota);
  (Object.hasOwn(ROTAS, rota) ? ROTAS[rota] : naoAchei)(...args);
  window.scrollTo(0, 0);
}
// O link "Ir para o conteúdo" não é uma rota
$('.pular').onclick = ev => { ev.preventDefault(); tela.focus(); };
window.addEventListener('hashchange', () => { rotear(); tela.focus({ preventScroll: true }); });
sincronizarJogo();
rotear();
