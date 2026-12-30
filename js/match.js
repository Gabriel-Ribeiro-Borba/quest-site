/* Quest — as partidas: duelo, roleta, relâmpago, três vidas, turma, treino e desafio do dia.
   Uma rodada só desenha: a pergunta, a resposta certa, os pontos e a jogada do rival vêm de uma "fonte" (fonteLocal).
   Uma partida online troca a fonte e mantém todo o resto. */
(function () {
  'use strict';
  const { D, $, $$, esc, icon, flag, avatar, badge, nivel, conta, calm, topicById, playerById, person, clamp } = Q;
  const LETRAS = 'ABCD';
  let M = null; // partida corrente

  const MODOS = {
    duelo: { nome: 'Duelo', txt: 'Você contra um rival. São 7 perguntas e a última vale o dobro.', dur: 10000, total: 7, dobra: true, ajudas: true },
    amigo: { nome: 'Com um amigo', txt: 'Jogue, mande o link e comparem as respostas.', dur: 10000, total: 7, dobra: true },
    roleta: { nome: 'Roleta', txt: 'Gire, descubra a categoria e jogue um duelo surpresa.' },
    relampago: { nome: 'Relâmpago', txt: 'Um minuto no relógio. Quantas você acerta?', dur: 0, corrida: 60000 },
    vidas: { nome: 'Três vidas', txt: 'Vá até errar três. Cada resposta tem 12 segundos.', dur: 12000, vidas: 3, ajudas: true },
    turma: { nome: 'Turma', txt: 'De 2 a 4 pessoas no mesmo aparelho, uma de cada vez.', dur: 15000 },
    treino: { nome: 'Treino', txt: 'Dez perguntas no seu ritmo, sem rival e sem pressa.', total: 10, ajudas: true },
    diaria: { nome: 'Desafio do dia', txt: 'As mesmas 7 perguntas para todo mundo, uma vez por dia.', dur: 10000, total: 7 }
  };

  const wait = (ms) => new Promise((ok) => { const id = setTimeout(ok, ms); if (M) M.timers.push(id); });
  const nome1 = (p) => esc(p.name.split(' ')[0]);

  // ---------- Fonte local: baixa e sorteia as perguntas, confere a resposta e decide a jogada do rival ----------
  function fonteLocal(me) {
    const { tid, cat } = me, cfg = MODOS[me.modo], N = cfg.total || (me.gente ? me.porPessoa * me.gente.length : 10); let fila = [], feitas = 0, indo = null;
    async function busca() {
      let novas;
      if (me.modo === 'diaria') novas = await Q.doDia();
      else if (me.convite) novas = await Q.convite.perguntas(me.convite);
      else {
        const metas = Q.alvos(N, feitas, cfg.total || me.gente ? N : 26);
        if (tid) { await Q.traz(tid); novas = Q.buildQuestions(tid, N, { metas }); } else novas = await Q.mistura(N, { cat, fora: me.vistas, metas });
      }
      feitas += novas.length; novas.forEach((q) => me.vistas.push(q.q)); fila = fila.concat(novas); Q.save();
    }
    const abastece = () => (indo = indo || busca().finally(() => { indo = null; }));
    // imagens e sons entram antes de o relógio correr
    const carrega = (q) => (q.img ? new Promise((ok) => { const im = new Image(); im.onload = im.onerror = ok; im.src = q.img; }) : q.som ? new Promise((ok) => { const a = new Audio(); a.preload = 'auto'; a.oncanplaythrough = a.onerror = ok; a.src = q.som; }) : null);
    let q, plano, mult;
    return {
      async prepara() { if (!fila.length) await abastece(); await Promise.race([Promise.all(fila.map(carrega)), new Promise((ok) => setTimeout(ok, 4000))]); },
      async pergunta(i) {
        if (!fila.length) await abastece(); else if (!cfg.total && !me.gente && fila.length < 4) abastece().catch(() => { /* tenta de novo quando a fila acabar */ });
        q = fila.shift(); mult = cfg.dobra && i === cfg.total - 1 ? 2 : 1; plano = null;
        if (me.resp) { const r = me.resp[i], k = r.k === null ? null : q.opts.findIndex((o) => o.k === r.k); plano = { nada: k === null, em: Math.min(r.ms, cfg.dur - 100), escolha: k, pontos: r.k === 0 ? Q.pontos(r.ms, cfg.dur, mult) : 0 }; }
        else if (me.opp) {
          const sk = me.opp.skill, dur = cfg.dur, certo = Math.random() < clamp(sk * (tid === 'matematica' ? .92 : 1) + (2 - q.d) * .1, .2, .95);
          plano = { nada: !certo && Math.random() < .18, em: clamp(1300 + (1 - sk) * 4200 + Math.random() * 3200, 900, dur - 400) };
          plano.escolha = plano.nada ? null : certo ? q.correct : Q.pick([0, 1, 2, 3].filter((k) => k !== q.correct));
          plano.pontos = certo ? Q.pontos(plano.em, dur, mult) : 0;
        }
        return { q, mult, rivalEm: plano && !plano.nada ? plano.em : null };
      },
      responde: (k, ms) => ({ certa: q.correct, pontos: k === q.correct ? (cfg.dur ? Q.pontos(ms, cfg.dur, mult) : 10) : 0, rival: plano }),
      metade: () => Q.shuffle([0, 1, 2, 3].filter((k) => k !== q.correct)).slice(0, 2)
    };
  }

  function chooseOpponent() {
    const target = clamp(.5 + Q.myGlobal().level * .025, .5, .86);
    const pool = D.PLAYERS.filter((p) => !Q.S.bloqueados.includes(p.id)).map((p) => ({ p, w: 1 / (.06 + Math.abs(p.skill - target)) }));
    let r = Math.random() * pool.reduce((a, x) => a + x.w, 0);
    for (const x of pool) { r -= x.w; if (r <= 0) return x.p; }
    return pool[0] ? pool[0].p : playerById.robo;
  }

  // ---------- Abrir e fechar ----------
  // tid: quest da partida, ou null para perguntas misturadas (de opts.cat, se houver).
  function start(tid, opts = {}) {
    if (M) return;
    let modo = opts.modo || 'duelo'; const t = tid ? topicById[tid] : null; if (tid && !t) return;
    if (modo === 'duelo' && !t) { const l = opts.cat ? D.TOPICS.filter((x) => x.cat === opts.cat) : Q.S.followsTopics.map((id) => topicById[id]).filter(Boolean); return start(Q.pick(l.length ? l : D.TOPICS).id, opts); }
    if (modo === 'diaria' && Q.S.diaria.dia === Q.dia()) { Q.toast('Você já fez o desafio de hoje. Amanhã tem outro.'); return; }
    const cat = t ? t.cat : opts.cat || null, root = document.createElement('div');
    root.className = 'match'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', `${MODOS[modo].nome}${t ? ` de ${t.full || t.name}` : ''}`);
    root.innerHTML = '<div class="match-inner"></div>';
    document.body.append(root); // quem trava a rolagem do fundo é o CSS, enquanto .match existir
    const C = cat && D.CATEGORIES.find((c) => c.id === cat);
    M = { modo, tid: t ? t.id : null, t, cat, nome: t ? t.name : C ? C.name : modo === 'diaria' ? 'Desafio do dia' : 'Tudo misturado', root, inner: $('.match-inner', root), opts, timers: [], raf: 0, phase: 'seek', alive: true, back: document.activeElement, hash: location.hash, vistas: [], log: [], my: 0, their: 0, i: 0, usadas: {}, seguidas: 0, maiorSeq: 0, opp: null };
    if (opts.gente) M.gente = opts.gente;
    M.primeira = !!t && !Q.S.topicStats[t.id];
    corDaCategoria(cat || 'gerais');
    M.keyHandler = (e) => onKey(e); document.addEventListener('keydown', M.keyHandler);
    if (modo === 'roleta') return roleta();
    if (modo === 'turma') return turma();
    M.online = opts.online || null; M.fonte = M.online ? Q.online.fonte(M) : fonteLocal(M);
    if (modo === 'duelo') { M.opp = opts.opponent ? playerById[opts.opponent] : null; return seek(); }
    if (modo === 'amigo') { M.convite = opts.convite; M.nome = t ? t.name : 'Desafio do dia'; if (opts.opponent) { M.opp = playerById[opts.opponent]; M.resp = opts.resp; M.comAmigo = true; return seek(); } }
    largada();
  }
  const corDaCategoria = (cat) => M.root.style.setProperty('--cat', Q.catCor(cat));

  function close(to) {
    if (!M) return;
    M.alive = false; calaSom(); M.timers.forEach(clearTimeout); cancelAnimationFrame(M.raf); clearInterval(M.giro);
    document.removeEventListener('keydown', M.keyHandler);
    const r = M.root; if (calm()) r.remove(); else { r.classList.add('saindo'); r.inert = true; setTimeout(() => r.remove(), 220); }
    const back = M.back; M = null;
    const target = to || location.hash || '#/inicio';
    if (location.hash === target) Q.app.route(); else location.hash = target;
    if (!to && back && back.isConnected) back.focus({ preventScroll: true });
  }
  // Botão Voltar do navegador durante a partida. Devolve true se a tela pode mudar.
  function voltou() {
    if (location.hash === M.hash) return true; // foi o próprio jogo que trocou a tela de fundo
    if (!emJogo()) { close(location.hash || '#/inicio'); return true; }
    history.pushState(history.state, '', M.hash || '#/inicio'); askQuit(); return false;
  }
  const emJogo = () => M.phase === 'q' || M.phase === 'reveal';

  const topBar = (meio = '') => `<div class="bar-top"><span class="t">${M.t ? badge(M.t, 34) : `<span class="t-modo">${icon(M.modo === 'diaria' ? 'calendar-check-fill' : 'shuffle-fill')}</span>`}<span><b>${esc(M.nome)}</b>${!['duelo', 'diaria', 'roleta'].includes(M.modo) ? `<small>${MODOS[M.modo].nome}</small>` : ''}</span></span>${meio}<button class="icon-btn" data-quit aria-label="Sair da partida">${icon('x')}</button></div>`;
  function bindQuit() { const b = $('[data-quit]', M.inner); if (b) b.onclick = () => askQuit(); }
  // Varal: uma luzinha por pergunta. Acende verde no acerto e coral no erro.
  const varal = (n) => `<div class="varal" aria-hidden="true">${Array.from({ length: n }, () => '<i></i>').join('')}</div>`;

  // ---------- Duelo: sorteio e confronto ----------
  async function seek() {
    const me = M, pronto = me.fonte.prepara(); pronto.catch(() => {});
    me.inner.innerHTML = `${topBar()}<div class="seek" aria-live="polite">
        <div class="seek-dupla">${avatar('me', { size: 150, cara: 'pensa', cls: 'gira' })}</div>
        <div><h2>${me.online ? `${nome1(me.opp)} está na mesa` : me.resp ? `Preparando as perguntas de ${nome1(me.opp)}` : me.opp ? `Chamando ${nome1(me.opp)}` : 'Procurando um rival'}</h2>
        <p>${me.comAmigo ? 'Vocês respondem às mesmas sete.' : 'Por enquanto, os rivais são simulados pelo jogo.'}</p></div>
        <button class="btn claro" data-cancel>Cancelar</button></div>`;
    bindQuit(); $('[data-cancel]', me.inner).onclick = () => close(); $('[data-cancel]', me.inner).focus();
    await wait(me.comAmigo ? 700 : 1300); if (!me.alive) return;
    if (!(await deuCerto(me, pronto))) return;
    if (!me.opp) me.opp = chooseOpponent();
    Q.play('found'); versus();
  }
  function fighter(id, side) {
    const p = person(id), L = M.tid && !p.amigo ? Q.levelInfo(Q.personXp(id, M.tid)).level : 0;
    return `<div class="fighter ${side}">${avatar(id, { size: 170, cara: side === 'l' ? 'feliz' : 'normal' })}<div><h3>${esc(p.name)} ${flag(p.country)}</h3>
      <p class="meta">${p.amigo ? (M.online && M.online.vivo ? 'Ao vivo' : 'Já respondeu') : L ? `${nivel(L, { cls: 'p' })}${esc(Q.titleFor(M.tid, L))}` : ''}</p></div></div>`;
  }
  async function versus() {
    const me = M; me.phase = 'vs';
    me.inner.innerHTML = `${topBar()}<div class="versus" aria-live="polite">${fighter('me', 'l')}<span class="vs" translate="no"><span class="sr-only">contra</span><b aria-hidden="true">VS</b></span>${fighter(me.opp.id, 'r')}</div>`;
    bindQuit(); Q.play('whoosh'); await wait(2300); if (!me.alive) return;
    quadroDuelo(); rodada();
  }
  // Espera as perguntas chegarem. Sem internet, explica e oferece tentar de novo.
  async function deuCerto(me, promessa) {
    try { await promessa; return me.alive; } catch (e) {
      if (!me.alive) return false; const { tid, opts } = me;
      me.inner.innerHTML = `${topBar()}<div class="seek"><div><h2>As perguntas não chegaram</h2><p>${esc(e.message)}</p></div><div class="acts"><button class="btn zap" data-de-novo>Tentar de novo</button><button class="btn claro" data-sai>Voltar</button></div></div>`;
      bindQuit(); $('[data-sai]', me.inner).onclick = () => close(); $('[data-de-novo]', me.inner).onclick = () => { close(location.hash); start(tid, opts); }; $('[data-de-novo]', me.inner).focus(); return false;
    }
  }
  // Contagem curta dos modos sem rival.
  async function largada() {
    const me = M, cfg = MODOS[me.modo];
    me.inner.innerHTML = `${topBar()}<div class="seek" aria-live="polite">${me.t ? Q.baralho(me.t, { size: 150 }) : Q.guia(me.cat || 'gerais', { size: 150 })}<div><h2>${cfg.nome}</h2><p>${cfg.txt}</p></div><b class="tres num" data-tres aria-hidden="true">3</b></div>`;
    bindQuit(); const pronto = me.fonte.prepara(); pronto.catch(() => {});
    for (const n of [3, 2, 1]) { $('[data-tres]', me.inner).textContent = n; $('[data-tres]', me.inner).classList.remove('salta'); void me.inner.offsetWidth; $('[data-tres]', me.inner).classList.add('salta'); Q.play('tick'); await wait(650); if (!me.alive) return; }
    if (!(await deuCerto(me, pronto))) return;
    if (cfg.vidas) me.vidas = cfg.vidas;
    if (cfg.corrida) me.prazo = performance.now() + cfg.corrida;
    quadroSolo(); rodada();
  }

  // ---------- Quadro ----------
  const RELOGIO = '<div class="relogio" aria-hidden="true"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34"/><circle class="anda" cx="40" cy="40" r="34" pathLength="100"/></svg><b data-secs></b></div>';
  function corpo() {
    const aj = MODOS[M.modo].ajudas;
    return `<div class="mesa"><div class="pergunta-wrap"><div class="question" aria-live="polite"></div></div><div class="answers"></div>
      ${aj || (M.opp && Q.S.settings.falas && !M.comAmigo) ? `<div class="mao">${aj ? Q.AJUDAS.map((a) => `<button type="button" class="ajuda" data-ajuda="${a.id}" title="${a.txt}" aria-label="${a.nome}: ${a.txt}">${icon(a.ic)}<span>${a.nome}</span><b data-n></b></button>`).join('') : ''}${M.opp && !M.comAmigo && Q.S.settings.falas ? `<button type="button" class="ajuda falar" data-falar aria-haspopup="true" aria-expanded="false">${icon('smiley-fill')}<span>Reagir</span></button>` : ''}</div>` : ''}</div>`;
  }
  function quadroDuelo() {
    const me = M;
    me.inner.innerHTML = `${topBar()}<div class="placar"><div class="lado-j eu"><span class="foto">${avatar('me', { size: 92 })}</span><div><small>Você</small><b class="num" data-my>0</b></div></div>${RELOGIO}
        <div class="lado-j ri"><span class="foto">${avatar(me.opp.id, { size: 92 })}</span><div><small>${nome1(me.opp)}</small><b class="num" data-their>0</b></div></div>
        <div class="corda" aria-hidden="true"><i></i><span></span></div><p class="sr-only" aria-live="polite" data-fala></p></div>${varal(MODOS.duelo.total)}${corpo()}`;
    bindQuit(); ligaMao();
  }
  function quadroSolo() {
    const me = M, c = MODOS[me.modo];
    const lado = c.vidas ? `<div class="vidas" data-vidas aria-label="Vidas"></div>` : `<div class="lado-n"><small>${me.modo === 'relampago' ? 'Seguidas' : me.modo === 'treino' ? 'Acertos' : 'Pontos'}</small><b class="num" data-lado>0</b></div>`;
    me.inner.innerHTML = `${topBar()}<div class="placar solo"><div class="lado-j eu"><span class="foto">${avatar('me', { size: 92 })}</span><div><small>${me.modo === 'relampago' || c.vidas ? 'Acertos' : me.modo === 'treino' ? 'Pergunta' : 'Acertos'}</small><b class="num" data-my>0</b></div></div>
      ${me.modo === 'treino' && !Q.S.settings.tempoTreino ? '<span class="sem-relogio">Sem relógio</span>' : RELOGIO}${lado}<p class="sr-only" aria-live="polite" data-fala></p></div>${c.total ? varal(c.total) : ''}${corpo()}`;
    bindQuit(); ligaMao(); pintaVidas();
  }
  function pintaVidas() { const v = $('[data-vidas]', M.inner); if (v) { v.innerHTML = [0, 1, 2].map((i) => icon(i < M.vidas ? 'heart-fill' : 'heart-break-fill', `ico${i < M.vidas ? '' : ' foi'}`)).join(''); v.setAttribute('aria-label', `${M.vidas} de 3 vidas`); } }
  function pontua(sel, de, ate) {
    const el = $(sel, M.inner); if (!el) return; conta(el, de, ate, 420); if (calm() || ate <= de) return;
    const g = document.createElement('span'); g.className = 'ganho'; g.setAttribute('aria-hidden', 'true'); g.textContent = '+' + (ate - de); g.addEventListener('animationend', () => g.remove()); el.parentNode.append(g);
    el.classList.remove('salta'); void el.offsetWidth; el.classList.add('salta');
  }
  // Cabo de guerra: a corda anda para o lado de quem está na frente.
  function corda() { const c = $('.corda', M.inner); if (c) c.style.setProperty('--p', clamp(50 + (M.my - M.their) * .8, 8, 92) + '%'); }
  const cara = (lado, c) => { const el = $(`.lado-j.${lado} .boneco`, M.inner); if (el) Q.reage(el, lado === 'ri' ? Q.visual(M.opp.id) : M.turma ? M.vez.v : Q.visual('me'), c); };
  function balao(lado, texto) {
    const f = $(`.lado-j.${lado} .foto`, M.inner); if (!f) return; const v = $('.balao', f); if (v) v.remove();
    const b = document.createElement('span'); b.className = 'balao'; b.textContent = texto; f.append(b); setTimeout(() => b.remove(), 2200);
  }
  const FALAS = ['Boa!', 'Essa eu sabia', 'Por pouco', 'Essa foi difícil', 'Bora!'];
  const REPLICA = { boa: ['Essa eu sabia', 'Mais uma', 'Na mosca'], ruim: ['Confundi', 'Essa doeu', 'Boa pergunta'], volta: ['Haha', 'Veremos', 'Ainda dá', 'Boa!'] };
  function ligaMao() {
    const m = $('.mao', M.inner); if (!m) return; pintaAjudas();
    m.addEventListener('click', (e) => {
      const f = e.target.closest('[data-frase]'), a = e.target.closest('[data-ajuda]'), fa = e.target.closest('[data-falar]');
      if (f) { balao('eu', f.textContent); Q.play('tap'); $('.falas', m).remove(); $('[data-falar]', m).setAttribute('aria-expanded', 'false'); if (Math.random() < .6) { const me = M; setTimeout(() => { if (me.alive && M === me && me.phase !== 'result') balao('ri', Q.pick(REPLICA.volta)); }, 900); } return; }
      if (fa) { const p = $('.falas', m); if (p) p.remove(); else m.insertAdjacentHTML('beforeend', `<div class="falas">${FALAS.map((x) => `<button type="button" data-frase>${x}</button>`).join('')}</div>`); fa.setAttribute('aria-expanded', String(!p)); return; }
      if (a && M.ajuda) M.ajuda(a.dataset.ajuda);
    });
  }
  function pintaAjudas() { $$('[data-ajuda]', M.inner).forEach((b) => { const k = b.dataset.ajuda, n = Q.S.ajudas[k] || 0; $('[data-n]', b).textContent = n; b.disabled = !n || !!M.usadas[k] || M.phase !== 'q' || (k === 'tempo' && !M.temRelogio); b.classList.toggle('usada', !!M.usadas[k]); }); }

  // ---------- Uma rodada ----------
  async function rodada() {
    const me = M; if (!me.alive) return; const cfg = MODOS[me.modo], S = Q.S;
    // o aviso da última vem antes de pedir a pergunta: online, o relógio começa no servidor quando ela chega
    if ((cfg.dobra || me.online) && me.i === cfg.total - 1) {
      Q.play('final'); const b = document.createElement('div'); b.className = 'aviso-final'; b.innerHTML = '<div><b class="num" aria-hidden="true">×2</b><p>Última pergunta<small>Vale pontos em dobro</small></p></div>';
      me.root.append(b); await wait(1500); b.remove(); if (!me.alive) return;
    }
    let vem; try { vem = await me.fonte.pergunta(me.i); } catch (e) { if (me.alive) caiu(me, e); return; }
    const { q, rivalEm } = vem; if (!me.alive) return;
    const t = topicById[q.tid], dur = me.modo === 'treino' ? S.settings.tempoTreino * 1000 : cfg.dur;
    corDaCategoria(t ? t.cat : me.cat || 'gerais');
    me.phase = 'q'; me.temRelogio = !!dur || !!me.prazo;
    const luz = $$('.varal i', me.inner)[me.i]; if (luz) luz.className = 'agora';
    const total = cfg.total || 0, quem = me.turma ? `${esc(me.vez.nome)}, pergunta ${me.vez.n + 1} de ${me.porPessoa}` : total ? `Pergunta ${me.i + 1} de ${total}` : `Pergunta ${me.i + 1}`;
    $('.question', me.inner).innerHTML = `<p class="q-num"><span class="q-cat">${esc(t ? t.name : me.nome)}</span><span>${quem}${t && t.d ? `<i class="dif d${q.d}"><span class="sr-only">, </span>${['Fácil', 'Média', 'Difícil'][q.d - 1]}</i>` : ''}</span></p>${q.img ? `<div class="q-img${q.foto ? ' foto' : ''}"><img src="${esc(q.img)}" alt="${esc(q.imgAlt || '')}"></div>${q.credito ? `<small class="q-credito">${esc(q.credito)}</small>` : ''}` : ''}${q.som ? `<div class="q-som"><button type="button" class="btn" data-ouvir>${icon('speaker-high-fill')}Ouvir de novo</button><small>${esc(q.somAlt || '')}</small></div>${q.credito ? `<small class="q-credito">${esc(q.credito)}</small>` : ''}` : ''}<h2${q.q.length > 90 ? ' class="longa"' : ''}>${esc(q.q)}</h2>`;
    // com imagem e respostas curtas, o celular de tela baixa usa duas colunas para a imagem ficar maior
    $('.answers', me.inner).classList.toggle('curtas', !!q.img && q.opts.every((o) => o.text.length <= 26 && !/\S{14}/.test(o.text)));
    $('.answers', me.inner).innerHTML = q.opts.map((o, k) => `<button class="ans" data-k="${k}"><kbd class="tecla" aria-hidden="true">${LETRAS[k]}</kbd><span class="ans-t"><span class="sr-only">Opção ${LETRAS[k]}: </span>${esc(o.text)}</span></button>`).join('');
    $('.mesa', me.inner).classList.remove('troca'); void me.inner.offsetWidth; $('.mesa', me.inner).classList.add('chega');
    if (q.som) { tocaSom(q.som); $('[data-ouvir]', me.inner).onclick = () => tocaSom(q.som); }
    const relogio = $('.relogio', me.inner), clock = $('[data-secs]', me.inner), anda = $('.relogio .anda', me.inner);
    if (me.opp) { cara('eu', 'normal'); cara('ri', 'pensa'); $('.lado-j.ri', me.inner).classList.remove('pronto'); } else cara('eu', 'normal');
    if (relogio) relogio.classList.remove('low');
    if (me.modo === 'treino') $('[data-my]', me.inner).textContent = me.i + 1;

    const t0 = performance.now() - (vem.restante === undefined ? 0 : Math.max(0, dur - vem.restante)), st = { mine: null, at: 0, rival: rivalEm === null && !vem.rival, fim: false }; let extra = 0, ultimo = 4, tr = 0, marcada = null;
    pintaAjudas();
    const chegouRival = () => { if (st.rival || !me.alive) return; st.rival = true; $('.lado-j.ri', me.inner).classList.add('pronto'); cara('ri', 'normal'); Q.play('opp'); talvez(); };
    const agenda = (ms) => { clearTimeout(tr); tr = setTimeout(chegouRival, Math.max(0, ms)); me.timers.push(tr); };
    if (vem.rival) vem.rival(chegouRival); else if (rivalEm !== null && me.opp) agenda(rivalEm); else st.rival = true;
    const escolhe = (k) => {
      if (st.mine !== null || st.fim) return; const bt = $(`.ans[data-k="${k}"]`, me.inner); if (bt.disabled) return;
      if (S.settings.confirma && marcada !== k) { marcada = k; $$('.ans', me.inner).forEach((b) => b.classList.toggle('marcada', b === bt)); Q.play('tap'); return; }
      st.mine = k; st.at = performance.now() - t0;
      $$('.ans', me.inner).forEach((b) => { b.disabled = true; b.classList.remove('marcada'); if (b !== bt) b.classList.add('dim'); });
      bt.classList.add('presa'); if (me.opp) bt.insertAdjacentHTML('beforeend', avatar('me', { size: 44, cls: 'mine' })); else bt.insertAdjacentHTML('beforeend', '<i class="mine" hidden></i>');
      Q.play('tap'); Q.vibra(12); if (me.fonte.escolheu) me.fonte.escolheu(k); if (!st.rival && rivalEm !== null) agenda(Math.min(rivalEm, st.at + 700 + Math.random() * 500) - st.at); talvez();
    };
    me.choose = escolhe; $('.answers', me.inner).onclick = (e) => { const b = e.target.closest('.ans'); if (b) escolhe(+b.dataset.k); };
    const eliminadas = [];
    me.ajuda = (k) => {
      if (me.phase !== 'q' || st.mine !== null || st.fim || me.usadas[k] || !S.ajudas[k]) return; S.ajudas[k]--; me.usadas[k] = true; Q.play('magia'); Q.save();
      if (k === 'meio') me.fonte.metade().forEach((x) => { eliminadas.push(x); const b = $(`.ans[data-k="${x}"]`, me.inner); b.disabled = true; b.classList.add('fora'); });
      if (k === 'tempo') { if (me.prazo) me.prazo += 5000; else extra += 5000; }
      if (k === 'troca') { st.fim = true; cancelAnimationFrame(me.raf); clearTimeout(tr); me.choose = null; me.ajuda = null; calaSom(); rodada(); return; }
      pintaAjudas();
    };
    const foco = $('.ans', me.inner); if (foco) foco.focus({ preventScroll: true });
    function talvez(acabou) { if (st.fim || (!acabou && (st.mine === null || !st.rival))) return; st.fim = true; cancelAnimationFrame(me.raf); clearTimeout(tr); revela(acabou); }
    const loop = () => {
      if (!me.alive || st.fim) return; const now = performance.now(), tot = me.prazo ? MODOS.relampago.corrida : dur, left = Math.max(0, me.prazo ? me.prazo - now : dur + extra - (now - t0)), sec = Math.ceil(left / 1000);
      anda.style.strokeDashoffset = 100 - Math.min(100, left / tot * 100); if (clock.textContent !== String(sec)) clock.textContent = sec;
      relogio.classList.toggle('low', left < (me.prazo ? 10000 : 3000));
      if (sec <= 3 && sec < ultimo && st.mine === null) { ultimo = sec; Q.play('tick'); }
      if (left <= 0) { st.rival = true; talvez(true); return; } me.raf = requestAnimationFrame(loop);
    };
    if (me.temRelogio) me.raf = requestAnimationFrame(loop);

    async function revela(acabou) {
      me.phase = 'reveal'; me.choose = null; me.ajuda = null; calaSom(); pintaAjudas(); const pop = $('.falas', me.inner); if (pop) pop.remove();
      let r; try { r = await me.fonte.responde(st.mine, st.at); } catch (e) { if (me.alive) caiu(me, e); return; }
      if (!me.alive) return; const ok = st.mine === r.certa, btns = $$('.ans', me.inner), corrida = me.modo === 'relampago';
      if (corrida && acabou && st.mine === null) return finish();
      btns.forEach((b) => { b.disabled = true; b.classList.remove('presa', 'marcada'); });
      const c = btns[r.certa]; c.classList.remove('dim', 'fora'); c.classList.add('right'); c.insertAdjacentHTML('beforeend', `<span class="mark">${icon('check')}</span>`);
      btns.forEach((b, k) => { if (k !== r.certa) b.classList.add('dim'); });
      if (st.mine !== null && !ok) { btns[st.mine].classList.remove('dim'); btns[st.mine].classList.add('wrong'); btns[st.mine].insertAdjacentHTML('beforeend', `<span class="mark">${icon('x')}</span>`); }
      Q.play(ok ? 'right' : 'wrong'); Q.vibra(ok ? 20 : [30, 50, 30]);
      me.seguidas = ok ? me.seguidas + 1 : 0; me.maiorSeq = Math.max(me.maiorSeq, me.seguidas);
      me.log.push({ right: ok, got: r.pontos, q, mine: st.mine, ms: st.at }); if (luz) luz.className = ok ? 'ok' : 'nao';
      cara('eu', ok ? 'feliz' : 'triste');
      const certas = me.log.filter((x) => x.right).length;
      if (me.opp) {
        if (r.pontos) { me.my += r.pontos; pontua('[data-my]', me.my - r.pontos, me.my); }
        const rv = r.rival; if (rv && rv.escolha !== null) { btns[rv.escolha].classList.remove('dim'); btns[rv.escolha].insertAdjacentHTML('beforeend', avatar(me.opp.id, { size: 44, cls: 'opp' })); }
        if (rv && rv.pontos) { me.their += rv.pontos; pontua('[data-their]', me.their - rv.pontos, me.their); }
        cara('ri', rv && rv.pontos ? 'feliz' : 'triste'); corda(); $('[data-fala]', me.inner).textContent = `Você ${me.my}, rival ${me.their}`;
        if (S.settings.falas && !me.comAmigo && Math.random() < .22) balao('ri', Q.pick(REPLICA[rv && rv.pontos ? 'boa' : 'ruim']));
      } else if (me.turma) { me.vez.pontos += r.pontos; me.vez.certas += ok; me.vez.n++; if (r.pontos) pontua('[data-my]', me.vez.pontos - r.pontos, me.vez.pontos); } else {
        me.my += r.pontos; if (me.modo !== 'treino') pontua('[data-my]', certas - (ok ? 1 : 0), certas);
        const l = $('[data-lado]', me.inner); if (l) l.textContent = corrida ? me.seguidas : me.modo === 'treino' ? certas : me.my;
        if (cfg.vidas && !ok) { me.vidas--; pintaVidas(); }
        $('[data-fala]', me.inner).textContent = ok ? 'Certo' : 'Errado';
      }
      await pausa(me, q, ok, corrida); if (!me.alive) return;
      $('.mesa', me.inner).classList.remove('chega'); $('.mesa', me.inner).classList.add('troca'); await wait(corrida ? 90 : 180); if (!me.alive) return;
      me.i++;
      if (me.turma) return proximoDaTurma();
      if (cfg.total ? me.i < cfg.total : cfg.vidas ? me.vidas > 0 : performance.now() < me.prazo) rodada(); else { if (me.fonte.encerra) { await me.fonte.encerra(); if (!me.alive) return; } finish(); }
    }
  }
  // A partida parou no meio: sem internet, ou o outro lado saiu.
  async function caiu(me, e) {
    const saiu = me.online && e.code === 'fechada'; if (saiu && me.fonte.encerra) { await me.fonte.encerra(); if (!me.alive) return; }
    Q.toast(saiu ? me.opp ? `${me.opp.name} saiu da partida.` : 'Esta partida já terminou.' : 'A internet caiu, e a partida terminou aqui.'); finish();
  }

  // Depois da resposta: a curiosidade, quando a pergunta tem uma, o botão de avisar erro e o de seguir.
  function pausa(me, q, ok, corrida) {
    if (corrida) return wait(ok ? 420 : 900);
    const cfg = MODOS[me.modo], s = Q.S.settings, saiba = s.saiba && q.saiba, ms = saiba ? Math.min(9500, 2800 + q.saiba.length * 38) : ok ? 1700 : 2400;
    const acaba = cfg.total ? me.i + 1 >= cfg.total : cfg.vidas ? !me.vidas : false, mesa = $('.mesa', me.inner), pe = document.createElement('div');
    pe.className = 'pe-resp'; pe.innerHTML = `${saiba ? `<p class="saiba"><b>${ok ? 'Isso mesmo.' : 'Para lembrar:'}</b> ${esc(q.saiba)}</p>` : ''}<div><button type="button" class="link-btn" data-avisa>${icon('flag-fill')}Avisar erro</button><button type="button" class="btn zap" data-segue style="--ms:${ms}ms">${acaba ? 'Ver resultado' : 'Próxima'}</button></div>`;
    mesa.classList.add('respondida'); mesa.classList.toggle('com-saiba', !!saiba); mesa.append(pe);
    return new Promise((fim) => {
      const b = $('[data-segue]', pe), vai = () => { clearTimeout(id); pe.remove(); mesa.classList.remove('respondida', 'com-saiba'); fim(); }; let id = 0;
      const aberta = performance.now(); b.onclick = () => { if (performance.now() - aberta > 300) vai(); };
      if (s.segue) { id = setTimeout(vai, ms); me.timers.push(id); b.classList.add('conta'); }
      $('[data-avisa]', pe).onclick = () => { clearTimeout(id); b.classList.remove('conta'); Q.avisaErro(q); };
      b.focus({ preventScroll: true });
    });
  }
  let som = null;
  function calaSom() { if (som) { som.pause(); som = null; } }
  function tocaSom(src) { calaSom(); som = new Audio(src); som.volume = clamp(Q.S.settings.vol, 0, 1); som.play().catch(() => { /* o botão de ouvir de novo continua ali */ }); }

  // ---------- Roleta ----------
  function roleta() {
    const me = M, cats = D.CATEGORIES.filter((c) => D.TOPICS.some((t) => t.cat === c.id)), n = cats.length, a = 360 / n;
    const P = (g, r) => [100 + r * Math.sin(g * Math.PI / 180), 100 - r * Math.cos(g * Math.PI / 180)].map((x) => x.toFixed(2)).join(' ');
    const ic = (c) => { const t = D.TOPICS.find((x) => x.cat === c.id); return window.QICONS[t.icon + '-fill'] || ''; };
    me.phase = 'roleta'; me.nome = 'Roleta';
    me.inner.innerHTML = `${topBar()}<div class="roleta"><h2 class="titulo">O que vem agora?</h2><div class="roda-wrap"><span class="roda-seta" aria-hidden="true"></span><svg class="roda" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="99" fill="#2C1A35"/>${cats.map((c, i) => `<path d="M100 100L${P(i * a, 94)}A94 94 0 0 1 ${P((i + 1) * a, 94)}Z" fill="${Q.catCor(c.id)}" stroke="#2C1A35" stroke-width="1.4"/><g transform="rotate(${(i + .5) * a} 100 100) translate(88.5 14)"><svg width="23" height="23" viewBox="0 0 256 256" fill="#FFF">${ic(c)}</svg></g>`).join('')}${cats.map((c, i) => `<circle cx="${P(i * a, 96.5).replace(' ', '" cy="')}" r="2" fill="#FFC93C"/>`).join('')}</svg><button type="button" class="roda-btn" data-gira>Girar</button></div><p class="roleta-txt" aria-live="polite">Toque em Girar e deixe a sorte escolher a categoria.</p><div data-saiu></div></div>`;
    bindQuit(); const b = $('[data-gira]', me.inner), roda = $('.roda', me.inner); let ang = 0; b.focus();
    b.onclick = async () => {
      b.disabled = true; $('[data-saiu]', me.inner).innerHTML = ''; const k = Math.floor(Math.random() * n), alvo = 360 - (k + .5) * a + (Math.random() - .5) * a * .6; ang += (calm() ? 0 : 360 * 5) + ((alvo - ang) % 360 + 360) % 360;
      roda.style.transform = `rotate(${ang}deg)`; if (!calm()) { let x = 0; const bate = (d) => { me.timers.push(setTimeout(() => { if (!me.alive || x++ > 30) return; Q.play('roda'); bate(d * 1.11); }, d)); }; bate(45); }
      await wait(calm() ? 100 : 3700); if (!me.alive) return;
      const c = cats[k], ts = Q.shuffle(D.TOPICS.filter((t) => t.cat === c.id)).slice(0, 3); corDaCategoria(c.id); Q.play('found'); Q.vibra(30); b.disabled = false; b.textContent = 'De novo';
      $('.roleta-txt', me.inner).textContent = `Deu ${c.name}! Escolha a quest do duelo:`;
      $('[data-saiu]', me.inner).innerHTML = `<div class="saiu">${Q.guia(c.id, { size: 92 })}<div>${ts.map((t) => `<button type="button" class="btn claro" data-vai="${t.id}">${badge(t, 34)}${esc(t.name)}</button>`).join('')}</div></div>`; $('[data-vai]', me.inner).focus();
    };
    $('[data-saiu]', me.inner).onclick = (e) => { const v = e.target.closest('[data-vai]'); if (!v) return; const h = location.hash; close(h); Q.conta_missao('roleta').forEach(avisaMissao); start(v.dataset.vai); };
  }
  const avisaMissao = (m) => Q.toast(`Missão completa: ${m.txt}`);

  // ---------- Turma ----------
  const NOMES = ['Jogador 1', 'Jogador 2', 'Jogador 3', 'Jogador 4'];
  function turma() {
    const me = M, P = Q.PECAS, sorte = () => ({ cor: Q.pick(P.cor.itens).id, chapeu: Q.pick(P.chapeu.itens).id, oculos: Math.random() < .4 ? Q.pick(P.oculos.itens).id : 'nada', extra: Math.random() < .3 ? Q.pick(P.extra.itens).id : 'nada' });
    me.phase = 'turma'; me.gente = me.opts.gente || [{ nome: Q.isGuest() ? NOMES[0] : person('me').name.split(' ')[0], v: Q.visual('me') }, { nome: '', v: sorte() }]; me.porPessoa = me.opts.porPessoa || 5;
    const desenha = () => {
      me.inner.innerHTML = `${topBar()}<form class="turma"><h2 class="titulo">Quem vai jogar?</h2><p>Um aparelho só, passando de mão em mão. Cada pessoa responde ${me.porPessoa} perguntas.</p>
        <ul>${me.gente.map((g, i) => `<li><button type="button" class="troca-b" data-sorte="${i}" aria-label="Trocar o avatar">${Q.boneco(g.v, { size: 72 })}</button><input maxlength="14" value="${esc(g.nome)}" placeholder="${NOMES[i]}" aria-label="Nome do jogador ${i + 1}" data-nome="${i}">${me.gente.length > 2 ? `<button type="button" class="icon-btn" data-tira="${i}" aria-label="Tirar jogador ${i + 1}">${icon('x')}</button>` : ''}</li>`).join('')}</ul>
        ${me.gente.length < 4 ? `<button type="button" class="btn ghost" data-mais>${icon('plus')}Mais uma pessoa</button>` : ''}<fieldset class="seg"><legend class="sr-only">Perguntas por pessoa</legend>${[3, 5, 7].map((n) => `<label><input type="radio" name="pp" value="${n}"${n === me.porPessoa ? ' checked' : ''}><span>${n} perguntas</span></label>`).join('')}</fieldset><button class="btn zap xl block" type="submit">Começar</button></form>`;
      bindQuit(); const f = $('.turma', me.inner);
      f.oninput = (e) => { if (e.target.dataset.nome) me.gente[e.target.dataset.nome].nome = e.target.value; };
      f.onchange = (e) => { if (e.target.name === 'pp') { me.porPessoa = +e.target.value; $('.turma > p', me.inner).textContent = `Um aparelho só, passando de mão em mão. Cada pessoa responde ${me.porPessoa} perguntas.`; } };
      f.onclick = (e) => { const s = e.target.closest('[data-sorte]'), t = e.target.closest('[data-tira]'); if (s) { me.gente[s.dataset.sorte].v = sorte(); Q.play('tap'); desenha(); } else if (t) { me.gente.splice(+t.dataset.tira, 1); desenha(); } else if (e.target.closest('[data-mais]')) { me.gente.push({ nome: '', v: sorte() }); desenha(); $$('[data-nome]', me.inner).pop().focus(); } };
      f.onsubmit = (e) => { e.preventDefault(); me.gente.forEach((g, i) => { g.nome = g.nome.trim() || NOMES[i]; Object.assign(g, { pontos: 0, certas: 0, n: 0 }); }); me.turma = true; me.fonte = fonteLocal(me); proximoDaTurma(); };
    };
    desenha();
  }
  function proximoDaTurma() {
    const me = M, g = me.gente[me.i % me.gente.length]; if (g.n >= me.porPessoa) return fimDaTurma();
    if (!me.fonte) { me.fonte = fonteLocal(me); }
    const pronto = me.fonte.prepara(); pronto.catch(() => {});
    me.vez = g; me.phase = 'passa';
    me.inner.innerHTML = `${topBar()}<div class="seek passa">${Q.boneco(g.v, { size: 170, cara: 'feliz' })}<div><h2>Vez de ${esc(g.nome)}</h2><p>Passe o aparelho e toque quando estiver pronto.</p></div><button class="btn zap xl" data-pronto>Estou pronto</button><ul class="mesa-pontos">${me.gente.map((x) => `<li${x === g ? ' class="on"' : ''}>${Q.boneco(x.v, { size: 48 })}<b>${x.pontos}</b><small>${esc(x.nome)}</small></li>`).join('')}</ul></div>`;
    bindQuit(); $('[data-pronto]', me.inner).focus(); Q.play('found');
    $('[data-pronto]', me.inner).onclick = async (e) => { e.currentTarget.disabled = true; if (!(await deuCerto(me, pronto))) return; me.inner.innerHTML = `${topBar()}<div class="placar solo"><div class="lado-j eu"><span class="foto">${Q.boneco(g.v, { size: 92 })}</span><div><small>${esc(g.nome)}</small><b class="num" data-my>${g.pontos}</b></div></div>${RELOGIO}<div class="lado-n"><small>Rodada</small><b class="num">${g.n + 1}</b></div></div>${corpo()}`; bindQuit(); rodada(); };
  }
  function fimDaTurma() {
    const me = M, l = me.gente.slice().sort((a, b) => b.pontos - a.pontos), top = l.filter((x) => x.pontos === l[0].pontos); me.phase = 'result'; Q.play('win');
    Q.S.dias[Q.dia()] = (Q.S.dias[Q.dia()] || 0) + 1; Q.ganha(5); Q.conta_missao('partida').forEach(avisaMissao); Q.save();
    me.root.classList.add('fim'); me.inner.innerHTML = `${topBar()}<div class="fim-topo"><div class="confetti" aria-hidden="true"></div><h1>${top.length > 1 ? 'Deu empate!' : `${esc(l[0].nome)} venceu!`}</h1></div>
      <ol class="podio">${l.map((g) => { const lugar = l.findIndex((x) => x.pontos === g.pontos) + 1; return `<li class="p${lugar}">${Q.boneco(lugar === 1 ? { ...g.v, chapeu: 'coroa' } : g.v, { size: 120, cara: lugar === 1 ? 'feliz' : 'normal' })}<div><b class="num">${g.pontos}</b><small>${g.certas} de ${me.porPessoa} certas</small><span>${lugar}º ${esc(g.nome)}</span></div></li>`; }).join('')}</ol>
      <div class="fim-acoes"><button class="btn zap xl" data-de-novo>Jogar de novo</button><button class="btn claro" data-sai>Voltar ao início</button></div>`;
    bindQuit(); confetti($('.confetti', me.inner)); const gente = me.gente.map(({ nome, v }) => ({ nome, v })), { tid, cat, porPessoa } = me;
    $('[data-de-novo]', me.inner).onclick = () => { close(location.hash); start(tid, { modo: 'turma', cat, gente, porPessoa }); }; $('[data-sai]', me.inner).onclick = () => close('#/inicio');
  }

  // ---------- Resultado ----------
  function finish() {
    const me = M, s = Q.S, { tid, modo } = me; me.phase = 'result'; if (!me.log.length) return close();
    const certas = me.log.filter((x) => x.right).length, total = me.log.length, guest = Q.isGuest(), duelo = !!me.opp, link = !!me.comAmigo, on = me.online, cfg = MODOS[modo];
    const res = duelo ? me.resFinal || (me.my > me.their ? 'win' : me.my < me.their ? 'lose' : 'draw') : null, perfeito = cfg.total && certas === cfg.total;
    const before = tid && Q.levelInfo(Q.myXp(tid)), gBefore = Q.myGlobal().level;
    // XP: o duelo soma pontos e bônus na quest; nos outros modos cada acerto soma na quest da pergunta.
    const linhas = []; let xp = 0;
    const add = (id, n) => { Q.somaXp(id, n); xp += n; };
    const ligaAntes = Q.liga.posicao();
    if (duelo && tid) { const b = res === 'win' ? 50 : res === 'draw' ? 25 : 0; linhas.push(['Pontos na partida', me.my], ['Partida concluída', 10]); if (b) linhas.push([res === 'win' ? 'Bônus de vitória' : 'Bônus de empate', b]); if (perfeito) linhas.push(['Gabarito: 7 de 7', 30]); add(tid, me.my + 10 + b + (perfeito ? 30 : 0)); }
    else { const cada = { relampago: 6, vidas: 7, treino: 3, diaria: 12, amigo: 10 }[modo]; me.log.forEach((x) => { if (x.right) add(x.q.tid, cada); }); linhas.push([`${certas} ${certas === 1 ? 'acerto' : 'acertos'} no ${cfg.nome}`, xp]); }
    const moedas = duelo ? { win: 20, draw: 12, lose: 8 }[res] + (perfeito ? 10 : 0) : { relampago: certas, vidas: Math.min(40, certas), treino: 3, diaria: 20, amigo: 12 }[modo];
    const depois = tid && Q.levelInfo(s.xp[tid] || 0), st = s.stats; st.correct += certas; st.answered += total;
    let recorde = false, hist = null;
    if (duelo) {
      st.played++; if (res === 'win') { st.wins++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak); } else { st.streak = 0; res === 'lose' ? st.losses++ : st.draws++; } if (perfeito) st.perfect++;
      if (tid) { const ts = s.topicStats[tid] = s.topicStats[tid] || { played: 0, wins: 0, best: 0 }; ts.played++; if (res === 'win') ts.wins++; ts.best = Math.max(ts.best, me.my); }
      if (tid) hist = { id: Q.uid(), topic: tid, opp: me.opp.id, my: me.my, their: me.their, res, ts: Date.now() }; if (hist) { s.history.unshift(hist); s.history = s.history.slice(0, 50); }
      if (tid) { if (!me.opp.bot) Q.contaRival(me.opp.id, res); s.lastTopic = tid; }
    } else if (modo in s.recordes) { recorde = certas > s.recordes[modo]; if (recorde) s.recordes[modo] = certas; }
    const jogo = modo === 'amigo' && !on ? Q.convite.joguei(me.convite, me.log) : modo === 'diaria' && !on ? Q.convite.joguei({ id: 'd' + Q.dia().replace(/-/g, ''), tid: null, dia: Q.dia() }, me.log) : null;
    if (modo === 'diaria') s.diaria = { ...(on ? { online: true } : { resp: jogo.meu.resp }), dia: Q.dia(), luzes: me.log.map((x) => x.right), pontos: me.my };
    s.modos[modo] = (s.modos[modo] || 0) + 1; s.dias[Q.dia()] = (s.dias[Q.dia()] || 0) + 1; Q.ganha(moedas);
    const novas = [['partida', 1], ['certa', certas], ['rapida', me.log.filter((x) => x.right && x.ms <= 3000).length], ['seguidas', me.maiorSeq], ...(res === 'win' ? [['vitoria', 1]] : []), ...(me.primeira ? [['nova', 1]] : []), ...(['relampago', 'vidas'].includes(modo) ? [[modo, certas]] : []), ...(modo === 'diaria' ? [['diaria', 1]] : []), ...(modo === 'amigo' ? [['amigo', 1]] : [])].flatMap(([k, n]) => (n ? Q.conta_missao(k, n) : []));
    if (duelo && !link && !guest) {
      // o rival às vezes comenta a partida no feed, e outro rival às vezes manda um desafio
      if (Math.random() < .5) Q.api.rivalPosta && Q.api.rivalPosta(hist);
      if (Math.random() < .3) { const c = Q.pick(D.PLAYERS.filter((p) => p.id !== me.opp.id && !s.bloqueados.includes(p.id))); if (c) setTimeout(() => { if (!Q.S.me || Q.isGuest()) return; Q.notify('challenge', { from: c.id, topic: Q.pick(c.favs) }); Q.save(); Q.app.refreshBadges(); }, 9000); }
    }
    Q.save();

    const ligaDepois = Q.liga.posicao(), nome = duelo && nome1(me.opp), bom = duelo ? res === 'win' : certas / total >= .5 || recorde;
    const H = duelo && me.saiu && res === 'win' ? `${nome} saiu` : duelo ? { win: 'Você venceu!', lose: me.their - me.my <= 20 ? 'Quase!' : 'Não foi hoje', draw: 'Empate' }[res] : recorde ? 'Novo recorde!' : perfeito ? 'Gabaritou!' : modo === 'diaria' ? 'Desafio feito' : modo === 'amigo' ? (on && on.de ? `Agora é a vez de ${esc(Q.person(on.de).name)}` : 'Agora é a vez do seu amigo') : bom ? 'Mandou bem!' : 'Boa tentativa';
    const sub = duelo && me.saiu && res === 'win' ? 'A vitória ficou com você.' : duelo ? { win: on ? `${nome} já viu o placar.` : link ? `Mande o resultado para ${nome} ver.` : `${nome} vai querer revanche.`, lose: `${nome} levou essa.`, draw: 'Ninguém cedeu um ponto.' }[res] + ` Você acertou ${certas} de ${total}.` : modo in s.recordes ? `${certas} ${certas === 1 ? 'acerto' : 'acertos'}. Seu recorde é ${s.recordes[modo]}.` : `Você acertou ${certas} de ${total}${modo === 'diaria' ? `, com ${me.my} pontos. Amanhã tem outro.` : modo === 'amigo' ? ` e fez ${me.my} pontos. ${on && on.de ? 'O resultado aparece em Com amigos.' : 'Mande o link: quem abrir joga as mesmas perguntas.'}` : '.'}`;
    const luzes = `<div class="varal pronto" aria-hidden="true">${me.log.slice(-10).map((x) => `<i class="${x.right ? 'ok' : 'nao'}"></i>`).join('')}</div>`, erros = me.log.filter((x) => !x.right).slice(0, 12);
    const revisao = erros.length ? `<section class="cartao revisao"><h2 class="h-section">${erros.length === 1 ? 'A que você errou' : 'As que você errou'}</h2><ol>${erros.map((x) => `<li>${x.q.img ? `<img${x.q.foto ? ' class="foto"' : ''} src="${esc(x.q.img)}" alt="">` : ''}<div><p>${esc(x.q.q)}</p><b>${icon('check')}${esc(x.q.opts[x.q.correct].text)}</b><small>${x.mine === null ? 'O tempo acabou' : `Você marcou ${esc(x.q.opts[x.mine].text)}`}</small>${x.q.saiba ? `<p class="saiba-r">${esc(x.q.saiba)}</p>` : ''}</div></li>`).join('')}</ol></section>` : '';
    me.root.classList.add('fim', res || (bom ? 'win' : 'lose'));
    me.inner.innerHTML = `${topBar()}<div class="fim-topo">${bom ? '<div class="confetti" aria-hidden="true"></div>' : ''}<h1>${H}</h1><p class="sub">${sub}</p>
        ${duelo ? `<div class="fim-duelo"><div class="${res === 'win' ? 'v' : ''}">${avatar('me', { size: 132, cara: res === 'lose' ? 'triste' : 'feliz' })}<small>Você</small><b class="num" data-final="${me.my}">${me.my}</b></div><div class="${res === 'lose' ? 'v' : ''}">${avatar(me.opp.id, { size: 132, cara: res === 'win' ? 'triste' : 'feliz' })}<small>${nome}</small><b class="num" data-final="${me.their}">${me.their}</b></div></div>` : `<div class="fim-solo">${avatar('me', { size: 150, cara: bom ? 'feliz' : 'normal' })}<b class="num" data-final="${certas}">${certas}</b></div>`}${luzes}</div>
      <div class="fim-acoes">${jogo ? `<button class="btn zap xl" data-manda>${icon('share-network-fill')}${link ? 'Mandar minha resposta' : modo === 'amigo' ? 'Mandar o link' : 'Desafiar amigos'}</button>` : on && modo === 'diaria' ? `<button class="btn zap xl" data-manda-dia>${icon('share-network-fill')}Desafiar amigos</button>` : on && !duelo ? (on.codigo ? `<button class="btn zap xl" data-link>${icon('share-network-fill')}Mandar o link</button>` : '<button class="btn zap xl" data-chama>Convidar outro amigo</button>') : `<button class="btn zap xl" data-de-novo>${duelo ? 'Revanche' : 'Jogar de novo'}</button>`}
        ${duelo && !link ? '<button class="btn claro" data-outro>Outro rival</button>' : ''}${on && modo !== 'diaria' && Q.online.avisos.da() ? `<button class="btn claro" data-push hidden>${icon('bell-fill')}Avisar quando for minha vez</button>` : ''}${jogo && tid ? '<button class="btn claro" data-nova>Nova partida com amigo</button>' : ''}<button class="btn claro" data-sai>${jogo || on ? 'Voltar ao início' : 'Outro modo'}</button><button class="btn vidro" data-posta>${icon('megaphone-fill')}Publicar no feed</button></div>
      ${jogo && Object.keys(jogo.outros).length ? `<section class="cartao comparacao"><h2 class="h-section">Quem já jogou estas perguntas</h2>${Q.convite.placar(jogo)}</section>` : ''}
      ${on && modo === 'diaria' ? '<section class="cartao comparacao" data-dia-amigos hidden></section>' : ''}
      <div class="fim-grade"><section class="cartao premio"><h2 class="h-section">O que você ganhou</h2><div class="premios"><span class="p-xp"><b>+<span data-final="${xp}">${xp}</span></b> XP</span>${Q.moeda(moedas, 'g')}</div>
          ${tid ? `<div class="xp-linha"><span data-lv>${nivel(before.level)}</span><div><b data-tt>${esc(Q.titleFor(tid, before.level))}</b><div class="bar" role="progressbar" aria-label="Progresso do nível" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(depois.pct * 100)}"><i style="width:${(before.pct * 100).toFixed(1)}%"></i></div></div></div><div data-up></div>` : ''}
          <dl class="contas">${linhas.map(([a, b]) => `<div><dt>${a}</dt><dd>${b} XP</dd></div>`).join('')}</dl><a class="fim-liga" href="#/liga" data-liga>${Q.liga.escudo(Q.liga.atual().div)}<span><b>${ligaDepois}º na liga ${Q.liga.DIVISOES[Q.liga.atual().div].nome}</b><small>${ligaDepois < ligaAntes ? `Subiu ${ligaAntes - ligaDepois} ${ligaAntes - ligaDepois === 1 ? 'posição' : 'posições'} com esta partida` : Q.liga.falta()}</small></span>${icon('caret-right')}</a>${guest ? '<p class="muted">Seu progresso está guardado neste navegador. <button type="button" class="link-btn" data-guest-exit>Criar uma conta</button></p>' : ''}</section>
        <section class="cartao"><h2 class="h-section">Missões de hoje</h2>${Q.missoesHtml()}</section></div>${revisao}`;
    const x = $('[data-quit]', me.inner); x.onclick = () => close(); x.setAttribute('aria-label', 'Fechar resultado'); Q.ligaMissoes(me.inner);
    Q.play(bom ? 'win' : duelo && res === 'lose' ? 'lose' : 'found'); if (bom) confetti($('.confetti', me.inner));
    $$('[data-final]', me.inner).forEach((el) => conta(el, 0, +el.dataset.final, 900)); novas.forEach(avisaMissao);
    if (tid) setTimeout(() => {
      if (!me.alive) return; const bar = $('.xp-linha .bar i', me.inner); if (depois.level === before.level) { bar.style.width = (depois.pct * 100).toFixed(1) + '%'; return; }
      bar.style.width = '100%';
      setTimeout(() => {
        if (!me.alive) return; bar.style.transition = 'none'; bar.style.width = '0'; void bar.offsetWidth; bar.style.transition = ''; bar.style.width = (depois.pct * 100).toFixed(1) + '%';
        const novo = Q.titleFor(tid, depois.level); $('[data-lv]', me.inner).innerHTML = nivel(depois.level, { cls: 'novo' }); $('[data-tt]', me.inner).textContent = novo;
        $('[data-up]', me.inner).innerHTML = `<span class="lvlup">${novo !== Q.titleFor(tid, before.level) ? 'Novo título: ' + esc(novo) : 'Subiu para o nível ' + depois.level}</span>`; Q.play('lvl');
      }, 1100);
    }, 450);
    if (Q.myGlobal().level > gBefore) Q.toast(`Nível geral ${Q.myGlobal().level}: ${Q.globalTitle(Q.myGlobal().level)}`);
    const opp = me.opp, cat = me.cat, liga = (sel, fn) => { const b = $(sel, me.inner); if (b) b.onclick = fn; }, volta = (fn) => () => { close(location.hash); fn(); };
    liga('[data-de-novo]', on ? volta(() => Q.online.revanche(on, tid)) : volta(() => start(tid, { modo, cat: tid ? null : cat, opponent: duelo ? opp.id : undefined })));
    liga('[data-outro]', volta(() => start(tid))); liga('[data-sai]', jogo || on ? () => close('#/inicio') : volta(() => Q.jogar(tid)));
    liga('[data-manda]', () => Q.convite.manda(jogo)); liga('[data-nova]', volta(() => Q.convite.comeca(tid))); liga('[data-liga]', (e) => { e.preventDefault(); close('#/liga'); }); liga('[data-guest-exit]', () => Q.app.leaveGuest());
    liga('[data-posta]', () => Q.feed.janela(hist ? { tipo: 'resultado', partida: hist.id, quest: tid, meus: me.my, deles: me.their, rival: me.opp.name, rivalId: me.opp.id, res } : { tipo: 'recorde', ic: ICO[modo], titulo: modo === 'diaria' ? `${certas} de 7 no Desafio do dia` : modo === 'amigo' ? `${certas} de 7 em ${me.nome}` : `${certas} ${certas === 1 ? 'acerto' : 'acertos'} no ${cfg.nome}`, sub: me.nome, ...(cfg.total === 7 ? { luzes: me.log.map((y) => y.right) } : {}) }, ''));
    if (on) {
      liga('[data-manda-dia]', () => Q.online.mandaDia()); const da = $('[data-dia-amigos]', me.inner); if (da) Q.online.placarDia(on.grupo).then((h) => { if (me.alive) { da.innerHTML = h; da.hidden = false; } }).catch(() => { /* sem o placar dos amigos */ });
      liga('[data-link]', () => close('#/sala/' + on.codigo)); liga('[data-chama]', volta(() => Q.online.convida(tid)));
      const p = $('[data-push]', me.inner); if (p) { Q.online.avisos.ligado().then((x) => { p.hidden = x; }).catch(() => { /* sem o botão */ }); p.onclick = async () => { p.disabled = true; try { await Q.online.avisos.liga(); p.hidden = true; Q.toast('Pronto. O Quest avisa quando for a sua vez.'); } catch (e) { p.disabled = false; Q.toast(e.message); } }; }
      if (duelo) Q.online.ouveRevanche(on, () => me.alive, () => { const b = $('[data-de-novo]', me.inner); if (b) { b.textContent = 'Aceitar revanche'; Q.play('found'); Q.toast(`${me.opp.name} quer revanche`); } });
    }
    me.root.scrollTop = 0; $('.btn.zap', me.inner).focus({ preventScroll: true });
  }
  const ICO = { duelo: 'lightning-fill', amigo: 'users-fill', relampago: 'timer-fill', vidas: 'heart-fill', treino: 'barbell-fill', diaria: 'calendar-check-fill', turma: 'users-three-fill', roleta: 'arrows-clockwise-fill' };
  function confetti(box) {
    if (!box || calm()) return; const cores = ['#FFC93C', '#FFF3D6', '#E4572E', '#5BC0A5'];
    box.innerHTML = Array.from({ length: 44 }, () => `<i style="left:${Math.random() * 100}%;background:${Q.pick(cores)};animation-duration:${1.8 + Math.random() * 2}s;animation-delay:${Math.random() * .6}s;--g:${Math.random() * 360}deg"></i>`).join('');
  }

  // ---------- Sair no meio ----------
  function askQuit() {
    if (!M) return; if (!emJogo()) return close(); if ($('.quit-ask', M.inner)) return;
    const vivo = !!(M.online && M.online.vivo), perde = M.modo === 'duelo' || vivo, d = document.createElement('div'); d.className = 'quit-ask';
    d.innerHTML = `<div class="caixa" role="alertdialog" aria-labelledby="qa-t">${avatar('me', { size: 96, cara: 'triste' })}<h2 id="qa-t">Sair agora?</h2><p class="muted">${M.online && M.modo === 'diaria' ? 'O desafio só pode ser jogado uma vez por dia. Se sair, você tem 3 minutos para voltar.' : perde ? 'O tempo continua correndo, e sair conta como derrota.' : M.modo === 'diaria' || M.modo === 'amigo' ? 'Você pode recomeçar mais tarde, com as mesmas perguntas.' : 'Os acertos desta partida não contam.'}</p><div class="acts"><button class="btn zap" data-stay>Continuar</button><button class="btn ghost" data-leave>Sair</button></div></div>`;
    M.inner.append(d); $('[data-stay]', d).focus(); $('[data-stay]', d).onclick = () => d.remove();
    $('[data-leave]', d).onclick = () => { if (perde) { const s = Q.S; s.stats.played++; s.stats.losses++; s.stats.streak = 0; Q.save(); } if (vivo) M.fonte.desiste(); close(); };
  }
  function onKey(e) {
    if (!M || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') { const qa = $('.quit-ask', M.inner); if (qa) qa.remove(); else askQuit(); e.preventDefault(); return; }
    if (M.phase !== 'q' || !M.choose || $('.quit-ask', M.inner) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = /^[1-4]$/.test(e.key) ? +e.key - 1 : 'abcd'.indexOf(e.key.toLowerCase()); if (e.key.length === 1 && k >= 0) M.choose(k);
  }

  Q.match = { start, close, voltou, MODOS, ICO, get active() { return !!M; } };
})();
