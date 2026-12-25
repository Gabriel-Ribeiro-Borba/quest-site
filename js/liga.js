/* Quest — liga da semana: grupos de 15, de segunda a domingo. Todo XP ganho em partidas conta.
   Os quatro primeiros sobem, os quatro últimos descem. Por enquanto os outros 14 são rivais simulados, e a tela diz isso.
   O XP deles sai de um sorteio fixo por semana e cresce com o passar dos dias, então a tabela não muda se a página recarregar. */
(function () {
  'use strict';
  const { D, $, esc, icon, avatar, flag, fmt, rng, shuffle, person } = Q;
  const S = () => Q.S;
  // id, nome, cor, XP típico da semana e prêmio em moedas para quem sobe
  const DIVISOES = [['bronze', 'Bronze', '#A45F2F', 260, 40], ['prata', 'Prata', '#69738C', 480, 60], ['ouro', 'Ouro', '#A06A00', 760, 80], ['safira', 'Safira', '#2A5DB8', 1100, 100], ['rubi', 'Rubi', '#B02547', 1500, 130], ['diamante', 'Diamante', '#0B7C82', 2000, 160]]
    .map(([id, nome, cor, base, premio]) => ({ id, nome, cor, base, premio }));
  const GRUPO = 15, SOBEM = 4, DESCEM = 4, H = 36e5, DIA = 24 * H;

  const segunda = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
  const inicio = (sem) => new Date(sem + 'T00:00:00').getTime();

  function xpRival(id, sem, div, agora) {
    const r = rng(`liga:${sem}:${div}:${id}`), total = DIVISOES[div].base * (.2 + r() * 1.35), pesos = Array.from({ length: 7 }, () => (r() < .25 ? 0 : .3 + r())), soma = pesos.reduce((a, b) => a + b, 0) || 1;
    const passou = agora - inicio(sem); let k = 0;
    // cada dia entra aos poucos, entre 9 h e 23 h
    pesos.forEach((p, i) => { k += p * Q.clamp((passou - i * DIA - 9 * H) / (14 * H), 0, 1); });
    return Math.round(total * k / soma);
  }
  function tabela(l = atual(), agora = Date.now()) {
    const rivais = shuffle(D.PLAYERS, rng(`grupo:${l.semana}:${l.div}:${(S().me || {}).code || ''}`)).filter((p) => !S().bloqueados.includes(p.id)).slice(0, GRUPO - 1);
    return rivais.map((p) => ({ id: p.id, xp: xpRival(p.id, l.semana, l.div, agora) })).concat({ id: 'me', xp: l.xp }).sort((a, b) => b.xp - a.xp || (a.id === 'me' ? -1 : 1));
  }
  // Fecha a semana que passou e abre a nova. Quem não jogou fica onde estava.
  function atual() {
    const s = S(), sem = Q.dia(segunda());
    if (!s.liga) s.liga = { semana: sem, div: 0, xp: 0 };
    if (s.liga.semana !== sem) {
      const v = s.liga; let div = v.div, fim = null;
      if (v.xp > 0) {
        const t = tabela(v, inicio(v.semana) + 7 * DIA), pos = t.findIndex((x) => x.id === 'me') + 1;
        if (pos <= SOBEM && div < DIVISOES.length - 1) div++; else if (pos > t.length - DESCEM && div > 0) div--;
        const premio = pos <= SOBEM ? DIVISOES[v.div].premio : pos <= 8 ? 15 : 0; if (premio) Q.ganha(premio);
        fim = { pos, de: v.div, para: div, xp: v.xp, premio };
      }
      s.liga = { semana: sem, div, xp: 0, fim }; Q.save();
    }
    return s.liga;
  }
  function soma(n) { atual().xp += n; }
  const posicao = () => tabela().findIndex((x) => x.id === 'me') + 1;
  function falta() { const h = Math.max(1, Math.ceil((inicio(atual().semana) + 7 * DIA - Date.now()) / H)); return h > 48 ? `Faltam ${Math.ceil(h / 24)} dias` : h > 24 ? 'Termina amanhã' : `Termina em ${h} h`; }
  const escudo = (i, cls = '') => `<span class="div-escudo ${cls}" style="--c:${DIVISOES[i].cor}" aria-hidden="true">${icon('trophy-fill')}</span>`;

  function tela(root) {
    const l = atual(), d = DIVISOES[l.div], t = tabela(), eu = t.findIndex((x) => x.id === 'me'), alvo = t[Math.min(SOBEM, t.length) - 1], f = l.fim;
    const dica = !l.xp ? 'Jogue uma partida para entrar na disputa desta semana.' : eu < SOBEM ? (l.div < DIVISOES.length - 1 ? 'Você está na faixa que sobe. Segure a posição.' : 'Você está entre os melhores da maior divisão.') : `Faltam ${fmt(alvo.xp - l.xp + 1)} XP para entrar na faixa que sobe.`;
    root.innerHTML = `<div class="com-lado"><div>
      <header class="liga-topo" style="--c:${d.cor}">${escudo(l.div, 'g')}<div><h1 class="titulo">Liga ${d.nome}</h1><p>${falta()}. ${dica}</p><button type="button" class="btn zap" data-jogar-liga>${icon('play-fill')}Jogar</button></div></header>
      ${f ? `<section class="cartao liga-fim"><b>${f.para > f.de ? `Você subiu para a liga ${DIVISOES[f.para].nome}` : f.para < f.de ? `Você desceu para a liga ${DIVISOES[f.para].nome}` : `Você continua na liga ${DIVISOES[f.para].nome}`}</b><p>Semana passada: ${f.pos}º lugar com ${fmt(f.xp)} XP${f.premio ? `, e ${f.premio} moedas de prêmio` : ''}.</p></section>` : ''}
      <ol class="escada" aria-label="Divisões">${DIVISOES.map((x, i) => `<li class="${i === l.div ? 'on' : i < l.div ? 'foi' : ''}"${i === l.div ? ' aria-current="true"' : ''}>${escudo(i)}<span>${x.nome}</span></li>`).join('')}</ol>
      <section class="cartao"><ol class="rank-list liga-lista">${t.map((r, i) => { const p = person(r.id); return `${i === SOBEM && l.div < DIVISOES.length - 1 ? '<li class="corte sobe" role="presentation"><span>Os 4 primeiros sobem</span></li>' : ''}${i === t.length - DESCEM && l.div > 0 ? '<li class="corte desce" role="presentation"><span>Os 4 últimos descem</span></li>' : ''}<li class="${r.id === 'me' ? 'me' : ''}"><a href="#/perfil/${r.id}"><span class="pos">${i + 1}</span>${avatar(r.id, { size: 44 })}<span class="who"><b>${esc(r.id === 'me' ? 'Você' : p.name)} ${flag(p.country)}</b></span><span class="pts">${fmt(r.xp)} XP</span></a></li>`; }).join('')}</ol>
        <p class="muted nota">Por enquanto, os outros 14 são rivais simulados pelo jogo. Todo XP de partida conta, em qualquer modo, e a liga recomeça toda segunda.</p></section></div>${Q.lado()}</div>`;
    $('[data-jogar-liga]', root).onclick = () => Q.jogar(); Q.ligaLado(root);
  }
  Q.liga = { DIVISOES, atual, tabela, posicao, soma, falta, escudo, tela };
})();
