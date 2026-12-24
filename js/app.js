/* Quest — casca do app: menu lateral, rotas e inicialização. */
(function () {
  'use strict';
  const { $, $$, esc, icon, avatar } = Q;
  const app = {};
  let root, main;

  // rota, ícone, nome e contador
  const NAV = [
    ['#/inicio', 'house-fill', 'Início'],
    ['#/topicos', 'squares-four-fill', 'Quests'],
    ['#/perfil/me', 'user-fill', 'Perfil'],
    ['#/mensagens', 'chat-circle-fill', 'Mensagens', 'chats'],
    ['#/notificacoes', 'bell-fill', 'Avisos', 'notifs']
  ];
  const NAV_MAIS = [['#/sugerir', 'lightbulb-fill', 'Sugerir pergunta'], ['#/ajustes', 'gear-fill', 'Ajustes']];
  const navLink = ([h, ic, l, k]) => `<a href="${h}" data-nav="${h}">${icon(ic)}<span>${l}</span>${k ? `<span class="count" data-count="${k}" hidden></span>` : ''}</a>`;
  // Idioma e acessibilidade entram aqui (js/idioma.js e js/acessibilidade.js)
  const SIDE_TOOLS = '<div class="side-tools"><p class="side-foot" aria-hidden="true"></p></div>';

  // No modo visitante só Início e Quests ficam abertos; o resto pede conta.
  const GUEST_OPEN = ['inicio', 'topicos', 't'];
  const GUEST_NAV = NAV.slice(0, 2);

  function shell() {
    const guest = Q.isGuest();
    document.body.classList.toggle('guest', guest);
    root.innerHTML = `
      <a class="skip" href="#main" data-skip>Pular para o conteúdo</a>
      <div class="shell">
        <header class="topbar">
          <a class="logo" href="#/inicio" aria-label="Quest, início"><span class="logo-mark" aria-hidden="true"></span>Quest</a>
          <nav class="topnav" aria-label="Seções">${(guest ? GUEST_NAV : NAV).map(([h, , l, k]) => `<a href="${h}" data-nav="${h}">${l}${k ? `<span class="count" data-count="${k}" hidden></span>` : ''}</a>`).join('')}<button type="button" data-open aria-controls="side" aria-expanded="false">Mais</button></nav>
          ${guest ? `<button class="btn sm claro" data-guest-exit>Criar conta</button>` : `<a class="icon-btn" href="#/topicos?buscar=1" aria-label="Buscar quests">${icon('magnifying-glass')}</a>`}
        </header>
        <div class="scrim" data-close></div>
        <nav class="sidebar" id="side" aria-label="Menu completo"></nav>
        <div class="app-main"><main id="main" tabindex="-1"></main></div>
        <nav class="tabbar" aria-label="Navegação">${(guest ? GUEST_NAV : NAV.filter((n) => n[0] !== '#/mensagens')).map(navLink).join('')}
          <button type="button" data-open aria-controls="side" aria-expanded="false">${icon('list')}<span>Mais</span>${guest ? '' : '<span class="count" data-count="chats" hidden></span>'}</button></nav>
      </div>`;
    main = $('#main');
    $('[data-skip]').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
    $$('[data-open]').forEach((b) => b.addEventListener('click', openSide));
    $('[data-close]').addEventListener('click', closeSide);
    $('#side').addEventListener('click', (e) => { if (e.target.closest('a') || e.target.closest('[data-x]')) closeSide(); });
    $('#side').addEventListener('keydown', trapFocus);
    app.renderSide();
    if (!root.dataset.guestWired) { root.dataset.guestWired = '1'; root.addEventListener('click', (e) => { if (Q.isGuest() && e.target.closest('[data-guest-exit]')) { e.preventDefault(); app.leaveGuest(); } }); }
  }
  // Sai do modo visitante e volta para criar conta (ou entrar, se já houver conta aqui).
  app.leaveGuest = function () {
    if (Q.match.active) Q.match.close('#/');
    Q.endGuest(); document.body.classList.remove('guest');
    history.replaceState(null, '', location.pathname); document.title = 'Quest: duelo de sete perguntas'; app.boot();
  };
  function guestBanner() {
    const b = document.createElement('div'); b.className = 'guest-banner'; b.setAttribute('role', 'note');
    b.innerHTML = `${icon('user')}<p><b>Modo visitante.</b> Você joga contra um robô de treino e nada fica salvo.</p><button class="btn sm" data-guest-exit>Criar conta</button>`;
    return b;
  }
  document.addEventListener('keydown', (e) => { const sd = $('#side'); if (e.key === 'Escape' && sd && sd.classList.contains('open')) closeSide(); });

  app.renderSide = function () {
    const s = Q.S; if (!s.me || !$('#side')) return;
    const G = Q.myGlobal();
    if (Q.isGuest()) {
      $('#side').innerHTML = `
      <div class="side-head"><a class="logo" href="#/inicio"><span class="logo-mark" aria-hidden="true"></span>Quest</a><button class="icon-btn side-close" data-x aria-label="Fechar menu">${icon('x')}</button></div>
      <div class="me-card">${avatar('me')}<span><b>Visitante</b><small>Nada fica salvo</small></span></div>
      <div class="nav">${GUEST_NAV.map(navLink).join('')}</div>
      <div class="side-guest"><p>Com uma conta, o jogo guarda seu nível e sorteia entre ${Q.D.PLAYERS.length} rivais.</p><button class="btn light block" data-guest-exit>Criar conta</button></div>
      ${SIDE_TOOLS}`;
      markNav(); return;
    }
    $('#side').innerHTML = `
      <div class="side-head"><a class="logo" href="#/inicio"><span class="logo-mark" aria-hidden="true"></span>Quest</a><button class="icon-btn side-close" data-x aria-label="Fechar menu">${icon('x')}</button></div>
      <a class="me-card" href="#/perfil/me">${avatar('me')}<span><b>${esc(s.me.name)}</b><small>${esc(Q.globalTitle(G.level))}, nível ${G.level}</small><i class="mini-xp" aria-hidden="true"><i style="width:${(G.pct * 100).toFixed(1)}%"></i></i></span></a>
      <div class="nav">${NAV.map(navLink).join('')}</div>
      <div class="nav mais">${NAV_MAIS.map(navLink).join('')}</div>
      ${SIDE_TOOLS}`;
    markNav(); app.refreshBadges();
  };
  function markNav() {
    const h = (location.hash || '#/inicio').split('?')[0];
    $$('[data-nav]').forEach((a) => {
      const on = h === a.dataset.nav || (a.dataset.nav === '#/mensagens' && h.startsWith('#/mensagens'));
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  app.refreshBadges = function () {
    if (!Q.S.me || Q.isGuest()) return;
    const n = Q.unreadNotifs(), c = Q.unreadChats();
    $$('[data-count]').forEach((el) => { const v = el.dataset.count === 'notifs' ? n : c; el.hidden = !v; el.textContent = v; });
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
  const TITLES = { inicio: 'Início', topicos: 'Quests', mensagens: 'Mensagens', notificacoes: 'Avisos', ajustes: 'Ajustes', sugerir: 'Sugerir pergunta' };
  app.route = function () {
    if (!Q.S.me || !main) return;
    feita = location.hash;
    const raw = (location.hash || '#/inicio').slice(1);
    const [path, qs] = raw.split('?'); const params = new URLSearchParams(qs || '');
    const [a, b] = path.split('/').filter(Boolean);
    document.documentElement.style.removeProperty('--topic');
    // recria o <main> para descartar ouvintes da tela anterior
    const fresh = main.cloneNode(false); main.replaceWith(fresh); main = fresh;
    const sc = Q.screens;
    let title = TITLES[a] || 'Quest';
    if (Q.isGuest() && a && !GUEST_OPEN.includes(a)) sc.guestLocked(main, a);
    else if (!a || a === 'inicio') sc.home(main);
    else if (a === 'topicos') sc.topics(main, params);
    else if (a === 't') { sc.topic(main, params, b); title = (Q.topicById[b] || {}).full || (Q.topicById[b] || {}).name || title; }
    else if (a === 'perfil') { sc.profile(main, params, b); title = b === 'me' ? 'Seu perfil' : (Q.playerById[b] || {}).name || title; }
    else if (a === 'mensagens' && b) { sc.chat(main, params, b); title = 'Conversa'; }
    else if (a === 'mensagens') sc.inbox(main);
    else if (a === 'notificacoes') sc.notifs(main);
    else if (a === 'sugerir') sc.suggest(main);
    else if (a === 'ajustes') sc.settings(main);
    else sc.notFound(main);
    document.title = title === 'Quest' ? 'Quest: duelo de sete perguntas' : `${title} · Quest`;
    if (Q.isGuest()) main.prepend(guestBanner());
    markNav(); app.refreshBadges(); renderSideIfStale();
  };
  let sideKey = '';
  function renderSideIfStale() { const m = Q.S.me; const k = Q.myTotalXp() + m.name + m.color + m.country; if (k !== sideKey) { sideKey = k; app.renderSide(); } }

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
    if (!Q.S.me || !main || !Q.account.loggedIn()) return;
    // Voltar do navegador com algo aberto por cima: fecha a janela e o menu; na partida, pergunta antes de sair.
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    closeSide();
    if (Q.match.active) { if (!Q.match.voltou()) return; if (!Q.match.active) feita = null; }
    if (location.hash === feita) return; // já desenhada por boot()
    if (!Q.match.active) alturas[atual] = window.scrollY;
    const p = location.hash.split('?')[0];
    if (p === lastPath && p === '#/topicos') { if (/[?&]buscar/.test(location.hash)) $('#srch').focus(); return; } // a busca só atualiza a query
    lastPath = p; app.route(); const y = marcaVisita();
    if (!Q.match.active) entra();
    window.scrollTo(0, y); if (!Q.match.active) main.focus({ preventScroll: true });
  });

  app.boot = function (to) {
    root = document.getElementById('app'); main = null;
    Q.load();
    if (!Q.S.me) { Q.screens.welcome(root); return; }
    Q.account.migrate();
    if (!Q.account.loggedIn()) { Q.screens.login(root); return; }
    shell();
    if (to && location.hash !== to) { location.hash = to; return; }
    lastPath = location.hash.split('?')[0];
    app.route(); marcaVisita(); entra();
  };

  Q.app = app;
  document.addEventListener('DOMContentLoaded', () => app.boot());
})();
