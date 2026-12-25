/* Quest — modo escuro e acessibilidade.
   Um painel (botão ao lado do de idioma, no menu lateral e em Ajustes)
   com: tema (automático, claro, escuro), tamanho do texto, alto contraste, fonte para
   dislexia, mais espaço no texto, leitura das perguntas em voz alta, modos para daltonismo,
   reduzir animações e foco do teclado destacado. O tempo por pergunta é fixo (10 s) para
   todos e não é mais ajustável aqui.
   As escolhas ficam em localStorage ('quest:a11y') e viram classes e atributos no <html>
   (estilos em css/acessibilidade.css). Este arquivo carrega no <head> para aplicar o tema
   antes de a página aparecer, sem piscar claro. Os textos do painel são escritos em
   português e o js/idioma.js os traduz junto com o resto da tela. */
(function () {
  'use strict';
  const KEY = 'quest:a11y';
  const DEF = { theme: 'auto', size: 100, contrast: false, dys: false, space: false, speak: false, cvd: 'none', calm: false, focus: false };
  const html = document.documentElement;
  const darkMq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  let P = load();
  save(); // regrava sem chaves antigas (ex.: o tempo por pergunta que saiu do painel)

  function load() {
    let p = {};
    try { p = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* sem storage */ }
    // só aceita as opções que existem hoje (descarta, por exemplo, o antigo 'time')
    const out = Object.assign({}, DEF); Object.keys(DEF).forEach((k) => { if (k in p) out[k] = p[k]; });
    return out;
  }
  function save() {
    const diff = {}; Object.keys(DEF).forEach((k) => { if (P[k] !== DEF[k]) diff[k] = P[k]; });
    try { if (Object.keys(diff).length) localStorage.setItem(KEY, JSON.stringify(diff)); else localStorage.removeItem(KEY); } catch (e) { /* sem storage */ }
  }
  const isDark = () => P.theme === 'dark' || (P.theme === 'auto' && !!(darkMq && darkMq.matches));

  function apply() {
    html.dataset.theme = isDark() ? 'dark' : 'light';
    html.style.fontSize = P.size !== 100 ? P.size + '%' : '';
    html.classList.toggle('a11y-contrast', !!P.contrast);
    html.classList.toggle('a11y-dys', !!P.dys);
    html.classList.toggle('a11y-space', !!P.space);
    html.classList.toggle('a11y-calm', !!P.calm);
    html.classList.toggle('a11y-focus', !!P.focus);
    if (P.cvd && P.cvd !== 'none') html.dataset.cvd = P.cvd; else delete html.dataset.cvd;
    let m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = isDark() ? (P.contrast ? '#000000' : '#2B1C2E') : '#FFF0D2';
    if (!P.speak && window.speechSynthesis) speechSynthesis.cancel();
    refreshButtons();
  }
  apply();
  if (darkMq) (darkMq.addEventListener ? darkMq.addEventListener('change', apply) : darkMq.addListener(apply));

  /* ---------- Ícones (traço, mesmo peso dos Phosphor do jogo) ---------- */
  const I = {
    access: '<circle cx="12" cy="4.6" r="2" fill="currentColor" stroke="none"/><path d="M4.5 8.6 12 10l7.5-1.4M12 10v4.6m0 0-3.2 6.2M12 14.6l3.2 6.2"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>',
    auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17A8.5 8.5 0 0 0 12 3.5Z" fill="currentColor"/>',
    check: '<path d="M5 12.5 10 17.5 19 7"/>',
    xs: '<path d="M7 7l10 10M17 7 7 17"/>'
  };
  const svg = (n, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

  /* ---------- Painel ---------- */
  const THEMES = [['auto', 'Automático', 'auto'], ['light', 'Modo claro', 'sun'], ['dark', 'Modo escuro', 'moon']];
  const SIZES = [[100, 'Normal', 14], [115, 'Grande', 18], [130, 'Maior', 22], [150, 'Enorme', 27]];
  const CVD = [['none', 'Padrão'], ['rg', 'Vermelho e verde'], ['by', 'Azul e amarelo'], ['mono', 'Tons de cinza']];
  const themeName = () => (THEMES.find((t) => t[0] === P.theme) || THEMES[0])[1];

  const seg = (name, legend, help, opts) => `<fieldset class="a11y-field"><legend>${legend}${help ? `<small>${help}</small>` : ''}</legend>
    <div class="a11y-seg">${opts.map((o) => `<label><input type="radio" name="a11y-${name}" value="${o.value}" data-pref="${name}"><span>${o.inner}</span></label>`).join('')}</div></fieldset>`;
  const sw = (k, label, help) => `<div class="a11y-row"><label for="a11y-${k}">${label}${help ? `<small>${help}</small>` : ''}</label>
    <input class="switch" type="checkbox" id="a11y-${k}" data-pref="${k}"></div>`;

  let dlg, opener;
  function build() {
    dlg = document.createElement('dialog');
    dlg.className = 'a11y-dlg';
    dlg.setAttribute('aria-labelledby', 'a11y-title');
    dlg.innerHTML = `
      <div class="a11y-head">
        <span class="a11y-badge">${svg('access')}</span>
        <div><h2 id="a11y-title">Acessibilidade</h2><p>Deixe o Quest do seu jeito. Fica salvo neste navegador.</p></div>
        <button type="button" class="icon-btn" data-close aria-label="Fechar">${svg('x')}</button>
      </div>
      <div class="a11y-scroll">
        <section aria-labelledby="a11y-s1"><h3 id="a11y-s1">Aparência</h3>
          ${seg('theme', 'Tema', 'Automático segue o modo claro ou escuro do seu aparelho.', THEMES.map(([v, l, ic]) => ({ value: v, inner: `${svg(ic)}${l}` })))}
          ${seg('size', 'Tamanho do texto', '', SIZES.map(([v, l, px]) => ({ value: v, inner: `<b class="aa" style="font-size:${px}px" aria-hidden="true">A</b><span class="sr-only">${l}</span>` })))}
          ${sw('contrast', 'Alto contraste', 'Textos cinza e bordas ficam mais fortes.')}
        </section>
        <section aria-labelledby="a11y-s2"><h3 id="a11y-s2">Leitura</h3>
          ${sw('dys', 'Fonte para dislexia', 'Usa a fonte OpenDyslexic nos textos e nas perguntas.')}
          ${sw('space', 'Mais espaço no texto', 'Mais espaço entre letras, palavras e linhas.')}
          ${sw('speak', 'Ler as perguntas em voz alta', 'Na partida, lê a pergunta, as alternativas e se você acertou, no idioma escolhido.')}
        </section>
        <section aria-labelledby="a11y-s3"><h3 id="a11y-s3">Cores</h3>
          ${seg('cvd', 'Daltonismo', 'Troca as cores de certo e errado. A resposta errada também ganha listras.', CVD.map(([v, l]) => ({ value: v, inner: l })))}
          <div class="a11y-swatch" aria-hidden="true"><i class="ok">${svg('check')}Certo</i><i class="bad">${svg('xs')}Errado</i></div>
        </section>
        <section aria-labelledby="a11y-s4"><h3 id="a11y-s4">Movimento</h3>
          ${sw('calm', 'Reduzir animações', 'Tira balanços, confetes e transições.')}
        </section>
        <section aria-labelledby="a11y-s5"><h3 id="a11y-s5">Teclado</h3>
          ${sw('focus', 'Destacar o foco do teclado', 'Contorno amarelo bem visível no botão selecionado.')}
          <dl class="a11y-keys">
            <div><dt><kbd>Tab</kbd> <kbd>Shift</kbd>+<kbd>Tab</kbd></dt><dd>Anda pelos botões e links</dd></div>
            <div><dt><kbd>Enter</kbd> <kbd>Espaço</kbd></dt><dd>Aperta o botão selecionado</dd></div>
            <div><dt><kbd>A</kbd> a <kbd>D</kbd> ou <kbd>1</kbd> a <kbd>4</kbd></dt><dd>Escolhe a resposta na partida</dd></div>
            <div><dt><kbd>Esc</kbd></dt><dd>Fecha janelas e o menu, ou sai da partida</dd></div>
          </dl>
        </section>
      </div>
      <div class="a11y-foot">
        <button type="button" class="btn ghost sm" data-reset>Restaurar padrão</button>
        <button type="button" class="btn sm" data-done>Pronto</button>
      </div>`;
    document.body.append(dlg);
    dlg.addEventListener('change', (e) => {
      const el = e.target; const k = el.dataset && el.dataset.pref; if (!k) return;
      if (el.type === 'checkbox') P[k] = el.checked;
      else P[k] = typeof DEF[k] === 'number' ? +el.value : el.value;
      save(); apply();
      if (k === 'speak' && P.speak) say('Leitura em voz alta ligada.');
    });
    dlg.querySelector('[data-close]').addEventListener('click', close);
    dlg.querySelector('[data-done]').addEventListener('click', close);
    dlg.querySelector('[data-reset]').addEventListener('click', () => { P = Object.assign({}, DEF); save(); apply(); sync(); announce('Preferências restauradas.'); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
    dlg.addEventListener('close', () => { if (opener && opener.isConnected) opener.focus(); });
  }
  function sync() {
    dlg.querySelectorAll('[data-pref]').forEach((el) => {
      const v = P[el.dataset.pref];
      if (el.type === 'checkbox') el.checked = !!v; else el.checked = String(v) === el.value;
    });
  }
  function open(e) {
    if (!dlg) build();
    opener = (e && e.currentTarget instanceof Element) ? e.currentTarget : document.activeElement;
    sync();
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    const first = dlg.querySelector('input[name="a11y-theme"]:checked'); if (first) first.focus();
  }
  function close() { if (dlg && dlg.open) dlg.close(); else if (dlg) dlg.removeAttribute('open'); }

  /* ---------- Botões ---------- */
  const LABEL = 'Acessibilidade e modo escuro';
  function makeBtn(cls) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.dataset.a11yBtn = '';
    b.setAttribute('aria-label', LABEL); b.title = LABEL;
    b.innerHTML = svg('access');
    b.addEventListener('click', open);
    return b;
  }
  function refreshButtons() {
    document.querySelectorAll('.a11y-now').forEach((n) => { n.textContent = themeName(); });
  }
  function placeButtons() {
    if (!document.body) return;
    if (!document.querySelector('.a11y-fab')) document.body.append(makeBtn('a11y-fab'));
    const side = document.getElementById('side');
    if (side && side.firstElementChild && !side.querySelector('[data-a11y-btn]')) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'a11y-side'; b.dataset.a11yBtn = '';
      b.innerHTML = `${svg('access')}<span>Acessibilidade</span><b class="a11y-now"></b>`;
      b.addEventListener('click', open);
      const lang = side.querySelector('.lang-side'), foot = side.querySelector('.side-foot');
      if (lang) lang.after(b); else if (foot) foot.before(b); else side.append(b);
    }
    // O botão flutuante fica à esquerda do de idioma, qualquer que seja a largura dele.
    const lf = document.querySelector('.lang-fab');
    if (lf && lf.offsetWidth) html.style.setProperty('--lang-w', lf.offsetWidth + 'px');
    refreshButtons();
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-a11y-open]'); if (b) { e.preventDefault(); open({ currentTarget: b }); } });

  /* ---------- Leitor de tela e leitura em voz alta ---------- */
  let live;
  function announce(msg) {
    if (!live) { live = document.createElement('div'); live.className = 'sr-only'; live.setAttribute('aria-live', 'assertive'); live.setAttribute('role', 'status'); document.body.append(live); }
    live.textContent = '';
    setTimeout(() => { live.textContent = msg; }, 60);
  }
  function voiceLang() {
    const c = (window.QLang && QLang.current()) || 'pt-BR';
    return ({ iw: 'he', jw: 'jv', 'fa-AF': 'fa' })[c] || c;
  }
  function say(text) {
    if (!P.speak || !window.speechSynthesis || !text) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voiceLang(); u.rate = 1;
    const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith(u.lang.toLowerCase().split('-')[0]));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  // Texto de um elemento sem os avatares e ícones (as iniciais "RT" não devem ser lidas).
  const clean = (el) => {
    if (!el) return '';
    const c = el.cloneNode(true); c.querySelectorAll('.avatar, .mark, .tecla, svg').forEach((x) => x.remove());
    return c.textContent.replace(/\s+/g, ' ').trim();
  };
  // Acompanha a partida: pergunta nova e resposta revelada.
  let lastQ = null, lastReveal = null, qTimer = 0;
  function watchMatch() {
    const m = document.querySelector('.match');
    if (!m) { if (lastQ) { lastQ = null; lastReveal = null; if (window.speechSynthesis) speechSynthesis.cancel(); } return; }
    const h = m.querySelector('.question h2');
    if (h && h !== lastQ) {
      lastQ = h; lastReveal = null;
      clearTimeout(qTimer);
      // espera um pouco para a tradução (se houver) trocar o texto antes da leitura
      qTimer = setTimeout(() => {
        if (!h.isConnected) return;
        const opts = [...m.querySelectorAll('.ans')].map(clean).join('. ');
        say(`${clean(h)}. ${opts}`);
      }, 350);
    }
    const right = m.querySelector('.ans.right');
    if (right && right !== lastReveal) {
      lastReveal = right;
      const mine = m.querySelector('.ans .mine');
      const ansText = clean(right).replace(/^Opção \d+:\s*/, '');
      const msg = !mine ? `Tempo esgotado. A resposta certa é: ${ansText}.`
        : mine.closest('.ans') === right ? 'Certo!' : `Errado. A resposta certa é: ${ansText}.`;
      announce(msg);
      setTimeout(() => say(live ? live.textContent || msg : msg), 120);
    }
  }

  /* ---------- Início ---------- */
  let pending = false;
  function onMutate() {
    if (pending) return; pending = true;
    requestAnimationFrame(() => {
      pending = false;
      const side = document.getElementById('side');
      if (!document.querySelector('.a11y-fab') || (side && side.firstElementChild && !side.querySelector('[data-a11y-btn]'))) placeButtons();
      else { const lf = document.querySelector('.lang-fab'); if (lf && lf.offsetWidth) html.style.setProperty('--lang-w', lf.offsetWidth + 'px'); }
      watchMatch();
    });
  }
  function init() {
    placeButtons();
    new MutationObserver(onMutate).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', onMutate);
  }

  window.QA11y = {
    open, prefs: () => Object.assign({}, P),
    set(k, v) { if (k in DEF) { P[k] = v; save(); apply(); if (dlg) sync(); } }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
