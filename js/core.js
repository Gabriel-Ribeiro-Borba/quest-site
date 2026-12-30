/* Quest — núcleo: utilidades, estado salvo, progressão, perguntas, som e componentes. */
(function () {
  'use strict';
  const D = window.QDATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Aleatoriedade com semente (conteúdo estável entre visitas) ----------
  function hash(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return h >>> 0; }
  function rng(seed) { let a = typeof seed === 'string' ? hash(seed) : seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const rand = Math.random;
  const pick = (arr, r = rand) => arr[Math.floor(r() * arr.length)];
  function shuffle(arr, r = rand) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const uid = () => Date.now().toString(36) + Math.floor(rand() * 1e6).toString(36);

  // ---------- Cor das quests ----------
  // Escurece só o necessário para o texto branco pequeno passar de 4,5:1. As claras (abaixo de 3:1) ficam como estão e usam texto escuro.
  function luz(hex) { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; }
  const contraste = (hex) => 1.05 / (luz(hex) + .05);
  function legivel(hex) {
    if (contraste(hex) < 3) return hex;
    let c = hex;
    for (let k = .98; contraste(c) < 4.55 && k > .5; k -= .02) c = '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
    return c;
  }
  D.TOPICS.forEach((t) => { t.color = legivel(t.color); });

  // ---------- Lookups ----------
  const topicById = Object.fromEntries(D.TOPICS.map((t) => [t.id, t]));
  const playerById = Object.fromEntries(D.PLAYERS.map((p) => [p.id, p]));
  // Adversário do modo visitante: fora de D.PLAYERS, então não aparece em rankings nem buscas.
  const ROBOT = { id: 'robo', name: 'Robô de Treino', country: '', color: '#4A5170', skill: .6, bio: 'Adversário do modo visitante.', favs: [], bot: true };
  playerById[ROBOT.id] = ROBOT;
  const countryName = (c) => (D.COUNTRIES[c] || ['—'])[0];

  // ---------- Perguntas sob demanda ----------
  // Cada quest tem um arquivo (dados/<id>.js, gerado por ferramentas/empacota.cjs), baixado só quando alguém vai jogar.
  const GERADAS = ['capitais', 'bandeiras', 'matematica'];
  const pedidos = {};
  window.QP = (id, linhas) => { D.Q[id] = linhas; };
  function traz(id) {
    if (GERADAS.includes(id) || D.Q[id]) return Promise.resolve();
    return pedidos[id] = pedidos[id] || new Promise((ok, falha) => {
      const el = document.createElement('script'), erro = () => { delete pedidos[id]; el.remove(); falha(new Error(navigator.onLine === false ? 'Você está sem internet, e esta quest ainda não foi baixada neste aparelho.' : 'Não deu para baixar as perguntas. Confira a internet e tente de novo.')); };
      el.src = `dados/${id}.js?v=${topicById[id].v}`; el.onload = () => (D.Q[id] ? ok() : erro()); el.onerror = erro; document.head.append(el);
    });
  }

  // ---------- Estado persistido ----------
  const KEY = 'quest:v1';
  // volume de 0 a 1; tempoTreino em segundos (0 = sem relógio). No duelo o tempo é sempre 10 s, igual para todos.
  const AJUSTES = { dif: 0, saiba: true, segue: true, sound: true, vol: .7, music: false, volMus: .5, vibra: true, nChallenges: true, nMessages: true, nFeed: true, confirma: false, falas: true, tempoTreino: 0, mesa: 'manteiga' }; // dif: 0 crescente, 1 fácil, 2 médio, 3 difícil
  const VISUAL = { cor: 'azul', chapeu: 'nada', oculos: 'nada', extra: 'nada' };
  let S = null;
  function blank() {
    return {
      me: null, interests: [], followsTopics: [], followsPlayers: [],
      xp: {}, stats: { played: 0, wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0, perfect: 0, correct: 0, answered: 0 },
      topicStats: {}, chats: {}, chatRead: {}, notifs: [],
      settings: { ...AJUSTES },
      suggestions: [], history: [], rivais: {}, seenQ: {}, lastTopic: null,
      // casa do jogador: moedas, peças compradas, personagem, ajudas, missões do dia, dias jogados, recordes e feed
      moedas: 100, itens: [], visual: null, ajudas: { meio: 3, tempo: 3, troca: 3 }, missoes: null, dias: {}, diaria: {},
      recordes: { relampago: 0, vidas: 0 }, modos: {}, posts: [], reacoes: {}, bloqueados: [], ocultos: [],
      // liga da semana, partidas por link (quem jogou e quanto fez), amigos que já apareceram nelas e avisos de erro em perguntas
      liga: null, convites: {}, amigos: {}, avisos: []
    };
  }
  // ---------- Modo visitante ----------
  // Entra sem conta, e o progresso fica guardado neste navegador, separado do de uma conta.
  // Quando a pessoa cria a conta ou entra, juntaVisitante() leva tudo junto.
  const GUEST = 'quest:guest', KEY_V = 'quest:visitante';
  let visitante = null; // sem armazenamento no navegador, vale só para esta aba
  function isGuest() { if (visitante !== null) return visitante; try { return localStorage.getItem(GUEST) === '1'; } catch { return false; } }
  function startGuest() { visitante = true; try { localStorage.setItem(GUEST, '1'); } catch { /* sem armazenamento */ } }
  function endGuest() { visitante = false; try { localStorage.removeItem(GUEST); } catch { /* sem armazenamento */ } }
  function lido(chave) { try { return JSON.parse(localStorage.getItem(chave)) || null; } catch { return null; } }
  function guestState() {
    const g = blank();
    g.me = { name: 'Visitante', code: '', country: 'br', color: '#6F6D78', bio: '', guest: true, createdAt: Date.now() };
    g.visual = { ...VISUAL, cor: pick(Q.PECAS.cor.itens.filter((x) => !x.preco)).id };
    g.followsTopics = ['cinema', 'capitais', 'futebol', 'musicabr', 'ciencia', 'animais']; g.interests = g.followsTopics.slice();
    return Object.assign(g, lido(KEY_V));
  }
  // Soma o que a pessoa ganhou como visitante ao que já existe na conta e esvazia o visitante.
  function juntaVisitante() {
    const v = lido(KEY_V); if (!v) return false;
    const soma = (a, b) => Object.keys(b || {}).forEach((k) => { a[k] = (a[k] || 0) + b[k]; });
    soma(S.xp, v.xp); soma(S.dias, v.dias); soma(S.modos, v.modos);
    ['played', 'wins', 'losses', 'draws', 'perfect', 'correct', 'answered'].forEach((k) => { S.stats[k] += (v.stats || {})[k] || 0; });
    S.stats.bestStreak = Math.max(S.stats.bestStreak, (v.stats || {}).bestStreak || 0);
    Object.entries(v.topicStats || {}).forEach(([id, a]) => { const b = S.topicStats[id] || { played: 0, wins: 0, best: 0 }; S.topicStats[id] = { played: b.played + a.played, wins: b.wins + a.wins, best: Math.max(b.best, a.best) }; });
    Object.keys(S.recordes).forEach((k) => { S.recordes[k] = Math.max(S.recordes[k], (v.recordes || {})[k] || 0); });
    Object.entries(v.rivais || {}).forEach(([id, r]) => { S.rivais[id] = (S.rivais[id] || [0, 0, 0]).map((n, i) => n + r[i]); });
    S.moedas += Math.max(0, (v.moedas || 0) - 100); S.itens = [...new Set(S.itens.concat(v.itens || []))];
    S.history = (v.history || []).concat(S.history).sort((a, b) => b.ts - a.ts).slice(0, 50);
    S.convites = { ...v.convites, ...S.convites }; S.amigos = { ...v.amigos, ...S.amigos }; S.avisos = (v.avisos || []).concat(S.avisos);
    if (!S.lastTopic) S.lastTopic = v.lastTopic; if (!S.diaria.dia) S.diaria = v.diaria || {}; if (!S.missoes) S.missoes = v.missoes || null;
    if (v.liga && (!S.liga || S.liga.semana !== v.liga.semana)) S.liga = v.liga; else if (v.liga) S.liga.xp += v.liga.xp;
    try { localStorage.removeItem(KEY_V); } catch { /* sem armazenamento */ }
    save(); return true;
  }
  // Quests reduzidas em 22/12/2026: leva o progresso das que foram juntadas (js/topicos/juntadas.js) para a que ficou.
  // O XP das guardadas continua salvo e contando no nível geral, para o dia em que elas voltarem.
  function migraQuests() {
    const J = window.QJUNTAS || {}, novo = (id) => (topicById[id] ? id : J[id]);
    const lista = (ids) => [...new Set(ids.map(novo).filter(Boolean))];
    S.interests = lista(S.interests); S.followsTopics = lista(S.followsTopics);
    S.lastTopic = novo(S.lastTopic) || null;
    S.history.forEach((h) => { h.topic = novo(h.topic) || h.topic; });
    S.notifs.forEach((n) => { if (n.topic) n.topic = novo(n.topic); });
    S.notifs = S.notifs.filter((n) => n.type !== 'challenge' || n.topic);
    for (const [id, para] of Object.entries(J)) {
      if (S.xp[id]) S.xp[para] = (S.xp[para] || 0) + S.xp[id];
      const a = S.topicStats[id];
      if (a) { const b = S.topicStats[para] || { played: 0, wins: 0, best: 0 }; S.topicStats[para] = { played: b.played + a.played, wins: b.wins + a.wins, best: Math.max(b.best, a.best) }; }
      delete S.xp[id]; delete S.topicStats[id]; delete S.seenQ[id];
    }
  }
  // O avatar virou o planeta do logo: rosto, superfície e anel deixaram de ser peças. Quem comprou uma delas recebe as moedas de volta.
  const PRECOS_ANTIGOS = { 'rosto:esperto': 60, 'rosto:sono': 60, 'rosto:grandao': 80, 'rosto:ciclope': 120, 'rosto:estrela': 150, 'padrao:listras': 80, 'padrao:ondas': 80, 'padrao:pintas': 100, 'padrao:metade': 120, 'padrao:coracao': 150, 'padrao:raios': 150, 'anel:coral': 60, 'anel:menta': 60, 'anel:branco': 80, 'anel:duplo': 150, 'anel:arcoiris': 250 };
  function migraVisual() {
    S.visual = Q.visualDe(S.visual); const volta = S.itens.reduce((n, i) => n + (PRECOS_ANTIGOS[i] || 0), 0);
    S.itens = [...new Set(S.itens.filter((i) => !/^(rosto|padrao|anel):/.test(i)).map((i) => i.replace(/^chapeu:(oculos|oculos3d|jaleco)$/, 'oculos:$1')))];
    if (volta) { S.moedas += volta; S.devolvidas = volta; save(); }
  }
  function load() {
    S = isGuest() ? guestState() : Object.assign(blank(), lido(KEY));
    S.settings = { ...AJUSTES, ...S.settings }; migraVisual();
    S.notifs = S.notifs.filter((n) => n.type !== 'follow'); // versões antigas inventavam seguidores
    migraQuests(); Object.entries(S.amigos).forEach(([id, a]) => registraAmigo(id, a));
    if (!Object.keys(S.rivais).length) S.history.forEach((h) => contaRival(h.opp, h.res));
    return S;
  }
  // Retrospecto contra cada rival: { id: [vitórias, derrotas, empates] }
  function contaRival(id, res) { const r = S.rivais[id] = S.rivais[id] || [0, 0, 0]; r[{ win: 0, lose: 1, draw: 2 }[res]]++; }
  function save() { try { localStorage.setItem(isGuest() ? KEY_V : KEY, JSON.stringify(S)); } catch { /* armazenamento cheio ou bloqueado */ } }
  function reset() { localStorage.removeItem(KEY); S = blank(); }

  // ---------- Progressão: XP, níveis e títulos ----------
  const xpStep = (L) => 80 + 30 * (L - 1);            // XP para ir do nível L ao L+1 (tópico)
  const gStep = (L) => 220 + 70 * (L - 1);            // idem, nível geral
  function levelInfo(xp, step = xpStep) {
    let L = 1, need = step(1), left = xp;
    while (left >= need) { left -= need; L++; need = step(L); }
    return { level: L, into: left, need, pct: left / need };
  }
  function titleFor(topicId, level) {
    const t = topicById[topicId]; let i = 0;
    D.TITLE_BANDS.forEach((b, k) => { if (level >= b) i = k; });
    return t.titles[i];
  }
  function globalTitle(level) { let i = 0; [1, 4, 8, 14, 22, 32].forEach((b, k) => { if (level >= b) i = k; }); return D.GLOBAL_TITLES[i]; }
  const myXp = (tid) => S.xp[tid] || 0;
  const myTotalXp = () => Object.values(S.xp).reduce((a, b) => a + b, 0);
  const myGlobal = () => levelInfo(myTotalXp(), gStep);

  // XP simulado dos rivais (robôs) em cada tópico
  function botXp(p, tid) {
    const r = rng(p.id + ':' + tid)();
    const fav = p.favs.includes(tid) ? 1 : 0;
    const base = fav ? 2200 + r * 7000 : r < .45 ? r * 400 : 200 + r * 2600;
    return Math.round(base * (0.55 + p.skill));
  }
  function playerCode(id) {
    if (id === 'me') return (S.me && S.me.code) || '';
    return String(10000000 + (hash('code:' + id) % 90000000));
  }
  // O personagem de cada um. O do rival sai sempre igual, com o acessório da quest preferida dele.
  const visuais = { robo: { cor: 'carvao', chapeu: 'antena', oculos: 'nada', extra: 'nada' } };
  function visual(id) {
    if (id === 'me') return S.visual || VISUAL;
    if (id === 'orbi') return Q.VISUAL_ORBI;
    if (!visuais[id]) {
      const r = rng('visual:' + id), p = playerById[id], de = (k) => pick(Q.PECAS[k].itens, r).id;
      const g = p && p.favs.length ? Q.GUIAS[topicById[p.favs[0]].cat] : {};
      visuais[id] = { cor: de('cor'), chapeu: r() < .35 ? 'nada' : r() < .5 ? g.chapeu || 'nada' : de('chapeu'), oculos: r() < .65 ? 'nada' : r() < .6 ? g.oculos || 'nada' : de('oculos'), extra: r() < .7 ? 'nada' : g.extra || de('extra') };
    }
    return visuais[id];
  }
  // Quem jogou por link: é uma pessoa de verdade, com o nome e o avatar que vieram no convite.
  function registraAmigo(id, a) { playerById[id] = { id, name: a.nome, country: '', color: '#3459CF', skill: .7, bio: '', favs: [], amigo: true }; visuais[id] = Q.visualDe(a.visual); }
  function person(id) {
    if (id === 'me') return { id: 'me', ...S.me, skill: 0 };
    return playerById[id];
  }
  function personXp(id, tid) { return id === 'me' ? myXp(tid) : playerById[id].amigo ? 0 : botXp(playerById[id], tid); }

  // ---------- Perguntas ----------
  function genCapital(r) {
    const pool = Object.entries(D.COUNTRIES).filter(([, v]) => v[1]);
    const [code, [name, cap, cont]] = pick(pool, r);
    const same = shuffle(pool.filter(([c, v]) => c !== code && v[2] === cont), r);
    const other = shuffle(pool.filter(([c, v]) => c !== code && v[2] !== cont), r);
    const wrong = same.concat(other).slice(0, 3);
    if (r() < .6) return { q: `Qual é a capital de ${name}?`, a: [cap, ...wrong.map(([, v]) => v[1])] };
    return { q: `${cap} é a capital de qual país?`, a: [name, ...wrong.map(([, v]) => v[0])] };
  }
  // Bandeiras iguais ou quase iguais: a gêmea da resposta certa não entra nas alternativas.
  const GEMEAS = [['td', 'ro'], ['id', 'mc'], ['nl', 'lu']];
  function genFlag(r) {
    const todas = Object.entries(D.COUNTRIES);
    const [code, [name, , cont]] = pick(r() < .5 ? todas.filter(([c]) => D.CONHECIDOS.includes(c)) : todas, r);
    const gemeas = GEMEAS.find((g) => g.includes(code)) || [], pool = todas.filter(([c]) => !gemeas.includes(c));
    const same = shuffle(pool.filter(([c, v]) => c !== code && v[2] === cont), r);
    const other = shuffle(pool.filter(([c, v]) => c !== code && v[2] !== cont), r);
    const wrong = same.slice(0, 2).concat(other).slice(0, 3);
    return { q: 'De onde é esta bandeira?', img: `assets/flags/${code}.svg`, imgAlt: 'Bandeira a identificar', a: [name, ...wrong.map(([, v]) => v[0])] };
  }
  function near(ans, r, n = 3, spread = 10) {
    const s = new Set([ans]); let guard = 0;
    while (s.size < n + 1 && guard++ < 50) { const d = Math.ceil(r() * spread) * (r() < .5 ? -1 : 1); if (ans + d > 0) s.add(ans + d); }
    return [...s].slice(1);
  }
  function genMath(r) {
    const k = Math.floor(r() * 5); let q, ans, spread = 10;
    if (k === 0) { const a = 12 + Math.floor(r() * 80), b = 12 + Math.floor(r() * 80); q = `${a} + ${b}`; ans = a + b; }
    else if (k === 1) { const a = 40 + Math.floor(r() * 90), b = 11 + Math.floor(r() * 38); q = `${a} − ${b}`; ans = a - b; }
    else if (k === 2) { const a = 3 + Math.floor(r() * 10), b = 4 + Math.floor(r() * 12); q = `${a} × ${b}`; ans = a * b; spread = Math.max(a, b); }
    else if (k === 3) { const p = pick([10, 20, 25, 50, 75], r), base = pick([40, 60, 80, 120, 200, 240, 360], r); q = `${p}% de ${base}`; ans = base * p / 100; spread = 15; }
    else { const a = 4 + Math.floor(r() * 12); q = `${a}²`; ans = a * a; spread = 2 * a; }
    return { q: `Quanto é ${q}?`, a: [String(ans), ...near(ans, r, 3, spread).map(String)] };
  }
  // A resposta certa costuma ser a mais comprida, e isso entrega o jogo: em cada partida, no máximo uma pergunta assim.
  const entrega = (a) => String(a[0]).length > Math.max(...a.slice(1).map((x) => String(x).length));
  // Dificuldade pedida em cada pergunta: no modo crescente a partida começa leve e aperta no fim.
  // `jaForam` conta as que já passaram, para os modos sem fim continuarem subindo.
  function alvos(n, jaForam = 0, total = n) {
    const dif = S.settings.dif;
    return Array.from({ length: n }, (_, i) => { if (dif) return dif; const k = (i + jaForam + .5) / total; return k < .3 ? 1 : k < .72 ? 2 : 3; });
  }
  // Para cada lugar da partida, a pergunta que melhor serve: ainda não vista, na dificuldade certa e sem entregar a resposta.
  function escolhe(cands, metas) {
    const out = []; let longas = 0;
    metas.forEach((alvo) => {
      let melhor = null, nota = 99;
      cands.forEach((x) => { if (x.usada) return; const k = (x.vista ? 9 : 0) + Math.abs(x.d - alvo) * 4 + (longas && x.longa ? 3 : 0); if (k < nota) { nota = k; melhor = x; } });
      if (melhor) { melhor.usada = true; longas += melhor.longa; out.push(melhor); }
    });
    return out;
  }
  // Uma linha do banco pronta para a tela, com as alternativas embaralhadas. `k` guarda a posição original (0 é a certa).
  // O sexto item é opcional: { d: dificuldade, c: curiosidade, img, som, alt, credito }.
  function monta(tid, row, r = rand) {
    const f = row[5] || {}, opts = shuffle(row.slice(1, 5).map((text, k) => ({ text, ok: k === 0, k })), r);
    return { tid, q: row[0], opts, correct: opts.findIndex((o) => o.ok), d: f.d || 2, saiba: f.c || '', credito: f.credito, ...(f.img ? { img: f.img, imgAlt: f.alt, foto: true } : {}), ...(f.som ? { som: f.som, somAlt: f.alt } : {}) };
  }
  // Identifica uma pergunta pelo texto, para os convites por link e os avisos de erro.
  const chaveDe = (q, certa) => hash(q + '|' + certa).toString(36);
  const GERA = { capitais: genCapital, bandeiras: genFlag, matematica: genMath };
  // Precisa de traz(tid) antes. Com `r` semeado, as quests geradas na hora saem iguais para as duas pessoas de um convite.
  function buildQuestions(tid, n = 7, { r = rand, metas = alvos(n) } = {}) {
    if (GERA[tid]) {
      const out = [], keys = new Set(); let guarda = 0;
      while (out.length < n && guarda++ < n * 12) { const x = GERA[tid](r), key = x.q + (x.img || '') + x.a[0]; if (keys.has(key)) continue; keys.add(key); out.push({ ...monta(tid, [x.q, ...x.a], r), ...(x.img ? { img: x.img, imgAlt: x.imgAlt } : {}) }); }
      return out;
    }
    const linhas = D.Q[tid]; let seen = new Set(S.seenQ[tid] || []); if (linhas.length - seen.size < n) seen = new Set();
    const cands = shuffle(linhas.map((row, i) => ({ i, row, d: (row[5] || {}).d || 2, longa: +entrega(row.slice(1, 5)), vista: seen.has(i) })).filter((x) => S.settings.sound || !(x.row[5] || {}).som));
    const list = escolhe(cands, metas); list.forEach((x) => seen.add(x.i)); S.seenQ[tid] = [...seen];
    return list.map((x) => monta(tid, x.row));
  }

  // ---------- Som (sintetizado na hora, sem arquivos) ----------
  let ac = null;
  function ctx() { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C(); } if (ac.state === 'suspended') ac.resume(); return ac; }
  function tone(freq, dur, { type = 'square', vol = .08, at = 0, slide = 0 } = {}) {
    const c = ctx(); if (!c) return;
    vol = Math.max(.0002, vol * 1.4 * S.settings.vol);
    const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02);
  }
  // Timbre de brinquedo de madeira: notas curtas e redondas, sem nada estridente.
  const T3 = 'triangle';
  const seq = (notas, dur, passo, vol = .08, type = T3) => notas.forEach((f, i) => tone(f, dur, { type, vol, at: i * passo }));
  const sfx = {
    tap() { tone(520, .07, { type: T3, vol: .06, slide: 180 }); },
    tick() { tone(880, .05, { type: T3, vol: .06 }); },
    right() { seq([659, 880, 1319], .16, .07, .08); },
    wrong() { tone(233, .18, { type: T3, vol: .1, slide: -60 }); tone(175, .26, { type: T3, vol: .1, at: .12, slide: -50 }); },
    opp() { tone(420, .06, { type: T3, vol: .05 }); },
    whoosh() { tone(200, .3, { type: 'sine', vol: .08, slide: 500 }); seq([392, 523], .14, .1, .07); },
    found() { seq([523, 659, 784], .12, .08); },
    final() { seq([392, 392, 523, 659], .14, .12, .08); },
    win() { seq([523, 659, 784, 1046, 880, 1046, 1319], .2, .1, .08); },
    lose() { seq([440, 392, 330, 294], .24, .15, .07); },
    lvl() { seq([784, 988, 1175, 1568], .16, .07, .08); },
    carta() { tone(260, .05, { type: T3, vol: .05, slide: 220 }); },
    coin() { seq([988, 1319], .12, .06, .07); },
    roda() { tone(700 + Math.random() * 120, .03, { type: T3, vol: .05 }); },
    magia() { seq([587, 740, 880, 1175], .12, .05, .06, 'sine'); }
  };
  function play(name) { if (S && S.settings.sound) try { sfx[name](); } catch { /* áudio indisponível */ } }
  function vibra(p) { if (S && S.settings.vibra && navigator.vibrate) try { navigator.vibrate(p); } catch { /* sem vibração */ } }

  // ---------- Componentes (HTML) ----------
  function icon(name, cls = 'ico') { const p = window.QICONS[name]; return p ? `<svg class="${cls}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${p}</svg>` : ''; }
  function flag(code, lg) { const src = `assets/flags/${code}.svg`; return D.COUNTRIES[code] ? `<img class="flag${lg ? ' lg' : ''}" src="${src}" alt="${esc(countryName(code))}" title="${esc(countryName(code))}" width="20" height="15" loading="lazy">` : ''; }
  // Avatar é o personagem da pessoa; quem entrou com foto do Google ou do Facebook continua com o boneco no jogo.
  function avatar(id, { size, link = false, cls = '', cara = 'normal' } = {}) {
    const p = id === 'orbi' ? { name: 'Quest' } : person(id); if (!p) return '';
    const b = Q.boneco(visual(id), { size, cara, cls: 'avatar ' + cls });
    return link ? `<a class="av-link" href="#/perfil/${id}" aria-label="Perfil de ${esc(p.name)}">${b}</a>` : b;
  }
  // Quest de cor clara: o texto claro ficaria abaixo de 3:1, então o CSS (.tom-claro) usa texto escuro.
  const tons = {};
  function tom(color) {
    if (!(color in tons)) tons[color] = contraste(color) < 3 ? ' tom-claro' : '';
    return tons[color];
  }
  const DOMINADA = 10; // nível em que o escudo da quest fica dourado
  const calm = () => document.documentElement.classList.contains('a11y-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const escudo = '<svg viewBox="0 0 48 56" aria-hidden="true"><path class="n-base" d="M24 5 45 11V31C45 43 35 51 24 55 13 51 3 43 3 31V11Z"/><path class="n-face" d="M24 1 45 7V27C45 39 35 47 24 51 13 47 3 39 3 27V7Z"/><path class="n-luz" d="M24 1V51C13 47 3 39 3 27V7Z"/></svg>';
  // Escudo de nível: bronze até o 4, prata do 5 ao 9, ouro a partir do 10. É a peça que mostra todo nível.
  function nivel(n, { cls = '', ler = 'Nível ' } = {}) {
    const metal = n >= DOMINADA ? 'ouro' : n >= 5 ? 'prata' : 'bronze';
    return `<span class="nivel ${metal} ${cls}">${escudo}<span class="sr-only">${ler}</span><b>${n}</b></span>`;
  }
  // Placar pequeno das listas: o lado de quem venceu fica aceso na cor dele (você azul, rival vermelho).
  function duelo(meu, dele) {
    return `<span class="duelo"><b class="eu${meu > dele ? ' v' : ''}"><span class="sr-only">Você </span>${meu}</b><b class="ri${dele > meu ? ' v' : ''}"><span class="sr-only">Rival </span>${dele}</b></span>`;
  }
  // Conta os pontos até o valor final, em vez de trocar o número de uma vez.
  function conta(el, de, ate, ms = 500) {
    if (!el) return;
    if (calm() || de === ate) { el.textContent = ate; return; }
    const t0 = performance.now(), vez = el._vez = {};
    const passo = (t) => {
      if (el._vez !== vez || !el.isConnected) return;
      const k = clamp((t - t0) / ms, 0, 1); el.textContent = Math.round(de + (ate - de) * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }
  const moeda = (n, cls = '') => `<span class="moeda ${cls}"><i aria-hidden="true"></i><b>${fmt(n)}</b><span class="sr-only"> moedas</span></span>`;
  // Uma quest em uma linha: ícone, nome, apoio e, se já foi jogada, o escudo do nível.
  function linha(t, { sub = '', prog = false } = {}) {
    const xp = myXp(t.id), l = levelInfo(xp), top = xp > 0 && l.level >= DOMINADA;
    return `<a class="ql${top ? ' dominada' : ''}" href="#/t/${t.id}" title="${esc(t.full || t.name)}" style="--c:${t.color}">${badge(t)}<span class="ql-nome"><b>${esc(t.name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${prog ? `<i class="mini-xp" aria-hidden="true"><i style="width:${(l.pct * 100).toFixed(1)}%"></i></i>` : ''}</span>${xp || prog ? nivel(l.level, { cls: 'p' }) : ''}</a>`;
  }
  function badge(t, size) { return `<span class="topic-badge${tom(t.color)}" style="--c:${t.color};${size ? `--sz:${size}px` : ''}">${icon(t.icon + '-fill')}</span>`; }
  function ago(ts) {
    const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return 'agora'; const m = Math.round(s / 60); if (m < 60) return `há ${m} min`;
    const h = Math.round(m / 60); if (h < 24) return `há ${h} h`; const d = Math.round(h / 24); if (d < 30) return `há ${d} d`;
    return new Date(ts).toLocaleDateString('pt-BR');
  }
  const fmt = (n) => Number(n).toLocaleString('pt-BR');
  // Total real de perguntas; 0 nas quests que geram as perguntas na hora (capitais, bandeiras, matemática).
  const questionCount = (tid) => (topicById[tid] || {}).n || 0;

  function toast(text, action) {
    let w = $('.toast-wrap'); if (!w) { w = document.createElement('div'); w.className = 'toast-wrap'; w.setAttribute('role', 'status'); document.body.append(w); }
    const el = document.createElement('div'); el.className = 'toast';
    el.innerHTML = `<span>${esc(text)}</span>${action ? `<button class="btn zap sm">${esc(action.label)}</button>` : ''}`;
    if (action) el.querySelector('button').onclick = () => { el.remove(); action.run(); };
    w.append(el); setTimeout(() => el.remove(), action ? 6000 : 2600);
  }

  // ---------- Notificações ----------
  function notify(type, data) {
    const map = { challenge: 'nChallenges', message: 'nMessages', feed: 'nFeed' };
    if (map[type] && !S.settings[map[type]]) return;
    S.notifs.unshift({ id: uid(), type, ts: Date.now(), read: false, ...data });
    S.notifs = S.notifs.slice(0, 60);
  }
  const unreadNotifs = () => S.notifs.filter((n) => !n.read).length;
  function unreadChats() { return Object.keys(S.chats).filter((id) => { const log = S.chats[id]; const last = log[log.length - 1]; return last && last.from !== 'me' && last.ts > (S.chatRead[id] || 0); }).length; }

  window.Q = Object.defineProperties(window.Q || {}, Object.getOwnPropertyDescriptors({
    D, $, $$, esc, rng, rand, pick, shuffle, clamp, uid, hash,
    topicById, playerById, countryName, person, playerCode, personXp, contaRival,
    get S() { return S; }, visual, audio: ctx, vibra, moeda, AJUSTES, load, save, reset, isGuest, startGuest, endGuest,
    levelInfo, xpStep, gStep, titleFor, globalTitle, myXp, myTotalXp, myGlobal, botXp,
    traz, GERADAS, buildQuestions, monta, alvos, chaveDe, juntaVisitante, registraAmigo, play,
    icon, flag, avatar, badge, nivel, escudo, duelo, conta, calm, linha, ago, fmt, tom, questionCount, toast, notify, unreadNotifs, unreadChats
  }));
})();
