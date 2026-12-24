/* Quest — telas (exceto a partida): vitrine, início, tópico, perfil, mensagens, notificações, ajustes. */
(function () {
  'use strict';
  const { D, $, $$, esc, icon, flag, avatar, tile, badge, ago, fmt, topicById, playerById, person, countryName } = Q;
  const S = () => Q.S;

  // ---------- Helpers de dados ----------
  const calm = () => document.documentElement.classList.contains('a11y-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  function myTopics() { return S().followsTopics.map((id) => topicById[id]).filter(Boolean); }
  function recommended() {
    // tópicos das mesmas categorias dos seus interesses que você ainda não segue
    const cats = new Set(S().interests.map((id) => topicById[id].cat));
    const pool = D.TOPICS.filter((t) => !S().followsTopics.includes(t.id));
    return pool.filter((t) => cats.has(t.cat)).concat(pool.filter((t) => !cats.has(t.cat))).slice(0, 24);
  }
  // Quest do dia: sorteada pela data, igual para todo mundo.
  function questOfDay() { const d = new Date(); return Q.pick(D.TOPICS, Q.rng(`dia:${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`)); }
  function biggest() { return D.TOPICS.slice().sort((a, b) => Q.questionCount(b.id) - Q.questionCount(a.id)).slice(0, 24); }
  // ---------- Partidas jogadas ----------
  const RES = { win: 'Vitória', lose: 'Derrota', draw: 'Empate' };
  // Cada partida é uma faixa na cor da quest, com o resultado e o placar.
  function partidas(list, vazio) {
    if (!list.length) return `<p class="vazio">${vazio}</p>`;
    return `<ul class="partidas">${list.map((h) => { const t = topicById[h.topic], p = playerById[h.opp]; if (!t || !p) return '';
      const nome = p.name.split(' ')[0];
      return `<li><a class="partida on-color${Q.tom(t.color)}" href="#/t/${t.id}" style="--topic:${t.color}">
        <span class="partida-nome"><b>${esc(t.name)}</b><small>${RES[h.res]} contra ${esc(nome)}, ${ago(h.ts)}</small></span>
        <span class="partida-placar"><span class="sr-only">Placar: </span>${h.my} <i aria-hidden="true">×</i><span class="sr-only"> a </span> ${h.their}</span></a></li>`; }).join('')}</ul>`;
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

  // ---------- Desafiar: escolha de tópico ----------
  function challengeDialog(pid) {
    const p = playerById[pid];
    const order = p.favs.map((id) => topicById[id]).concat(D.TOPICS.filter((t) => !p.favs.includes(t.id)));
    const dlg = document.createElement('dialog'); dlg.className = 'card';
    dlg.style.cssText = 'padding:24px;max-width:520px;width:calc(100% - 32px);border:0;border-radius:var(--r-lg);background:var(--surface);color:var(--ink)';
    dlg.innerHTML = `<div class="page-head" style="margin-bottom:16px;flex-wrap:nowrap"><h2 class="h-section">Desafiar ${esc(p.name.split(' ')[0])} em…</h2><button class="icon-btn" data-x aria-label="Fechar">${icon('x')}</button></div>
      <div class="grid-tiles">${order.map((t) => `<button class="pick" data-t="${t.id}" title="${esc(t.full || t.name)}" style="--c:${t.color}" aria-pressed="false">${Q.piece(t)}${esc(t.name)}</button>`).join('')}</div>`;
    document.body.append(dlg); dlg.showModal();
    dlg.addEventListener('close', () => dlg.remove());
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg || e.target.closest('[data-x]')) return dlg.close();
      const b = e.target.closest('[data-t]'); if (b) { dlg.close(); Q.match.start(b.dataset.t, { opponent: pid, direct: true }); }
    });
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
    root.innerHTML = `<div class="entrada">
      <section class="entrada-jogo"><span class="logo"><span class="logo-mark" aria-hidden="true"></span>Quest</span>
        <h1><span>Sete perguntas. </span><span>Dez segundos cada. </span><span>A última vale o dobro.</span></h1>
        <p class="entrada-frase">Jogue, aprenda e evolua a cada pergunta.</p>
        <button type="button" class="btn zap xl" data-guest>${icon('lightning-fill')}Jogar sem conta</button>
      </section>
      <section class="entrada-conta"><div>
        <h2>Entre para guardar seu nível</h2>
        ${socialBlock('ou')}
        <button type="button" class="btn ghost block" data-email>${MAIL_ICO}Criar conta com e-mail</button>
        <p class="onb-alt">Já tem uma conta com e-mail? <button type="button" class="link-btn" data-login>Entrar</button></p>
        <p class="onb-alt">Por enquanto, os rivais são simulados pelo jogo.</p>
        ${testButton()}
      </div></section></div>`;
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
      <h1 class="h-display">Bem-vindo de volta</h1></div>
      <form class="card form" style="padding:24px" novalidate>
        <div class="linked">${avatar('me', { size: 40 })}<p><b>${esc(s.me.name)}</b><small>ID ${esc(A.fmtCode(a.code))}</small></p></div>
        ${a.password ? `
          ${field('l-id', 'E-mail ou ID', `<input id="l-id" required autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(a.email)}">`)}
          ${field('l-pass', 'Senha', `<div class="input-affix pass"><input id="l-pass" type="password" required autocomplete="current-password"><button type="button" class="reveal" data-reveal aria-controls="l-pass" aria-pressed="false">Mostrar</button></div>`)}
          <button class="btn xl block" type="submit">Entrar</button>`
        : socialBlock('', a.provider)}
        <button type="button" class="btn ghost block" data-guest>${icon('lightning')}Jogar sem conta</button>
        ${testButton()}
        <details class="forgot"><summary>Esqueceu a senha ou não é você?</summary>
          <p class="muted">Como o jogo ainda não tem servidor, não dá para recuperar a senha por e-mail. O jeito é criar uma conta nova, o que apaga o progresso salvo neste navegador.</p>
          <button type="button" class="btn ghost block" data-new>Criar uma conta nova</button>
        </details>
      </form></div></div>`;
    const done = () => { document.body.classList.remove('onb-mode'); Q.app.boot(location.hash || '#/inicio'); };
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
      if (!armed) { armed = true; nb.textContent = 'Toque de novo para apagar e recomeçar'; nb.style.setProperty('--b', 'var(--bad)'); nb.style.setProperty('--b-deep', 'var(--bad-deep)'); nb.style.setProperty('--fg', 'var(--paper)'); return; }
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
      <h1 class="h-display">Entrar</h1></div>
      <form class="card form" style="padding:24px" novalidate>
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
      <div class="guest-entry"><button type="button" class="btn ghost block" data-guest>${icon('lightning')}Jogar sem conta</button><small>Contra um robô de treino. Nada fica salvo.</small></div>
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
    root.querySelectorAll('[data-guest]').forEach((b) => b.addEventListener('click', () => { Q.startGuest(); document.body.classList.remove('onb-mode'); location.hash = '#/inicio'; Q.app.boot('#/inicio'); }));
  }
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
    const draft = { name: '', code: '', email: '', birth: '', country: 'br', topics: [], follow: [], provider: '', providerId: '', photo: '', password: null };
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
          <div class="onb-nav"><button type="button" class="btn ghost sm" data-welcome>${icon('arrow-left')}Voltar</button></div>
          <div class="onb-hero"><h1 class="h-display">${social ? 'Falta pouco' : 'Crie sua conta'}</h1>
          <p class="muted">${social ? `Nome, e-mail e foto vieram do ${provName(draft.provider)}. Confira e complete o resto.` : 'Com e-mail e senha. Leva menos de um minuto.'}</p></div>
          ${steps(0)}
          <form class="card form" style="padding:24px" novalidate>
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
          <div class="onb-hero"><h1 class="h-display">Do que você manja?</h1><p class="muted">Escolha pelo menos 3. Elas aparecem primeiro no seu Início.</p></div>
          ${steps(1)}${stepNav()}
          ${D.CATEGORIES.map((c) => { const list = D.TOPICS.filter((t) => t.cat === c.id); if (!list.length) return ''; return `<section class="pick-cat"><h2 class="pick-cat-name">${esc(c.name)} <small class="muted">${list.length}</small></h2><div class="pick-grid">${list.map((t, i) => `<button class="pick" data-t="${t.id}" title="${esc(t.full || t.name)}" style="--c:${t.color}" aria-pressed="${draft.topics.includes(t.id)}"${i >= 9 && !draft.topics.includes(t.id) ? ' hidden' : ''}>${Q.piece(t)}${esc(t.name)}<span class="tick">${icon('check')}</span></button>`).join('')}</div>${list.length > 9 ? `<button type="button" class="btn sm ghost more-btn" data-pick-more>Ver mais ${list.length - 9} ${list.length === 10 ? 'quest' : 'quests'}</button>` : ''}</section>`; }).join('')}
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
        const byTopic = D.PLAYERS.filter((p) => p.favs.some((f) => draft.topics.includes(f)));
        const sugg = (byTopic.length ? byTopic : D.PLAYERS).slice(0, 8);
        if (!draft.followSet) { draft.follow = sugg.slice(0, 4).map((p) => p.id); draft.followSet = true; }
        root.innerHTML = `<div class="onb"><div class="onb-card">
          <div class="onb-hero"><h1 class="h-display">Rivais das suas quests</h1><p class="muted">Cada um é bom em alguns assuntos. Siga os que você quer ter por perto no ranking.</p></div>
          ${steps(2)}${stepNav()}
          <div class="card list" style="padding:8px">${sugg.map((p) => `<div class="row-item">${avatar(p.id)}<p class="who"><span><b>${esc(p.name)} ${flag(p.country)}</b><small>${p.favs.map((f) => esc(topicById[f].name)).join(', ')}</small></span></p><button class="btn sm ${draft.follow.includes(p.id) ? 'on' : ''}" data-f="${p.id}" aria-pressed="${draft.follow.includes(p.id)}">${draft.follow.includes(p.id) ? 'Seguindo' : 'Seguir'}</button></div>`).join('')}</div>
          <button class="btn zap xl block" data-done>Começar a jogar</button></div></div>`;
        $('.onb', root).addEventListener('click', (e) => {
          const b = e.target.closest('[data-f]'); if (!b || step !== 2) return;
          const id = b.dataset.f, i = draft.follow.indexOf(id); if (i >= 0) draft.follow.splice(i, 1); else draft.follow.push(id);
          const on = i < 0; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Seguindo' : 'Seguir';
        });
        $('[data-done]', root).addEventListener('click', finish);
        $('[data-back]', root).addEventListener('click', () => { step = 1; render(); });
        $('[data-skip]', root).addEventListener('click', () => { draft.follow = []; finish(); });
      }
    }
    function finish() {
      const s = S();
      s.me = { name: draft.name, code: draft.code, email: draft.email, birth: draft.birth, provider: draft.provider, photo: draft.photo, country: draft.country, color: Q.pick(['#E5484D', '#3E63DD', '#2B9A66', '#8E4EC6', '#DC5E1E', '#0D8FB8']), bio: '', createdAt: Date.now() };
      s.account = { code: draft.code, email: draft.email, provider: draft.provider, providerId: draft.providerId, password: draft.password, createdAt: Date.now() };
      Q.account.startSession();
      s.interests = draft.topics.slice(); s.followsTopics = draft.topics.slice(); s.followsPlayers = draft.follow.slice();
      // boas-vindas: um primeiro desafio
      const chPool = D.PLAYERS.filter((p) => p.favs.some((f) => draft.topics.includes(f)));
      const ch = Q.pick(chPool.length ? chPool : D.PLAYERS);
      Q.notify('challenge', { from: ch.id, topic: ch.favs.find((f) => draft.topics.includes(f)) || ch.favs[0] });
      Q.save(); document.body.classList.remove('onb-mode'); Q.app.boot('#/inicio');
    }
    render();
  };

  // ----- Início: palco da quest + desafios + quests + partidas -----
  function xpBar(l) {
    return `<div class="stage-xp"><b><span class="sr-only">Nível </span>${l.level}</b><div class="bar" role="progressbar" aria-label="XP até o próximo nível" aria-valuemin="0" aria-valuemax="${l.need}" aria-valuenow="${l.into}"><i style="width:${(l.pct * 100).toFixed(1)}%"></i></div><b aria-hidden="true">${l.level + 1}</b><small>Faltam ${fmt(l.need - l.into)} XP para o nível ${l.level + 1}</small></div>`;
  }
  // O palco: a quest como peça grande, com o nível e um só botão amarelo.
  function stage(t, { kicker, sub, lvl }) {
    return `<section class="stage on-color${Q.tom(t.color)}" style="--topic:${t.color}" aria-label="${esc(kicker)}">
        <div class="stage-body"><p>${esc(kicker)}</p><h2${/\S{10,}/.test(t.name) ? ' class="longo"' : ''}><a href="#/t/${t.id}">${esc(t.name)}</a></h2><p class="stage-sub">${esc(sub)}</p></div>
        <span class="stage-art" aria-hidden="true">${icon(t.icon + '-fill')}</span>
        ${lvl ? xpBar(lvl) : ''}
        <button type="button" class="btn zap xl" data-quick="${t.id}">${icon('lightning-fill')}Jogar</button>
      </section>`;
  }
  function duel(n) {
    const p = person(n.from), me = S().me, t = topicById[n.topic];
    return `<article class="duel" data-ch="${n.id}">
        <div class="duel-top" style="--c1:${me.color};--c2:${p.color}">
          <span class="duel-side${Q.tom(me.color)}">${avatar('me')}<b>Você</b></span><span class="vs" aria-label="contra">VS</span>
          <span class="duel-side r${Q.tom(p.color)}">${avatar(p.id, { link: true })}<b>${esc(p.name.split(' ')[0])}</b></span></div>
        <div class="duel-foot">${badge(t, 40)}<p><b>${esc(t.name)}</b><time>${ago(n.ts)}</time></p>
          <span class="acts"><button class="btn zap" data-accept>Aceitar</button><button class="btn ghost" data-decline aria-label="Recusar desafio">${icon('x')}</button></span></div>
      </article>`;
  }

  // ----- Modo visitante: início de demonstração -----
  const GUEST_DEMO = ['capitais', 'cinema', 'futebol', 'animais', 'espaco', 'series'];
  function guestHome(root) {
    const demo = topicById[Q.pick(GUEST_DEMO)];
    root.innerHTML = `
      <h1 class="sr-only">Início</h1>
      ${stage(demo, { kicker: 'Partida de demonstração', sub: 'Contra o Robô de Treino, em cerca de 2 minutos' })}
      <section class="section regras"><h2 class="h-section">Como funciona</h2>
        <p>Cada partida tem sete perguntas, com dez segundos para cada uma.</p>
        <p>Quanto antes você acertar, mais pontos leva: até 20. Errar não tira nada.</p>
        <p>A sétima vale o dobro, então dá para virar no fim.</p></section>
      <section class="section"><div class="section-head"><h2 class="h-section">Escolha uma quest para testar</h2><a href="#/topicos">Ver todas</a></div>
        ${faixa(`<div class="rail">${D.TOPICS.filter((t) => GUEST_DEMO.includes(t.id) || S().followsTopics.includes(t.id)).map((t) => tile(t)).join('')}</div>`)}</section>
      <section class="section convite"><div><h2 class="h-section">Quer guardar seu nível?</h2>
        <p>Com uma conta, o jogo salva XP, títulos e medalhas, e sorteia entre ${D.PLAYERS.length} rivais em vez de um só. A conta fica neste navegador.</p></div>
        <button class="btn" data-guest-exit>Criar conta</button></section>`;
    root.querySelector('[data-quick]').addEventListener('click', () => Q.match.start(demo.id));
    ligarFaixas(root);
  }
  const LOCKED = { perfil: 'Perfis', mensagens: 'Mensagens', notificacoes: 'Avisos', sugerir: 'Sugerir perguntas', ajustes: 'Ajustes' };
  screens.guestLocked = function (root, what) {
    root.innerHTML = `<div class="card empty">${icon('user-plus')}<h1 class="h-section">${esc(LOCKED[what] || 'Esta página')} só com uma conta</h1>
      <p class="muted">No modo visitante dá para jogar contra o Robô de Treino e ver as quests. Perfis, mensagens, desafios e o resto ficam liberados quando você cria uma conta.</p>
      <p style="margin-top:16px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button class="btn" data-guest-exit>Criar conta</button><a class="btn ghost" href="#/inicio">Voltar ao início</a></p></div>`;
  };

  screens.home = function (root) {
    if (Q.isGuest()) { guestHome(root); return; }
    const s = S();
    const last = topicById[s.lastTopic] || myTopics()[0] || D.TOPICS[0];
    const lvl = Q.levelInfo(Q.myXp(last.id));
    const challenges = s.notifs.filter((n) => n.type === 'challenge' && !n.done).slice(0, 3);
    root.innerHTML = `
      <h1 class="sr-only">Início</h1>
      ${stage(last, { kicker: s.lastTopic ? 'Continue de onde parou' : 'Comece por aqui', sub: Q.titleFor(last.id, lvl.level), lvl })}
      ${challenges.length ? `<section class="section" data-duels><div class="section-head"><h2 class="h-section">${challenges.length === 1 ? 'Você foi desafiado' : 'Desafios para você'}</h2></div><div class="duels">${challenges.map((n) => duel(n)).join('')}</div></section>` : ''}
      <section class="section"><div class="section-head"><h2 class="h-section">Suas quests</h2><a href="#/topicos">Ver todas</a></div>
        ${faixa(`<div class="rail">${myTopics().map((t) => tile(t, { prog: true })).join('') || '<p class="muted">As quests que você seguir ficam aqui.</p>'}</div>`)}</section>
      ${s.history.length ? `<section class="section"><div class="section-head"><h2 class="h-section">Últimas partidas</h2></div>${partidas(s.history.slice(0, 5))}</section>` : ''}`;
    root.querySelector('[data-quick]').addEventListener('click', () => Q.match.start(last.id));
    ligarFaixas(root);
    bindChallengeRows(root);
  };
  function challengeRow(n) {
    const p = person(n.from), t = topicById[n.topic];
    return `<div class="row-item" data-ch="${n.id}">${avatar(p.id, { link: true })}<p><b>${esc(p.name)}</b> te desafiou em <b style="color:${t.color}">${esc(t.name)}</b><time>${ago(n.ts)}</time></p>
      <span class="acts"><button class="btn sm zap" data-accept>Aceitar</button><button class="btn sm ghost" data-decline aria-label="Recusar desafio">${icon('x')}</button></span></div>`;
  }
  function bindChallengeRows(root) {
    root.addEventListener('click', (e) => {
      const row = e.target.closest('[data-ch]'); if (!row) return;
      const n = S().notifs.find((x) => x.id === row.dataset.ch); if (!n) return;
      if (e.target.closest('[data-accept]')) { n.done = n.read = true; Q.save(); Q.match.start(n.topic, { opponent: n.from, direct: true, accepted: true }); }
      else if (e.target.closest('[data-decline]')) { n.done = n.read = true; Q.save(); const duels = row.closest('[data-duels]'); row.remove(); if (duels && !$('[data-ch]', duels)) duels.remove(); Q.app.refreshBadges(); }
    });
  }

  // ----- Vitrine de tópicos -----
  screens.topics = function (root, params) {
    const q = (params.get('q') || '').trim();
    root.innerHTML = `
      <div class="page-head"><h1 class="h-display">Quests</h1></div>
      <form class="search" role="search"><label class="sr-only" for="srch">Buscar quests e rivais</label>${icon('magnifying-glass')}<input id="srch" type="search" placeholder="Buscar quests ou rivais" value="${esc(q)}" autocomplete="off"></form>
      <div id="vit"></div>`;
    const vit = $('#vit', root), input = $('#srch', root);
    const open = new Set();
    // Cada prateleira mostra uma fileira (duas no celular); "Ver mais" abre o resto.
    function fitRows() {
      vit.querySelectorAll('.grid-tiles[data-row]').forEach((g) => {
        const id = g.dataset.row, tiles = [...g.children], btn = vit.querySelector(`[data-more="${id}"]`);
        const cols = getComputedStyle(g).gridTemplateColumns.split(' ').filter(Boolean).length || 6;
        const show = cols < 5 ? cols * 2 : cols, isOpen = open.has(id), rest = tiles.length - show;
        tiles.forEach((t, i) => { t.hidden = !isOpen && i >= show; });
        if (!btn) return;
        btn.hidden = rest <= 0;
        btn.textContent = isOpen ? 'Ver menos' : `Ver mais ${rest}`;
        btn.setAttribute('aria-expanded', String(isOpen)); btn.setAttribute('aria-label', `${btn.textContent}: ${btn.dataset.nome}`);
      });
    }
    let fitCols = 0;
    new ResizeObserver(() => { const g = vit.querySelector('.grid-tiles[data-row]'); if (!g) return; const n = getComputedStyle(g).gridTemplateColumns.split(' ').length; if (n !== fitCols) { fitCols = n; fitRows(); } }).observe(vit);
    function draw() {
      const term = input.value.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
      const norm = (s) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
      if (term) {
        const ts = D.TOPICS.filter((t) => norm(t.name).includes(term) || norm(t.full || '').includes(term) || norm(D.CATEGORIES.find((c) => c.id === t.cat).name).includes(term));
        const digits = term.replace(/[\s#]/g, '');
        const ps = D.PLAYERS.filter((p) => norm(p.name).includes(term) || (/^\d{3,}$/.test(digits) && Q.playerCode(p.id).includes(digits)));
        vit.innerHTML = `<section class="shelf"><div class="section-head"><h2 class="h-section">Quests</h2></div>${ts.length ? `<div class="grid-tiles">${ts.map((t) => tile(t)).join('')}</div>` : '<p class="vazio">Nenhuma quest com esse nome. <a href="#/sugerir">Sugira uma pergunta</a> ou busque por um assunto mais amplo.</p>'}</section>
          <section class="shelf"><div class="section-head"><h2 class="h-section">Rivais</h2></div>${ps.length ? `<div class="list">${ps.map((p) => `<a class="row-item" href="#/perfil/${p.id}" style="text-decoration:none">${avatar(p.id)}<p class="who"><span><b>${esc(p.name)} ${flag(p.country)}</b><small>${p.favs.map((f) => esc(topicById[f].name)).join(', ')}</small></span></p>${icon('caret-right')}</a>`).join('')}</div>` : '<p class="vazio">Nenhum rival com esse nome.</p>'}</section>`;
        return;
      }
      const shelf = (id, title, list, { prog = false, count = '' } = {}) => list.length ? `<section class="shelf" id="${id}"><div class="section-head"><h2 class="h-section">${esc(title)}${count}</h2><button type="button" class="btn sm ghost" data-more="${id}" data-nome="${esc(title)}" hidden></button></div><div class="grid-tiles" data-row="${id}">${list.map((t) => tile(t, { prog })).join('')}</div></section>` : '';
      const cats = D.CATEGORIES.map((c) => ({ c, list: D.TOPICS.filter((t) => t.cat === c.id) })).filter((x) => x.list.length);
      const chips = faixa(`<nav class="cat-chips" aria-label="Ir para categoria">${cats.map(({ c, list }) => `<a href="#cat-${c.id}" data-jump="${c.id}">${esc(c.name)} <small>${list.length}</small></a>`).join('')}</nav>`);
      const totalQ = D.TOPICS.reduce((n, t) => n + ((D.Q[t.id] || []).length), 0);
      const day = questOfDay(), dayXp = Q.myXp(day.id), dayLvl = Q.levelInfo(dayXp), nDay = Q.questionCount(day.id);
      vit.innerHTML = `<p class="muted cat-total">${D.TOPICS.length.toLocaleString('pt-BR')} quests e ${totalQ.toLocaleString('pt-BR')} perguntas</p>` + chips + `<section class="dia on-color${Q.tom(day.color)}" style="--topic:${day.color}" aria-label="Quest do dia">${icon(day.icon + '-fill')}<div><p>Quest do dia</p><h2><a href="#/t/${day.id}">${esc(day.name)}</a></h2><p>${dayXp ? `${esc(Q.titleFor(day.id, dayLvl.level))}, nível ${dayLvl.level}` : nDay ? `${nDay} perguntas para estrear` : 'Você ainda não jogou esta'}</p></div><button type="button" class="btn zap" data-quick="${day.id}">${icon('lightning-fill')}Jogar</button></section>` + shelf('sec-suas', 'Suas quests', myTopics(), { prog: true }) + shelf('sec-para-voce', 'Recomendados para você', recommended()) + shelf('sec-maiores', 'Com mais perguntas', biggest()) +
        cats.map(({ c, list }) => shelf('cat-' + c.id, c.name, list, { count: ` <small>${list.length}</small>` })).join('');
      ligarFaixas(vit);
      fitRows();
    }
    vit.addEventListener('click', (e) => {
      const go = e.target.closest('[data-quick]'); if (go) { Q.match.start(go.dataset.quick); return; }
      const m = e.target.closest('[data-more]');
      if (m) { const id = m.dataset.more; if (open.has(id)) open.delete(id); else open.add(id); fitRows(); if (!open.has(id)) m.closest('.shelf').scrollIntoView({ block: 'nearest' }); return; }
      const j = e.target.closest('[data-jump]');
      if (j) { e.preventDefault(); const sc = vit.querySelector('#cat-' + j.dataset.jump); if (sc) sc.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }); }
    });
    input.addEventListener('input', () => { draw(); history.replaceState(null, '', '#/topicos' + (input.value ? '?q=' + encodeURIComponent(input.value) : '')); });
    $('form', root).addEventListener('submit', (e) => e.preventDefault());
    draw();
    if (params.has('buscar')) setTimeout(() => input.focus(), 0);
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
      return `<li class="${r.id === 'me' ? 'me' : ''}"><a href="#/perfil/${r.id}"><span class="pos">${pos}</span>${avatar(r.id)}<span class="who"><span><b>${esc(r.id === 'me' ? 'Você' : p.name)} ${flag(p.country)}</b><small>${esc(Q.titleFor(tid, L))}, nível ${L}</small></span></span><span class="pts">${fmt(r.xp)}</span></a></li>`; }).join('')}</ol>
      ${tab === 'amigos' && ids.length === 0 ? '<p class="vazio">Você ainda não segue ninguém. Siga rivais para comparar seus pontos com os deles.</p>' : ''}`;
  }
  screens.topic = function (root, params, tid) {
    const t = topicById[tid]; if (!t) return screens.notFound(root);
    const s = S(); document.documentElement.style.setProperty('--topic', t.color);
    const L = Q.levelInfo(Q.myXp(tid)); const following = s.followsTopics.includes(tid);
    const ts = s.topicStats[tid] || { played: 0, wins: 0 };
    const nq = Q.questionCount(tid);
    let tab = params.get('r') || 'mundo';
    root.innerHTML = `
      <header class="topic-hero on-color${Q.tom(t.color)}">
        <div class="row">${badge(t)}<div><p>${esc(D.CATEGORIES.find((c) => c.id === t.cat).name)}</p><h1>${esc(t.full || t.name)}</h1>
          <div class="stats"><span>${nq ? `${fmt(nq)} perguntas` : 'Perguntas geradas na hora'}</span><span>${ts.best ? `Seu recorde: ${ts.best} pontos` : 'Sem recorde ainda'}</span></div></div></div>
        <div class="actions"><button class="btn zap xl" data-play>${icon('lightning-fill')}Jogar</button>
          <button class="btn follow ${following ? 'on' : ''}" data-follow aria-pressed="${following}">${following ? icon('check') + 'Seguindo' : icon('plus') + 'Seguir'}</button></div>
      </header>
      <section class="card progress-card" aria-label="Seu progresso">
        <div class="top"><div class="lvl-row"><span class="lvl-num"><span class="sr-only">Seu nível: </span>${L.level}</span><b>${esc(Q.titleFor(tid, L.level))}</b></div>
          <div style="text-align:right"><b>${ts.wins}</b> <span class="muted">${ts.wins === 1 ? 'vitória' : 'vitórias'}</span><br><b>${ts.played}</b> <span class="muted">${ts.played === 1 ? 'partida' : 'partidas'}</span></div></div>
        <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${L.need}" aria-valuenow="${L.into}" aria-label="XP até o próximo nível"><i style="width:${(L.pct * 100).toFixed(1)}%"></i></div>
        <small class="muted">${fmt(L.need - L.into)} XP para o nível ${L.level + 1}${L.level < 22 ? `. Próximo título no nível ${D.TITLE_BANDS.find((b) => b > L.level)}` : ''}</small>
      </section>
      <div class="two-col section">
        <section><div class="section-head"><h2 class="h-section">Ranking</h2></div><p class="muted nota">Sua posição entre os rivais desta quest.</p>
          <div class="tabs" role="tablist">${[['amigos', 'Seguidos'], ['pais', countryName(s.me.country)], ['mundo', 'Mundo']].map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}">${esc(l)}</button>`).join('')}</div>
          <div id="rank">${rankingRows(tid, tab)}</div></section>
        <section><div class="section-head"><h2 class="h-section">Suas partidas</h2></div>${partidas(s.history.filter((h) => h.topic === tid).slice(0, 8), 'Sua primeira partida nesta quest aparece aqui.')}</section>
      </div>`;
    $('[data-play]', root).addEventListener('click', () => Q.match.start(tid));
    $('[data-follow]', root).addEventListener('click', () => { toggleTopic(tid); screens.topic(root, params, tid); });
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
        return `<li class="medal ${ok ? metal : 'falta'}"><span class="disc" aria-hidden="true">${icon(ic)}</span><b>${n}</b><small>${ok ? 'Conquistada' : d}</small>${!ok && need > 1 ? `<span class="medal-prog"><span class="bar" aria-hidden="true"><i style="width:${(has / need * 100).toFixed(0)}%"></i></span>${has} de ${need}</span>` : ''}</li>`; }).join('')}</ul></section>`;
  }
  // Retrospecto real contra um rival.
  function retrospecto(id) {
    const [v, d, e] = S().rivais[id] || [0, 0, 0], n = (q, um, varios) => `<p><b>${fmt(q)}</b> ${q === 1 ? um : varios}</p>`;
    return v + d + e ? n(v, 'vitória sua', 'vitórias suas') + n(d, 'derrota sua', 'derrotas suas') + (e ? n(e, 'empate', 'empates') : '') : '<p>Vocês ainda não se enfrentaram.</p>';
  }
  screens.profile = function (root, params, id) {
    const s = S(); id = id || 'me'; const p = person(id); if (!p || (id === 'me' && !s.me)) return screens.notFound(root);
    const mine = id === 'me', G = Q.myGlobal(), st = s.stats, nome = esc(p.name.split(' ')[0]);
    const tops = D.TOPICS.map((t) => ({ t, xp: Q.personXp(id, t.id) })).filter((x) => x.xp > 0).sort((a, b) => b.xp - a.xp);
    const best = tops.length ? Q.levelInfo(tops[0].xp).level : 0;
    const rate = st.played ? Math.round((st.wins / st.played) * 100) : 0, n = s.followsPlayers.length;
    const foot = !mine ? retrospecto(id) : st.played ? `<p><b>${fmt(st.wins)}</b> ${st.wins === 1 ? 'vitória' : 'vitórias'}</p><p><b>${fmt(st.played)}</b> ${st.played === 1 ? 'partida' : 'partidas'}</p><p><b>${rate}%</b> de vitórias</p><p><b>${st.bestStreak}</b> ${st.bestStreak === 1 ? 'melhor sequência' : 'seguidas no recorde'}</p>` : '<p>Nenhuma partida ainda. <a href="#/inicio">Jogue a primeira</a> e a carta começa a contar.</p>';
    const jogos = s.history.filter((h) => mine || h.opp === id).slice(0, 8);
    root.innerHTML = `
      <section class="pcard on-color${Q.tom(p.color)}" style="--topic:${p.color}" aria-label="Carta de jogador">
        ${avatar(id)}<div class="pcard-id"><h1>${esc(p.name)}</h1>
          <p>${flag(p.country, true)} ${esc(countryName(p.country))}</p>
          ${p.bio ? `<p>${esc(p.bio)}</p>` : mine ? '<p><a href="#/ajustes">Adicione uma bio</a></p>' : ''}</div>
        <p class="pcard-lvl"><span>${mine ? esc(Q.globalTitle(G.level)) : 'Melhor nível'}</span><b>${mine ? '<span class="sr-only">Nível </span>' : ''}${mine ? G.level : best}</b></p>
        ${mine ? xpBar(G) : ''}
        <div class="pcard-acts">${mine ? `<a class="btn follow" href="#/ajustes">${icon('pencil-simple')}Editar perfil</a><span>ID ${esc(Q.account.fmtCode(Q.playerCode(id)))}</span><span>Você segue ${n} ${n === 1 ? 'rival' : 'rivais'}</span>` :
          `<button class="btn zap" data-challenge>${icon('sword')}Desafiar</button>
           <button class="btn follow ${isFollowing(id) ? 'on' : ''}" data-follow aria-pressed="${isFollowing(id)}">${isFollowing(id) ? icon('check') + 'Seguindo' : icon('user-plus') + 'Seguir'}</button>
           <a class="btn follow" href="#/mensagens/${id}">${icon('chat-circle')}Mensagem</a>`}</div>
        <div class="pcard-foot">${foot}</div>
      </section>
      <div class="two-col section">
        <section><div class="section-head"><h2 class="h-section">${mine ? 'Últimas partidas' : `Suas partidas contra ${nome}`}</h2></div>
          ${partidas(jogos, mine ? 'Suas partidas aparecem aqui.' : `Desafie ${nome} e o placar aparece aqui.`)}</section>
        <section><div class="section-head"><h2 class="h-section">${mine ? 'Melhores quests' : 'Onde é mais forte'}</h2></div>
          <div class="best-topics">${tops.slice(0, 6).map(({ t, xp }) => { const L = Q.levelInfo(xp).level; return `<a class="best-topic" href="#/t/${t.id}" style="--c:${t.color}">${badge(t)}<span><b>${esc(t.name)}</b><br><span class="muted">${esc(Q.titleFor(t.id, L))}</span></span><span class="lv"><span class="sr-only">Nível </span>${L}</span></a>`; }).join('') || '<p class="vazio">As quests em que você tem mais nível ficam aqui.</p>'}</div>
        </section>
      </div>
      ${mine ? medals(st, best) : ''}`;
    if (!mine) {
      $('[data-follow]', root).addEventListener('click', () => { toggleFollow(id); screens.profile(root, params, id); });
      $('[data-challenge]', root).addEventListener('click', () => challengeDialog(id));
    }
  };

  // ----- Mensagens -----
  screens.inbox = function (root) {
    const s = S();
    const ids = Object.keys(s.chats).filter((id) => s.chats[id].length).sort((a, b) => s.chats[b].at(-1).ts - s.chats[a].at(-1).ts);
    const others = s.followsPlayers.filter((id) => !ids.includes(id));
    root.innerHTML = `<div class="page-head"><h1 class="h-display">Mensagens</h1></div>
      ${ids.length ? `<div class="card inbox" style="padding:8px">${ids.map((id) => { const p = person(id), last = s.chats[id].at(-1), unread = last.from !== 'me' && last.ts > (s.chatRead[id] || 0);
        return `<a href="#/mensagens/${id}" class="${unread ? 'unread' : ''}">${avatar(id)}<span class="who" style="flex:1"><span><b>${esc(p.name)} ${flag(p.country)}</b><span class="preview">${last.from === 'me' ? 'Você: ' : ''}${esc(last.text)}</span></span></span><time>${ago(last.ts)}</time></a>`; }).join('')}</div>`
        : `<p class="vazio">${others.length ? 'Nenhuma conversa ainda. Escolha um rival para começar.' : 'Nenhuma conversa ainda. <a href="#/topicos">Busque um rival</a> e mande a primeira mensagem.'}</p>`}
      ${others.length ? `<section class="section"><div class="section-head"><h2 class="h-section">Começar conversa</h2></div>${faixa(`<div class="rail" style="grid-auto-columns:88px">${others.map((id) => `<a class="tile" href="#/mensagens/${id}">${avatar(id, { size: 64 })}<span>${esc(person(id).name.split(' ')[0])}</span></a>`).join('')}</div>`)}</section>` : ''}`;
    ligarFaixas(root);
  };
  screens.chat = function (root, params, id) {
    const s = S(); const p = playerById[id]; if (!p) return screens.notFound(root);
    s.chats[id] = s.chats[id] || []; s.chatRead[id] = Date.now(); Q.save(); Q.app.refreshBadges();
    root.innerHTML = `<section class="card chat">
      <div class="chat-head"><a class="icon-btn" href="#/mensagens" aria-label="Voltar">${icon('arrow-left')}</a><a class="who" href="#/perfil/${id}">${avatar(id)}<div><b>${esc(p.name)} ${flag(p.country)}</b><small>${p.favs.map((f) => esc(topicById[f].name)).join(', ')}</small></div></a><button class="btn sm zap" data-challenge>${icon('sword')}Desafiar</button></div>
      <div class="chat-log" id="log" aria-live="polite"></div>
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
      if (n.type === 'challenge') return n.done ? `<div class="row-item">${avatar(p.id, { link: true })}<p><b>${esc(p.name)}</b> te desafiou em ${esc(topicById[n.topic].name)}<time>${ago(n.ts)}</time></p></div>` : challengeRow(n);
      if (n.type === 'message') return `<a class="row-item ${n.read ? '' : 'unread'}" href="#/mensagens/${p.id}" style="text-decoration:none">${avatar(p.id)}<p><b>${esc(p.name)}</b> te mandou uma mensagem<time>${ago(n.ts)}</time></p>${icon('caret-right')}</a>`;
      return '';
    };
    root.innerHTML = `<div class="page-head"><h1 class="h-display">Avisos</h1></div>
      ${s.notifs.length ? `<div class="card list" style="padding:8px">${s.notifs.map(row).join('')}</div>` : '<p class="vazio">Nenhum aviso. Desafios e mensagens dos rivais aparecem aqui.</p>'}`;
    bindChallengeRows(root);
    s.notifs.forEach((n) => { if (n.type !== 'challenge' || n.done) n.read = true; }); Q.save(); Q.app.refreshBadges();
  };

  // ----- Sugerir pergunta -----
  screens.suggest = function (root) {
    const s = S();
    root.innerHTML = `<div class="page-head"><h1 class="h-display">Sugerir pergunta</h1></div><p class="muted nota">O jogo ainda não tem servidor: a sugestão fica guardada só neste navegador.</p>
      <form class="card form" style="padding:24px" novalidate>
        <div class="field"><label for="sg-t">Quest</label><select id="sg-t">${D.TOPICS.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="sg-q">Pergunta</label><textarea id="sg-q" rows="2" maxlength="160" required></textarea><span class="hint">Curta e direta: é lida em 10 segundos.</span></div>
        <div class="field"><label for="sg-a">Resposta certa</label><input id="sg-a" maxlength="60" required></div>
        ${[1, 2, 3].map((i) => `<div class="field"><label for="sg-w${i}">Alternativa errada ${i}</label><input id="sg-w${i}" maxlength="60" required></div>`).join('')}
        <p class="err" id="sg-err" role="alert" hidden></p>
        <button class="btn" type="submit">Guardar sugestão</button>
      </form>
      ${s.suggestions.length ? `<section class="section"><div class="section-head"><h2 class="h-section">Suas sugestões</h2></div><div class="card list" style="padding:8px">${s.suggestions.slice().reverse().map((x) => `<div class="row-item">${badge(topicById[x.topic])}<p><b>${esc(x.q)}</b><time>Resposta: ${esc(x.a)}</time></p></div>`).join('')}</div></section>` : ''}`;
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
    const s = S(); const colors = ['#E5484D', '#DC5E1E', '#E8860B', '#2B9A66', '#0E9888', '#0D8FB8', '#3E63DD', '#6E56CF', '#8E4EC6', '#D6409F', '#1C1B22'];
    root.innerHTML = `<div class="page-head"><h1 class="h-display">Ajustes</h1></div>
      <section class="card" style="padding:24px"><h2 class="h-section" style="margin-bottom:16px">Perfil</h2>
        <form class="form" id="pf" novalidate>
          <div class="field"><label for="st-name">Nome</label><input id="st-name" maxlength="32" value="${esc(s.me.name)}" required><span class="err" hidden id="st-err">O nome não pode ficar vazio.</span></div>
          <div class="field"><label for="st-country">País</label><select id="st-country">${Object.entries(D.COUNTRIES).sort((a, b) => a[1][0].localeCompare(b[1][0])).map(([c, v]) => `<option value="${c}" ${c === s.me.country ? 'selected' : ''}>${esc(v[0])}</option>`).join('')}</select></div>
          <div class="field"><label for="st-bio">Bio</label><textarea id="st-bio" rows="2" maxlength="120">${esc(s.me.bio)}</textarea></div>
          <fieldset class="field" style="border:0;padding:0;margin:0"><legend style="font-weight:750;font-size:var(--t-14);margin-bottom:6px">Cor do avatar</legend><div class="colors">${colors.map((c) => `<label><input type="radio" name="clr" value="${c}" ${c === s.me.color ? 'checked' : ''}><span style="--c:${c}"></span><span class="sr-only">${c}</span></label>`).join('')}</div></fieldset>
          <button class="btn" type="submit">Salvar perfil</button>
        </form></section>
      <section class="card section" style="padding:8px 24px"><h2 class="h-section" style="margin:16px 0 0">Som e avisos</h2>
        ${[['sound', 'Efeitos sonoros', 'Acerto, erro, tempo e vitória'], ['nChallenges', 'Desafios', 'Quando um rival desafiar você'], ['nMessages', 'Mensagens', 'Quando um rival responder']].map(([k, l, d]) => `<div class="switch-row"><label for="sw-${k}"><b>${l}</b>${d ? `<br><span class="muted">${d}</span>` : ''}</label><input class="switch" type="checkbox" id="sw-${k}" data-k="${k}" ${s.settings[k] ? 'checked' : ''}></div>`).join('')}
      </section>
      <section class="card section a11y-card" style="padding:24px"><h2 class="h-section" style="margin-bottom:8px">Aparência e acessibilidade</h2>
        <p class="muted">Modo escuro, tamanho do texto, alto contraste, fonte para dislexia, cores para daltonismo, leitura em voz alta e atalhos de teclado.</p>
        <button type="button" class="btn ghost" data-a11y-open>Abrir painel de acessibilidade</button></section>
      <section class="card section" style="padding:24px"><h2 class="h-section" style="margin-bottom:8px">Conta</h2>
        ${s.account ? `<dl class="acct"><div><dt>ID</dt><dd>${esc(Q.account.fmtCode(s.account.code))}</dd></div><div><dt>E-mail</dt><dd>${esc(s.account.email || 'Sem e-mail')}</dd></div><div><dt>Entra com</dt><dd>${s.account.provider ? (s.account.provider === 'google' ? 'Google' : 'Facebook') : 'E-mail e senha'}</dd></div></dl>` : ''}
        ${s.account && s.account.password ? `<details class="forgot" style="margin-bottom:16px"><summary>Trocar senha</summary><form class="form" id="pw" novalidate style="margin-top:12px">
          ${field('pw-cur', 'Senha atual', '<div class="input-affix pass"><input id="pw-cur" type="password" autocomplete="current-password"><button type="button" class="reveal" data-reveal aria-controls="pw-cur" aria-pressed="false">Mostrar</button></div>')}
          ${field('pw-new', 'Nova senha', '<div class="input-affix pass"><input id="pw-new" type="password" autocomplete="new-password"><button type="button" class="reveal" data-reveal aria-controls="pw-new" aria-pressed="false">Mostrar</button></div>', 'Pelo menos 8 caracteres, com letras e números.')}
          <button class="btn" type="submit">Salvar nova senha</button></form></details>` : ''}
        <p class="muted" style="margin-bottom:16px">Seu progresso fica salvo neste navegador.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${s.account ? `<button class="btn" data-logout>${icon('sign-out')}Sair</button>` : ''}<button class="btn ghost" data-reset>${icon('x-circle')}Apagar conta e progresso</button></div></section>`;
    revealToggle(root);
    const lo = $('[data-logout]', root);
    if (lo) lo.addEventListener('click', () => { Q.account.logout(); location.hash = ''; Q.app.boot(); });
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
      Object.assign(s.me, { name: n, country: $('#st-country', root).value, bio: $('#st-bio', root).value.trim(), color: ($('input[name=clr]:checked', root) || {}).value || s.me.color });
      Q.save(); Q.app.renderSide(); Q.toast('Perfil salvo');
    });
    $$('[data-k]', root).forEach((i) => i.addEventListener('change', () => { s.settings[i.dataset.k] = i.checked; Q.save(); if (i.dataset.k === 'sound' && i.checked) Q.play('right'); }));
    const rb = $('[data-reset]', root); let armed = false;
    rb.addEventListener('click', () => {
      if (!armed) { armed = true; rb.innerHTML = icon('x-circle') + 'Toque de novo para confirmar'; rb.style.setProperty('--b', 'var(--bad)'); rb.style.setProperty('--b-deep', 'var(--bad-deep)'); rb.style.setProperty('--fg', 'var(--paper)'); setTimeout(() => { if (rb.isConnected && armed) { armed = false; screens.settings(root); } }, 4000); return; }
      Q.account.logout(); Q.reset(); location.hash = ''; Q.app.boot();
    });
  };

  screens.notFound = function (root) {
    root.innerHTML = `<div class="card empty">${icon('magnifying-glass')}<p>Página não encontrada.</p><p style="margin-top:16px"><a class="btn" href="#/inicio">Voltar ao início</a></p></div>`;
  };

  Q.screens = screens;
  Q.challengeDialog = challengeDialog;
  Q.toggleFollow = toggleFollow;
  Q.isFollowing = isFollowing;
})();
