/* Quest — telas (exceto a partida): vitrine, início, tópico, perfil, mensagens, notificações, ajustes. */
(function () {
  'use strict';
  const { D, $, $$, esc, icon, flag, avatar, badge, nivel, duelo, calm, linha, ago, fmt, topicById, playerById, person, countryName } = Q;
  const S = () => Q.S;

  // ---------- Helpers de dados ----------
  // Faixa que rola para o lado sem barra do navegador: setas nas pontas, só quando há mais para aquele lado.
  function faixa(html) {
    const seta = (lado, n) => `<button type="button" class="seta ${lado}" data-seta="${n}" tabindex="-1" aria-hidden="true">${icon('caret-right')}</button>`;
    return `<div class="faixa">${seta('antes', -1)}${html}${seta('depois', 1)}</div>`;
  }
  function ligarFaixas(root) {
    $$('.faixa', root).forEach((f) => {
      const p = f.children[1];
      const fit = () => { f.classList.toggle('tem-antes', p.scrollLeft > 4); f.classList.toggle('tem-depois', p.scrollLeft < p.scrollWidth - p.clientWidth - 4); };
      p.addEventListener('scroll', fit, { passive: true }); new ResizeObserver(fit).observe(p); fit();
      f.addEventListener('click', (e) => { const b = e.target.closest('[data-seta]'); if (b) p.scrollBy({ left: b.dataset.seta * p.clientWidth * .7, behavior: calm() ? 'auto' : 'smooth' }); });
    });
  }
  const cabeca = (titulo, { sub = '', extra = '' } = {}) => `<header class="cabeca"><div><h1 class="titulo">${titulo}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${extra}</header>`;
  const { vazio } = Q;
  function myTopics() { return S().followsTopics.map((id) => topicById[id]).filter(Boolean); }
  function recommended() {
    // tópicos das mesmas categorias dos seus interesses que você ainda não segue
    const cats = new Set(S().interests.map((id) => topicById[id].cat));
    const pool = D.TOPICS.filter((t) => !S().followsTopics.includes(t.id));
    return pool.filter((t) => cats.has(t.cat)).concat(pool.filter((t) => !cats.has(t.cat))).slice(0, 24);
  }
  // ---------- Partidas jogadas ----------
  const RES = { win: 'Vitória', lose: 'Derrota', draw: 'Empate' };
  // Cada partida é uma linha da tabela: a cor da quest fica no ícone, e o lado aceso do placar é o de quem venceu.
  function partidas(list, vazio) {
    if (!list.length) return `<p class="muted">${vazio}</p>`;
    return `<ul class="partidas">${list.map((h) => { const t = topicById[h.topic], p = playerById[h.opp]; if (!t || !p) return '';
      return `<li><a class="partida" href="#/t/${t.id}">${badge(t)}
        <span class="partida-nome"><b>${esc(t.name)}</b><small>${RES[h.res]} contra ${esc(p.name.split(' ')[0])}</small><small>${ago(h.ts)}</small></span>
        ${duelo(h.my, h.their)}</a></li>`; }).join('')}</ul>`;
  }
  function isFollowing(pid) { return S().followsPlayers.includes(pid); }
  function toggleFollow(pid) {
    const s = S(); const i = s.followsPlayers.indexOf(pid);
    if (i >= 0) s.followsPlayers.splice(i, 1);
    else s.followsPlayers.push(pid);
    Q.save();
  }
  function toggleTopic(tid) {
    const s = S(); const i = s.followsTopics.indexOf(tid);
    if (i >= 0) s.followsTopics.splice(i, 1); else s.followsTopics.push(tid);
    Q.save();
  }

  // Troca só o botão, sem redesenhar a tela.
  function pintaSeguir(b, on) { b.classList.toggle('on', on && b.classList.contains('follow')); b.setAttribute('aria-pressed', String(on)); b.innerHTML = on ? icon('check') + 'Seguindo' : 'Seguir'; }

  // ---------- Desafiar: escolha de tópico ----------
  function challengeDialog(pid) {
    const p = playerById[pid];
    const order = p.favs.map((id) => topicById[id]).concat(D.TOPICS.filter((t) => !p.favs.includes(t.id)));
    const dlg = Q.caixa(`Desafiar ${p.name.split(' ')[0]} em…`, `<div class="lista-dlg">${order.map((t) => `<button class="ql" data-t="${t.id}" title="${esc(t.full || t.name)}">${badge(t)}<span class="ql-nome"><b>${esc(t.name)}</b></span></button>`).join('')}</div>`);
    dlg.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) { dlg.close(); Q.match.start(b.dataset.t, { opponent: pid }); } });
  }

  // ---------- Formulários de conta ----------
  function field(id, label, control, hint, hintId) {
    return `<div class="field" data-field="${id}"><label for="${id}">${label}</label>${control}<span class="err" id="${id}-err" role="alert" hidden></span>${hint ? `<span class="hint" id="${hintId || id + '-hint'}">${hint}</span>` : ''}</div>`;
  }
  function showErr(id, msg) {
    const el = document.getElementById(id + '-err'), input = document.getElementById(id); if (!el) return;
    el.textContent = msg || ''; el.hidden = !msg;
    if (input) { if (msg) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', id + '-err'); } else { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); } }
  }
  const G_BTN = '<button type="button" class="btn gg block" id="o-google"><span class="g-mark" aria-hidden="true"><svg viewBox="0 0 48 48" width="20" height="20"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg></span>Continuar com Google</button>';
  const F_BTN = '<button type="button" class="btn fb block" id="o-facebook"><svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.32l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07"/></svg>Continuar com Facebook</button>';
  // Botões de Google/Facebook. `only` limita a um provedor (tela de entrar).
  function socialBlock(sep, only) {
    const on = Q.auth ? Q.auth.enabled() : {};
    const g = on.google && (!only || only === 'google'), f = on.facebook && (!only || only === 'facebook');
    if (!g && !f) return '';
    if (!Q.auth.supported()) return '<p class="hint">Para entrar com Google ou Facebook, abra o jogo por um endereço http(s), não direto do arquivo.</p>';
    return `<div class="social-login">${g ? G_BTN : ''}${f ? F_BTN : ''}<p class="err" id="o-social-err" role="alert" hidden></p></div>
      ${sep ? `<div class="or-sep"><span>${sep}</span></div>` : ''}`;
  }
  function revealToggle(root) {
    $$('[data-reveal]', root).forEach((rv) => rv.addEventListener('click', () => {
      const inp = document.getElementById(rv.getAttribute('aria-controls')); const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password'; rv.textContent = show ? 'Ocultar' : 'Mostrar'; rv.setAttribute('aria-pressed', String(show)); inp.focus();
    }));
  }

  // ======================================================================
  // Telas
  // ======================================================================
  const screens = {};

  // ----- Entrada: primeira tela, para criar a conta ou entrar -----
  // De um lado, o que é o jogo e o botão para jogar já; do outro, a conta.
  const MAIL_ICO = '<svg class="ico" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M224 48H32a8 8 0 0 0-8 8v136a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a8 8 0 0 0-8-8Zm-20.57 16L128 133.15 52.57 64ZM216 192H40V74.19l82.59 75.71a8 8 0 0 0 10.82 0L216 74.19Z"/></svg>';
  screens.welcome = function (root) {
    if (S().me) { screens.login(root); return; }
    document.body.classList.add('onb-mode'); window.scrollTo(0, 0);
    const inicial = ['cinema', 'futebol', 'capitais', 'musicabr', 'animais', 'historia', 'culinaria', 'games', 'ciencia', 'brasil'].map((id) => topicById[id]).filter(Boolean);
    root.innerHTML = `<div class="entrada">
      <section class="entrada-jogo">${Q.cenario()}<div class="entrada-txt"><span class="logo gigante"><span class="logo-mark" aria-hidden="true"></span>Quest</span>
        <h1>O jogo de perguntas para quem não gosta de perder</h1>
        <p class="entrada-frase">Jogue, aprenda e evolua a cada pergunta.</p></div>
        <div class="monte" data-monte aria-hidden="true"></div>
        <div class="entrada-acts"><button type="button" class="btn zap xl" data-ja>${icon('play-fill')}Jogar <span data-quest-nome></span></button><button type="button" class="btn vidro" data-outra>${icon('shuffle-fill')}Outra quest</button><small>Sem conta e sem baixar nada</small></div></section>
      <section class="entrada-conta"><div>
        <h2 class="titulo">Guarde seu progresso</h2><p class="muted">Crie uma conta para levar seu nível, suas moedas e suas partidas.</p>
        ${socialBlock('ou')}
        <button type="button" class="btn block" data-email>${MAIL_ICO}Criar conta com e-mail</button>
        <p class="onb-alt">Já tem uma conta? <button type="button" class="link-btn" data-login>Entrar</button></p>
        <p class="onb-alt peq">Por enquanto, os rivais são simulados pelo jogo.</p>
        ${testButton()}
      </div></section></div>`;
    const daVez = Q.monte(root, inicial);
    $('[data-ja]', root).addEventListener('click', () => { const t = daVez().id; entraVisitante(); Q.match.start(t); });
    $('[data-email]', root).addEventListener('click', () => screens.onboarding(root));
    $('[data-login]', root).addEventListener('click', () => screens.login(root));
    // Google/Facebook: a conta é criada com nome, e-mail e foto do provedor; falta só nascimento e país.
    wireSocialLogin((u) => screens.onboarding(root, u));
    wireGuest(root);
  };

  // ----- Entrar (quando a conta existe mas a sessão foi encerrada) -----
  screens.login = function (root) {
    const s = S(), a = s.account, A = Q.account;
    if (!s.me) { loginElsewhere(root); return; }
    document.body.classList.add('onb-mode');
    root.innerHTML = `<div class="onb"><div class="onb-card">
      <div class="onb-hero"><span class="logo"><span class="logo-mark" aria-hidden="true"></span>Quest</span>
      <h1 class="titulo">Bom te ver de novo</h1></div>
      <form class="form" novalidate>
        <div class="linked">${avatar('me', { size: 40 })}<p><b>${esc(s.me.name)}</b><small>ID ${esc(A.fmtCode(a.code))}</small></p></div>
        ${a.password ? `
          ${field('l-id', 'E-mail ou ID', `<input id="l-id" required autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(a.email)}">`)}
          ${field('l-pass', 'Senha', `<div class="input-affix pass"><input id="l-pass" type="password" required autocomplete="current-password"><button type="button" class="reveal" data-reveal aria-controls="l-pass" aria-pressed="false">Mostrar</button></div>`)}
          <button class="btn xl block" type="submit">Entrar</button>`
        : socialBlock('', a.provider)}
        <button type="button" class="btn ghost block" data-guest>Jogar sem conta</button>
        ${testButton()}
        <details class="forgot"><summary>Esqueceu a senha ou não é você?</summary>
          <p class="muted">Como o jogo ainda não tem servidor, não dá para recuperar a senha por e-mail. O jeito é criar uma conta nova, o que apaga o progresso salvo neste navegador.</p>
          <button type="button" class="btn ghost block" data-new>Criar uma conta nova</button>
        </details>
      </form></div></div>`;
    const done = () => { Q.juntaVisitante(); document.body.classList.remove('onb-mode'); Q.app.boot(location.hash || '#/inicio'); };
    revealToggle(root);
    const f = $('form', root);
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); if (!a.password) return;
      const btn = $('[type=submit]', f); btn.disabled = true; btn.textContent = 'Entrando…';
      showErr('l-pass', ''); showErr('l-id', '');
      let msg; try { msg = await A.login($('#l-id').value, $('#l-pass').value); } catch (er) { msg = er.message; }
      btn.disabled = false; btn.textContent = 'Entrar';
      if (msg) { const onId = /encontramos/.test(msg); showErr(onId ? 'l-id' : 'l-pass', msg); $(onId ? '#l-id' : '#l-pass').focus(); return; }
      done();
    });
    wireSocialLogin((u) => { const msg = A.loginSocial(u); if (msg) { const er = $('#o-social-err'); er.textContent = msg; er.hidden = false; return; } done(); });
    const nb = $('[data-new]', root); let armed = false;
    nb.addEventListener('click', () => {
      if (!armed) { armed = true; nb.textContent = 'Toque de novo para apagar e recomeçar'; nb.classList.replace('ghost', 'perigo'); return; }
      A.logout(); Q.reset(); location.hash = ''; Q.app.boot();
    });
    wireGuest(root);
    const first = $('#l-pass'); if (first) first.focus();
  };
  // ----- Entrar sem conta salva neste navegador (veio do "Já tem conta?") -----
  // Sem servidor, a conta só existe no navegador e no endereço em que foi criada.
  function loginElsewhere(root) {
    document.body.classList.add('onb-mode');
    const here = location.host;
    const other = location.port === '8000' ? 'https://localhost:8443' : location.port === '8443' ? 'http://localhost:8000' : '';
    root.innerHTML = `<div class="onb"><div class="onb-card">
      <div class="onb-hero"><span class="logo"><span class="logo-mark" aria-hidden="true"></span>Quest</span>
      <h1 class="titulo">Entrar</h1></div>
      <form class="form" novalidate>
        ${socialBlock('ou entre com e-mail')}
        ${field('l-id', 'E-mail ou ID', '<input id="l-id" required autocomplete="username" autocapitalize="none" spellcheck="false">')}
        ${field('l-pass', 'Senha', '<div class="input-affix pass"><input id="l-pass" type="password" required autocomplete="current-password"><button type="button" class="reveal" data-reveal aria-controls="l-pass" aria-pressed="false">Mostrar</button></div>')}
        <div class="notice" id="l-missing" role="alert" hidden>
          <p><b>Não encontramos essa conta neste navegador.</b></p>
          <p class="muted">Por enquanto o jogo não tem servidor, então a conta fica guardada só no navegador e no endereço em que foi criada (aqui é <b>${esc(here)}</b>).${other ? ` Se você criou a conta em <a href="${other}/">${esc(other.replace(/^https?:\/\//, ''))}</a>, abra o jogo por lá.` : ''} Em outro navegador ou aparelho, ela não aparece.</p>
        </div>
        <button class="btn xl block" type="submit">Entrar</button>
      </form>
      <p class="onb-alt">Ainda não tem conta? <button type="button" class="link-btn" data-signup>Criar conta</button></p>
      ${testButton()}
      <div class="guest-entry"><button type="button" class="btn ghost block" data-guest>Jogar sem conta</button><small>O progresso fica guardado neste navegador.</small></div>
      </div></div>`;
    revealToggle(root);
    const f = $('form', root), box = $('#l-missing', root);
    f.addEventListener('submit', (e) => {
      e.preventDefault(); showErr('l-id', ''); showErr('l-pass', '');
      const id = $('#l-id').value.trim(), pass = $('#l-pass').value;
      if (!id) { showErr('l-id', 'Digite seu e-mail ou ID.'); $('#l-id').focus(); return; }
      if (!pass) { showErr('l-pass', 'Digite sua senha.'); $('#l-pass').focus(); return; }
      box.hidden = false; box.scrollIntoView({ block: 'nearest' });
    });
    // Sem conta neste navegador, Google/Facebook seguem para criar a conta (como em qualquer app).
    wireSocialLogin((u) => screens.onboarding(root, u));
    $('[data-signup]', root).addEventListener('click', () => screens.welcome(root));
    wireGuest(root);
    $('#l-id').focus();
  }
  // ----- Conta de teste (só no computador local; dados em js/conta-teste.js) -----
  function testAvailable() {
    const T = window.QTEST; if (!T) return false;
    if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || Q.isGuest()) return false;
    const a = S().account; return !S().me || (a && a.code === T.code);
  }
  function testButton() {
    return testAvailable() ? `<div class="guest-entry test-entry"><button type="button" class="btn ghost block" data-test-account>Entrar com a conta de teste</button><small>Cria ou abre uma conta pronta neste navegador. Só aparece no computador local.</small></div>` : '';
  }
  async function enterTestAccount() {
    const T = window.QTEST, s = S(), A = Q.account;
    if (!s.me) {
      s.me = { name: T.name, code: T.code, email: T.email, birth: T.birth, provider: '', photo: '', country: T.country, color: '#3E63DD', bio: 'Conta de teste.', createdAt: Date.now() };
      s.account = { code: T.code, email: T.email, provider: '', providerId: '', password: await A.hashPassword(T.password), createdAt: Date.now() };
      s.interests = T.topics.slice(); s.followsTopics = T.topics.slice(); s.followsPlayers = T.follow.slice();
      Q.notify('challenge', { from: T.follow[0], topic: T.topics[0] });
      Q.save();
    }
    A.startSession(); document.body.classList.remove('onb-mode'); Q.app.boot('#/inicio');
  }
  function wireTest(root) {
    const b = root.querySelector('[data-test-account]'); if (!b) return;
    b.addEventListener('click', async () => { b.disabled = true; b.textContent = 'Entrando…'; await enterTestAccount(); });
  }
  function wireGuest(root) {
    wireTest(root);
    root.querySelectorAll('[data-guest]').forEach((b) => b.addEventListener('click', entraVisitante));
  }
  function entraVisitante() { Q.startGuest(); document.body.classList.remove('onb-mode'); history.replaceState(null, '', '#/inicio'); Q.app.boot(); }
  function wireSocialLogin(onUser) {
    const err = $('#o-social-err'); if (!err) return;
    Q.auth.preload();
    const wire = (btn, login) => btn && btn.addEventListener('click', async () => {
      btn.disabled = true; err.hidden = true;
      try { onUser(await login()); } catch (e) { err.textContent = e && e.message ? e.message : 'Não foi possível entrar agora.'; err.hidden = false; }
      btn.disabled = false;
    });
    wire($('#o-google'), Q.auth.loginGoogle);
    wire($('#o-facebook'), Q.auth.loginFacebook);
  }


  // ----- Onboarding (3 etapas) -----
  // Data de nascimento: o campo aceita DD/MM/AAAA digitado; o calendário preenche o mesmo campo.
  const isoToBr = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso.split('-').reverse().join('/') : '');
  function brToIso(v) {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(v || '').trim()); if (!m) return '';
    const d = +m[1], mo = +m[2], y = +m[3], dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return 'invalida';
    return `${m[3]}-${m[2]}-${m[1]}`;
  }
  function birthError(raw) {
    if (!raw.trim()) return Q.account.check.birth('');
    const iso = brToIso(raw);
    if (!iso) return 'Digite no formato DD/MM/AAAA, por exemplo 25/08/2001.';
    if (iso === 'invalida') return 'Essa data não existe. Confira o dia e o mês.';
    return Q.account.check.birth(iso);
  }
  function wireBirth(root) {
    const t = $('#o-birth', root), cal = $('#o-birth-cal', root), btn = $('[data-cal]', root); if (!t) return;
    const syncCal = () => { const iso = brToIso(t.value); cal.value = iso && iso !== 'invalida' ? iso : ''; };
    t.addEventListener('input', (e) => {
      if (e.inputType && e.inputType.startsWith('delete')) { syncCal(); return; } // apagar não recoloca as barras
      const d = t.value.replace(/\D/g, '').slice(0, 8);
      t.value = d.slice(0, 2) + (d.length > 2 ? '/' + d.slice(2, 4) : '') + (d.length > 4 ? '/' + d.slice(4) : '');
      syncCal();
    });
    t.addEventListener('blur', () => { if (t.value.trim()) showErr('o-birth', birthError(t.value)); });
    cal.addEventListener('change', () => { if (cal.value) { t.value = isoToBr(cal.value); showErr('o-birth', ''); t.focus(); } });
    btn.addEventListener('click', () => { syncCal(); try { cal.showPicker(); } catch { cal.focus(); cal.click(); } });
  }
  // Barra das etapas 2 e 3: voltar e pular
  const stepNav = () => `<div class="onb-nav"><button type="button" class="btn ghost sm" data-back>${icon('arrow-left')}Voltar</button><button type="button" class="link-btn" data-skip>Pular esta etapa</button></div>`;

  // `social` (opcional) é o perfil que veio do Google ou do Facebook na tela de entrada.
  screens.onboarding = function (root, social) {
    const draft = { name: '', code: '', email: '', birth: '', country: 'br', topics: [], provider: '', providerId: '', photo: '', password: null };
    if (social) Object.assign(draft, { name: (social.name || '').slice(0, 24), email: (social.email || '').toLowerCase(), provider: social.provider, providerId: social.id, photo: social.photo || '' });
    let step = 0;
    const A = Q.account;
    const steps = (n) => `<div class="steps" aria-label="Etapa ${n + 1} de 3">${[0, 1, 2].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>`;
    const provName = (p) => (p === 'google' ? 'Google' : 'Facebook');
    function render() {
      document.body.classList.add('onb-mode'); window.scrollTo(0, 0);
      if (step === 0) {
        const social = !!draft.provider;
        const countries = Object.entries(D.COUNTRIES).sort((a, b) => a[1][0].localeCompare(b[1][0])).map(([c, v]) => `<option value="${c}" ${c === draft.country ? 'selected' : ''}>${esc(v[0])}</option>`).join('');
        const today = new Date(); const maxBirth = new Date(today.getFullYear() - A.MIN_AGE, today.getMonth(), today.getDate()).toISOString().slice(0, 10);
        root.innerHTML = `<div class="onb"><div class="onb-card">
          <div class="onb-hero"><div class="onb-nav"><button type="button" class="btn ghost sm" data-welcome>${icon('arrow-left')}Voltar</button></div>
          <h1 class="titulo">${social ? 'Falta pouco' : 'Crie sua conta'}</h1>
          <p>${social ? `Nome, e-mail e foto vieram do ${provName(draft.provider)}. Confira e complete o resto.` : 'Com e-mail e senha. Leva menos de um minuto.'}</p>${steps(0)}</div>
          <form class="form" novalidate>
            ${social ? `<div class="linked">${draft.photo ? `<img src="${esc(draft.photo)}" alt="" width="40" height="40" referrerpolicy="no-referrer">` : ''}<p><b>Conectado com ${provName(draft.provider)}</b><small>${esc(draft.email || 'sem e-mail na conta')}</small></p><button type="button" class="btn ghost sm" data-unlink>Trocar</button></div>`
              : ''}
            ${field('o-name', 'Nome', `<input id="o-name" required maxlength="24" autocomplete="nickname" value="${esc(draft.name)}">`)}
            ${field('o-email', 'E-mail', `<input id="o-email" type="email" required autocomplete="email" value="${esc(draft.email)}" ${social && draft.email ? 'readonly' : ''}>`)}
            ${social ? '' : field('o-pass', 'Senha', `<div class="input-affix pass"><input id="o-pass" type="password" ${draft.password ? '' : 'required'} minlength="8" autocomplete="new-password"><button type="button" class="reveal" data-reveal aria-controls="o-pass" aria-pressed="false">Mostrar</button></div><div class="meter" aria-hidden="true"><i></i><i></i><i></i></div>`, draft.password ? 'Senha já criada. Deixe em branco para manter ou digite outra.' : 'Pelo menos 8 caracteres, com letras e números.', 'o-pass-hint')}
            <div class="field-row">
              ${field('o-birth', 'Data de nascimento', `<div class="input-affix date"><input id="o-birth" required inputmode="numeric" placeholder="DD/MM/AAAA" maxlength="10" autocomplete="bday" value="${esc(isoToBr(draft.birth))}"><button type="button" class="cal-btn" data-cal aria-label="Escolher a data no calendário">${icon('calendar-blank')}</button><input type="date" id="o-birth-cal" class="cal-native" tabindex="-1" aria-hidden="true" max="${maxBirth}" min="1900-01-01" value="${esc(draft.birth)}"></div>`)}
              ${field('o-country', 'País', `<select id="o-country" autocomplete="country">${countries}</select>`)}
            </div>
            <button class="btn xl block" type="submit">Continuar</button>
          </form>
          <p class="onb-alt">Já tem uma conta? <button type="button" class="link-btn" data-login>Entrar</button></p></div></div>`;
        const f = $('form', root);
        const nameIn = $('#o-name');
        const pass = $('#o-pass');
        if (pass) {
          const meter = $('.meter', root); const hint = $('#o-pass-hint');
          const labels = ['Fraca', 'Razoável', 'Boa', 'Forte'];
          pass.addEventListener('input', () => { const s = A.strength(pass.value); meter.dataset.s = s; hint.textContent = s < 0 ? 'Pelo menos 8 caracteres, com letras e números.' : s === 0 ? A.check.password(pass.value) : `Senha ${labels[s].toLowerCase()}.`; });
        }
        revealToggle(root); wireBirth(root);
        $('[data-login]', root).addEventListener('click', () => screens.login(root));
        $('[data-welcome]', root).addEventListener('click', () => screens.welcome(root));
        const ul = $('[data-unlink]', root); // trocar de conta: volta para escolher Google, Facebook ou e-mail
        if (ul) ul.addEventListener('click', () => screens.welcome(root));
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          const birthRaw = $('#o-birth').value;
          const v = { name: nameIn.value.trim(), email: $('#o-email').value.trim().toLowerCase(), birth: brToIso(birthRaw), country: $('#o-country').value };
          const errs = { 'o-name': A.check.name(v.name), 'o-email': A.check.email(v.email), 'o-birth': birthError(birthRaw) };
          const keepPass = pass && draft.password && !pass.value;
          if (pass && !keepPass) errs['o-pass'] = A.check.password(pass.value);
          let first = null;
          Object.entries(errs).forEach(([id, msg]) => { showErr(id, msg); if (msg && !first) first = id; });
          if (first) { $('#' + first).focus(); return; }
          const btn = $('[type=submit]', f); btn.disabled = true; btn.textContent = 'Criando conta…';
          try { if (pass && !keepPass) draft.password = await A.hashPassword(pass.value); } catch (er) { showErr('o-pass', er.message); btn.disabled = false; btn.textContent = 'Continuar'; return; }
          Object.assign(draft, v); if (!draft.code) draft.code = A.newCode(); step = 1; render();
        });
        (social && !draft.name ? nameIn : social ? $('#o-birth') : nameIn).focus();
      } else if (step === 1) {
        root.innerHTML = `<div class="onb"><div class="onb-card">
          <div class="onb-hero">${stepNav()}<h1 class="titulo">Do que você manja?</h1><p>Escolha pelo menos 3. Elas aparecem primeiro no seu Início.</p>${steps(1)}</div>
          ${D.CATEGORIES.map((c) => { const list = D.TOPICS.filter((t) => t.cat === c.id); if (!list.length) return ''; return `<section class="pick-cat"><h2 class="pick-cat-name">${esc(c.name)} <small class="muted">${list.length}</small></h2><div class="pick-grid">${list.map((t, i) => `<button class="pick ql" data-t="${t.id}" title="${esc(t.full || t.name)}" aria-pressed="${draft.topics.includes(t.id)}"${i >= 9 && !draft.topics.includes(t.id) ? ' hidden' : ''}>${badge(t)}<span class="ql-nome"><b>${esc(t.name)}</b></span><span class="tick">${icon('check')}</span></button>`).join('')}</div>${list.length > 9 ? `<button type="button" class="btn sm ghost more-btn" data-pick-more>Ver mais ${list.length - 9} ${list.length === 10 ? 'quest' : 'quests'}</button>` : ''}</section>`; }).join('')}
          <button class="btn xl block" data-next disabled>Escolha 3 quests</button></div></div>`;
        const next = $('[data-next]', root);
        const upd = () => { const n = draft.topics.length; next.disabled = n < 3; next.textContent = n < 3 ? `Escolha mais ${3 - n}` : `Continuar com ${n} quests`; };
        upd();
        $('.onb', root).addEventListener('click', (e) => {
          const more = e.target.closest('[data-pick-more]');
          if (more && step === 1) { const sec = more.closest('.pick-cat'), picks = [...sec.querySelectorAll('.pick')], abrir = !more.dataset.open; picks.forEach((x, i) => { if (i >= 9) x.hidden = !abrir && x.getAttribute('aria-pressed') !== 'true'; }); if (abrir) { more.dataset.open = '1'; more.textContent = 'Ver menos'; } else { delete more.dataset.open; const r = picks.length - 9; more.textContent = `Ver mais ${r} ${r === 1 ? 'quest' : 'quests'}`; sec.scrollIntoView({ block: 'start' }); } return; }
          const b = e.target.closest('[data-t]'); if (!b || step !== 1) return;
          const id = b.dataset.t, i = draft.topics.indexOf(id); if (i >= 0) draft.topics.splice(i, 1); else draft.topics.push(id);
          b.setAttribute('aria-pressed', String(i < 0)); Q.play('tap'); upd();
        });
        next.addEventListener('click', () => { step = 2; render(); });
        $('[data-back]', root).addEventListener('click', () => { step = 0; render(); });
        $('[data-skip]', root).addEventListener('click', () => { step = 2; render(); });
      } else {
        draft.visual = draft.visual || { cor: 'azul', rosto: 'fofo', chapeu: 'nada', padrao: 'crateras', anel: 'nenhum' };
        const livres = (k) => Q.PECAS[k].itens.filter((it) => !it.preco);
        const op = (k) => `<fieldset class="field"><legend>${Q.PECAS[k].nome}</legend><div class="pecas mini">${livres(k).map((it) => `<button type="button" class="peca${draft.visual[k] === it.id ? ' on' : ''}" data-k="${k}" data-v="${it.id}" aria-pressed="${draft.visual[k] === it.id}" aria-label="${it.nome}">${Q.boneco({ ...draft.visual, [k]: it.id }, { size: 64 })}</button>`).join('')}</div></fieldset>`;
        root.innerHTML = `<div class="onb"><div class="onb-card">
          <div class="onb-hero">${stepNav()}<h1 class="titulo">Este é você</h1><p>Monte seu avatar. Dá para trocar tudo depois, no Estúdio.</p>${steps(2)}</div>
          <div class="onb-boneco" data-b>${Q.boneco(draft.visual, { size: 190, cara: 'feliz' })}</div>${['cor', 'rosto', 'chapeu', 'padrao', 'anel'].map(op).join('')}
          <button class="btn zap xl block" data-done>Começar a jogar</button></div></div>`;
        $$('[data-v]', root).forEach((b) => b.addEventListener('click', () => { draft.visual[b.dataset.k] = b.dataset.v; Q.play('tap'); const y = window.scrollY; render(); window.scrollTo(0, y); $(`[data-k="${b.dataset.k}"][data-v="${b.dataset.v}"]`, root).focus({ preventScroll: true }); }));
        $('[data-done]', root).addEventListener('click', finish);
        $('[data-back]', root).addEventListener('click', () => { step = 1; render(); });
        $('[data-skip]', root).addEventListener('click', finish);
      }
    }
    function finish() {
      const s = S();
      s.me = { name: draft.name, code: draft.code, email: draft.email, birth: draft.birth, provider: draft.provider, photo: draft.photo, country: draft.country, bio: '', createdAt: Date.now() };
      s.account = { code: draft.code, email: draft.email, provider: draft.provider, providerId: draft.providerId, password: draft.password, createdAt: Date.now() };
      s.visual = draft.visual; Q.account.startSession(); Q.juntaVisitante();
      s.interests = draft.topics.slice(); s.followsTopics = draft.topics.slice(); s.followsPlayers = [];
      // boas-vindas: um primeiro desafio
      const chPool = D.PLAYERS.filter((p) => p.favs.some((f) => draft.topics.includes(f)));
      const ch = Q.pick(chPool.length ? chPool : D.PLAYERS);
      Q.notify('challenge', { from: ch.id, topic: ch.favs.find((f) => draft.topics.includes(f)) || ch.favs[0] });
      Q.save(); document.body.classList.remove('onb-mode'); Q.app.boot('#/inicio');
    }
    render();
  };

  // ----- Início -----
  function xpBar(l) {
    return `<div class="xp-barra"><div class="bar" role="progressbar" aria-label="XP até o próximo nível" aria-valuemin="0" aria-valuemax="${l.need}" aria-valuenow="${l.into}"><i style="width:${(l.pct * 100).toFixed(1)}%"></i></div><small>Faltam ${fmt(l.need - l.into)} XP para o nível ${l.level + 1}</small></div>`;
  }
  // Desafio recebido: os dois frente a frente.
  function duel(n) {
    const p = person(n.from), t = topicById[n.topic];
    return `<article class="desafio" data-ch="${n.id}"><div class="desafio-dupla" aria-hidden="true">${avatar('me', { size: 76 })}<b translate="no">VS</b>${avatar(p.id, { size: 76, cara: 'feliz' })}</div>
        <p><b>${esc(p.name)}</b> te desafiou em <b>${esc(t.name)}</b><small>${ago(n.ts)}</small></p>
        <span class="acts"><button class="btn zap sm" data-accept>Aceitar</button><button class="btn ghost sm" data-decline>Recusar</button></span></article>`;
  }
  // Cartão de uma quest, na cor da categoria.
  function carta(t) {
    const xp = Q.myXp(t.id), l = Q.levelInfo(xp);
    return `<a class="carta" href="#/t/${t.id}" style="--c:${Q.catCor(t.cat)}" title="${esc(t.full || t.name)}"><span class="carta-ico">${icon(t.icon + '-fill')}</span><b>${esc(t.name)}</b>${xp ? `<span class="carta-nv">Nível ${l.level}<i class="mini-xp" aria-hidden="true"><i style="width:${(l.pct * 100).toFixed(1)}%"></i></i></span>` : `<span class="carta-nv">${t.n ? `${fmt(t.n)} perguntas` : 'Sem fim'}</span>`}</a>`;
  }
  const HORAS = { manha: 'Bom dia', tarde: 'Boa tarde', noite: 'Boa noite' };
  function falaDoDia() {
    const s = S(), pega = Q.missoes().find((m) => m.feita && !m.pego), n = Q.sequencia(), hoje = s.dias[Q.dia()];
    if (pega) return 'Você tem um prêmio de missão para pegar.';
    if (!s.stats.answered) return 'Sua primeira carta está na mesa.';
    if (n > 1 && !hoje) return `São ${n} dias seguidos. Uma partida mantém a sequência.`;
    return hoje ? 'Mais uma? A última pergunta vale o dobro.' : 'Que tal começar por esta?';
  }
  // Três convites para hoje: o desafio, a liga e o amigo. O resto dos modos fica em "Outros modos".
  function hojeHtml() {
    const s = S(), feito = s.diaria.dia === Q.dia(), l = Q.liga.atual(), d = Q.liga.DIVISOES[l.div], esperando = Q.convite.lista().find((g) => !g.meu), amigosHoje = Object.keys((s.convites['d' + Q.dia().replace(/-/g, '')] || { outros: {} }).outros).length;
    const c = (href, cor, ic, titulo, txt, extra = '') => `<${href[0] === '#' ? `a href="${href}"` : `button type="button" ${href}`} class="hoje" style="--c:${cor}"><span class="modo-ico" aria-hidden="true">${icon(ic)}</span><span class="modo-txt"><b>${titulo}</b><small>${txt}</small>${extra}</span></${href[0] === '#' ? 'a' : 'button'}>`;
    return `<section class="hojes" aria-label="Hoje">${c('data-modo="diaria"', '#8A4B12', 'calendar-check-fill', 'Desafio do dia', feito ? `${s.diaria.luzes.filter(Boolean).length} de 7 certas. ${amigosHoje ? `${amigosHoje} ${amigosHoje === 1 ? 'amigo jogou' : 'amigos jogaram'}.` : 'Desafie um amigo a passar.'}` : 'As mesmas 7 perguntas para todo mundo.', feito ? `<span class="luzes-mini" aria-hidden="true">${s.diaria.luzes.map((x) => `<i class="${x ? 'ok' : 'nao'}"></i>`).join('')}</span>` : '')}
      ${c('#/amigos', '#0A7568', 'users-fill', 'Jogar com um amigo', esperando ? 'Tem um desafio esperando você.' : 'Mande um link. Não precisa de conta.')}
      ${c('#/liga', d.cor, 'trophy-fill', `Liga ${d.nome}`, l.xp ? `Você está em ${Q.liga.posicao()}º. ${Q.liga.falta()}.` : 'Uma partida e você entra na disputa.')}</section>`;
  }
  screens.home = function (root) {
    const s = S(), guest = Q.isGuest(), last = topicById[s.lastTopic] || myTopics()[0] || D.TOPICS[0], day = Q.questDoDia();
    const challenges = guest ? [] : s.notifs.filter((n) => n.type === 'challenge' && !n.done && playerById[n.from]).slice(0, 1);
    const minhas = myTopics().filter((t) => t !== last).sort((a, b) => Q.myXp(b.id) - Q.myXp(a.id)), quests = [last, ...minhas].slice(0, 7);
    const monte = [...new Set([last, ...minhas.slice(0, 3), day, ...recommended().slice(0, 6), ...minhas.slice(3)])];
    root.innerHTML = `<div class="com-lado"><div>
      <section class="recepcao">${Q.cenario()}<div class="recepcao-txt"><h1>${HORAS[Q.hora()]}${guest && s.me.name === 'Visitante' ? '' : `, ${esc(s.me.name.split(' ')[0])}`}</h1><p>${falaDoDia()}</p>
          <button type="button" class="btn zap xl" data-jogar>${icon('play-fill')}Jogar</button><div class="recepcao-mais"><button type="button" class="btn vidro" data-outra>${icon('shuffle-fill')}Outra quest</button><button type="button" class="btn vidro" data-modos>Outros modos</button></div></div>
        <div class="monte" data-monte aria-hidden="true"></div><p class="sr-only" aria-live="polite">Quest da vez: <span data-quest-nome></span></p></section>
      ${hojeHtml()}
      ${challenges.length ? `<section class="section" data-duels><h2 class="h-section">Você foi desafiado</h2><div class="desafios">${challenges.map(duel).join('')}</div></section>` : ''}
      <section class="section"><div class="section-head"><h2 class="h-section">Suas quests</h2><a href="#/topicos">Ver todas</a></div><div class="cartas">${quests.map(carta).join('')}<a class="carta mais" href="#/topicos">${icon('plus')}<b>Descobrir outra</b></a></div></section>
      <section class="section so-sem-lado"><div class="cartao">${Q.varalSemana()}</div><div class="cartao"><h2 class="h-section">Missões de hoje</h2>${Q.missoesHtml()}</div></section>
      </div>${Q.lado()}</div>`;
    const daVez = Q.monte(root, monte);
    $('[data-jogar]', root).addEventListener('click', () => Q.match.start(daVez().id)); $('[data-modos]', root).addEventListener('click', () => Q.jogar(daVez().id));
    Q.ligaModos($('.hojes', root)); Q.ligaLado(root); Q.ligaMissoes($('.so-sem-lado', root)); bindChallengeRows(root);
  };
  const LOCKED = { mensagens: 'Mensagens', notificacoes: 'Avisos', sugerir: 'Sugerir perguntas' };
  screens.guestLocked = function (root, what) {
    root.innerHTML = `${cabeca(`${esc(LOCKED[what] || 'Esta página')} só com uma conta`)}<div class="vazio">${Q.orbi('pensa', { size: 130 })}
      <p>Você já joga todos os modos sem conta, e o progresso fica neste navegador. Ao criar uma, ele vai junto.</p>
      <p class="acts"><button class="btn zap" data-guest-exit>Criar conta</button><a class="btn ghost" href="#/inicio">Voltar ao início</a></p></div>`;
  };
  function bindChallengeRows(root) {
    root.addEventListener('click', (e) => {
      const row = e.target.closest('[data-ch]'); if (!row) return;
      const n = S().notifs.find((x) => x.id === row.dataset.ch); if (!n) return;
      if (e.target.closest('[data-accept]')) { n.done = n.read = true; Q.save(); Q.match.start(n.topic, { opponent: n.from, direct: true, accepted: true }); }
      else if (e.target.closest('[data-decline]')) { n.done = n.read = true; Q.save(); const duels = row.closest('[data-duels]'); row.remove(); if (duels && !$('[data-ch]', duels)) duels.remove(); Q.app.refreshBadges(); }
    });
  }

  // ----- Quests: escolha pelo guia da categoria ou pela busca -----
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  screens.topics = function (root, params) {
    const q = (params.get('q') || '').trim(), cats = D.CATEGORIES.filter((c) => D.TOPICS.some((t) => t.cat === c.id)); let cat = params.get('c') || '';
    root.innerHTML = `${cabeca('Quests', { extra: `<form class="search" role="search"><label class="sr-only" for="srch">Buscar quests e rivais</label>${icon('magnifying-glass')}<input id="srch" type="search" placeholder="Buscar quests ou rivais" value="${esc(q)}" autocomplete="off"></form>` })}
      ${faixa(`<nav class="guias" aria-label="Categorias"><button type="button" data-cat="" style="--c:#0A7E73">${Q.guia('tudo', { size: 52 })}<b>Todas</b></button>${cats.map((c) => `<button type="button" data-cat="${c.id}" style="--c:${Q.catCor(c.id)}">${Q.guia(c.id, { size: 52 })}<b>${esc(c.name)}</b></button>`).join('')}</nav>`)}<div id="vit" aria-live="polite"></div>`;
    const vit = $('#vit', root), input = $('#srch', root), grade = (l) => `<div class="cartas">${l.map(carta).join('')}</div>`;
    function draw() {
      const term = norm(input.value.trim()); $$('[data-cat]', root).forEach((b) => b.setAttribute('aria-pressed', String(!term && b.dataset.cat === cat)));
      if (term) {
        const ts = D.TOPICS.filter((t) => norm(t.name).includes(term) || norm(t.full || '').includes(term) || norm(D.CATEGORIES.find((c) => c.id === t.cat).name).includes(term));
        const digits = term.replace(/[\s#]/g, ''), ps = D.PLAYERS.filter((p) => !S().bloqueados.includes(p.id) && (norm(p.name).includes(term) || (/^\d{3,}$/.test(digits) && Q.playerCode(p.id).includes(digits))));
        vit.innerHTML = `<section class="section"><h2 class="h-section">Quests</h2>${ts.length ? grade(ts) : Q.vazio('Nenhuma quest com esse nome. Tente um assunto mais amplo ou <a href="#/sugerir">sugira uma pergunta</a>.')}</section>${ps.length ? `<section class="section"><h2 class="h-section">Rivais</h2><div class="cartao list">${ps.map((p) => `<a class="row-item" href="#/perfil/${p.id}">${avatar(p.id, { size: 56 })}<span class="who"><b>${esc(p.name)} ${flag(p.country)}</b><small>${p.favs.map((f) => esc(topicById[f].name)).join(', ')}</small></span>${icon('caret-right')}</a>`).join('')}</div></section>` : ''}`;
        return;
      }
      if (cat) {
        const c = D.CATEGORIES.find((x) => x.id === cat), l = D.TOPICS.filter((t) => t.cat === cat);
        vit.innerHTML = `<section class="cat-topo" style="--c:${Q.catCor(cat)}">${Q.guia(cat, { size: 116 })}<div><h2 class="titulo">${esc(c.name)}</h2><p>${l.length} quests</p><button type="button" class="btn zap" data-mix="${cat}">${icon('shuffle-fill')}Jogar misturado</button></div></section>${grade(l)}`; return;
      }
      const day = Q.questDoDia(), rec = recommended().slice(0, 8);
      vit.innerHTML = `<section class="cat-topo" style="--c:${Q.catCor(day.cat)}">${Q.baralho(day, { size: 116 })}<div><small>Quest de hoje</small><h2 class="titulo"><a href="#/t/${day.id}">${esc(day.name)}</a></h2><button type="button" class="btn zap" data-quick="${day.id}">Jogar</button></div></section>
        ${rec.length && !Q.isGuest() ? `<section class="section"><h2 class="h-section">Combinam com você</h2>${grade(rec)}</section>` : ''}
        ${cats.map((c) => { const l = D.TOPICS.filter((t) => t.cat === c.id); return `<section class="section" id="cat-${c.id}"><div class="section-head"><h2 class="h-section">${esc(c.name)}</h2>${l.length > 8 ? `<button type="button" class="link-btn" data-cat="${c.id}">Ver as ${l.length}</button>` : ''}</div>${grade(l.slice(0, 8))}</section>`; }).join('')}`;
    }
    const url = () => history.replaceState(history.state, '', '#/topicos' + (input.value ? '?q=' + encodeURIComponent(input.value) : cat ? '?c=' + cat : ''));
    root.addEventListener('click', (e) => {
      const go = e.target.closest('[data-quick]'), mix = e.target.closest('[data-mix]'), c = e.target.closest('[data-cat]');
      if (go) Q.match.start(go.dataset.quick); else if (mix) { Q.jogar(); const sel = document.getElementById('jg-t'); if (sel) sel.value = 'c:' + mix.dataset.mix; }
      else if (c) { cat = c.dataset.cat; input.value = ''; url(); draw(); const b = $(`.guias [data-cat="${cat}"]`, root), g = b.parentNode; g.scrollTo({ left: b.offsetLeft - g.clientWidth / 2 + b.offsetWidth / 2, behavior: calm() ? 'auto' : 'smooth' }); if (!e.target.closest('.guias')) window.scrollTo(0, 0); }
    });
    input.addEventListener('input', () => { draw(); url(); });
    $('form', root).addEventListener('submit', (e) => e.preventDefault());
    ligarFaixas(root); draw(); if (params.has('buscar')) setTimeout(() => input.focus(), 0);
  };

  // ----- Página do tópico -----
  function rankingRows(tid, tab) {
    const s = S(); const me = { id: 'me', xp: Q.myXp(tid) };
    let ids = D.PLAYERS.map((p) => p.id);
    if (tab === 'amigos') ids = ids.filter((id) => s.followsPlayers.includes(id));
    if (tab === 'pais') ids = ids.filter((id) => playerById[id].country === s.me.country);
    const rows = ids.map((id) => ({ id, xp: Q.botXp(playerById[id], tid) })).concat(me).sort((a, b) => b.xp - a.xp);
    const top = rows.slice(0, 10); const myPos = rows.findIndex((r) => r.id === 'me');
    if (myPos >= 10) top.push(rows[myPos]);
    return `<ol class="rank-list">${top.map((r) => { const p = person(r.id), pos = rows.indexOf(r) + 1, L = Q.levelInfo(r.xp).level;
      return `<li class="${r.id === 'me' ? 'me' : ''}"><a href="#/perfil/${r.id}"><span class="pos${pos < 4 ? ' p' + pos : ''}">${pos}</span><span class="foto${pos === 1 ? ' lidera' : ''}">${avatar(r.id)}${pos === 1 ? icon('crown-fill', 'coroa') : ''}</span><span class="who"><span><b>${esc(r.id === 'me' ? 'Você' : p.name)} ${flag(p.country)}</b><small>${esc(Q.titleFor(tid, L))}, nível ${L}</small></span></span><span class="pts">${fmt(r.xp)}</span></a></li>`; }).join('')}</ol>
      ${tab === 'amigos' && ids.length === 0 ? '<p class="muted">Você ainda não segue ninguém. Siga rivais para comparar seus pontos com os deles.</p>' : ''}`;
  }
  screens.topic = function (root, params, tid) {
    const t = topicById[tid]; if (!t) return screens.notFound(root);
    const s = S(); document.documentElement.style.setProperty('--topic', t.color);
    const L = Q.levelInfo(Q.myXp(tid)); const following = s.followsTopics.includes(tid);
    const ts = s.topicStats[tid] || { played: 0, wins: 0 };
    const nq = Q.questionCount(tid);
    let tab = params.get('r') || 'mundo';
    root.innerHTML = `
      <header class="cat-topo quest-topo" style="--c:${Q.catCor(t.cat)}">${Q.baralho(t, { size: 132 })}
        <div><a class="q-volta" href="#/topicos?c=${t.cat}">${esc(D.CATEGORIES.find((c) => c.id === t.cat).name)}</a><h1 class="titulo">${esc(t.full || t.name)}</h1>
        <p>${nq ? `${fmt(nq)} perguntas` : 'Perguntas geradas na hora'}${t.d ? `, ${fmt(t.d[0])} fáceis e ${fmt(t.d[2])} difíceis` : ''}${ts.best ? `. Seu recorde é ${ts.best} pontos` : ''}${ts.played ? `, com ${ts.wins} ${ts.wins === 1 ? 'vitória' : 'vitórias'} em ${ts.played}` : ''}</p>
        <div class="actions"><button class="btn zap xl" data-play>${icon('play-fill')}Duelo</button><button class="btn claro" data-follow aria-pressed="${following}">${following ? icon('check') + 'Seguindo' : 'Seguir'}</button></div></div></header>
      <section class="cartao nivel-linha" aria-label="Seu progresso">${nivel(L.level, { ler: 'Seu nível: ', cls: 'g' })}<div><b>${esc(Q.titleFor(tid, L.level))}</b>${xpBar(L)}</div></section>
      <section class="section"><h2 class="h-section">Outros jeitos de jogar</h2><div class="modos casa">${['amigo', 'relampago', 'vidas', 'turma', 'treino'].map((m) => Q.modoTile(m)).join('')}</div></section>
      <div class="two-col section">
        <section class="cartao"><h2 class="h-section">Ranking</h2><p class="muted nota">Você entre os rivais simulados desta quest.</p>
          <div class="tabs" role="tablist">${[['amigos', 'Seguidos'], ['pais', countryName(s.me.country)], ['mundo', 'Mundo']].map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}">${esc(l)}</button>`).join('')}</div>
          <div id="rank">${rankingRows(tid, tab)}</div></section>
        <section class="cartao"><h2 class="h-section">Suas partidas</h2>${partidas(s.history.filter((h) => h.topic === tid).slice(0, 8), 'Sua primeira partida nesta quest aparece aqui.')}</section>
      </div>`;
    Q.traz(tid).catch(() => { /* tenta de novo ao jogar */ }); Q.ligaModos($('.modos', root), () => ({ tid }));
    $('[data-play]', root).addEventListener('click', () => Q.match.start(tid));
    $('[data-follow]', root).addEventListener('click', (e) => { toggleTopic(tid); pintaSeguir(e.currentTarget, s.followsTopics.includes(tid)); });
    $$('[data-tab]', root).forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; $$('[data-tab]', root).forEach((x) => x.setAttribute('aria-selected', String(x === b))); $('#rank', root).innerHTML = rankingRows(tid, tab); }));
  };

  // ----- Perfil -----
  // Medalhas: [ícone, metal, nome, como ganhar, quanto tem, quanto precisa]
  function medals(st, best) {
    const list = [
      ['trophy-fill', 'bronze', 'Primeira vitória', 'Vença uma partida', st.wins, 1],
      ['medal-fill', 'prata', '10 vitórias', 'Vença 10 partidas', st.wins, 10],
      ['crown-fill', 'ouro', '50 vitórias', 'Vença 50 partidas', st.wins, 50],
      ['fire-fill', 'bronze', 'Embalado', '3 vitórias seguidas', st.bestStreak, 3],
      ['fire-fill', 'ouro', 'Imparável', '7 vitórias seguidas', st.bestStreak, 7],
      ['target-fill', 'prata', 'Gabarito', 'Acerte 7 de 7', st.perfect, 1],
      ['lightning-fill', 'ouro', 'Maratonista', 'Jogue 100 partidas', st.played, 100],
      ['star-fill', 'prata', 'Especialista', 'Nível 10 em uma quest', best, 10]
    ];
    const won = list.filter((m) => m[4] >= m[5]).length;
    return `<section class="section"><div class="section-head"><h2 class="h-section">Medalhas</h2><b class="muted">${won} de ${list.length}</b></div>
      <ul class="medals">${list.map(([ic, metal, n, d, has, need]) => { const ok = has >= need;
        return `<li class="medal ${ok ? metal : 'falta'}"><span class="nivel disc ${ok ? metal : 'falta'}" aria-hidden="true">${Q.escudo}${icon(ic)}</span><p><b>${n}</b><small>${ok ? 'Conquistada' : d}</small></p>${!ok && need > 1 ? `<span class="medal-prog">${has} de ${need}</span>` : ''}</li>`; }).join('')}</ul></section>`;
  }
  // Retrospecto real contra um rival.
  function retrospecto(id) {
    const [v, d, e] = S().rivais[id] || [0, 0, 0];
    const nome = esc(playerById[id].name.split(' ')[0]);
    return v + d + e ? `<div class="retro"><p><span>Você</span><b class="num">${v}</b></p><p class="retro-meio">${v + d + e} ${v + d + e === 1 ? 'partida' : 'partidas'}${e ? `<br>${e} ${e === 1 ? 'empate' : 'empates'}` : ''}</p><p class="r"><span>${nome}</span><b class="num">${d}</b></p></div>`
      : '<p class="muted">Vocês ainda não se enfrentaram.</p>';
  }
  screens.profile = function (root, params, id) {
    const s = S(); id = id || 'me'; const p = person(id); if (!p || (id === 'me' && !s.me)) return screens.notFound(root);
    const mine = id === 'me', G = Q.myGlobal(), st = s.stats, nome = esc(p.name.split(' ')[0]);
    const tops = D.TOPICS.map((t) => ({ t, xp: Q.personXp(id, t.id) })).filter((x) => x.xp > 0).sort((a, b) => b.xp - a.xp);
    const best = tops.length ? Q.levelInfo(tops[0].xp).level : 0;
    const rate = st.played ? Math.round((st.wins / st.played) * 100) : 0, n = s.followsPlayers.length;
    const foot = !mine ? retrospecto(id) : `<dl class="numeros"><div><dt>Vitórias</dt><dd>${fmt(st.wins)}</dd></div><div><dt>Duelos</dt><dd>${fmt(st.played)}</dd></div><div><dt>Aproveitamento</dt><dd>${rate}%</dd></div><div><dt>Maior sequência</dt><dd>${st.bestStreak}</dd></div></dl>`;
    const jogos = s.history.filter((h) => mine || h.opp === id).slice(0, 8), bloq = s.bloqueados.includes(id);
    root.innerHTML = `
      <section class="ficha" aria-label="Ficha de jogador"><div class="ficha-cena">${Q.cenario()}${avatar(id, { size: 200, cara: 'feliz' })}${mine ? `<a class="btn claro sm" href="#/estudio">${icon('t-shirt-fill')}Mudar avatar</a>` : ''}</div>
        <div class="ficha-id"><h1 class="titulo">${esc(p.name)} ${flag(p.country)}</h1>${p.amigo ? '<p><span class="eti">jogou por link</span></p>' : mine ? (Q.isGuest() ? '<p class="muted">Visitante, com o progresso guardado neste navegador</p>' : `<p class="muted">ID ${esc(Q.account.fmtCode(Q.playerCode(id)))}, segue ${n} ${n === 1 ? 'rival' : 'rivais'}</p>`) : '<p><span class="eti">rival simulado</span></p>'}
          ${p.bio ? `<p>${esc(p.bio)}</p>` : mine && !Q.isGuest() ? '<p><a href="#/ajustes">Escreva uma bio</a></p>' : ''}</div>
        <div class="ficha-nv">${nivel(mine ? G.level : best, { cls: 'g' })}<div><b>${mine ? esc(Q.globalTitle(G.level)) : 'Melhor nível'}</b>${mine ? xpBar(G) : ''}</div></div>
        <div class="acts">${p.amigo ? '<a class="btn zap" href="#/amigos">Jogar de novo</a>' : mine ? (Q.isGuest() ? '<button class="btn zap" data-guest-exit>Criar conta</button>' : '<a class="btn ghost" href="#/ajustes">Editar perfil</a>') : bloq ? '<button class="btn" data-desbloq>Desbloquear</button>' :
          `<button class="btn zap" data-challenge>Desafiar</button><button class="btn ghost" data-follow aria-pressed="${isFollowing(id)}">${isFollowing(id) ? icon('check') + 'Seguindo' : 'Seguir'}</button><a class="btn ghost" href="#/mensagens/${id}">Mensagem</a><button class="icon-btn" data-bloq aria-label="Bloquear ${nome}" title="Bloquear">${icon('prohibit-fill')}</button>`}</div>${foot}</section>
      <div class="two-col section"><section><h2 class="h-section">Publicações</h2><div data-posts></div></section>
        <div><section class="cartao"><h2 class="h-section">${mine ? 'Últimas partidas' : `Suas partidas contra ${nome}`}</h2>${partidas(jogos, mine ? 'Suas partidas aparecem aqui.' : `Desafie ${nome} e o placar aparece aqui.`)}</section>
        <section class="cartao"><h2 class="h-section">${mine ? 'Melhores quests' : 'Onde é mais forte'}</h2><div class="ql-lista">${tops.slice(0, 6).map(({ t, xp }) => { const L = Q.levelInfo(xp).level; return `<a class="ql" href="#/t/${t.id}">${badge(t)}<span class="ql-nome"><b>${esc(t.name)}</b><small>${esc(Q.titleFor(t.id, L))}</small></span>${nivel(L, { cls: 'p' })}</a>`; }).join('') || '<p class="muted">As quests em que você tem mais nível ficam aqui.</p>'}</div></section></div></div>
      ${mine ? medals(st, best) : ''}`;
    Q.feed.dePessoa($('[data-posts]', root), id);
    if (bloq) { $('[data-desbloq]', root).addEventListener('click', async () => { await Q.api.pessoas.desbloquear(id); Q.app.route(); }); return; }
    if (!mine && !p.amigo) {
      $('[data-follow]', root).addEventListener('click', (e) => { toggleFollow(id); pintaSeguir(e.currentTarget, isFollowing(id)); });
      $('[data-challenge]', root).addEventListener('click', () => challengeDialog(id));
      $('[data-bloq]', root).addEventListener('click', () => { const d = Q.caixa(`Bloquear ${p.name.split(' ')[0]}?`, `<p>Vocês não se enfrentam mais, e posts e mensagens somem. Dá para desfazer em Ajustes.</p><div class="acts"><button class="btn perigo" data-sim>Bloquear</button><button class="btn ghost" data-x>Cancelar</button></div>`); $('[data-sim]', d).onclick = async () => { d.close(); await Q.api.pessoas.bloquear(id); Q.app.route(); }; });
    }
  };

  // ----- Mensagens -----
  screens.inbox = function (root) {
    const s = S();
    const ids = Object.keys(s.chats).filter((id) => s.chats[id].length).sort((a, b) => s.chats[b].at(-1).ts - s.chats[a].at(-1).ts);
    const others = s.followsPlayers.filter((id) => !ids.includes(id));
    root.innerHTML = `${cabeca('Mensagens')}
      ${ids.length ? `<div class="cartao inbox">${ids.map((id) => { const p = person(id), last = s.chats[id].at(-1), unread = last.from !== 'me' && last.ts > (s.chatRead[id] || 0);
        return `<a href="#/mensagens/${id}" class="${unread ? 'unread' : ''}">${avatar(id)}<span class="who" style="flex:1"><span><b>${esc(p.name)} ${flag(p.country)}</b><span class="preview">${last.from === 'me' ? 'Você: ' : ''}${esc(last.text)}</span></span></span><time>${ago(last.ts)}</time></a>`; }).join('')}</div>`
        : vazio(others.length ? 'Nenhuma conversa ainda. Escolha um rival para começar.' : 'Nenhuma conversa ainda. <a href="#/topicos?buscar=1">Busque um rival</a> e mande a primeira mensagem.')}
      ${others.length ? `<section class="section"><div class="section-head"><h2 class="h-section">Começar conversa</h2></div><div class="cartao inbox">${others.map((id) => `<a href="#/mensagens/${id}">${avatar(id)}<span class="who"><span><b>${esc(person(id).name)} ${flag(person(id).country)}</b><small>${person(id).favs.map((f) => esc(topicById[f].name)).join(', ')}</small></span></span></a>`).join('')}</div></section>` : ''}`;
  };
  screens.chat = function (root, params, id) {
    const s = S(); const p = playerById[id]; if (!p) return screens.notFound(root);
    s.chats[id] = s.chats[id] || []; s.chatRead[id] = Date.now(); Q.save(); Q.app.refreshBadges();
    root.innerHTML = `<div class="chat-head"><a class="icon-btn" href="#/mensagens" aria-label="Voltar">${icon('arrow-left')}</a><a class="who" href="#/perfil/${id}">${avatar(id)}<div><b>${esc(p.name)} ${flag(p.country)}</b><small>${p.favs.map((f) => esc(topicById[f].name)).join(', ')}</small></div></a><button class="btn sm zap" data-challenge>Desafiar</button></div>
      <section class="chat"><div class="chat-log" id="log" aria-live="polite"></div>
      <form class="chat-form"><label class="sr-only" for="msg">Mensagem</label><input id="msg" autocomplete="off" maxlength="500" placeholder="Escreva uma mensagem"><button class="btn" type="submit" aria-label="Enviar">${icon('paper-plane-right')}</button></form></section>`;
    const log = $('#log', root);
    const draw = () => { log.innerHTML = s.chats[id].length ? s.chats[id].map((m) => `<div class="msg ${m.from === 'me' ? 'me' : ''}">${esc(m.text)}</div>`).join('') : `<div class="msg sys">Diga oi para ${esc(p.name.split(' ')[0])}</div>`; log.scrollTop = log.scrollHeight; };
    draw();
    $('[data-challenge]', root).addEventListener('click', () => challengeDialog(id));
    $('form', root).addEventListener('submit', (e) => {
      e.preventDefault(); const inp = $('#msg', root), text = inp.value.trim(); if (!text) return;
      s.chats[id].push({ from: 'me', text, ts: Date.now() }); inp.value = ''; Q.save(); draw();
      const typing = document.createElement('div'); typing.className = 'msg typing'; typing.textContent = 'digitando…';
      setTimeout(() => { if (log.isConnected) { log.append(typing); log.scrollTop = log.scrollHeight; } }, 700);
      setTimeout(() => {
        typing.remove(); s.chats[id].push({ from: id, text: Q.social.reply(id, text), ts: Date.now() });
        if (log.isConnected && location.hash === '#/mensagens/' + id) { s.chatRead[id] = Date.now(); draw(); Q.play('tap'); } else Q.notify('message', { from: id });
        Q.save(); Q.app.refreshBadges();
      }, 1600 + Math.random() * 1600);
    });
    $('#msg', root).focus();
  };

  // ----- Avisos (rota #/notificacoes) -----
  screens.notifs = function (root) {
    const s = S();
    const row = (n) => {
      const p = person(n.from);
      if (n.type === 'challenge') return n.done ? `<div class="row-item">${avatar(p.id, { link: true })}<p><b>${esc(p.name)}</b> te desafiou em ${esc(topicById[n.topic].name)}<time>${ago(n.ts)}</time></p></div>` : duel(n);
      if (n.type === 'feed') return `<a class="row-item ${n.read ? '' : 'unread'}" href="#/feed/${n.post}">${avatar(p.id, { size: 56 })}<p><b>${esc(p.name)}</b> respondeu ao seu post<time>${ago(n.ts)}</time></p>${icon('caret-right')}</a>`;
      if (n.type === 'message') return `<a class="row-item ${n.read ? '' : 'unread'}" href="#/mensagens/${p.id}">${avatar(p.id)}<p><b>${esc(p.name)}</b> te mandou uma mensagem<time>${ago(n.ts)}</time></p>${icon('caret-right')}</a>`;
      return '';
    };
    root.innerHTML = `${cabeca('Avisos')}
      ${s.notifs.length ? `<div class="cartao list">${s.notifs.map(row).join('')}</div>` : vazio('Nenhum aviso. Desafios e mensagens dos rivais aparecem aqui.', 'normal')}`;
    bindChallengeRows(root);
    s.notifs.forEach((n) => { if (n.type !== 'challenge' || n.done) n.read = true; }); Q.save(); Q.app.refreshBadges();
  };

  // ----- Sugerir pergunta -----
  screens.suggest = function (root) {
    const s = S();
    root.innerHTML = `${cabeca('Sugerir pergunta', { sub: 'O jogo ainda não tem servidor: a sugestão fica guardada só neste navegador.' })}
      <form class="form cartao" novalidate>
        <div class="field"><label for="sg-t">Quest</label><select id="sg-t">${D.TOPICS.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="sg-q">Pergunta</label><textarea id="sg-q" rows="2" maxlength="160" required></textarea><span class="hint">Curta e direta: é lida em 10 segundos.</span></div>
        <div class="field"><label for="sg-a">Resposta certa</label><input id="sg-a" maxlength="60" required></div>
        ${[1, 2, 3].map((i) => `<div class="field"><label for="sg-w${i}">Alternativa errada ${i}</label><input id="sg-w${i}" maxlength="60" required></div>`).join('')}
        <p class="err" id="sg-err" role="alert" hidden></p>
        <button class="btn" type="submit">Guardar sugestão</button>
      </form>
      ${s.suggestions.length ? `<section class="section"><div class="section-head"><h2 class="h-section">Suas sugestões</h2></div><div class="list">${s.suggestions.slice().reverse().map((x) => `<div class="row-item">${badge(topicById[x.topic])}<p><b>${esc(x.q)}</b><time>Resposta: ${esc(x.a)}</time></p></div>`).join('')}</div></section>` : ''}`;
    $('form', root).addEventListener('submit', (e) => {
      e.preventDefault(); const v = (id) => $('#' + id, root).value.trim();
      const vals = { topic: v('sg-t'), q: v('sg-q'), a: v('sg-a'), w: [v('sg-w1'), v('sg-w2'), v('sg-w3')] };
      const err = $('#sg-err', root);
      const missing = [['sg-q', 'a pergunta'], ['sg-a', 'a resposta certa'], ['sg-w1', 'a alternativa errada 1'], ['sg-w2', 'a alternativa errada 2'], ['sg-w3', 'a alternativa errada 3']].find(([id]) => !v(id));
      if (missing) { err.textContent = `Preencha ${missing[1]}.`; err.hidden = false; $('#' + missing[0], root).focus(); return; }
      if (new Set([vals.a, ...vals.w].map((x) => x.toLowerCase())).size < 4) { err.textContent = 'As quatro alternativas precisam ser diferentes.'; err.hidden = false; return; }
      s.suggestions.push({ ...vals, ts: Date.now() }); Q.save(); Q.toast('Sugestão guardada'); screens.suggest(root);
    });
  };

  // ----- Ajustes -----
  screens.settings = function (root) {
    const s = S(), guest = Q.isGuest();
    const liga = (k, l, d) => `<div class="switch-row"><label for="sw-${k}"><b>${l}</b><small>${d}</small></label><input class="switch" type="checkbox" id="sw-${k}" data-k="${k}" ${s.settings[k] ? 'checked' : ''}></div>`;
    const volume = (k, l) => `<div class="switch-row"><label for="vl-${k}"><b>${l}</b></label><input class="volume" type="range" id="vl-${k}" data-v="${k}" min="0" max="1" step="0.05" value="${s.settings[k]}"></div>`;
    root.innerHTML = `${cabeca('Ajustes')}<div class="ajustes">
      <section class="cartao"><h2 class="h-section">Som e vibração</h2>${liga('music', 'Música', 'Um fundo calmo, tocado na hora pelo jogo')}${volume('volMus', 'Volume da música')}${liga('sound', 'Efeitos sonoros', 'Acerto, erro, tempo e vitória')}${volume('vol', 'Volume dos efeitos')}${liga('vibra', 'Vibração', 'No celular, ao responder')}</section>
      <section class="cartao"><h2 class="h-section">Partida</h2><fieldset class="field"><legend>Dificuldade das perguntas</legend><div class="seg">${[[0, 'Crescente'], [1, 'Fácil'], [2, 'Média'], [3, 'Difícil']].map(([v, l]) => `<label><input type="radio" name="df" value="${v}"${v === s.settings.dif ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div><small class="muted">Crescente começa leve e aperta no fim. No Desafio do dia é sempre assim, para todos.</small></fieldset>
        ${liga('saiba', 'Curiosidades', 'Depois da resposta, uma frase sobre ela, quando a pergunta tiver')}${liga('segue', 'Avançar sozinho', 'Desligue para ler com calma e seguir no seu toque')}${liga('confirma', 'Confirmar a resposta', 'O primeiro toque marca e o segundo responde')}${liga('falas', 'Reações', 'Balões de fala seus e do rival durante o duelo')}
        <fieldset class="field"><legend>Tempo por pergunta no Treino</legend><div class="seg">${[[0, 'Sem relógio'], [30, '30 s'], [20, '20 s'], [10, '10 s']].map(([v, l]) => `<label><input type="radio" name="tt" value="${v}"${v === s.settings.tempoTreino ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div><small class="muted">No Duelo são sempre 10 segundos, iguais para todos.</small></fieldset></section>
      <section class="cartao"><h2 class="h-section">Aparência e acessibilidade</h2><p>Modo escuro, tamanho do texto, alto contraste, fonte para dislexia, cores para daltonismo, leitura em voz alta e atalhos.</p><div class="acts"><button type="button" class="btn" data-a11y-open>Abrir acessibilidade</button><a class="btn ghost" href="#/estudio">Cor da mesa e avatar</a></div></section>
      <section class="cartao" data-app hidden></section><section class="cartao" data-avisos hidden></section>
      ${guest ? `<section class="cartao"><h2 class="h-section">Conta</h2><p>Você joga como visitante, com o progresso guardado neste navegador. Ao criar uma conta, ele vai junto.</p><button class="btn zap" data-guest-exit>Criar conta</button></section>` : `<section class="cartao"><h2 class="h-section">Avisos</h2>${liga('nChallenges', 'Desafios', 'Quando um rival desafiar você')}${liga('nMessages', 'Mensagens', 'Quando um rival responder')}${liga('nFeed', 'Feed', 'Quando responderem a um post seu')}</section>
      <section class="cartao"><h2 class="h-section">Perfil</h2><form class="form" id="pf" novalidate>
          <div class="field"><label for="st-name">Nome</label><input id="st-name" maxlength="32" value="${esc(s.me.name)}" required><span class="err" hidden id="st-err">O nome não pode ficar vazio.</span></div>
          <div class="field"><label for="st-country">País</label><select id="st-country">${Object.entries(D.COUNTRIES).sort((a, b) => a[1][0].localeCompare(b[1][0])).map(([c, v]) => `<option value="${c}" ${c === s.me.country ? 'selected' : ''}>${esc(v[0])}</option>`).join('')}</select></div>
          <div class="field"><label for="st-bio">Bio</label><textarea id="st-bio" rows="2" maxlength="120">${esc(s.me.bio)}</textarea></div>
          <button class="btn" type="submit">Salvar perfil</button></form></section>
      <section class="cartao"><h2 class="h-section">Pessoas bloqueadas</h2><div data-bloq></div></section>
      <section class="cartao"><h2 class="h-section">Conta</h2>
        ${s.account ? `<dl class="contas"><div><dt>ID</dt><dd>${esc(Q.account.fmtCode(s.account.code))}</dd></div><div><dt>E-mail</dt><dd>${esc(s.account.email || 'Sem e-mail')}</dd></div><div><dt>Entra com</dt><dd>${s.account.provider ? (s.account.provider === 'google' ? 'Google' : 'Facebook') : 'E-mail e senha'}</dd></div></dl>` : ''}
        ${s.account && s.account.password ? `<details class="forgot"><summary>Trocar senha</summary><form class="form" id="pw" novalidate>
          ${field('pw-cur', 'Senha atual', '<div class="input-affix pass"><input id="pw-cur" type="password" autocomplete="current-password"><button type="button" class="reveal" data-reveal aria-controls="pw-cur" aria-pressed="false">Mostrar</button></div>')}
          ${field('pw-new', 'Nova senha', '<div class="input-affix pass"><input id="pw-new" type="password" autocomplete="new-password"><button type="button" class="reveal" data-reveal aria-controls="pw-new" aria-pressed="false">Mostrar</button></div>', 'Pelo menos 8 caracteres, com letras e números.')}
          <button class="btn" type="submit">Salvar nova senha</button></form></details>` : ''}
        <p class="muted">Seu progresso fica salvo neste navegador.</p>
        <div class="acts">${s.account ? `<button class="btn" data-logout>${icon('sign-out')}Sair</button>` : ''}<button class="btn ghost" data-baixa>Baixar meus dados</button><button class="btn ghost perigo-t" data-reset>Apagar conta</button></div></section>`}</div>`;
    revealToggle(root);
    $$('[data-k]', root).forEach((i) => i.addEventListener('change', () => { s.settings[i.dataset.k] = i.checked; Q.save(); if (i.dataset.k === 'sound' && i.checked) Q.play('right'); if (i.dataset.k === 'music') Q.musica(); if (i.dataset.k === 'vibra' && i.checked) Q.vibra(40); }));
    $$('[data-v]', root).forEach((i) => { i.addEventListener('input', () => { s.settings[i.dataset.v] = +i.value; if (i.dataset.v === 'volMus') Q.musica(); }); i.addEventListener('change', () => { Q.save(); if (i.dataset.v === 'vol') Q.play('right'); }); });
    $$('[name=tt]', root).forEach((i) => i.addEventListener('change', () => { s.settings.tempoTreino = +i.value; Q.save(); }));
    $$('[name=df]', root).forEach((i) => i.addEventListener('change', () => { s.settings.dif = +i.value; Q.save(); }));
    Q.instala.cartao($('[data-app]', root)); Q.instala.avisos($('[data-avisos]', root));
    if (guest) return;
    const bq = $('[data-bloq]', root), pinta = async () => { const l = await Q.api.pessoas.bloqueados(); bq.innerHTML = l.length ? `<div class="list">${l.map((a) => `<div class="row-item">${Q.boneco(a.visual, { size: 48 })}<span class="who"><b>${esc(a.nome)}</b></span><button type="button" class="btn ghost sm" data-d="${a.id}">Desbloquear</button></div>`).join('')}</div>` : '<p class="muted">Ninguém bloqueado.</p>'; };
    bq.addEventListener('click', async (e) => { const b = e.target.closest('[data-d]'); if (b) { await Q.api.pessoas.desbloquear(b.dataset.d); pinta(); } }); pinta();
    const lo = $('[data-logout]', root); if (lo) lo.addEventListener('click', () => { Q.account.logout(); location.hash = ''; Q.app.boot(); });
    const pw = $('#pw', root);
    if (pw) pw.addEventListener('submit', async (e) => {
      e.preventDefault(); showErr('pw-cur', ''); showErr('pw-new', '');
      const msg = await Q.account.changePassword($('#pw-cur').value, $('#pw-new').value);
      if (msg) { const cur = /atual/.test(msg); showErr(cur ? 'pw-cur' : 'pw-new', msg); return; }
      Q.toast('Senha alterada'); screens.settings(root);
    });
    $('#pf', root).addEventListener('submit', (e) => {
      e.preventDefault(); const n = $('#st-name', root).value.trim();
      if (!n) { $('#st-err', root).hidden = false; $('#st-name', root).focus(); return; }
      Object.assign(s.me, { name: n, country: $('#st-country', root).value, bio: $('#st-bio', root).value.trim() });
      Q.save(); Q.app.renderSide(); Q.toast('Perfil salvo');
    });
    $('[data-baixa]', root).addEventListener('click', () => { const { account, ...d } = s, a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })); a.download = 'quest-meus-dados.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });
    $('[data-reset]', root).addEventListener('click', () => { const d = Q.caixa('Apagar a conta?', '<p>Nível, moedas, avatar, posts e partidas somem deste navegador. Não dá para desfazer.</p><div class="acts"><button class="btn perigo" data-sim>Apagar tudo</button><button class="btn ghost" data-x>Cancelar</button></div>'); $('[data-sim]', d).onclick = () => { d.close(); Q.account.logout(); Q.reset(); location.hash = ''; Q.app.boot(); }; });
  };

  screens.notFound = function (root) {
    root.innerHTML = `${cabeca('Página não encontrada')}<div class="vazio">${Q.orbi('triste', { size: 130 })}<p>O endereço mudou ou nunca existiu.</p><p><a class="btn" href="#/inicio">Voltar ao início</a></p></div>`;
  };

  Q.screens = screens;
  Q.challengeDialog = challengeDialog;
  Q.toggleFollow = toggleFollow;
  Q.isFollowing = isFollowing;
})();
