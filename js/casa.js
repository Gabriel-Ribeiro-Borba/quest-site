/* Quest — peças que aparecem em várias telas: janela, missões, coluna do lado, escolha do modo, baralho de quests, cenário e o estúdio do avatar. */
(function () {
  'use strict';
  const { D, $, $$, esc, icon, badge, avatar, topicById } = Q;
  const S = () => Q.S;

  Q.vazio = (html, cara = 'pensa') => `<div class="vazio">${Q.orbi(cara, { size: 72 })}<p>${html}</p></div>`;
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
  Q.varalSemana = () => { const n = Q.sequencia(); return `<div class="semana"><p>${icon('fire-fill')}<b>${n} ${n === 1 ? 'dia' : 'dias'}</b> ${n ? 'seguidos' : 'ainda'}</p><ol>${Q.semana().map((d) => `<li class="${d.on ? 'on' : ''}${d.hoje ? ' hoje-d' : ''}"><i aria-hidden="true"></i><span aria-hidden="true">${d.letra}</span><span class="sr-only">${d.nome}: ${d.on ? 'jogou' : 'não jogou'}</span></li>`).join('')}</ol></div>`.replace('1 dia</b> seguidos', '1 dia</b> seguido'); };

  // ---------- Coluna do lado (computador) ----------
  Q.lado = () => `<aside class="lado" aria-label="Hoje no Quest"><section class="cartao">${Q.varalSemana()}</section><section class="cartao"><h2 class="h-section">Missões de hoje</h2>${Q.missoesHtml()}</section></aside>`;
  Q.ligaLado = (root) => { const l = $('.lado', root); if (l) Q.ligaMissoes(l); };

  // ---------- Avisar erro em uma pergunta ----------
  const ERROS = [['resposta_errada', 'A resposta marcada como certa está errada'], ['duas_certas', 'Mais de uma alternativa está certa'], ['desatualizada', 'A informação ficou desatualizada'], ['escrita', 'Erro de escrita ou pergunta confusa'], ['outro', 'Outro problema']];
  Q.avisaErro = function (q) {
    const d = Q.caixa('O que há de errado?', `<p class="muted">${esc(q.q)}</p><div class="menu-lista">${ERROS.map(([k, l]) => `<button type="button" data-erro="${k}">${l}</button>`).join('')}</div>`);
    d.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-erro]'); if (!b) return; const certa = q.opts[q.correct].text; d.close();
      try { await Q.api.perguntas.avisar({ quest: q.tid, chave: Q.chaveDe(q.q, certa), q: q.q, certa, midia: [q.img, q.som].find((x) => x && x.startsWith('assets/perguntas/')), motivo: b.dataset.erro }); Q.toast('Aviso enviado. Obrigado por ajudar.'); } catch (er) { Q.toast(er.message); }
    });
  };

  // ---------- Modos ----------
  const CORES = { duelo: '#3459CF', amigo: '#0A7568', roleta: '#6845A8', relampago: '#A05A00', vidas: '#A83250', turma: '#1D7050', treino: '#4F4A6B', diaria: '#8A4B12' };
  Q.modoTile = (id) => { const m = Q.match.MODOS[id], feito = id === 'diaria' && S().diaria.dia === Q.dia(), rec = S().recordes[id];
    return `<button type="button" class="modo" style="--c:${CORES[id]}" data-modo="${id}"><span class="modo-ico" aria-hidden="true">${icon(Q.match.ICO[id])}</span><span class="modo-txt"><b>${m.nome}</b><small>${feito ? `Feito: ${S().diaria.luzes.filter(Boolean).length} de 7. Toque para comparar.` : m.txt}</small>${rec ? `<small class="rec">Seu recorde: ${rec}</small>` : ''}</span></button>`; };
  const TODOS = ['duelo', 'amigo', 'diaria', 'relampago', 'vidas', 'roleta', 'turma', 'treino'], DIF = [[0, 'Crescente'], [1, 'Fácil'], [2, 'Média'], [3, 'Difícil']];
  // "Como quer jogar?": o assunto em cima e os modos embaixo. Sem assunto, as perguntas vêm misturadas.
  Q.jogar = function (tid) {
    const meus = S().followsTopics.map((id) => topicById[id]).filter(Boolean), t = tid && topicById[tid]; if (t && !meus.includes(t)) meus.unshift(t);
    const d = Q.caixa('Como quer jogar?', `<div class="field"><label for="jg-t">Assunto</label><select id="jg-t"><option value="">Tudo misturado</option><optgroup label="Suas quests">${meus.map((x) => `<option value="t:${x.id}"${x === t ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup><optgroup label="Categorias">${D.CATEGORIES.map((c) => `<option value="c:${c.id}">${esc(c.name)}</option>`).join('')}</optgroup></select></div>${D.TOPICS.some((x) => x.d) ? `<fieldset class="seg dif-seg"><legend class="sr-only">Dificuldade das perguntas</legend>${DIF.map(([v, l]) => `<label><input type="radio" name="jg-d" value="${v}"${v === S().settings.dif ? ' checked' : ''}><span>${l}</span></label>`).join('')}</fieldset>` : ''}<div class="modos">${TODOS.map((m) => Q.modoTile(m)).join('')}</div>`, 'grande');
    $$('[name=jg-d]', d).forEach((x) => { x.onchange = () => { S().settings.dif = +x.value; Q.save(); }; });
    Q.ligaModos(d, () => { const v = $('#jg-t', d).value; return v.startsWith('t:') ? { tid: v.slice(2) } : v ? { cat: v.slice(2) } : {}; }, () => d.close());
  };
  Q.ligaModos = (root, de = () => ({}), antes = () => {}) => root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-modo]'); if (!b) return; const m = b.dataset.modo, { tid, cat } = de();
    if (m === 'diaria' && S().diaria.dia === Q.dia()) { antes(); location.hash = S().diaria.online ? '#/diario' : '#/amigos/d' + Q.dia().replace(/-/g, ''); return; }
    if (m === 'diaria') { antes(); Q.online.jogaDia(); return; }
    if (m === 'amigo') { antes(); if (tid) Q.online.convida(tid); else location.hash = '#/amigos'; return; }
    antes(); Q.match.start(m === 'roleta' ? null : tid || null, { modo: m, cat });
  });

  // ---------- Baralho: a quest da vez em cima da pilha. Jogar começa na hora; Outra dá a próxima carta. ----------
  Q.monte = function (root, quests) {
    let i = 0; const alvo = $('[data-monte]', root);
    const carta = (t) => { const xp = Q.myXp(t.id), l = Q.levelInfo(xp), c = D.CATEGORIES.find((x) => x.id === t.cat); return `<div class="carta-g" style="--c:${Q.catCor(t.cat)}"><small>${esc(c.name)}</small><span class="carta-g-ico">${icon(t.icon + '-fill')}</span><b>${esc(t.name)}</b><span class="carta-g-pe">${xp ? `Nível ${l.level}, ${esc(Q.titleFor(t.id, l.level))}` : t.n ? `${Q.fmt(t.n)} perguntas` : 'Perguntas sem fim'}</span></div>`; };
    const poe = (anda) => {
      const t = quests[i], prox = quests[(i + 1) % quests.length]; Q.traz(t.id).catch(() => { /* tenta de novo ao jogar */ });
      alvo.innerHTML = `<div class="monte-b" style="--c:${Q.catCor(prox.cat)}"></div><div class="monte-b" style="--c:${Q.catCor(t.cat)}"></div>${carta(t)}`; if (anda) $('.carta-g', alvo).classList.add('vira');
      const n = $('[data-quest-nome]', root); if (n) n.textContent = t.full || t.name;
    };
    const outra = () => { const sai = $('.carta-g', alvo); Q.play('carta'); if (Q.calm()) { i = (i + 1) % quests.length; poe(); return; } if (sai.classList.contains('sai')) return; sai.classList.add('sai'); setTimeout(() => { if (!alvo.isConnected) return; i = (i + 1) % quests.length; poe(true); }, 170); };
    $('[data-outra]', root).onclick = outra; alvo.onclick = outra; poe();
    return () => quests[i];
  };

  // ---------- Cenário: a mesa à noite, com o varal de luzes ----------
  Q.hora = () => { const h = new Date().getHours(); return h >= 5 && h < 12 ? 'manha' : h >= 12 && h < 18 ? 'tarde' : 'noite'; };
  const MESA = { manha: ['#1F4F55', '#153A41'], tarde: ['#5A2F4B', '#3C1F38'], noite: ['#33244F', '#211636'] };
  Q.cenario = function (hora = Q.hora()) {
    const [c1, c2] = MESA[hora], n = 13, id = 'c' + hora;
    const fio = Array.from({ length: n }, (_, i) => { const x = 46 + i * 92, k = (x % 400) / 400, y = 10 + 4 * 30 * k * (1 - k); return `<circle cx="${x}" cy="${y + 13}" r="46" fill="url(#${id}-l)"/><path d="M${x} ${y - 1}v6" stroke="${c2}" stroke-width="4"/><circle class="lampada" style="animation-delay:${(i * .7 % 3).toFixed(1)}s" cx="${x}" cy="${y + 12}" r="6.5" fill="#FFE2A0"/>`; }).join('');
    const c = (x, y, g, o) => `<rect x="${x}" y="${y}" width="150" height="206" rx="18" transform="rotate(${g} ${x + 75} ${y + 103})" fill="none" stroke="#FFF" stroke-opacity="${o}" stroke-width="2.5"/>`;
    return `<svg class="cenario" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><defs><radialGradient id="${id}-l"><stop offset="0" stop-color="#FFD98A" stop-opacity=".42"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient><linearGradient id="${id}-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
      <path fill="url(#${id}-f)" d="M0 0H1200V420H0Z"/>${c(-40, 210, -18, .1)}${c(60, 250, 8, .08)}${c(1010, 180, 14, .1)}${c(1110, 240, -9, .07)}${c(520, 290, 22, .05)}
      <path d="M0 10Q200 70 400 10 600 70 800 10 1000 70 1200 10" fill="none" stroke="#120B1E" stroke-width="2.5"/>${fio}</svg>`;
  };

  // ---------- Estúdio: boneco, mesas e ajudas ----------
  const ABAS = [...Object.entries(Q.PECAS).map(([k, v]) => [k, v.nome]), ['mesa', 'Mesa'], ['ajudas', 'Ajudas']];
  Q.estudio = function (root) {
    let aba = 'cor', prova = { ...S().visual };
    root.innerHTML = `<header class="cabeca"><h1 class="titulo">Estúdio</h1></header><div class="estudio"><section class="palco">${Q.cenario()}<div class="palco-b" data-palco></div><div class="palco-pe" data-pe></div></section>
      <section class="cartao"><div class="tabs rola" role="tablist" aria-label="O que mudar">${ABAS.map(([k, l]) => `<button type="button" role="tab" data-aba="${k}">${l}</button>`).join('')}</div><div data-itens></div></section></div>`;
    const itens = $('[data-itens]', root), pe = $('[data-pe]', root), palco = $('[data-palco]', root);
    const faltam = () => Object.entries(prova).map(([k, id]) => ({ k, it: Q.PECAS[k].itens.find((x) => x.id === id) })).filter(({ k, it }) => it && !Q.tem(k, it));
    const mudou = () => Object.keys(prova).some((k) => prova[k] !== S().visual[k]);
    function desenhaPalco(pula) {
      palco.innerHTML = Q.boneco(prova, { size: 220, cara: pula ? 'feliz' : 'normal', cls: pula ? 'pulo' : '' });
      const f = faltam(), custo = f.reduce((n, x) => n + x.it.preco, 0);
      pe.innerHTML = `<button type="button" class="btn claro" data-sorte>${icon('shuffle-fill')}Sortear</button>${mudou() ? `<button type="button" class="btn zap" data-salva${custo > S().moedas ? ' disabled' : ''}>${custo ? `Comprar por ${custo}` : 'Usar este'}</button>` : '<span class="palco-ok">Em uso</span>'}${custo > S().moedas ? `<small>Faltam ${custo - S().moedas} moedas. Jogue ou complete missões para ganhar mais.</small>` : ''}`;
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
