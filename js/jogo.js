/* Quest — a casa do jogador: moedas, peças, dias jogados, missões do dia, perguntas misturadas, mesas e música. */
(function () {
  'use strict';
  const { D, rng, pick, shuffle, topicById } = Q;
  const S = () => Q.S;

  // ---------- Dias ----------
  const dia = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const diasAtras = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
  // Dias seguidos jogando. Hoje ainda sem partida não quebra a sequência.
  function sequencia() { const m = S().dias; let i = m[dia()] ? 0 : 1, n = 0; while (m[dia(diasAtras(i))]) { n++; i++; } return n; }
  const semana = () => [6, 5, 4, 3, 2, 1, 0].map((n) => { const d = diasAtras(n); return { letra: 'DSTQQSS'[d.getDay()], nome: d.toLocaleDateString('pt-BR', { weekday: 'long' }), on: !!S().dias[dia(d)], hoje: n === 0 }; });
  const questDoDia = () => pick(D.TOPICS, rng('dia:' + dia()));

  // ---------- Moedas e peças ----------
  function ganha(n) { S().moedas += n; if (Q.app) Q.app.saldo(); }
  function paga(n) { if (S().moedas < n) return false; S().moedas -= n; if (Q.app) Q.app.saldo(); return true; }
  const tem = (tipo, item) => !item.preco || S().itens.includes(tipo + ':' + item.id);

  // Mesas: a cor de fundo do jogo inteiro. [id, nome, preço, claro, escuro]
  const MESAS = [['manteiga', 'Manteiga', 0, '#FFF0D2', '#2B1C2E'], ['menta', 'Menta', 0, '#DDF3E6', '#17292A'], ['ceu', 'Céu', 80, '#DDEEFB', '#18253A'], ['lavanda', 'Lavanda', 80, '#EBE4FA', '#251D3C'], ['pessego', 'Pêssego', 120, '#FFE3D5', '#331D24'], ['areia', 'Areia', 120, '#F0E8DA', '#27231F']]
    .map(([id, nome, preco, claro, escuro]) => ({ id, nome, preco, claro, escuro }));
  function mesa() { const s = S(), m = MESAS.find((x) => s && x.id === s.settings.mesa) || MESAS[0]; const h = document.documentElement.style; h.setProperty('--mesa-c', m.claro); h.setProperty('--mesa-e', m.escuro); }

  // Ajudas da partida: [id, ícone, nome, o que faz, preço]
  const AJUDAS = [['meio', 'scissors-fill', 'Meio a meio', 'Tira duas alternativas erradas', 20], ['tempo', 'hourglass-fill', 'Mais tempo', 'Soma 5 segundos ao relógio', 15], ['troca', 'shuffle-fill', 'Trocar', 'Troca a pergunta por outra', 25]]
    .map(([id, ic, nome, txt, preco]) => ({ id, ic, nome, txt, preco }));

  // ---------- Missões do dia: três por dia, iguais para todo mundo ----------
  // evento: quem soma pontos; max = guarda o maior valor em vez de somar
  const MODELOS = [
    ['jogar', 'Jogue 3 partidas', 'partida', 3, 30], ['certas', 'Acerte 15 perguntas', 'certa', 15, 40], ['vence', 'Vença 2 duelos', 'vitoria', 2, 50],
    ['roleta', 'Gire a roleta e jogue', 'roleta', 1, 25], ['relampago', 'Acerte 8 em um Relâmpago', 'relampago', 8, 40, true], ['diaria', 'Faça o Desafio do dia', 'diaria', 1, 30],
    ['nova', 'Jogue uma quest que você nunca jogou', 'nova', 1, 40], ['rapidas', 'Acerte 5 em até 3 segundos', 'rapida', 5, 40], ['seguidas', 'Acerte 5 seguidas', 'seguidas', 5, 40, true],
    ['feed', 'Responda a uma pergunta do feed', 'feed', 1, 20], ['publica', 'Publique algo no feed', 'publica', 1, 20], ['vidas', 'Chegue a 10 acertos no Três vidas', 'vidas', 10, 50, true]
  ].map(([id, txt, ev, alvo, premio, max]) => ({ id, txt, ev, alvo, premio, max }));
  function missoes() {
    const s = S(), h = dia();
    if (!s.missoes || s.missoes.dia !== h) s.missoes = { dia: h, p: {}, pego: [] };
    return shuffle(MODELOS, rng('missoes:' + h)).slice(0, 3).map((m) => { const n = Math.min(m.alvo, s.missoes.p[m.id] || 0); return { ...m, n, feita: n >= m.alvo, pego: s.missoes.pego.includes(m.id) }; });
  }
  // Devolve as missões que se completaram agora.
  function conta(ev, n = 1) {
    const s = S(), novas = [];
    missoes().forEach((m) => {
      if (m.ev !== ev || m.feita) return;
      const v = s.missoes.p[m.id] || 0; s.missoes.p[m.id] = m.max ? Math.max(v, n) : v + n;
      if (s.missoes.p[m.id] >= m.alvo) novas.push(m);
    });
    return novas;
  }
  function pega(id) { const s = S(), m = missoes().find((x) => x.id === id); if (!m || !m.feita || m.pego) return 0; s.missoes.pego.push(id); const n = m.premio + (s.missoes.pego.length === 3 ? 50 : 0); ganha(n); Q.save(); return n; }

  // ---------- Perguntas misturadas ----------
  // n perguntas, cada uma de uma quest diferente. Com `r` semeado, o resultado é igual para todo mundo.
  function mistura(n, { r = Math.random, cat = null, tids = null, fora = [] } = {}) {
    let pool = (tids ? tids.map((id) => topicById[id]) : D.TOPICS).filter((t) => t && (D.Q[t.id] || []).length > 3 && (!cat || t.cat === cat));
    const out = [], vistas = new Set(fora); let fila = [], guarda = 0;
    while (out.length < n && guarda++ < n * 40) {
      if (!fila.length) fila = shuffle(pool, r);
      const t = fila.pop(), linhas = D.Q[t.id], row = linhas[Math.floor(r() * linhas.length)], a = row.slice(1, 5);
      const longa = String(a[0]).length > Math.max(...a.slice(1).map((x) => String(x).length));
      if (vistas.has(row[0]) || (longa && r() < .75)) continue;
      vistas.add(row[0]);
      const opts = shuffle(a.map((text, k) => ({ text, ok: k === 0 })), r), f = row[5];
      out.push({ q: row[0], tid: t.id, opts, correct: opts.findIndex((o) => o.ok), ...(f ? { img: f.img, imgAlt: f.alt, credito: f.credito, foto: true } : {}) });
    }
    return out;
  }
  const doDia = () => mistura(7, { r: rng('diaria:' + dia()) });

  // ---------- Música: um lo-fi calmo, tocado na hora ----------
  const ACORDES = [[220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [130.8, 196, 246.9, 329.6], [196, 246.9, 293.7, 349.2]];
  const PENTA = [523.3, 587.3, 659.3, 784, 880];
  let mus = null;
  function nota(f, t, d, v, tipo, dest) {
    const c = mus.c, o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.value = f; o.detune.value = (Math.random() - .5) * 10;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.09, d / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(dest); o.start(t); o.stop(t + d + .05);
  }
  function compasso() {
    if (!mus) return; const c = mus.c, B = .78;
    while (mus.prox < c.currentTime + 1.6) {
      const t = mus.prox, ac = ACORDES[mus.i++ % 4];
      ac.forEach((f, k) => nota(f, t + k * .035, B * 3.8, .05, 'triangle', mus.saida)); nota(ac[0] / 2, t, B * 1.6, .13, 'sine', mus.saida); nota(ac[0] / 2, t + B * 2.5, B, .09, 'sine', mus.saida);
      for (let k = 0; k < 8; k++) if (Math.random() < .3) nota(pick(PENTA) / (Math.random() < .5 ? 2 : 1), t + k * B / 2 + (k % 2 ? .06 : 0), .5, .035, 'sine', mus.saida);
      mus.prox += B * 4;
    }
  }
  function musica() {
    const s = S(), quer = !!(s && s.settings.music) && !document.hidden;
    if (!quer) { if (mus) { clearInterval(mus.id); const m = mus; mus = null; m.saida.gain.setTargetAtTime(.0001, m.c.currentTime, .15); setTimeout(() => m.saida.disconnect(), 900); } return; }
    if (mus) { mus.saida.gain.setTargetAtTime(s.settings.volMus, mus.c.currentTime, .1); return; }
    const c = Q.audio(); if (!c) return;
    const saida = c.createGain(), filtro = c.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 1500; saida.gain.value = s.settings.volMus; saida.connect(filtro).connect(c.destination);
    mus = { c, saida, i: 0, prox: c.currentTime + .1 }; mus.id = setInterval(compasso, 500); compasso();
  }
  // o navegador só deixa tocar depois do primeiro toque
  document.addEventListener('pointerdown', () => { if (!mus && S() && S().settings.music) musica(); }, { passive: true });
  document.addEventListener('visibilitychange', musica);

  Object.assign(Q, { dia, sequencia, semana, questDoDia, ganha, paga, tem, MESAS, mesa, AJUDAS, missoes, conta_missao: conta, pega, mistura, doDia, musica });
})();
