/* Quest — a partida 1x1: sorteio do rival, confronto, 7 perguntas, resultado e revisão dos erros. */
(function () {
  'use strict';
  const { D, $, $$, esc, icon, flag, avatar, badge, nivel, conta, calm, topicById, playerById, person, clamp } = Q;

  const DURATION = 10000;        // ms por pergunta
  const ROUNDS = 7;
  let M = null;                  // partida corrente

  const wait = (ms) => new Promise((res) => { const id = setTimeout(res, ms); M && M.timers.push(id); });

  function chooseOpponent() {
    const target = clamp(.5 + Q.myGlobal().level * .025, .5, .86);
    const pool = D.PLAYERS.map((p) => ({ p, w: 1 / (.06 + Math.abs(p.skill - target)) }));
    let r = Math.random() * pool.reduce((a, x) => a + x.w, 0);
    for (const x of pool) { r -= x.w; if (r <= 0) return x.p; }
    return pool[0].p;
  }

  function start(tid, opts = {}) {
    if (M) return;
    const t = topicById[tid]; if (!t) return;
    const root = document.createElement('div');
    root.className = 'match on-color' + Q.tom(t.color); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', `Partida de ${t.full || t.name}`);
    root.style.setProperty('--topic', t.color);
    root.innerHTML = '<div class="match-inner"></div>';
    document.body.append(root); // quem trava a rolagem do fundo é o CSS, enquanto .match existir
    M = { t, root, inner: $('.match-inner', root), opp: Q.isGuest() ? playerById.robo : opts.opponent ? playerById[opts.opponent] : null, opts, timers: [], raf: 0, phase: 'seek', alive: true, back: document.activeElement, hash: location.hash, keyHandler: null };
    M.keyHandler = (e) => onKey(e);
    document.addEventListener('keydown', M.keyHandler);
    seek();
  }

  function close(to) {
    if (!M) return;
    M.alive = false; M.timers.forEach(clearTimeout); cancelAnimationFrame(M.raf);
    document.removeEventListener('keydown', M.keyHandler);
    // sai com uma transição curta; a partir daqui não recebe toque nem trava a página
    const r = M.root; if (calm()) r.remove(); else { r.classList.add('saindo'); r.inert = true; setTimeout(() => r.remove(), 220); }
    // avisos de rodada que estavam na tela na hora da saída (versões antigas os punham no body)
    document.querySelectorAll('.round-flash, .final-banner').forEach((el) => el.remove());
    const back = M.back; const tid = M.t.id; M = null;
    const target = to || location.hash || '#/t/' + tid;
    if (location.hash === target) Q.app.route(); else location.hash = target;
    if (!to && back && back.isConnected) back.focus({ preventScroll: true });
  }
  // Botão Voltar do navegador durante a partida. Devolve true se a tela pode mudar.
  function voltou() {
    if (location.hash === M.hash) return true; // foi o próprio jogo que trocou a tela de fundo
    if (M.phase !== 'q' && M.phase !== 'reveal') { close(location.hash || '#/inicio'); return true; }
    history.pushState(history.state, '', M.hash || '#/inicio'); askQuit(); return false;
  }

  function topBar(extra = '') {
    return `<div class="bar-top"><span class="t">${badge(M.t)}${esc(M.t.name)}</span>${extra}<button class="icon-btn" data-quit aria-label="Sair da partida">${icon('x')}</button></div>`;
  }
  function bindQuit() { const b = $('[data-quit]', M.inner); if (b) b.onclick = () => askQuit(); }

  // ---------- 1. Sorteio do rival ----------
  // Por enquanto os rivais são simulados, então a espera é curta.
  async function seek() {
    const me = M, nome = me.opp && esc(me.opp.name.split(' ')[0]);
    me.inner.innerHTML = `${topBar()}
      <div class="seek" aria-live="polite">
        ${Q.orbi('pensa', { size: 168, cls: 'orbi-float' })}
        <div><h2>${me.opp && me.opp.bot ? 'Preparando o Robô de Treino' : me.opp ? `Chamando ${nome}` : 'Sorteando um rival'}</h2>
        <p>${me.opp && me.opp.bot ? 'No modo visitante, o rival é sempre ele.' : `Partida de ${esc(me.t.name)}. Por enquanto, os rivais são simulados pelo jogo.`}</p></div>
        <button class="btn light" data-cancel>Cancelar</button>
      </div>`;
    bindQuit(); $('[data-cancel]', me.inner).onclick = () => close();
    $('[data-cancel]', me.inner).focus();
    await wait(1300);
    if (!me.alive) return;
    if (!me.opp) me.opp = chooseOpponent();
    Q.play('found');
    versus();
  }

  // ---------- 2. Confronto ----------
  function fighter(id, side) {
    const p = person(id), L = Q.levelInfo(Q.personXp(id, M.t.id)).level;
    return `<div class="fighter ${side}">${avatar(id)}<div><h3>${esc(p.name)}</h3>
      <p class="meta">${p.bot ? '' : nivel(L, { cls: 'p' })}${p.bot ? 'Adversário de treino' : esc(Q.titleFor(M.t.id, L))} ${flag(p.country)}</p></div></div>`;
  }
  async function versus() {
    const me = M; me.phase = 'vs';
    me.inner.innerHTML = `${topBar()}<div class="versus" aria-live="polite">${fighter('me', 'l')}<span class="vs"><span class="sr-only">contra</span><b aria-hidden="true" translate="no">VS</b></span>${fighter(me.opp.id, 'r')}</div>`;
    bindQuit(); Q.play('whoosh');
    await wait(2400);
    if (!me.alive) return;
    me.qs = Q.buildQuestions(me.t.id, ROUNDS); Q.save();
    me.my = 0; me.their = 0; me.i = 0; me.log = [];
    // as imagens carregam antes da primeira pergunta, para o relógio não correr com a tela vazia
    const imgs = me.qs.filter((q) => q.img).map((q) => new Promise((ok) => { const im = new Image(); im.onload = im.onerror = ok; im.src = q.img; }));
    if (imgs.length) await Promise.race([Promise.all(imgs), wait(4000)]);
    if (!me.alive) return;
    renderBoard(); round();
  }

  // ---------- 3. Perguntas ----------
  function renderBoard() {
    const me = M;
    me.inner.innerHTML = `<div class="quadro">${topBar()}
      <div class="scorebar">
        <div class="sb-player eu"><span class="foto">${avatar('me')}${icon('crown-fill', 'coroa')}</span><div class="name">Você</div><div class="score"><b class="num" data-my>0</b></div></div>
        <div class="relogio" aria-hidden="true"><b data-secs>10</b></div>
        <div class="sb-player r"><span class="foto">${avatar(me.opp.id)}${icon('crown-fill', 'coroa')}</span><div class="name">${esc(me.opp.name.split(' ')[0])}</div><div class="score"><b class="num" data-their>0</b></div></div>
        <p class="sr-only" aria-live="polite" data-fala></p>
      </div>
      <div class="timebar" aria-hidden="true"><i></i></div></div>
      <div class="question" aria-live="polite"></div>
      <div class="answers"></div>`;
    bindQuit();
  }
  // Os pontos sobem contando e o ganho da rodada salta por cima.
  function setScore(which, de, ate) {
    const el = $(which === 'my' ? '[data-my]' : '[data-their]', M.inner); if (!el) return;
    conta(el, de, ate); if (calm()) return;
    const g = document.createElement('span'); g.className = 'ganho'; g.setAttribute('aria-hidden', 'true'); g.textContent = '+' + (ate - de);
    g.addEventListener('animationend', () => g.remove()); el.parentNode.append(g);
    el.classList.remove('salta'); void el.offsetWidth; el.classList.add('salta');
  }
  // Cabo de guerra: a divisa anda para o lado de quem está perdendo, e quem lidera ganha a coroa.
  function lidera() {
    const dif = M.my - M.their;
    $('.quadro', M.inner).style.setProperty('--divisa', (50 + clamp(dif / 5, -12, 12)).toFixed(1) + '%');
    $('.sb-player.eu', M.inner).classList.toggle('lidera', dif > 0); $('.sb-player.r', M.inner).classList.toggle('lidera', dif < 0);
    $('[data-fala]', M.inner).textContent = `Você ${M.my}, rival ${M.their}`;
  }

  async function round() {
    const me = M; if (!me.alive) return;
    const q = me.qs[me.i]; const last = me.i === ROUNDS - 1; const mult = last ? 2 : 1;
    // Tempo fixo e igual para todos os jogadores (sem ajuste no painel de acessibilidade).
    const D = DURATION;
    if (last) {
      Q.play('final');
      const b = document.createElement('div'); b.className = 'final-banner'; b.innerHTML = '<div><b class="num" aria-hidden="true">×2</b><p>Última pergunta<small>Vale pontos em dobro</small></p></div>';
      me.root.append(b); await wait(1500); b.remove(); if (!me.alive) return;
    }
    me.phase = 'q';
    $('.question', me.inner).innerHTML = `<p class="q-num">Pergunta ${me.i + 1} de ${ROUNDS}${last ? ', vale o dobro' : ''}</p>${q.img ? `<div class="q-img${q.foto ? ' foto' : ''}"><img src="${esc(q.img)}" alt="${esc(q.imgAlt || '')}"></div>${q.credito ? `<small class="q-credito">${esc(q.credito)}</small>` : ''}` : ''}<h2>${esc(q.q)}</h2>`;
    $('.answers', me.inner).innerHTML = q.opts.map((o, k) => `<button class="ans" data-k="${k}"><span class="sr-only">Opção ${k + 1}: </span><kbd class="tecla" aria-hidden="true">${k + 1}</kbd>${esc(o.text)}</button>`).join('');
    $('.question', me.inner).classList.remove('troca'); $('.answers', me.inner).classList.remove('troca');
    const bar = $('.timebar', me.inner), fill = $('.timebar i', me.inner), clock = $('[data-secs]', me.inner), relogio = clock.parentNode;
    bar.classList.remove('low'); relogio.classList.remove('low'); clock.textContent = D / 1000; $('.sb-player.r', me.inner).classList.remove('pronto'); fill.style.transform = 'scaleX(1)';

    // plano do oponente para esta pergunta
    const sk = me.opp.skill;
    const oppRight = Math.random() < clamp(sk * (me.t.id === 'matematica' ? .92 : 1), .2, .95);
    const oppSkip = !oppRight && Math.random() < .18;
    const oppAt = clamp((1300 + (1 - sk) * 4200 + Math.random() * 3200), 900, D - 400);
    const oppChoice = oppRight ? q.correct : Q.pick([0, 1, 2, 3].filter((k) => k !== q.correct));
    const pts = (ms) => Math.max(1, Math.ceil(((D - ms) / 1000) * 2)) * mult;
    const oppPts = oppRight ? pts(oppAt) : 0;

    const st = { mine: null, mineAt: 0, oppDone: oppSkip, revealed: false };
    const t0 = performance.now(); let lastTick = 4;
    let oppTimer = 0;

    const oppAnswer = () => {
      if (st.oppDone || !me.alive) return; st.oppDone = true;
      // só avisa que o rival respondeu; os pontos dos dois aparecem juntos na revelação
      $('.sb-player.r', me.inner).classList.add('pronto');
      Q.play('opp');
      maybeReveal();
    };
    const scheduleOpp = (ms) => { clearTimeout(oppTimer); oppTimer = setTimeout(oppAnswer, Math.max(0, ms)); me.timers.push(oppTimer); };
    if (!oppSkip) scheduleOpp(oppAt);

    const choose = (k) => {
      if (st.mine !== null || st.revealed) return;
      st.mine = k; st.mineAt = performance.now() - t0;
      $$('.ans', me.inner).forEach((b) => { b.disabled = true; if (+b.dataset.k !== k) b.classList.add('dim'); });
      const mb = $(`.ans[data-k="${k}"]`, me.inner); mb.classList.remove('dim'); mb.classList.add('presa'); mb.insertAdjacentHTML('beforeend', avatar('me', { size: 34, cls: 'mine' }));
      const got = k === q.correct ? pts(st.mineAt) : 0;
      st.got = got; Q.play('tap');
      // o oponente "termina de pensar" logo depois (os pontos dele seguem o tempo planejado)
      if (!st.oppDone) scheduleOpp(Math.min(oppAt, st.mineAt + 700 + Math.random() * 500) - st.mineAt);
      maybeReveal();
    };
    me.choose = choose;
    $('.answers', me.inner).onclick = (e) => { const b = e.target.closest('.ans'); if (b) choose(+b.dataset.k); };
    $('.ans', me.inner).focus({ preventScroll: true });

    function maybeReveal(timeout) {
      if (st.revealed) return;
      if (!timeout && (st.mine === null || !st.oppDone)) return;
      st.revealed = true; cancelAnimationFrame(me.raf); clearTimeout(oppTimer); reveal();
    }
    const loop = () => {
      if (!me.alive || st.revealed) return;
      const el = performance.now() - t0, left = Math.max(0, D - el);
      fill.style.transform = `scaleX(${left / D})`;
      const sec = Math.ceil(left / 1000); if (clock.textContent !== String(sec)) clock.textContent = sec;
      if (left < 3000) { bar.classList.add('low'); relogio.classList.add('low'); }
      if (sec <= 3 && sec < lastTick && st.mine === null) { lastTick = sec; Q.play('tick'); }
      if (left <= 0) { if (!st.oppDone) { st.oppDone = true; } maybeReveal(true); return; }
      me.raf = requestAnimationFrame(loop);
    };
    me.raf = requestAnimationFrame(loop);

    async function reveal() {
      me.phase = 'reveal'; me.choose = null;
      const btns = $$('.ans', me.inner);
      btns.forEach((b) => { b.disabled = true; b.classList.remove('presa'); });
      if (st.got) { me.my += st.got; setScore('my', me.my - st.got, me.my); }
      if (oppPts) { me.their += oppPts; setScore('their', me.their - oppPts, me.their); }
      lidera();
      const right = btns[q.correct]; right.classList.remove('dim'); right.classList.add('right'); right.insertAdjacentHTML('afterbegin', `<span class="mark">${icon('check')}</span>`);
      if (st.mine !== null && st.mine !== q.correct) { const w = btns[st.mine]; w.classList.add('wrong'); w.insertAdjacentHTML('afterbegin', `<span class="mark">${icon('x')}</span>`); }
      if (!oppSkip) { const ob = btns[oppChoice]; ob.classList.remove('dim'); ob.insertAdjacentHTML('beforeend', avatar(me.opp.id, { size: 34, cls: 'opp' })); }
      Q.play(st.mine === q.correct ? 'right' : 'wrong');
      me.log.push({ right: st.mine === q.correct, got: st.got || 0, opp: oppPts, q, mine: st.mine });
      await wait(1800); if (!me.alive) return;
      $('.question', me.inner).classList.add('troca'); $('.answers', me.inner).classList.add('troca');
      await wait(200); if (!me.alive) return;
      me.i++;
      if (me.i < ROUNDS) round(); else finish();
    }
  }

  // ---------- 4. Resultado ----------
  function finish() {
    const me = M, s = Q.S, tid = me.t.id; me.phase = 'result';
    const res = me.my > me.their ? 'win' : me.my < me.their ? 'lose' : 'draw';
    const rights = me.log.filter((x) => x.right).length;
    const bonus = res === 'win' ? 50 : res === 'draw' ? 25 : 0;
    const perfect = rights === ROUNDS ? 30 : 0;
    const gain = me.my + bonus + perfect + 10;
    const before = Q.levelInfo(Q.myXp(tid)); const gBefore = Q.myGlobal().level;
    s.xp[tid] = Q.myXp(tid) + gain;
    const after = Q.levelInfo(s.xp[tid]);
    const st = s.stats; st.played++; st.correct += rights; st.answered += ROUNDS;
    if (res === 'win') { st.wins++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak); } else { st.streak = 0; res === 'lose' ? st.losses++ : st.draws++; }
    if (perfect) st.perfect++;
    const ts = s.topicStats[tid] = s.topicStats[tid] || { played: 0, wins: 0, best: 0 }; ts.played++; if (res === 'win') ts.wins++; ts.best = Math.max(ts.best, me.my);
    s.history.unshift({ topic: tid, opp: me.opp.id, my: me.my, their: me.their, res, ts: Date.now() }); s.history = s.history.slice(0, 50);
    if (!me.opp.bot) Q.contaRival(me.opp.id, res);
    s.lastTopic = tid;
    if (!s.followsTopics.includes(tid)) s.followsTopics.push(tid);
    const guest = Q.isGuest();
    // de vez em quando, outro rival manda um desafio
    if (!guest && Math.random() < .3) { const c = Q.pick(D.PLAYERS.filter((p) => p.id !== me.opp.id)); setTimeout(() => { Q.notify('challenge', { from: c.id, topic: Q.pick(c.favs) }); Q.save(); Q.app.refreshBadges(); }, 9000); }
    Q.save();

    const titleUp = Q.titleFor(tid, after.level) !== Q.titleFor(tid, before.level);
    const H = { win: 'Vitória!', lose: 'Derrota', draw: 'Empate' }[res];
    const sub = { win: `Você venceu ${me.opp.name.split(' ')[0]} em ${me.t.name}`, lose: `${me.opp.name.split(' ')[0]} levou essa em ${me.t.name}`, draw: 'Ninguém cedeu um ponto' }[res];
    const erros = me.log.filter((x) => !x.right), nome = esc(me.opp.name.split(' ')[0]);
    const revisao = erros.length ? `<section class="revisao"><h2>${erros.length === 1 ? 'A que você errou' : `As ${erros.length} que você errou`}</h2><ol>${erros.map((x) => `<li>${x.q.img ? `<img${x.q.foto ? ' class="foto"' : ''} src="${esc(x.q.img)}" alt="">` : ''}<div><p>${esc(x.q.q)}</p><b>${icon('check')}${esc(x.q.opts[x.q.correct].text)}</b><small>${x.mine === null ? 'O tempo acabou' : `Você marcou ${esc(x.q.opts[x.mine].text)}`}</small></div></li>`).join('')}</ol></section>` : '';
    const lado = (id, n, quem, venceu) => `<div class="side${venceu ? ' venceu' : ''}"><span class="n"><span class="foto">${avatar(id)}${icon('crown-fill', 'coroa')}</span>${quem}</span><b class="num" data-final="${n}">${n}</b></div>`;
    me.root.classList.add('fim', res);
    me.inner.innerHTML = `<div class="quadro">${topBar()}
        ${res === 'win' ? '<div class="confetti" aria-hidden="true"></div>' : ''}
        <div class="result-topo"><div><h1>${H}</h1><p class="sub">${esc(sub)}. Você acertou ${rights} de ${ROUNDS}.</p></div>
          ${Q.orbi(res === 'win' ? 'feliz' : res === 'lose' ? 'triste' : 'normal', { size: 88, cls: 'orbi-result' })}</div>
        <div class="final-scores">${lado('me', me.my, 'Você', me.my > me.their)}${lado(me.opp.id, me.their, `${nome} ${flag(me.opp.country)}`, me.their > me.my)}</div>
      </div>
      <div class="result">
        <div class="result-actions">
          <button class="btn zap xl" ${guest ? 'data-again' : 'data-rematch'}>${guest ? 'Jogar de novo' : 'Revanche'}</button>
          ${guest ? '' : '<button class="btn ghost" data-again>Outro rival</button>'}
          <button class="btn ghost" data-topics>Outra quest</button>
          ${guest ? '<button class="btn ghost" data-guest-exit>Criar conta</button>' : ''}
        </div>
        <div class="xp-box" style="--topic:${me.t.color}">
          <h2 class="h-section">Seu nível em ${esc(me.t.name)}</h2>
          <div class="top"><span data-lv>${nivel(before.level)}</span><div><b data-tt>${esc(Q.titleFor(tid, before.level))}</b>
            <div class="bar" role="progressbar" aria-label="Progresso do nível" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(after.pct * 100)}"><i style="width:${(before.pct * 100).toFixed(1)}%"></i></div></div></div>
          <div data-up></div>
          <div class="lines"><div><span>Pontos na partida</span><b>${me.my}</b></div><div><span>Partida concluída</span><b>10</b></div>${bonus ? `<div><span>${res === 'win' ? 'Bônus de vitória' : 'Bônus de empate'}</span><b>${bonus}</b></div>` : ''}${perfect ? '<div><span>Gabarito: 7 de 7</span><b>30</b></div>' : ''}<div class="total"><span>XP ganho</span><b class="gain">${gain}</b></div></div>
          ${guest ? '<p class="guest-note">No modo visitante o XP some quando você fecha a aba. Crie uma conta para guardar seu nível.</p>' : ''}
        </div>
        ${revisao}
      </div>`;
    $('[data-quit]', me.inner).onclick = () => close();
    $('[data-quit]', me.inner).setAttribute('aria-label', 'Fechar resultado');
    Q.play(res === 'win' ? 'win' : res === 'lose' ? 'lose' : 'right');
    $$('[data-final]', me.inner).forEach((el) => conta(el, 0, +el.dataset.final, 900));
    if (res === 'win') confetti($('.confetti', me.inner));
    // barra de XP enchendo (passa pelo 100% quando sobe de nível)
    const bar = $('.xp-box .bar i', me.inner);
    setTimeout(() => {
      if (!me.alive) return;
      if (after.level === before.level) { bar.style.width = (after.pct * 100).toFixed(1) + '%'; return; }
      bar.style.width = '100%';
      setTimeout(() => {
        if (!me.alive) return;
        bar.style.transition = 'none'; bar.style.width = '0'; void bar.offsetWidth; bar.style.transition = ''; bar.style.width = (after.pct * 100).toFixed(1) + '%';
        $('[data-lv]', me.inner).innerHTML = nivel(after.level, { cls: 'novo' }); $('[data-tt]', me.inner).textContent = Q.titleFor(tid, after.level);
        $('[data-up]', me.inner).innerHTML = `<span class="lvlup">${titleUp ? 'Novo título: ' + esc(Q.titleFor(tid, after.level)) : 'Subiu para o nível ' + after.level}</span>`;
        Q.play('lvl');
        if (Q.myGlobal().level > gBefore) Q.toast(`Nível geral ${Q.myGlobal().level}: ${Q.globalTitle(Q.myGlobal().level)}`);
      }, 1250);
    }, 450);
    const opp = me.opp;
    $('[data-topics]', me.inner).onclick = () => close('#/topicos');
    $('[data-again]', me.inner).onclick = () => { close('#/t/' + tid); start(tid); };
    me.root.scrollTop = 0; $('.btn.zap', me.inner).focus({ preventScroll: true });
    if (guest) { $('[data-guest-exit]', me.inner).onclick = () => Q.app.leaveGuest(); return; }
    $('[data-rematch]', me.inner).onclick = () => { close('#/t/' + tid); start(tid, { opponent: opp.id }); };
  }

  function confetti(box) {
    if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const colors = ['#FFC61A', '#FFFFFF', '#FF7A5C'];
    box.innerHTML = Array.from({ length: 70 }, () => `<i style="left:${Math.random() * 100}%;background:${Q.pick(colors)};animation-duration:${1.8 + Math.random() * 2}s;animation-delay:${Math.random() * .6}s;transform:rotate(${Math.random() * 360}deg)"></i>`).join('');
  }

  // ---------- Sair no meio ----------
  function askQuit() {
    if (!M) return;
    if (M.phase !== 'q' && M.phase !== 'reveal') return close();
    if ($('.quit-ask', M.inner)) return;
    const d = document.createElement('div'); d.className = 'quit-ask';
        d.innerHTML = `<div class="caixa" role="alertdialog" aria-labelledby="qa-t"><h2 id="qa-t" class="h-section">Sair da partida?</h2><p class="muted">O tempo continua correndo. Sair agora conta como derrota.</p><div class="acts"><button class="btn zap" data-stay>Continuar jogando</button><button class="btn ghost" data-leave>Sair</button></div></div>`;
    M.inner.append(d); $('[data-stay]', d).focus();
    $('[data-stay]', d).onclick = () => d.remove();
    $('[data-leave]', d).onclick = () => { const s = Q.S; s.stats.played++; s.stats.losses++; s.stats.streak = 0; Q.save(); close(); };
  }

  function onKey(e) {
    if (!M) return;
    if (e.key === 'Escape') { const qa = $('.quit-ask', M.inner); if (qa) qa.remove(); else askQuit(); e.preventDefault(); return; }
    if (M.phase === 'q' && M.choose && /^[1-4]$/.test(e.key) && !$('.quit-ask', M.inner)) M.choose(+e.key - 1);
  }

  Q.match = { start, close, voltou, get active() { return !!M; } };
})();
