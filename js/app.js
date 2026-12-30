/* Quest — casca do app: menu lateral, rotas e inicialização. */
(function () {
  'use strict';
  const { $, $$, esc, icon, avatar } = Q;
  const app = {};
  let root, main;

  // rota, ícone, nome, contador, se o visitante pode abrir e se fica no grupo de baixo
  const NAV = [
    ['#/inicio', 'house-fill', 'Início', '', 1], ['#/topicos', 'cards-fill', 'Quests', '', 1], ['#/liga', 'trophy-fill', 'Liga', '', 1], ['#/amigos', 'users-fill', 'Com amigos', '', 1], ['#/perfil/me', 'user-fill', 'Perfil', '', 1],
    ['#/estudio', 'palette-fill', 'Estúdio', '', 1, 1], ['#/mensagens', 'chat-circle-fill', 'Mensagens', 'chats', 0, 1], ['#/notificacoes', 'bell-fill', 'Avisos', 'notifs', 0, 1], ['#/feed', 'megaphone-fill', 'Feed', '', 1, 1], ['#/sugerir', 'lightbulb-fill', 'Sugerir pergunta', '', 0, 1], ['#/ajustes', 'gear-fill', 'Ajustes', '', 1, 1]
  ];
  const nav = (baixo) => NAV.filter((n) => (!Q.isGuest() || n[4]) && !!n[5] === baixo);
  const ABA = ['#/inicio', '#/topicos', '', '#/liga', '#/perfil/me'];
  const navLink = ([h, ic, l, k]) => `<a href="${h}" data-nav="${h}">${icon(ic)}<span>${l}</span>${k ? `<span class="count" data-count="${k}" hidden></span>` : ''}</a>`;
  // Idioma e acessibilidade entram aqui (js/idioma.js e js/acessibilidade.js)
  const SIDE_TOOLS = '<div class="side-tools"><p class="side-foot" aria-hidden="true"></p></div>';
  // No modo visitante, o que depende de conta fica fechado.
  const GUEST_OPEN = ['inicio', 'topicos', 't', 'feed', 'estudio', 'ajustes', 'liga', 'amigos', 'perfil', 'j', 'sala', 'dia'];

  function shell() {
    const guest = Q.isGuest();
    document.body.classList.toggle('guest', guest);
    root.innerHTML = `
      <a class="skip" href="#main" data-skip>Pular para o conteúdo</a>
      <div class="shell">
        <header class="topbar">
          <button type="button" class="icon-btn" data-open aria-controls="side" aria-expanded="false" aria-label="Menu">${icon('list')}<span class="ponto" data-count="tudo" hidden></span></button>
          <a class="logo" href="#/inicio" aria-label="Quest, início"><span class="logo-mark" aria-hidden="true"></span>Quest</a>
          <a class="saldo" href="#/estudio" aria-label="Suas moedas, abrir o Estúdio" data-saldo></a>${guest ? '<button class="btn sm ghost" data-guest-exit>Entrar</button>' : `<a class="icon-btn sino" href="#/notificacoes" aria-label="Avisos">${icon('bell-fill')}<span class="count" data-count="notifs" hidden></span></a>`}
        </header>
        <div class="scrim" data-close></div>
        <nav class="sidebar" id="side" aria-label="Menu"></nav>
        <div class="app-main"><main id="main" tabindex="-1"></main></div>
        <nav class="tabbar" aria-label="Navegação">${ABA.map((h) => (h ? navLink(NAV.find((n) => n[0] === h)) : `<button type="button" class="aba-jogar" data-jogar-ja>${icon('play-fill')}<span>Jogar</span></button>`)).join('')}</nav>
      </div>`;
    main = $('#main');
    $('[data-skip]').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
    $$('[data-open]').forEach((b) => b.addEventListener('click', openSide)); $('.tabbar [data-jogar-ja]').addEventListener('click', () => Q.jogar());
    $('[data-close]').addEventListener('click', closeSide);
    $('#side').addEventListener('click', (e) => { if (e.target.closest('a') || e.target.closest('[data-x]')) closeSide(); if (e.target.closest('[data-jogar-ja]')) { closeSide(); Q.jogar(); } });
    $('#side').addEventListener('keydown', trapFocus);
    app.renderSide();
    if (!root.dataset.guestWired) { root.dataset.guestWired = '1'; root.addEventListener('click', (e) => { if (Q.isGuest() && e.target.closest('[data-guest-exit]')) { e.preventDefault(); app.leaveGuest(); } }); }
  }
  // Sai do modo visitante e volta para criar conta (ou entrar, se já houver conta aqui).
  app.leaveGuest = function () {
    if (Q.match.active) Q.match.close('#/');
    Q.endGuest(); document.body.classList.remove('guest');
    history.replaceState(null, '', location.pathname); document.title = 'Quest: jogo de perguntas'; app.boot();
  };
  document.addEventListener('keydown', (e) => { const sd = $('#side'); if (e.key === 'Escape' && sd && sd.classList.contains('open')) closeSide(); });

  app.renderSide = function () {
    const s = Q.S; if (!s.me || !$('#side')) return;
    const G = Q.myGlobal();
    const guest = Q.isGuest();
    $('#side').innerHTML = `
      <div class="side-head"><a class="logo" href="#/inicio"><span class="logo-mark" aria-hidden="true"></span>Quest</a><button class="icon-btn side-close" data-x aria-label="Fechar menu">${icon('x')}</button></div>
      <button type="button" class="btn zap block" data-jogar-ja>${icon('play-fill')}Jogar</button>
      <div class="nav">${nav(false).map(navLink).join('')}</div><div class="nav baixo">${nav(true).map(navLink).join('')}</div>
      <div class="me-card"><a href="#/perfil/me">${avatar('me', { size: 60 })}<span><b>${esc(s.me.name)}</b><small>Nível ${G.level}, ${esc(Q.globalTitle(G.level))}</small></span></a><i class="mini-xp" aria-hidden="true"><i style="width:${(G.pct * 100).toFixed(1)}%"></i></i>${guest ? '<button class="btn sm ghost block" data-guest-exit>Criar conta</button>' : ''}<a class="saldo" href="#/estudio" data-saldo aria-label="Suas moedas, abrir o Estúdio"></a></div>
      ${SIDE_TOOLS}`;
    markNav(); app.refreshBadges(); app.saldo();
  };
  // Moedas devolvidas de peças que saíram do Estúdio: conta uma vez só.
  app.devolucao = () => { const n = Q.S.devolvidas; if (!n) return; delete Q.S.devolvidas; Q.save(); Q.toast(`Os avatares mudaram. Devolvemos ${n} moedas das peças antigas.`); };
  app.saldo = () => $$('[data-saldo]').forEach((el) => { el.innerHTML = Q.moeda(Q.S.moedas); });
  function markNav() {
    const h = (location.hash || '#/inicio').split('?')[0];
    $$('[data-nav]').forEach((a) => {
      const on = h === a.dataset.nav || (['#/mensagens', '#/feed', '#/amigos'].includes(a.dataset.nav) && h.startsWith(a.dataset.nav)) || (a.dataset.nav === '#/topicos' && h.startsWith('#/t/'));
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  app.refreshBadges = function () {
    if (!Q.S.me || Q.isGuest()) return;
    const n = Q.unreadNotifs(), c = Q.unreadChats();
    $$('[data-count]').forEach((el) => { const v = { notifs: n, chats: c, tudo: c }[el.dataset.count]; el.hidden = !v; if (el.dataset.count !== 'tudo') el.textContent = v; });
  };

  let lastFocus = null;
  function openSide() {
    const sd = $('#side'); lastFocus = document.activeElement;
    sd.classList.add('open'); $('.scrim').classList.add('open'); $$('[data-open]').forEach((b) => b.setAttribute('aria-expanded', 'true'));
    sd.querySelector('a, button').focus(); // a trava da rolagem é do CSS (html:has(.sidebar.open)) e some junto com o menu
  }
  function closeSide() {
    const sd = $('#side'); if (!sd || !sd.classList.contains('open')) return;
    sd.classList.remove('open'); $('.scrim').classList.remove('open'); $$('[data-open]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
  }
  function trapFocus(e) {
    if (e.key !== 'Tab' || !$('#side').classList.contains('open')) return;
    const f = $$('#side a, #side button'); const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  // ---------- Rotas ----------
  const TITLES = { liga: 'Liga da semana', amigos: 'Jogar com um amigo', j: 'Desafio', dia: 'Desafio do dia', sala: 'Partida com um amigo', inicio: 'Início', topicos: 'Quests', feed: 'Feed', estudio: 'Estúdio', mensagens: 'Mensagens', notificacoes: 'Avisos', ajustes: 'Ajustes', sugerir: 'Sugerir pergunta' };
  app.route = function () {
    if (!Q.S.me || !main) return;
    feita = location.hash;
    const raw = (location.hash || '#/inicio').slice(1);
    const [path, qs] = raw.split('?'); const params = new URLSearchParams(qs || '');
    const [a, b] = path.split('/').filter(Boolean);
    // recria o <main> para descartar ouvintes da tela anterior
    const fresh = main.cloneNode(false); main.replaceWith(fresh); main = fresh;
    const sc = Q.screens;
    let title = TITLES[a] || 'Quest';
    if (Q.isGuest() && a && !GUEST_OPEN.includes(a)) sc.guestLocked(main, a);
    else if (!a || a === 'inicio') sc.home(main);
    else if (a === 'topicos') sc.topics(main, params);
    else if (a === 'feed') Q.feed.tela(main, params, b);
    else if (a === 'estudio') Q.estudio(main);
    else if (a === 'liga') Q.liga.tela(main);
    else if (a === 'amigos') Q.convite.tela(main, b);
    else if (a === 'j') Q.convite.chegada(main, b);
    else if (a === 'dia') Q.online.telaDia(main, b);
    else if (a === 'sala') Q.online.sala(main, b);
    else if (a === 't') { sc.topic(main, params, b); title = (Q.topicById[b] || {}).full || (Q.topicById[b] || {}).name || title; }
    else if (a === 'perfil') { sc.profile(main, params, b); title = b === 'me' ? 'Seu perfil' : (Q.playerById[b] || {}).name || title; }
    else if (a === 'mensagens' && b) { sc.chat(main, params, b); title = 'Conversa'; }
    else if (a === 'mensagens') sc.inbox(main);
    else if (a === 'notificacoes') sc.notifs(main);
    else if (a === 'sugerir') sc.suggest(main);
    else if (a === 'ajustes') sc.settings(main);
    else sc.notFound(main);
    document.title = title === 'Quest' ? 'Quest: jogo de perguntas' : `${title} · Quest`;
    markNav(); app.refreshBadges(); renderSideIfStale();
  };
  let sideKey = '';
  function renderSideIfStale() { const m = Q.S.me; const k = Q.myTotalXp() + m.name + m.country; if (k !== sideKey) { sideKey = k; app.renderSide(); } }

  // Posição da rolagem de cada tela visitada: o botão Voltar devolve a pessoa ao mesmo ponto da lista.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const alturas = {}; let visita = Date.now(), atual = 0;
  function marcaVisita() {
    const k = history.state && history.state.quest;
    if (k) { atual = k; return alturas[k] || 0; }
    atual = ++visita; history.replaceState({ quest: atual }, ''); return 0;
  }
  // Entrada curta da tela nova; a classe sai logo depois, para não repetir quando só um pedaço muda.
  let entraId = 0;
  function entra() { const m = main; m.classList.add('entra'); clearTimeout(entraId); entraId = setTimeout(() => m.classList.remove('entra'), 420); }

  let lastPath = '', feita = null;
  window.addEventListener('hashchange', () => {
    if (!Q.S.me || !main || !Q.account.loggedIn()) { if (location.hash.startsWith('#/j/')) app.boot(); return; }
    // Voltar do navegador com algo aberto por cima: fecha a janela e o menu; na partida, pergunta antes de sair.
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    closeSide();
    if (Q.match.active) { if (!Q.match.voltou()) return; if (!Q.match.active) feita = null; }
    if (location.hash === feita) return; // já desenhada por boot()
    if (!Q.match.active) alturas[atual] = window.scrollY;
    const p = location.hash.split('?')[0];
    lastPath = p; app.route(); const y = marcaVisita();
    if (!Q.match.active) entra();
    window.scrollTo(0, y); if (!Q.match.active) main.focus({ preventScroll: true });
  });

  app.boot = function (to) {
    root = document.getElementById('app'); main = null;
    Q.load();
    // quem abre um convite sem conta entra direto, como visitante
    const convite = /^#\/(j|sala|dia)\//.test(location.hash); if (convite && (!Q.S.me || !Q.account.loggedIn())) { Q.startGuest(); Q.load(); }
    if (!Q.S.me) { Q.screens.welcome(root); return; }
    Q.account.migrate();
    if (!Q.account.loggedIn()) { Q.screens.login(root); return; }
    Q.mesa(); shell();
    if (to && !convite && location.hash !== to) { location.hash = to; return; }
    Q.liga.atual(); lastPath = location.hash.split('?')[0];
    app.route(); marcaVisita(); entra(); app.devolucao();
  };

  Q.app = app;
  document.addEventListener('DOMContentLoaded', () => app.boot());
})();
