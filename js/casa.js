/* Quest — peças que aparecem em várias telas: janela, missões, coluna do lado, escolha do modo, cenário e o estúdio do boneco. */
(function () {
  'use strict';
  const { D, $, $$, esc, icon, badge, avatar, topicById } = Q;
  const S = () => Q.S;

  Q.vazio = (html, cara = 'pensa') => `<div class="vazio">${Q.orbi(cara, { size: 96 })}<p>${html}</p></div>`;
  // Janela comum: fecha no X, no Esc e tocando fora.
  Q.caixa = function (titulo, html, cls = '') {
    const d = document.createElement('dialog'); d.className = 'caixa ' + cls; d.setAttribute('aria-label', titulo);
    d.innerHTML = `<div class="caixa-topo"><h2 class="titulo">${esc(titulo)}</h2><button type="button" class="icon-btn" data-x aria-label="Fechar">${icon('x')}</button></div>${html}`;
    document.body.append(d); d.showModal(); d.addEventListener('close', () => d.remove());
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-x]')) d.close(); }); return d;
  };

  // ---------- Missões ----------
  Q.missoesHtml = () => `<ul class="missoes">${Q.missoes().map((m) => `<li class="${m.pego ? 'pego' : m.feita ? 'feita' : ''}"><div><b>${esc(m.txt)}</b><div class="bar" role="progressbar" aria-label="${esc(m.txt)}" aria-valuemin="0" aria-valuemax="${m.alvo}" aria-valuenow="${m.n}"><i style="width:${m.n / m.alvo * 100}%"></i><span>${m.n} de ${m.alvo}</span></div></div>${m.pego ? `<span class="ok-mis">${icon('check')}<span class="sr-only">Prêmio recebido</span></span>` : m.feita ? `<button type="button" class="btn zap sm" data-pega="${m.id}">Pegar ${m.premio}</button>` : Q.moeda(m.premio)}</li>`).join('')}</ul>`;
  Q.ligaMissoes = (root) => root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pega]'); if (!b) return; const n = Q.pega(b.dataset.pega); if (!n) return; Q.play('coin');
    $$('.missoes').forEach((u) => { u.outerHTML = Q.missoesHtml(); }); Q.toast(Q.missoes().every((m) => m.pego) ? `Você ganhou ${n} moedas, com o bônus das três missões` : `Você ganhou ${n} moedas`);
  });
  // Semana em luzinhas: cada dia jogado fica aceso.
  Q.varalSemana = () => { const n = Q.sequencia(); return `<div class="semana"><p>${icon('fire-fill')}<b>${n} ${n === 1 ? 'dia' : 'dias'}</b> ${n ? 'seguidos' : 'ainda'}</p><ol>${Q.semana().map((d) => `<li class="${d.on ? 'on' : ''}${d.hoje ? ' hoje' : ''}"><i aria-hidden="true"></i><span aria-hidden="true">${d.letra}</span><span class="sr-only">${d.nome}: ${d.on ? 'jogou' : 'não jogou'}</span></li>`).join('')}</ol></div>`.replace('1 dia</b> seguidos', '1 dia</b> seguido'); };

  // ---------- Coluna do lado (computador) ----------
  Q.lado = () => { const q = Q.questDoDia(); return `<aside class="lado" aria-label="Hoje no Quest"><section class="cartao">${Q.varalSemana()}</section><section class="cartao"><h2 class="h-section">Missões de hoje</h2>${Q.missoesHtml()}</section>
      <section class="cartao lado-dia" style="--cat:${Q.catCor(q.cat)}">${Q.guia(q.cat, { size: 88 })}<div><small>Quest de hoje</small><b><a href="#/t/${q.id}">${esc(q.name)}</a></b><button type="button" class="btn zap sm" data-quick="${q.id}">Jogar</button></div></section></aside>`; };
  Q.ligaLado = (root) => { const l = $('.lado', root); if (!l) return; Q.ligaMissoes(l); l.addEventListener('click', (e) => { const b = e.target.closest('[data-quick]'); if (b) Q.match.start(b.dataset.quick); }); };

  // ---------- Modos ----------
  const B = (v, s, c) => Q.boneco({ rosto: 'fofo', chapeu: 'nada', padrao: 'liso', anel: 'nenhum', ...v }, { size: s, cara: c });
  const ARTE = {
    duelo: () => `${avatar('me', { size: 74 })}${B({ cor: 'coral', rosto: 'esperto', chapeu: 'faixa' }, 74)}`,
    roleta: () => '<svg viewBox="0 0 100 100" class="mini-roda" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#2C1A35"/>' + ['#F2604B', '#FFC93C', '#2FB58C', '#46B5E8', '#8A5BD6', '#EE6CA4'].map((c, i) => { const p = (k) => `${50 + 41 * Math.sin(k * Math.PI / 3)} ${50 - 41 * Math.cos(k * Math.PI / 3)}`; return `<path d="M50 50L${p(i)}A41 41 0 0 1 ${p(i + 1)}Z" fill="${c}"/>`; }).join('') + '<circle cx="50" cy="50" r="10" fill="#FFF" stroke="#2C1A35" stroke-width="4"/><path d="M42 0H58L50 16Z" fill="#FFF" stroke="#2C1A35" stroke-width="3" stroke-linejoin="round"/></svg>',
    relampago: () => B({ cor: 'sol', padrao: 'raios', rosto: 'grandao' }, 82, 'surpresa'),
    vidas: () => `<span class="tres-vidas">${icon('heart-fill').repeat(3)}</span>`,
    turma: () => `${B({ cor: 'menta', chapeu: 'gorro' }, 62)}${B({ cor: 'uva', chapeu: 'festa' }, 72, 'feliz')}${B({ cor: 'chiclete', chapeu: 'laco' }, 62)}`,
    treino: () => B({ cor: 'carvao', rosto: 'grandao', chapeu: 'antena' }, 82),
    diaria: () => '<span class="varal mini"><i class="ok"></i><i class="ok"></i><i class="agora"></i><i></i><i></i></span>'
  };
  const CORES = { duelo: '#3459CF', roleta: '#7143C2', relampago: '#A86200', vidas: '#C93A5B', turma: '#16805C', treino: '#4F4A6B', diaria: '#C2542A' };
  Q.modoTile = (id, extra = '') => { const m = Q.match.MODOS[id], feito = id === 'diaria' && S().diaria.dia === Q.dia(), rec = S().recordes[id];
    return `<button type="button" class="modo m-${id}" style="--c:${CORES[id]}" data-modo="${id}"${extra}><span class="modo-arte" aria-hidden="true">${ARTE[id]()}</span><span class="modo-txt"><b>${m.nome}</b><small>${feito ? `Feito: ${S().diaria.luzes.filter(Boolean).length} de 7. Volta amanhã.` : m.txt}</small>${rec ? `<small class="rec">${icon('trophy-fill')}Recorde ${rec}</small>` : ''}</span></button>`; };
  const TODOS = ['duelo', 'roleta', 'diaria', 'relampago', 'vidas', 'turma', 'treino'];
  // "Como quer jogar?": o assunto em cima e os modos embaixo. Sem assunto, as perguntas vêm misturadas.
  Q.jogar = function (tid) {
    const meus = S().followsTopics.map((id) => topicById[id]).filter(Boolean), t = tid && topicById[tid]; if (t && !meus.includes(t)) meus.unshift(t);
    const d = Q.caixa('Como quer jogar?', `<div class="field"><label for="jg-t">Assunto</label><select id="jg-t"><option value="">Tudo misturado</option><optgroup label="Suas quests">${meus.map((x) => `<option value="t:${x.id}"${x === t ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup><optgroup label="Categorias">${D.CATEGORIES.map((c) => `<option value="c:${c.id}">${esc(c.name)}</option>`).join('')}</optgroup></select></div><div class="modos">${TODOS.map((m) => Q.modoTile(m)).join('')}</div>`, 'grande');
    Q.ligaModos(d, () => { const v = $('#jg-t', d).value; return v.startsWith('t:') ? { tid: v.slice(2) } : v ? { cat: v.slice(2) } : {}; }, () => d.close());
  };
  Q.ligaModos = (root, de = () => ({}), antes = () => {}) => root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-modo]'); if (!b) return; const m = b.dataset.modo, { tid, cat } = de();
    if (m === 'diaria' && S().diaria.dia === Q.dia()) { Q.feed.compartilha(Q.match.textoDiaria(S().diaria)); return; }
    antes(); Q.match.start(['roleta', 'diaria'].includes(m) ? null : tid || null, { modo: m, cat });
  });

  // ---------- Cenário: um morro à noite, de dia ou no fim da tarde, conforme o relógio da pessoa ----------
  Q.hora = () => { const h = new Date().getHours(); return h >= 5 && h < 12 ? 'manha' : h >= 12 && h < 17 ? 'tarde' : h >= 17 && h < 19 ? 'poente' : 'noite'; };
  const CEU = { manha: ['#BFE6F5', '#FFE9B8', '#8CCB8A', '#5FB07A', '#3C8F68'], tarde: ['#9BD6F2', '#FFDf7A', '#83C77D', '#55A86E', '#35875F'], poente: ['#F9A98A', '#FFE0A0', '#B0648A', '#8A4A7D', '#5F3568'], noite: ['#2D2458', '#FFF1C4', '#443A7E', '#352C66', '#251E4B'] };
  Q.cenario = function (hora = Q.hora()) {
    const [ceu, astro, m1, m2, m3] = CEU[hora], n = hora === 'noite', arv = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3 0h6v16h-6Z" fill="#6B4636"/><circle cx="0" cy="-10" r="16" fill="${c}"/><circle cx="-11" cy="0" r="10" fill="${c}"/><circle cx="11" cy="0" r="10" fill="${c}"/></g>`;
    const luz = ['#FFC93C', '#F2604B', '#5BD1A5', '#6FB7FF', '#EE6CA4'];
    const fio = Array.from({ length: 25 }, (_, i) => { const x = 20 + i * 48.3, k = (x % 400) / 400, y = 14 + 4 * 34 * k * (1 - k); return `<path d="M${x} ${y - 1}v7" stroke="#2C1A35" stroke-width="3"/><path class="lampada" style="animation-delay:${(i * .37 % 2.4).toFixed(2)}s" d="M${x - 6} ${y + 12}a6 7 0 1 0 12 0q0-5-3-7h-6q-3 2-3 7Z" fill="${luz[i % 5]}"/>`; }).join('');
    return `<svg class="cenario" viewBox="0 0 1200 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="${ceu}" d="M0 0H1200V360H0Z"/>${n ? Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 137) % 1200}" cy="${(i * 71) % 210 + 10}" r="${1 + i % 3 * .7}" fill="#FFF" opacity="${.45 + i % 4 * .15}"/>`).join('') : `<g fill="#FFF" opacity=".75"><path d="M170 120a22 22 0 0 1 40-12 26 26 0 0 1 46 10 17 17 0 0 1 2 34H176a16 16 0 0 1-6-32Z"/><path d="M820 84a18 18 0 0 1 33-10 22 22 0 0 1 39 8 14 14 0 0 1 1 28h-69a13 13 0 0 1-4-26Z"/></g>`}
      <circle cx="930" cy="${hora === 'poente' ? 170 : 128}" r="40" fill="${astro}"/>${n ? `<circle cx="946" cy="118" r="34" fill="${ceu}"/>` : ''}
      <path d="M0 230Q180 150 400 214T820 190 1200 220V360H0Z" fill="${m1}"/>${arv(330, 196, 1, m3)}${arv(372, 202, .7, m2)}${arv(740, 188, .9, m3)}
      <path d="M0 276Q240 210 520 262T1200 244V360H0Z" fill="${m2}"/>
      <g transform="translate(800 196)"><path d="M0 26H78V74H0Z" fill="#FFF1D6"/><path d="M-10 28L39-8 88 28Z" fill="#D9503C"/><path d="M58-6h11V14L58 6Z" fill="#8F3427"/><path d="M12 40h18v18H12Z" fill="${n || hora === 'poente' ? '#FFD867' : '#8FD0E8'}"/><path d="M46 38h18v36H46Z" fill="#7A4632"/></g>${arv(908, 238, 1.1, m3)}${arv(80, 244, 1.2, m3)}
      <path d="M0 322Q300 268 640 308T1200 300V360H0Z" fill="${m3}"/>
      <path d="M0 14Q200 82 400 14 600 82 800 14 1000 82 1200 14" fill="none" stroke="#2C1A35" stroke-width="3"/>${fio}</svg>`;
  };

  // ---------- Estúdio: boneco, mesas e ajudas ----------
  const ABAS = [...Object.entries(Q.PECAS).map(([k, v]) => [k, v.nome]), ['mesa', 'Mesa do jogo'], ['ajudas', 'Ajudas']];
  Q.estudio = function (root) {
    let aba = 'chapeu', prova = { ...S().visual };
    root.innerHTML = `<header class="cabeca"><h1 class="titulo">Estúdio</h1></header><div class="estudio"><section class="palco">${Q.cenario()}<div class="palco-b" data-palco></div><div class="palco-pe" data-pe></div></section>
      <section class="cartao"><div class="tabs rola" role="tablist" aria-label="O que mudar">${ABAS.map(([k, l]) => `<button type="button" role="tab" data-aba="${k}">${l}</button>`).join('')}</div><div data-itens></div></section></div>`;
    const itens = $('[data-itens]', root), pe = $('[data-pe]', root), palco = $('[data-palco]', root);
    const faltam = () => Object.entries(prova).map(([k, id]) => ({ k, it: Q.PECAS[k].itens.find((x) => x.id === id) })).filter(({ k, it }) => it && !Q.tem(k, it));
    const mudou = () => Object.keys(prova).some((k) => prova[k] !== S().visual[k]);
    function desenhaPalco(pula) {
      palco.innerHTML = Q.boneco(prova, { size: 220, cara: pula ? 'feliz' : 'normal', cls: pula ? 'pulo' : '' });
      const f = faltam(), custo = f.reduce((n, x) => n + x.it.preco, 0);
      pe.innerHTML = `<button type="button" class="btn claro" data-sorte>${icon('shuffle-fill')}Sortear</button>${mudou() ? `<button type="button" class="btn zap" data-salva${custo > S().moedas ? ' disabled' : ''}>${custo ? `Comprar por ${custo}` : 'Usar este'}</button>` : '<span class="palco-ok">Este é você no jogo</span>'}${custo > S().moedas ? `<small>Faltam ${custo - S().moedas} moedas. Jogue ou complete missões para ganhar mais.</small>` : ''}`;
    }
    function desenha() {
      $$('[data-aba]', root).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.aba === aba)));
      if (aba === 'mesa') itens.innerHTML = `<p class="muted">A cor de fundo do jogo inteiro, no modo claro e no escuro.</p><div class="pecas mesas">${Q.MESAS.map((m) => { const t = Q.tem('mesa', m), on = S().settings.mesa === m.id; return `<button type="button" class="peca${on ? ' on' : ''}" data-mesa="${m.id}" aria-pressed="${on}"><span class="amostra" style="background:linear-gradient(115deg,${m.claro} 50%,${m.escuro} 50.3%)"></span><b>${m.nome}</b>${on ? '<small>Em uso</small>' : t ? '<small>Usar</small>' : Q.moeda(m.preco)}</button>`; }).join('')}</div>`;
      else if (aba === 'ajudas') itens.innerHTML = `<p class="muted">Cada ajuda pode ser usada uma vez por partida, no Duelo, no Três vidas e no Treino.</p><ul class="lista-aj">${Q.AJUDAS.map((a) => `<li><span class="aj-ico">${icon(a.ic)}</span><div><b>${a.nome}</b><small>${a.txt}. Você tem ${S().ajudas[a.id]}.</small></div><button type="button" class="btn sm" data-aj="${a.id}"${S().moedas < a.preco ? ' disabled' : ''} aria-label="Comprar ${a.nome} por ${a.preco} moedas">+1 por ${a.preco}</button></li>`).join('')}</ul>`;
      else itens.innerHTML = `<div class="pecas">${Q.PECAS[aba].itens.map((it) => { const t = Q.tem(aba, it), on = prova[aba] === it.id; return `<button type="button" class="peca${on ? ' on' : ''}" data-peca="${it.id}" aria-pressed="${on}">${Q.boneco({ ...prova, [aba]: it.id }, { size: 84 })}<b>${it.nome}</b>${t ? '' : Q.moeda(it.preco)}</button>`; }).join('')}</div>`;
    }
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.aba) { aba = d.aba; desenha(); } else if (d.peca) { prova[aba] = d.peca; Q.play('tap'); desenha(); desenhaPalco(true); const f = $(`[data-peca="${d.peca}"]`, itens); if (f) f.focus({ preventScroll: true }); }
      else if (b.hasAttribute('data-sorte')) { Object.entries(Q.PECAS).forEach(([k, v]) => { prova[k] = Q.pick(v.itens.filter((it) => Q.tem(k, it))).id; }); Q.play('magia'); desenha(); desenhaPalco(true); }
      else if (b.hasAttribute('data-salva')) { const f = faltam(), custo = f.reduce((n, x) => n + x.it.preco, 0); if (custo && !Q.paga(custo)) return; f.forEach(({ k, it }) => S().itens.push(k + ':' + it.id)); S().visual = { ...prova }; Q.save(); Q.play(custo ? 'coin' : 'right'); Q.toast(custo ? 'Comprado! Já está com você.' : 'Visual trocado'); Q.app.renderSide(); Q.app.saldo(); desenha(); desenhaPalco(true); }
      else if (d.mesa) { const m = Q.MESAS.find((x) => x.id === d.mesa); if (!Q.tem('mesa', m)) { if (!Q.paga(m.preco)) { Q.toast(`Faltam ${m.preco - S().moedas} moedas para esta mesa`); return; } S().itens.push('mesa:' + m.id); Q.play('coin'); } S().settings.mesa = m.id; Q.save(); Q.mesa(); desenha(); }
      else if (d.aj) { const a = Q.AJUDAS.find((x) => x.id === d.aj); if (Q.paga(a.preco)) { S().ajudas[a.id]++; Q.save(); Q.play('coin'); desenha(); } }
    });
    desenha(); desenhaPalco();
  };
})();
