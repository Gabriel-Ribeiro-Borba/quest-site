/* Quest — feed: publicar, enquete, pergunta, resposta, curtir, repostar, denunciar e bloquear. Só fala com Q.api. */
(function () {
  'use strict';
  const { D, $, $$, esc, icon, badge, avatar, ago, fmt, topicById } = Q;
  const S = () => Q.S;
  const MAX = 280;
  const ETI = { jogo: '<span class="eti jogo">Jogo</span>', simulado: '<span class="eti">simulado</span>', pessoa: '' };
  const perfil = (a) => (a.tipo === 'jogo' ? '' : `href="#/perfil/${a.id}"`);
  const boneco = (a, o) => Q.boneco(a.visual, { cls: 'avatar', ...o });
  const txt = (t) => esc(t).replace(/\n/g, '<br>').replace(/(^|\s)#([\p{L}\d]{2,30})/gu, (m, e, tag) => { const n = norm(tag), t2 = D.TOPICS.find((x) => norm(x.name) === n); return t2 ? `${e}<a href="#/t/${t2.id}">#${tag}</a>` : m; });
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[^\p{L}\d]/gu, '');

  // ---------- Um post ----------
  function anexo(p) {
    const a = p.anexo; if (!a) return '';
    const t = a.quest && topicById[a.quest];
    if (a.tipo === 'resultado' && t) {
      const cab = a.res === 'win' ? 'Vitória' : a.res === 'lose' ? 'Derrota' : 'Empate';
      return `<a class="ax ax-res ${a.res}" href="#/t/${t.id}">${badge(t, 44)}<span><b>${cab} em ${esc(t.name)}</b><small>contra ${esc(a.rival)}</small></span><span class="ax-placar"><b>${a.meus}</b><i>a</i><b>${a.deles}</b></span></a>`;
    }
    if (a.tipo === 'recorde') return `<div class="ax ax-res win"><span class="ax-ico">${icon(a.ic || 'trophy-fill')}</span><span><b>${esc(a.titulo)}</b><small>${esc(a.sub || '')}</small></span>${a.luzes ? `<span class="luzes-mini" aria-hidden="true">${a.luzes.map((x) => `<i class="${x ? 'ok' : 'nao'}"></i>`).join('')}</span>` : ''}</div>`;
    if (a.tipo === 'quest' && t) return `<div class="ax ax-quest">${badge(t, 44)}<span><b>${esc(t.name)}</b><small>${esc(D.CATEGORIES.find((c) => c.id === t.cat).name)}</small></span><button type="button" class="btn zap sm" data-jogar="${t.id}">Jogar</button></div>`;
    if (a.tipo === 'enquete') {
      const total = a.opcoes.reduce((n, o) => n + o.votos, 0), votou = a.meuVoto !== null;
      return `<div class="ax-ops" role="group" aria-label="Enquete">${a.opcoes.map((o, i) => { const pc = total ? Math.round(o.votos / total * 100) : 0;
        return votou ? `<div class="op voto${a.meuVoto === i ? ' meu' : ''}"><i style="width:${pc}%"></i><span>${esc(o.texto)}${a.meuVoto === i ? icon('check-circle-fill') : ''}</span><b>${pc}%</b></div>` : `<button type="button" class="op" data-voto="${i}"><span>${esc(o.texto)}</span></button>`; }).join('')}
        <small class="ax-nota">${votou ? `${fmt(total)} ${total === 1 ? 'voto' : 'votos'}${Q.api.local ? ', só deste aparelho por enquanto' : ''}` : 'Toque para votar e ver o resultado'}</small></div>`;
    }
    if (a.tipo === 'pergunta') {
      const viu = a.certa !== null && a.certa !== undefined, meu = p.meu && a.minha === null;
      return `<div class="ax-perg">${t ? `<a class="ax-cat" href="#/t/${t.id}" style="--c:${Q.catCor(t.cat)}">${icon(t.icon + '-fill')}${esc(t.name)}</a>` : ''}${a.img ? `<img src="${esc(a.img)}" alt="">` : ''}<h3>${esc(a.q)}</h3><div class="ax-ops duas">${a.opcoes.map((o, i) => viu
        ? `<div class="op ${i === a.certa ? 'certa' : i === a.minha ? 'errada' : 'fora'}"><span>${esc(o)}</span>${i === a.certa ? icon('check') : i === a.minha ? icon('x') : ''}</div>` : `<button type="button" class="op" data-voto="${i}"><span>${esc(o)}</span></button>`).join('')}</div>
        <small class="ax-nota">${meu ? 'Sua pergunta: só você vê a resposta marcada' : viu ? (a.minha === a.certa ? 'Você acertou!' : 'Não foi dessa vez') : 'Acertar rende 5 moedas'}</small></div>`;
    }
    return '';
  }
  const resposta = (r) => `<li class="resp" data-r="${r.id}"><a ${perfil(r.autor)}>${boneco(r.autor, { size: 40 })}</a><div class="resp-balao"><p class="post-cab"><b>${esc(r.autor.nome)}</b>${ETI[r.autor.tipo]}<time>${ago(r.ts)}</time></p><p>${txt(r.texto)}</p></div>${r.meu ? `<button type="button" class="icon-btn" data-apaga-r="${r.id}" aria-label="Apagar resposta">${icon('trash-fill')}</button>` : ''}</li>`;
  function post(p, { aberto = false } = {}) {
    const a = p.autor, nr = p.totalRespostas;
    return `<article class="post" data-post="${p.id}"${aberto ? ' data-aberto' : ''}>${p.repostei ? `<p class="post-rep">${icon('repeat')}Você repostou</p>` : ''}
      <a class="post-foto" ${perfil(a)} aria-label="${esc(a.nome)}">${boneco(a, { size: 58 })}</a>
      <div class="post-corpo"><header class="post-cab"><b>${a.tipo === 'jogo' ? esc(a.nome) : `<a ${perfil(a)}>${esc(a.nome)}</a>`}</b>${ETI[a.tipo]}<a class="quando" href="#/feed/${p.id}"><time>${ago(p.ts)}</time></a>
        <button type="button" class="icon-btn mais" data-menu aria-label="Mais opções" aria-haspopup="true">${icon('dots-three-fill')}</button></header>
        ${p.texto ? `<p class="post-txt">${txt(p.texto)}</p>` : ''}${anexo(p)}
        <div class="post-acoes"><button type="button" data-responder aria-label="Responder${nr ? `, ${nr}` : ''}">${icon('chat-circle')}<span>${nr || ''}</span></button>
          <button type="button" class="rep" data-repostar aria-pressed="${!!p.repostei}" aria-label="Repostar">${icon('repeat')}<span>${p.reposts || ''}</span></button>
          <button type="button" class="cur" data-curtir aria-pressed="${p.curti}" aria-label="Curtir">${icon(p.curti ? 'heart-fill' : 'heart')}<span>${p.curtidas || ''}</span></button>
          <button type="button" data-mandar aria-label="Compartilhar">${icon('share-network')}</button></div>
        ${aberto ? `<form class="resp-form"><label class="sr-only" for="rsp">Sua resposta</label>${avatar('me', { size: 40 })}<input id="rsp" maxlength="${MAX}" autocomplete="off" placeholder="Escreva uma resposta"><button class="btn sm" type="submit">Responder</button></form>` : ''}
        ${nr ? `<ul class="resps">${(aberto ? p.respostas : p.respostas.slice(-2)).map(resposta).join('')}</ul>${!aberto && nr > 2 ? `<a class="ver-mais" href="#/feed/${p.id}">Ver as ${nr} respostas</a>` : ''}` : ''}</div></article>`;
  }

  // ---------- Ações de uma lista de posts ----------
  const texto = (p) => `${p.texto}${p.anexo && p.anexo.q ? `\n${p.anexo.q}` : ''}\n${location.origin}${location.pathname}`;
  async function compartilha(t) { try { if (navigator.share) await navigator.share({ title: 'Quest', text: t }); else { await navigator.clipboard.writeText(t); Q.toast('Copiado. É só colar onde quiser.'); } } catch { /* a pessoa desistiu */ } }
  function festejo(novas) { novas.forEach((m) => Q.toast(`Missão completa: ${m.txt}`)); }
  function liga(lista, { aberto = false, some } = {}) {
    const redesenha = (p) => { const el = $(`[data-post="${p.id}"]`, lista); if (el) el.outerHTML = post(p, { aberto }); };
    lista.addEventListener('click', async (e) => {
      const el = e.target.closest('[data-post]'); if (!el) return; const id = el.dataset.post, b = e.target.closest('button');
      if (!b) return;
      const on = b.getAttribute('aria-pressed') !== 'true', f = Q.api.feed;
      try {
        if (b.dataset.jogar) { Q.match.start(b.dataset.jogar); return; }
        if (b.hasAttribute('data-curtir')) { const p = await f.curtir(id, on); redesenha(p); if (on) { Q.play('tap'); const c = $(`[data-post="${id}"] .cur`, lista); if (c) c.classList.add('bate'); } $(`[data-post="${id}"] .cur`, lista).focus({ preventScroll: true }); return; }
        if (b.hasAttribute('data-repostar')) { redesenha(await f.repostar(id, on)); Q.toast(on ? 'Repostado no seu perfil' : 'Repost desfeito'); return; }
        if (b.dataset.voto !== undefined) {
          const p = await f.votar(id, +b.dataset.voto), a = p.anexo;
          if (a.tipo === 'pergunta') { const ok = a.minha === a.certa; Q.play(ok ? 'right' : 'wrong'); if (ok) { Q.ganha(5); Q.save(); } festejo(Q.conta_missao('feed')); Q.save(); } else Q.play('tap');
          redesenha(p); return;
        }
        if (b.hasAttribute('data-responder')) { if (aberto) $('#rsp', lista).focus(); else location.hash = '#/feed/' + id; return; }
        if (b.hasAttribute('data-mandar')) { compartilha(texto(await f.ver(id))); return; }
        if (b.dataset.apagaR) { await f.apagarResposta(b.dataset.apagaR); redesenha(await f.ver(id)); return; }
        if (b.hasAttribute('data-menu')) menu(await f.ver(id), () => { el.remove(); if (some) some(); });
      } catch (er) { Q.toast(er.message); }
    });
    lista.addEventListener('submit', async (e) => {
      const fm = e.target.closest('.resp-form'); if (!fm) return; e.preventDefault(); const id = fm.closest('[data-post]').dataset.post;
      try { redesenha(await Q.api.feed.responder(id, $('input', fm).value)); $('#rsp', lista).focus(); } catch (er) { Q.toast(er.message); }
    });
  }
  // Menu do post: o que dá para fazer muda conforme o autor.
  const MOTIVOS = [['ofensa', 'Ofensa ou discurso de ódio'], ['assedio', 'Assédio ou ameaça'], ['spam', 'Propaganda ou golpe'], ['improprio', 'Conteúdo impróprio'], ['outro', 'Outro motivo']];
  function menu(p, some) {
    const a = p.autor, d = Q.caixa(a.nome, `<div class="menu-lista">${p.meu ? `<button type="button" data-m="apagar" class="perigo">${icon('trash-fill')}Apagar post</button>` : ''}
      ${a.tipo === 'simulado' || a.tipo === 'pessoa' && !p.meu ? `<button type="button" data-m="seguir">${icon('user-fill')}${Q.isFollowing(a.id) ? 'Deixar de seguir' : 'Seguir'}</button><button type="button" data-m="denunciar">${icon('flag-fill')}Denunciar</button><button type="button" data-m="bloquear" class="perigo">${icon('prohibit-fill')}Bloquear</button>` : ''}
      ${a.tipo === 'jogo' ? `<button type="button" data-m="ocultar">${icon('x-circle')}Não quero ver este post</button>` : ''}<button type="button" data-m="mandar">${icon('share-network')}Compartilhar</button></div>`);
    d.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-m],[data-mot]'); if (!b) return; const m = b.dataset.m;
      if (m === 'denunciar') { $('.menu-lista', d).innerHTML = `<p class="muted">O que há de errado com este post?</p>${MOTIVOS.map(([k, l]) => `<button type="button" data-mot="${k}">${l}</button>`).join('')}`; return; }
      d.close();
      if (b.dataset.mot) { await Q.api.feed.denunciar(p.id, b.dataset.mot); some(); Q.toast(Q.api.local ? 'Post escondido. As denúncias chegam à equipe quando o jogo tiver servidor.' : 'Denúncia enviada. Obrigado por avisar.'); }
      if (m === 'apagar') { await Q.api.feed.apagar(p.id); some(); Q.toast('Post apagado'); }
      if (m === 'ocultar') { S().ocultos.push(p.id); Q.save(); some(); }
      if (m === 'mandar') compartilha(texto(p));
      if (m === 'seguir') { Q.toggleFollow(a.id); Q.toast(Q.isFollowing(a.id) ? `Você segue ${a.nome}` : `Você deixou de seguir ${a.nome}`); }
      if (m === 'bloquear') { await Q.api.pessoas.bloquear(a.id); Q.toast(`${a.nome} foi bloqueado. Dá para desfazer em Ajustes.`); Q.app.route(); }
    });
  }

  // ---------- Escrever ----------
  function escrever({ anexo: ax = null, texto: t0 = '', onde, feito }) {
    const jaTem = ax; let modo = null;
    onde.innerHTML = `<form class="escreve"><span class="escreve-foto">${avatar('me', { size: 56 })}</span><div>
      <label class="sr-only" for="esc-t">O que você quer contar?</label><textarea id="esc-t" rows="2" maxlength="${MAX}" placeholder="Conte uma vitória ou faça uma pergunta">${esc(t0)}</textarea>
      <div data-ax></div><p class="err" role="alert" hidden></p>
      <div class="escreve-pe">${jaTem ? '' : `<button type="button" class="chip" data-add="pergunta" aria-pressed="false">${icon('question-fill')}Pergunta</button><button type="button" class="chip" data-add="enquete" aria-pressed="false">${icon('chart-bar-horizontal-fill')}Enquete</button>${S().history.length ? `<button type="button" class="chip" data-add="resultado" aria-pressed="false">${icon('trophy-fill')}Partida</button>` : ''}`}
        <span class="conta-l" aria-hidden="true">${MAX}</span><button class="btn" type="submit">Publicar</button></div></div></form>`;
    const f = $('form', onde), ta = $('textarea', f), box = $('[data-ax]', f), err = $('.err', f), cl = $('.conta-l', f);
    const mede = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; const n = MAX - ta.value.length; cl.textContent = n; cl.classList.toggle('fim', n < 30); }; ta.addEventListener('input', mede);
    const ops = (n, rot) => Array.from({ length: n }, (_, i) => `<input maxlength="50" aria-label="${rot(i)}" placeholder="${rot(i)}">`).join('');
    const FORM = {
      enquete: () => `<div class="ax-form">${ops(4, (i) => `Opção ${i + 1}${i > 1 ? ' (se quiser)' : ''}`)}</div>`,
      pergunta: () => `<div class="ax-form"><input maxlength="140" data-q aria-label="Pergunta" placeholder="Sua pergunta">${ops(4, (i) => (i ? `Resposta errada ${i}` : 'Resposta certa'))}<small class="muted">As respostas são embaralhadas ao publicar.</small></div>`,
      resultado: () => `<div class="ax-form"><label class="muted" for="esc-h">Qual partida?</label><select id="esc-h">${S().history.filter((h) => h.id).slice(0, 10).map((h) => `<option value="${h.id}">${esc(topicById[h.topic].name)}: ${h.my} a ${h.their}, ${ago(h.ts)}</option>`).join('')}</select></div>`
    };
    if (jaTem) box.innerHTML = anexo({ anexo: ax, meu: true });
    f.addEventListener('click', (e) => { const b = e.target.closest('[data-add]'); if (!b) return; modo = modo === b.dataset.add ? null : b.dataset.add; $$('[data-add]', f).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.add === modo))); box.innerHTML = modo ? FORM[modo]() : ''; const i = $('input,select', box); if (i) i.focus(); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); err.hidden = true; let a = jaTem;
      try {
        const v = $$('.ax-form input:not([data-q])', f).map((i) => i.value.trim());
        if (modo === 'enquete') { const o = v.filter(Boolean); if (o.length < 2) throw new Error('A enquete precisa de pelo menos duas opções.'); if (!ta.value.trim()) throw new Error('Escreva a pergunta da enquete no texto do post.'); a = { tipo: 'enquete', opcoes: o }; }
        if (modo === 'pergunta') { const q = $('[data-q]', f).value.trim(); if (!q || v.some((x) => !x)) throw new Error('Preencha a pergunta e as quatro respostas.'); if (new Set(v.map((x) => x.toLowerCase())).size < 4) throw new Error('As quatro respostas precisam ser diferentes.'); const o = Q.shuffle(v); a = { tipo: 'pergunta', q, opcoes: o, certa: o.indexOf(v[0]) }; }
        if (modo === 'resultado') a = { tipo: 'resultado', partida: $('select', f).value };
        const p = await Q.api.feed.publicar({ texto: ta.value, anexo: a }); festejo(Q.conta_missao('publica')); Q.save(); Q.play('coin');
        if (p.anexo && p.anexo.tipo === 'resultado' && Q.api.rivalResponde) setTimeout(() => { if (Q.S && Q.api.rivalResponde(p.id)) { Q.app.refreshBadges(); const el = $(`[data-post="${p.id}"]`); if (el) Q.api.feed.ver(p.id).then((n) => { el.outerHTML = post(n, { aberto: el.hasAttribute('data-aberto') }); }); } }, 5000);
        feito(p);
      } catch (er) { err.textContent = er.message; err.hidden = false; }
    });
    mede(); return ta;
  }
  // Janela de publicar, usada no resultado das partidas.
  function janela(anexoPronto, t) { const d = Q.caixa('Publicar no feed', '<div data-onde></div>'); const ta = escrever({ onde: $('[data-onde]', d), anexo: anexoPronto, texto: t, feito: (p) => { d.close(); Q.toast('Publicado no feed', { label: 'Ver', run: () => { if (Q.match.active) Q.match.close('#/feed/' + p.id); else location.hash = '#/feed/' + p.id; } }); } }); ta.focus(); }

  // ---------- Telas ----------
  const CHAVE = { aba: 'tudo' };
  function tela(root, params, id) {
    // de 13 a 15 anos a conta online não usa a parte social (ECA Digital)
    if (Q.api.social === false) { root.innerHTML = `<header class="cabeca"><h1 class="titulo">Feed</h1></header>${Q.vazio('O feed abre quando você fizer 16 anos. Até lá, todos os modos de jogo, as missões e o ranking são seus.', 'pisca')}`; return; }
    if (id) return umPost(root, id);
    root.innerHTML = `<div class="com-lado"><div class="feed"><header class="cabeca"><h1 class="titulo">Feed</h1></header><section class="cartao" data-escreve></section>
      <div class="tabs" role="tablist" aria-label="Quais posts">${[['tudo', 'Tudo'], ['seguindo', 'Seguindo'], ['meus', 'Meus']].map(([k, l]) => `<button type="button" role="tab" data-aba="${k}" aria-selected="${k === CHAVE.aba}">${l}</button>`).join('')}</div>
      <div data-lista aria-live="polite"></div><button type="button" class="btn ghost block" data-mais hidden>Mostrar mais</button></div>${Q.lado()}</div>`;
    const lista = $('[data-lista]', root), mais = $('[data-mais]', root); let cursor = 0;
    const VAZIO = { seguindo: 'Siga alguns rivais e o que eles publicarem sobre as partidas aparece aqui.', meus: 'Você ainda não publicou. Que tal começar contando uma vitória?' };
    async function carrega(limpa) {
      if (limpa) { cursor = 0; lista.innerHTML = ''; } const { posts, proximo } = await Q.api.feed.listar({ aba: CHAVE.aba, cursor });
      lista.insertAdjacentHTML('beforeend', posts.map((p) => post(p)).join('') || (limpa ? Q.vazio(VAZIO[CHAVE.aba] || 'Nada por aqui ainda.') : '')); cursor = proximo; mais.hidden = proximo === null;
    }
    const abre = () => escrever({ onde: $('[data-escreve]', root), feito: () => { abre(); if (CHAVE.aba === 'seguindo') CHAVE.aba = 'tudo'; marca(); carrega(true); } });
    const marca = () => $$('[data-aba]', root).forEach((x) => x.setAttribute('aria-selected', String(x.dataset.aba === CHAVE.aba)));
    $$('[data-aba]', root).forEach((b) => b.addEventListener('click', () => { CHAVE.aba = b.dataset.aba; marca(); carrega(true); }));
    mais.addEventListener('click', () => carrega()); liga(lista); Q.ligaLado(root); abre(); carrega(true);
  }
  async function umPost(root, id) {
    root.innerHTML = `<div class="com-lado"><div class="feed"><header class="cabeca com-volta"><a class="icon-btn" href="#/feed" aria-label="Voltar ao feed">${icon('arrow-left')}</a><h1 class="titulo">Post</h1></header><div data-lista></div></div>${Q.lado()}</div>`;
    const l = $('[data-lista]', root); Q.ligaLado(root);
    try { l.innerHTML = post(await Q.api.feed.ver(id), { aberto: true }); liga(l, { aberto: true, some: () => { location.hash = '#/feed'; } }); } catch (e) { l.innerHTML = Q.vazio(esc(e.message), 'triste'); }
  }
  async function dePessoa(onde, id) { const { posts } = await Q.api.feed.listar({ autor: id }); onde.innerHTML = posts.map((p) => post(p)).join('') || Q.vazio(id === 'me' ? 'Seus posts e reposts ficam aqui. <a href="#/feed">Ir para o feed</a>' : 'Nenhum post ainda. Joguem uma partida e isso muda.'); liga(onde); }
  Q.feed = { tela, janela, dePessoa, post, liga, compartilha };
})();
