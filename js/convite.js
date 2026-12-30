/* Quest — partidas por link, sem servidor e sem conta. O link leva a quest, quais foram as perguntas, o nome, o avatar e as
   respostas de quem mandou. Quem abre joga as mesmas perguntas contra essas respostas e devolve um link com as suas.
   Os pontos nunca vêm prontos no link: saem sempre das respostas e dos tempos.
   Formato: #/j/<id>.<quest>.<perguntas>.<respostas>.<nome>.<avatar>. No Desafio do dia o id é d + a data, e as perguntas são as do dia. */
(function () {
  'use strict';
  const { D, $, $$, esc, icon, avatar, rng, topicById } = Q;
  const S = () => Q.S, DUR = 10000, N = 7;

  // ---------- Link ----------
  const hex = (s) => [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const deHex = (h) => new TextDecoder().decode(new Uint8Array((h.match(/../g) || []).map((x) => parseInt(x, 16))));
  const poeResp = (l) => l.map((r) => (r.k === null ? 'x' : r.k) + Math.min(100, Math.round(r.ms / 100)).toString(36).padStart(2, '0')).join('');
  const leResp = (t) => t.match(/.../g).map((x) => ({ k: x[0] === 'x' ? null : +x[0], ms: parseInt(x.slice(1), 36) * 100 }));
  const PECAS = ['cor', 'oculos', 'chapeu', 'extra']; // links antigos têm outras peças nessas posições; o que não existe mais fica de fora
  function link(c) {
    const v = Q.visual('me');
    return `${location.origin}${location.pathname}#/j/${[c.id, c.tid || '', (c.hs || []).join('-'), poeResp(c.meu.resp), hex(S().me.name.slice(0, 20)), PECAS.map((k) => v[k]).join('-')].join('.')}`;
  }
  function le(txt) {
    const p = String(txt || '').split('.'); if (p.length !== 6) return null;
    const [id, tid, hs, resp, nome, vis] = p, diaria = /^d(\d{4})(\d\d)(\d\d)$/.exec(id);
    if (!/^[a-z0-9]{4,16}$/.test(id) || !/^([0-3x][0-9a-z]{2}){7}$/.test(resp) || !/^([0-9a-f]{2}){1,80}$/.test(nome) || !/^[a-z0-9-]{4,80}$/.test(vis)) return null;
    if (!diaria && (!topicById[tid] || !(Q.GERADAS.includes(tid) || /^[a-z0-9]{1,8}(-[a-z0-9]{1,8}){6}$/.test(hs)))) return null;
    const v = vis.split('-'), visual = Q.visualDe(Object.fromEntries(PECAS.map((k, i) => [k, v[i]])));
    let quem; try { quem = deHex(nome).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20); } catch { return null; }
    return { id, tid: diaria ? null : tid, dia: diaria ? diaria.slice(1).join('-') : null, hs: hs ? hs.split('-') : [], resp: leResp(resp), nome: quem || 'Amigo', visual };
  }
  const soma = (resp) => resp.reduce((n, r, i) => n + (r.k === 0 ? Q.pontos(r.ms, DUR, i === N - 1 ? 2 : 1) : 0), 0);
  const certas = (resp) => resp.filter((r) => r.k === 0).length;

  // As mesmas perguntas para os dois. Se uma foi reescrita depois do convite, entra outra da quest no lugar.
  async function perguntas(c) {
    if (c.dia) return Q.doDia(c.dia);
    if (Q.GERADAS.includes(c.tid)) return Q.buildQuestions(c.tid, N, { r: rng('convite:' + c.id) });
    await Q.traz(c.tid);
    if (!c.hs || !c.hs.length) { const l = Q.buildQuestions(c.tid, N); c.hs = l.map((q) => Q.chaveDe(q.q, q.opts[q.correct].text)); return l; }
    const mapa = new Map(D.Q[c.tid].map((row) => [Q.chaveDe(row[0], row[1]), row])), r = rng('troca:' + c.id);
    return c.hs.map((h) => Q.monta(c.tid, mapa.get(h) || Q.pick(D.Q[c.tid], r)));
  }

  // ---------- O que fica guardado: { id, tid, dia, hs, ts, meu: { resp }, outros: { idAmigo: { resp, ts } } } ----------
  const guarda = (c) => {
    const s = S(); s.convites[c.id] = s.convites[c.id] || { id: c.id, tid: c.tid, dia: c.dia || null, hs: c.hs || [], ts: Date.now(), meu: null, outros: {} };
    const l = Object.values(s.convites).sort((a, b) => b.ts - a.ts); if (l.length > 40) l.slice(40).forEach((x) => delete s.convites[x.id]);
    return s.convites[c.id];
  };
  function chegou(c) { // registra a resposta que veio no link; devolve o id do amigo, ou null se o link é o da própria pessoa
    const g = guarda(c); if (g.meu && poeResp(g.meu.resp) === poeResp(c.resp) && c.nome === S().me.name.slice(0, 20)) return null;
    const id = 'amigo-' + Q.hash(c.nome.toLowerCase()).toString(36); S().amigos[id] = { nome: c.nome, visual: c.visual }; Q.registraAmigo(id, S().amigos[id]);
    const novo = !g.outros[id]; g.outros[id] = { resp: c.resp, ts: Date.now() }; if (novo) g.ts = Date.now(); Q.save(); return id;
  }
  function joguei(c, log) { const g = guarda(c); g.hs = c.hs || g.hs; g.ts = Date.now(); g.meu = { resp: log.map((x) => ({ k: x.mine === null ? null : x.q.opts[x.mine].k, ms: Math.round(x.ms / 100) * 100 })) }; Q.save(); return g; }
  const nomeDe = (g) => (g.dia ? `Desafio do dia ${g.dia.split('-').reverse().slice(0, 2).join('/')}` : topicById[g.tid].name);

  const luzes = (resp) => `<span class="luzes-mini" aria-hidden="true">${resp.map((r) => `<i class="${r.k === 0 ? 'ok' : 'nao'}"></i>`).join('')}</span>`;
  function placar(g) {
    const l = Object.entries(g.outros).map(([id, o]) => ({ id, resp: o.resp })); if (g.meu) l.push({ id: 'me', resp: g.meu.resp });
    l.forEach((x) => { x.pts = soma(x.resp); }); l.sort((a, b) => b.pts - a.pts);
    return `<ol class="rank-list">${l.map((x) => `<li class="${x.id === 'me' ? 'me' : ''}"><div class="linha-r"><span class="pos">${l.findIndex((y) => y.pts === x.pts) + 1}</span>${avatar(x.id, { size: 44 })}<span class="who"><b>${esc(x.id === 'me' ? 'Você' : Q.person(x.id).name)}</b><small>${certas(x.resp)} de 7 certas</small></span>${luzes(x.resp)}<span class="pts">${x.pts}</span></div></li>`).join('')}</ol>`;
  }
  // Manda o link com as próprias respostas: serve de convite e de resposta.
  async function manda(g) {
    if (!(await pedeNome())) return;
    const pts = soma(g.meu.resp), c = certas(g.meu.resp), outros = Object.entries(g.outros), nome = nomeDe(g);
    const t = outros.length === 1 ? `Joguei seu desafio de ${nome} no Quest e fiz ${pts} pontos, contra ${soma(outros[0][1].resp)} seus. Abra para ver a comparação:` : `Fiz ${pts} pontos em ${nome} no Quest, com ${c} de 7 certas. Você joga as mesmas perguntas. Consegue passar?`;
    return Q.feed.compartilha(`${t}\n${link(g)}`);
  }

  // ---------- Telas ----------
  const novoId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join('').replace(/^d/, 'e');
  // O amigo precisa reconhecer quem convidou: sem nome escolhido, pergunta antes de criar o link. Devolve false se a pessoa desistir.
  function pedeNome() {
    if (!Q.isGuest() || S().me.name !== 'Visitante') return Promise.resolve(true);
    return new Promise((ok) => {
      const d = Q.caixa('Como seu amigo conhece você?', '<form class="pede-nome"><div class="field"><label for="pn-n">Seu nome ou apelido</label><input id="pn-n" minlength="2" maxlength="20" autocomplete="nickname" required><small class="hint">Aparece no convite, para a pessoa saber que é você.</small></div><button class="btn zap block" type="submit">Continuar</button></form>');
      let feito = false; $('#pn-n', d).focus();
      $('form', d).onsubmit = (e) => { e.preventDefault(); const n = $('#pn-n', d).value.replace(/[<>]/g, '').trim(); if (n.length < 2) { $('#pn-n', d).focus(); return; } S().me.name = n; Q.save(); Q.app.renderSide(); feito = true; d.close(); ok(true); };
      d.addEventListener('close', () => { if (!feito) ok(false); });
    });
  }
  async function comeca(tid) { if (!(await pedeNome())) return; Q.match.start(tid, { modo: 'amigo', convite: { id: novoId(), tid } }); }

  // Chegada pelo link.
  function chegada(root, txt) {
    const c = le(txt);
    if (!c) { root.innerHTML = `<header class="cabeca"><h1 class="titulo">Este link não abriu</h1></header>${Q.vazio('Ele pode ter sido cortado na hora de copiar. Peça para a pessoa mandar de novo, ou comece você uma partida. <br><a href="#/amigos">Jogar com um amigo</a>', 'triste')}`; return; }
    const amigo = chegou(c), g = S().convites[c.id], hoje = c.dia === Q.dia();
    if (c.dia && hoje && S().diaria.dia === c.dia && !g.meu && S().diaria.resp) { g.meu = { resp: S().diaria.resp }; Q.save(); }
    if (g.meu || !amigo) { history.replaceState(history.state, '', '#/amigos/' + c.id); if (amigo) Q.toast(`${c.nome} jogou: ${soma(c.resp)} pontos`); return detalhe(root, c.id); }
    const t = c.tid && topicById[c.tid], semNome = Q.isGuest() && S().me.name === 'Visitante';
    root.innerHTML = `<section class="convite" style="--c:${t ? Q.catCor(t.cat) : '#3B2A63'}">${Q.cenario()}<div class="convite-carta">${avatar(amigo, { size: 104, cara: 'feliz' })}
        <h1 class="titulo">${esc(c.nome)} te desafiou</h1><p><b>${esc(nomeDe(c))}</b><br>São 7 perguntas, as mesmas que ${esc(c.nome)} respondeu, com 10 segundos cada.</p>
        <form>${semNome ? '<label class="sr-only" for="cv-n">Seu nome</label><input id="cv-n" maxlength="20" autocomplete="nickname" placeholder="Seu nome (se quiser)">' : ''}<button class="btn zap xl block" type="submit">${icon('play-fill')}Jogar agora</button></form>
        ${semNome ? '<small>Não precisa de conta.</small>' : ''}</div></section>`;
    $('form', root).onsubmit = (e) => {
      e.preventDefault(); const n = $('#cv-n', root); if (n && n.value.trim().length > 1) { S().me.name = n.value.trim().replace(/[<>]/g, ''); Q.save(); Q.app.renderSide(); }
      if (c.dia && hoje && S().diaria.dia !== c.dia) Q.match.start(null, { modo: 'diaria' }); else Q.match.start(c.tid, { modo: 'amigo', convite: { id: c.id, tid: c.tid, dia: c.dia, hs: c.hs }, opponent: amigo, resp: c.resp });
    };
  }
  function detalhe(root, id) {
    const g = S().convites[id]; if (!g) return Q.screens.notFound(root); const n = Object.keys(g.outros).length;
    root.innerHTML = `<header class="cabeca com-volta"><a class="icon-btn" href="#/amigos" aria-label="Voltar">${icon('arrow-left')}</a><h1 class="titulo">${esc(nomeDe(g))}</h1></header>
      <section class="cartao estreito">${placar(g)}${n ? '' : '<p class="muted nota">Ninguém respondeu ainda. Quando a pessoa devolver o link dela, abra-o aqui e o placar se completa.</p>'}
      <div class="acts">${g.meu ? `<button type="button" class="btn zap" data-manda>${icon('share-network-fill')}${n ? 'Mandar minha resposta' : 'Mandar o link'}</button>` : ''}${g.tid ? '<button type="button" class="btn ghost" data-nova>Nova partida na mesma quest</button>' : ''}</div></section>`;
    const m = $('[data-manda]', root), nv = $('[data-nova]', root); if (m) m.onclick = () => manda(g); if (nv) nv.onclick = () => comeca(g.tid);
  }
  const lista = () => Object.values(S().convites).filter((g) => (g.meu || Object.keys(g.outros).length) && (!g.dia || Object.keys(g.outros).length)).sort((a, b) => b.ts - a.ts);
  const resumo = (g) => { const o = Object.entries(g.outros); return o.length ? o.map(([id, x]) => `${esc(Q.person(id).name)} ${soma(x.resp)}`).join(', ') : 'Esperando resposta'; };
  function item(g) { const t = g.tid && topicById[g.tid]; return `<li><a class="partida" href="#/amigos/${g.id}">${t ? Q.badge(t) : `<span class="topic-badge" style="--c:#6A4A00">${icon('calendar-check-fill')}</span>`}<span class="partida-nome"><b>${esc(nomeDe(g))}</b><small>${resumo(g)}</small><small>${Q.ago(g.ts)}</small></span>${g.meu ? `<b class="num">${soma(g.meu.resp)}</b>` : '<span class="btn zap sm">Jogar</span>'}</a></li>`; }
  function tela(root, id) {
    if (id) return detalhe(root, id);
    const l = lista(), meus = S().followsTopics.map((x) => topicById[x]).filter(Boolean);
    root.innerHTML = `<div class="com-lado"><div><header class="cabeca"><h1 class="titulo">Jogar com um amigo</h1></header>
      <section class="cartao chama"><ol class="passos"><li><b>Escolha a quest</b><span>São 7 perguntas, com 10 segundos cada.</span></li><li><b>Mande o link pelo WhatsApp</b><span>Seu amigo abre e já joga, sem criar conta.</span></li><li><b>Joguem ao vivo ou cada um na sua hora</b><span>No grupo, você joga primeiro e todos respondem às mesmas perguntas.</span></li></ol>
        <form class="chama-form"><div class="field"><label for="am-t">Quest</label><select id="am-t"><optgroup label="Suas quests">${meus.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</optgroup>${D.CATEGORIES.map((c) => `<optgroup label="${esc(c.name)}">${D.TOPICS.filter((t) => t.cat === c.id).map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</optgroup>`).join('')}</select></div><button class="btn zap xl" type="submit">${icon('lightning-fill')}Convidar um amigo</button><button class="btn ghost" type="button" data-grupo>${icon('users-three-fill')}Desafiar um grupo</button></form>
        <p class="muted nota">Quem abre o link vê seu nome no jogo, seu avatar e seus pontos, e nada mais.</p></section>
      <section class="section" data-online hidden></section>${l.length ? `<section class="section"><h2 class="h-section">Desafios em grupo</h2><div class="cartao"><ul class="partidas">${l.map(item).join('')}</ul></div></section>` : ''}</div>${Q.lado()}</div>`;
    $('form', root).onsubmit = (e) => { e.preventDefault(); Q.online.convida($('#am-t', root).value, $('[type=submit]', root)); }; $('[data-grupo]', root).onclick = () => comeca($('#am-t', root).value); Q.ligaLado(root);
    Q.online.lista($('[data-online]', root)).catch(() => { /* sem servidor, ficam só os desafios guardados aqui */ });
  }
  Q.convite = { le, link, perguntas, joguei, chegada, tela, placar, manda, comeca, pedeNome, soma, certas, lista, item, guarda, novoId };
})();
