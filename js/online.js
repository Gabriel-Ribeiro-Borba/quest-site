/* Quest — partidas de verdade entre duas pessoas, por link e sem conta. O servidor (js/api-servidor.js) só é baixado quando
   alguém convida, abre um convite ou já tem partidas online neste navegador. Sem servidor, js/convite.js segue funcionando. */
(function () {
  'use strict';
  const { D, $, esc, icon, avatar, topicById } = Q;
  const S = () => Q.S, SESSAO = 'quest:conta', COMO = 'quest:conta-como';

  // ---------- Conexão ----------
  let vindo = null;
  const script = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('Sem conexão com o servidor. Confira sua internet e tente de novo.')); }; document.head.append(s); });
  function conecta() {
    window.QFLAGS = window.QFLAGS || new Proxy({}, { get: (_, c) => `assets/flags/${String(c)}.svg` }); // o servidor manda só o código da bandeira
    return (vindo = vindo || script('js/vendor/supabase.js').then(() => script('js/servidor-config.js')).then(() => script('js/api-servidor.js')).then(() => Q.servidor).catch((e) => { vindo = null; throw e; }));
  }
  const tem = () => { try { return !!localStorage.getItem(SESSAO); } catch { return false; } };
  // Entra com o nome e o avatar do jogo; reaproveita a sessão deste navegador.
  async function entra() {
    const s = await conecta(), se = await s.conta.sessao(), eu = { nome: S().me.name.slice(0, 20), visual: Q.visual('me') }, igual = JSON.stringify(eu);
    let antes = null; try { antes = localStorage.getItem(COMO); } catch { /* sem armazenamento */ }
    if (!se || !se.perfil) await s.conta.convidado(eu); else if (antes !== igual) await s.conta.salvarPerfil(eu); // o amigo vê sempre o nome e o avatar de agora
    try { localStorage.setItem(COMO, igual); } catch { /* manda de novo na próxima */ } return s;
  }

  // ---------- Quem está do outro lado ----------
  function amigo(p) {
    const v = p.visual || {}, visual = Object.fromEntries(Object.entries(Q.PECAS).map(([k, c]) => [k, (c.itens.find((x) => x.id === v[k]) || c.itens[0]).id]));
    const id = 'on-' + String(p.id || Q.hash(p.nome || '')).replace(/[^a-z0-9]/gi, '').slice(0, 24); S().amigos[id] = { nome: String(p.nome || 'Amigo').slice(0, 20), visual };
    Q.registraAmigo(id, S().amigos[id]); Q.save(); return id;
  }
  const nome = (id) => esc(Q.person(id).name);

  // ---------- Fonte de perguntas da partida: o servidor guarda o relógio, a resposta certa e os pontos ----------
  function fonte(me) {
    const { partida, vivo } = me.online, sp = () => Q.servidor.partidas; let q, enviada = null, n = 0;
    return {
      async prepara() { await conecta(); const e = await sp().estado(partida); me.i = e.n_meu; me.my = e.meus; if (me.opp) me.their = e.rodadas.reduce((a, r) => a + (r.dele || 0), 0); },
      async pergunta() {
        const r = await sp().pergunta(partida); if (!r) { const e = new Error(''); e.code = 'fechada'; throw e; }
        n = r.n; enviada = null; me.i = n;
        q = { tid: r.topic || me.tid, q: r.q, d: r.dificuldade || 2, opts: r.opcoes.map((text) => ({ text })), correct: null, img: r.img || '', imgAlt: r.img_alt, foto: !!r.img && !r.img.includes('/flags/'), credito: r.credito, som: r.som };
        const minha = n; return { q, mult: r.dobro ? 2 : 1, rivalEm: null, restante: r.restante,
          rival: vivo && me.opp ? (chegou) => { sp().espera(partida, (e) => e.status === 'fim' || e.rival_respondeu || (e.rodadas[minha] && e.rodadas[minha].rival_respondeu), { limite: 14000, cancelou: () => !me.alive || n !== minha }).then(() => { if (n === minha) chegou(); }).catch(() => { /* o relógio da rodada resolve */ }); } : null };
      },
      escolheu(k) { const minha = n; enviada = sp().responder(partida, minha, k); enviada.catch(() => { /* quem revela trata o erro */ }); },
      async responde(k) {
        const minha = n, r = await (enviada || sp().responder(partida, minha, k)); q.correct = r.certa; if (r.curiosidade) q.saiba = r.curiosidade;
        let rival = null;
        if (me.opp) { const e = vivo ? await sp().espera(partida, (x) => x.status === 'fim' || (x.rodadas[minha] && x.rodadas[minha].rival_respondeu), { limite: 5000, cancelou: () => !me.alive }) : await sp().estado(partida), j = e.rodadas[minha]; if (j && j.rival_respondeu) rival = { escolha: j.escolha_rival, pontos: j.dele || 0 }; }
        return { certa: r.certa, pontos: r.pontos, rival };
      },
      // placar final, igual para os dois
      async encerra() { if (!me.opp) return; try { const e = await sp().espera(partida, (x) => x.status === 'fim', { limite: vivo ? 9000 : 1500, cancelou: () => !me.alive }); if (e.fim) { me.my = e.fim.meus; me.their = e.fim.dele; me.saiu = e.fim.desistencia; me.resFinal = e.fim.resultado; } } catch { /* fica o placar da tela */ } },
      desiste() { if (vivo) sp().desistir(partida).catch(() => { /* o servidor encerra sozinho em 35 segundos */ }); }
    };
  }
  const joga = (tid, partida, { vivo, rival, codigo, de }) => Q.match.start(tid, { modo: 'amigo', online: { partida, vivo, codigo, de }, opponent: rival || undefined });

  // ---------- Convidar ----------
  async function convida(tid, botao) {
    if (!(await Q.convite.pedeNome())) return;
    if (botao) { botao.disabled = true; botao.classList.add('indo'); }
    try { const s = await entra(), r = await s.partidas.criarSala(tid); location.hash = '#/sala/' + r.codigo; }
    catch (e) {
      if (e.code && e.code !== 'sem_rede' && e.code !== 'erro') Q.toast(e.message);
      else { Q.toast('A sala ao vivo não abriu. Jogue agora e mande o link com as suas respostas.'); Q.convite.comeca(tid); }
    } finally { if (botao) { botao.disabled = false; botao.classList.remove('indo'); } }
  }
  const convite = (codigo, t) => ({ texto: `Te desafiei em ${t.full || t.name} no Quest. Abra e jogue comigo, não precisa de conta:`, link: Q.servidor.partidas.link(codigo) });
  const zap = (c) => 'https://wa.me/?text=' + encodeURIComponent(`${c.texto}\n${c.link}`);
  async function copia(c) { try { await navigator.clipboard.writeText(c.link); Q.toast('Link copiado'); } catch { Q.caixa('Copie o link', `<input readonly value="${esc(c.link)}" onfocus="this.select()">`); } }

  const moldura = (cor, dentro) => `<section class="convite" style="--c:${cor}">${Q.cenario()}<div class="convite-carta">${dentro}</div></section>`;
  const abrindo = (root) => { root.innerHTML = moldura('#3B2A63', `${avatar('orbi', { size: 104 })}<p role="status">Abrindo a partida</p>`); };

  // ---------- #/sala/CODIGO: a mesma tela para quem convidou e para quem chegou ----------
  async function sala(root, codigo) {
    abrindo(root); const aqui = location.hash, vale = () => root.isConnected && location.hash === aqui;
    try {
      const s = await conecta(), v = await s.partidas.verSala(codigo); if (!vale()) return;
      const semSaida = () => { root.innerHTML = moldura('#3B2A63', `${avatar('orbi', { size: 104, cara: 'triste' })}<h1 class="titulo">Este convite já foi usado ou venceu</h1><p>Cada link serve para uma pessoa e dura 48 horas.</p><a class="btn zap block" href="#/amigos">Convidar alguém</a>`); };
      if (!v) return semSaida();
      const t = topicById[v.topic] || D.TOPICS[0], sessao = tem() ? await s.conta.sessao() : null; if (!vale()) return;
      const minhas = sessao && sessao.perfil ? await s.partidas.minhas() : [], minha = minhas.find((m) => m.codigo === codigo.toUpperCase() && !m.recebido); if (!vale()) return;
      if (minha) return espera(root, s, minha, codigo, t, vale);

      const semNome = Q.isGuest() && S().me.name === 'Visitante', de = amigo(v.de);
      root.innerHTML = moldura(Q.catCor(t.cat), `${avatar(de, { size: 104, cara: 'feliz' })}<h1 class="titulo">${nome(de)} te desafiou</h1>
        <p><b>${esc(t.full || t.name)}</b><br>São 7 perguntas, com 10 segundos cada. ${v.jaJogou ? `${nome(de)} já jogou.` : v.presente ? `${nome(de)} está esperando você.` : ''}</p>
        <form>${semNome ? '<label class="sr-only" for="sl-n">Seu nome</label><input id="sl-n" maxlength="20" autocomplete="nickname" placeholder="Seu nome (se quiser)">' : ''}<button class="btn zap xl block" type="submit">${icon('play-fill')}Jogar agora</button></form>${semNome ? '<small>Não precisa de conta.</small>' : ''}`);
      $('form', root).onsubmit = async (ev) => {
        ev.preventDefault(); const n = $('#sl-n', root), b = $('button', ev.target), nm = n && n.value.trim().replace(/[<>]/g, ''); b.disabled = true;
        if (nm && nm.length > 1) { S().me.name = nm; Q.save(); Q.app.renderSide(); }
        try { await entra(); const r = await s.partidas.entrarNaSala(codigo); if (!vale()) return; history.replaceState(history.state, '', '#/amigos'); joga(t.id, r.partida, { vivo: r.modo === 'vivo', rival: r.modo === 'vivo' || v.jaJogou ? de : null, de }); }
        catch (e) { b.disabled = false; if (e.code === 'sala') semSaida(); else Q.toast(e.message); }
      };
    } catch (e) {
      if (!vale()) return; root.innerHTML = moldura('#3B2A63', `${avatar('orbi', { size: 104, cara: 'triste' })}<h1 class="titulo">A partida não abriu</h1><p>${esc(e.message)}</p><button type="button" class="btn zap block" data-de-novo>Tentar de novo</button>`); $('[data-de-novo]', root).onclick = () => sala(root, codigo);
    }
  }
  function espera(root, s, m, codigo, t, vale) {
    const c = convite(codigo, t), jogada = m.meus !== null; let jogando = false;
    root.innerHTML = moldura(Q.catCor(t.cat), `${Q.baralho(t, { size: 120 })}<h1 class="titulo">${esc(t.name)}</h1><p>${jogada ? `Você fez ${m.meus} pontos. Falta seu amigo jogar.` : 'Mande o link. Quando seu amigo abrir, a partida começa para os dois.'}</p>
      <a class="btn zap xl block" href="${esc(zap(c))}" target="_blank" rel="noopener">${icon('share-network-fill')}Mandar no WhatsApp</a>
      <div class="acts"><button type="button" class="btn ghost" data-copia>Copiar link</button>${navigator.share ? '<button type="button" class="btn ghost" data-outros>Outro app</button>' : ''}</div>
      <p class="sala-espera" role="status">${jogada ? 'O link vale por 48 horas.' : '<span class="pontinhos" aria-hidden="true"><i></i><i></i><i></i></span>Esperando seu amigo entrar'}</p>${jogada ? '' : '<button type="button" class="link-btn" data-ja-jogo>Jogar agora e deixar para ele depois</button>'}`);
    $('[data-copia]', root).onclick = () => copia(c); const o = $('[data-outros]', root); if (o) o.onclick = () => navigator.share({ text: c.texto, url: c.link }).catch(() => { /* a pessoa desistiu */ });
    if (jogada) return;
    $('[data-ja-jogo]', root).onclick = async (ev) => { ev.currentTarget.disabled = true; jogando = true; try { await s.partidas.jogarJa(m.id); joga(t.id, m.id, { codigo }); } catch (e) { jogando = false; Q.toast(e.message); sala(root, codigo); } };
    // fica atento enquanto a tela estiver aberta: é assim que o servidor sabe que a pessoa está aqui
    (async function vigia() {
      while (vale() && !jogando) {
        try {
          const e = await s.partidas.espera(m.id, (x) => x.status !== 'esperando', { limite: 60000, cancelou: () => !vale() || jogando }); if (!vale() || jogando) return;
          if (e.status === 'jogando') { jogando = true; const r = amigo(e.rival); Q.play('found'); history.replaceState(history.state, '', '#/amigos'); joga(t.id, m.id, { vivo: e.modo === 'vivo', rival: e.modo === 'vivo' ? r : null, de: r }); return; }
          if (e.status !== 'esperando') return sala(root, codigo);
        } catch { await new Promise((ok) => setTimeout(ok, 3000)); }
      }
    })();
  }

  // ---------- Depois da partida ----------
  async function revanche(o, tid) {
    try {
      const s = await entra(), r = await s.partidas.revanche(o.partida); if (r.minha) { location.hash = '#/sala/' + r.codigo; return; }
      const e = await s.partidas.estado(r.partida); joga(tid, r.partida, { vivo: e.modo === 'vivo', rival: amigo(e.rival) });
    } catch (e) { Q.toast(e.message); }
  }
  // Enquanto o resultado está na tela, conta se o outro lado pediu revanche.
  async function ouveRevanche(o, vivo, avisa) {
    for (let i = 0; i < 40 && vivo(); i++) { try { const e = await Q.servidor.partidas.estado(o.partida); if (e.revanche && !e.revanche.minha) { if (vivo()) avisa(); return; } } catch { /* tenta na próxima volta */ } await new Promise((ok) => setTimeout(ok, 3000)); }
  }

  // ---------- Lista em "Com amigos" ----------
  async function lista(el) {
    if (!tem()) return; const s = await conecta(), l = (await s.partidas.minhas()).filter((m) => topicById[m.topic] && (m.status === 'fim' || m.status === 'jogando' || (m.status === 'esperando' && new Date(m.prazo) > Date.now()))).slice(0, 12); if (!el.isConnected || !l.length) return;
    el.hidden = false; el.innerHTML = `<h2 class="h-section">Partidas com amigos</h2><div class="cartao"><ul class="partidas">${l.map((m, i) => {
      const t = topicById[m.topic], r = m.rival ? amigo(m.rival) : null, quem = r ? nome(r) : 'seu amigo';
      const txt = m.status === 'fim' ? { win: `Vitória contra ${quem}`, lose: `${quem} venceu`, draw: `Empate com ${quem}` }[m.res] || `Contra ${quem}` : m.minha_vez ? r ? `Sua vez contra ${quem}` : 'Falta você jogar' : `Esperando ${quem} jogar`;
      return `<li><button type="button" class="partida" data-on="${i}">${Q.badge(t)}<span class="partida-nome"><b>${esc(t.name)}</b><small>${txt}</small><small>${Q.ago(new Date(m.criado).getTime())}</small></span>${m.status === 'fim' ? `<b class="num">${m.meus} a ${m.dele}</b>` : m.minha_vez ? '<span class="btn zap sm">Jogar</span>' : m.meus !== null ? `<b class="num">${m.meus}</b>` : '<span class="btn ghost sm">Ver link</span>'}</button></li>`; }).join('')}</ul></div>`;
    el.onclick = (ev) => {
      const b = ev.target.closest('[data-on]'); if (!b) return; const m = l[+b.dataset.on], r = m.rival && amigo(m.rival);
      if (m.codigo && m.status !== 'fim' && !(m.status === 'jogando' && m.minha_vez)) { location.hash = '#/sala/' + m.codigo; return; }
      if (m.status === 'fim') return revanche({ partida: m.id }, m.topic);
      if (m.minha_vez) s.partidas.estado(m.id).then((e) => joga(m.topic, m.id, { vivo: e.modo === 'vivo', codigo: m.codigo, rival: r && e.modo === 'vivo' ? r : null, de: r })).catch((e) => Q.toast(e.message));
      else Q.toast('Quando a outra pessoa jogar, o resultado aparece aqui.');
    };
  }

  // ---------- Desafio do dia: as mesmas 7 perguntas para todos, com o placar dos amigos ----------
  const limite = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('demorou')), ms))]);
  const marcaDia = (v) => { if (v.status === 'fim' && S().diaria.dia !== Q.dia()) { S().diaria = { online: true, dia: Q.dia(), luzes: v.acertos || [], pontos: v.pontos }; Q.save(); } };
  // Sem servidor, joga o desafio guardado no aparelho, que se compara pelo link.
  async function jogaDia(codigo) {
    if (Q.match.active) return; const d = Q.caixa('Desafio do dia', '<p role="status">Buscando as perguntas de hoje</p>'); let vai = true; d.addEventListener('close', () => { vai = false; });
    let r = null, v = null;
    try { [v, r] = await limite((async () => { const s = await entra(), x = await s.diario.ver(); return [x, x.status === 'fim' && !codigo ? null : await s.diario.jogar(codigo)]; })(), 7000); } catch { /* segue com o do aparelho */ }
    if (!vai) return; vai = false; d.close();
    if (v && (!r || v.status === 'fim')) { marcaDia(v); const alvo = '#/dia' + (codigo ? '/' + codigo : ''); if (location.hash === alvo) Q.app.route(); else location.hash = alvo; return; }
    Q.match.start(null, r ? { modo: 'diaria', online: { partida: r, dia: true, grupo: codigo } } : { modo: 'diaria' });
  }
  function htmlDia(v, grupo) {
    const l = (grupo ? v.grupo : v.amigos || []).slice().sort((a, b) => (b.pontos ?? -1) - (a.pontos ?? -1)), temPontos = (p) => p.pontos !== null && p.pontos !== undefined, outros = l.filter((p) => !p.eu), jogou = v.status === 'fim';
    const linha = (p) => { const id = p.eu ? 'me' : amigo(p); return `<li class="${p.eu ? 'me' : ''}"><div class="linha-r"><span class="pos">${temPontos(p) ? l.findIndex((x) => x.pontos === p.pontos) + 1 : ''}</span>${avatar(id, { size: 44 })}<span class="who"><b>${p.eu ? 'Você' : nome(id)}</b>${p.eu && v.acertos ? `<small>${v.acertos.filter(Boolean).length} de 7 certas</small>` : ''}</span><span class="pts">${!temPontos(p) ? p.jogou === false ? 'Falta jogar' : 'Já jogou' : p.pontos}</span></div></li>`; };
    return `<h2 class="h-section">${grupo ? 'Quem está neste desafio' : 'Seus amigos hoje'}</h2>${outros.length ? `<ol class="rank-list">${l.map(linha).join('')}</ol>${jogou ? '' : '<p class="muted nota">Os pontos deles aparecem depois que você jogar.</p>'}` : '<p class="muted">Nenhum amigo jogou hoje ainda. Mande o desafio para eles.</p>'}${jogou && v.jogaram >= 10 && v.melhorQue !== null ? `<p class="nota">Você foi melhor que ${v.melhorQue}% de quem jogou hoje.</p>` : ''}`;
  }
  async function placarDia(codigo) { const s = await conecta(), v = await s.diario.ver(codigo); return htmlDia(v, codigo && v.grupo && v.grupo.length); }
  async function mandaDia() {
    if (!(await Q.convite.pedeNome())) return;
    try {
      const s = await entra(), { link } = await s.diario.link(), d = S().diaria, feito = d.dia === Q.dia();
      const c = { link, texto: `${feito ? `Fiz ${d.pontos} pontos no Desafio do dia do Quest, com ${d.luzes.filter(Boolean).length} de 7 certas. Consegue passar?` : 'Vamos ver quem vai melhor no Desafio do dia do Quest?'} São as mesmas 7 perguntas, sem criar conta:` };
      const cx = Q.caixa('Desafiar amigos', `<p>O mesmo link serve para uma pessoa ou para o grupo inteiro. O placar junta todo mundo que jogar por ele.</p><a class="btn zap block" href="${esc(zap(c))}" target="_blank" rel="noopener">${icon('share-network-fill')}Mandar no WhatsApp</a><div class="acts"><button type="button" class="btn ghost" data-copia>Copiar link</button>${navigator.share ? '<button type="button" class="btn ghost" data-outros>Outro app</button>' : ''}</div>`);
      $('[data-copia]', cx).onclick = () => { cx.close(); copia(c); }; const o = $('[data-outros]', cx); if (o) o.onclick = () => navigator.share({ text: c.texto, url: c.link }).catch(() => { /* a pessoa desistiu */ });
    } catch (e) { Q.toast(e.message); }
  }
  // #/dia: o placar de hoje entre amigos. #/dia/CODIGO: o desafio que alguém mandou, para uma pessoa ou para o grupo todo.
  async function telaDia(root, codigo) {
    abrindo(root); const aqui = location.hash, vale = () => root.isConnected && location.hash === aqui;
    try {
      const s = await conecta(), c = codigo ? await s.diario.verLink(codigo) : null; if (!vale()) return;
      const sessao = tem() ? await s.conta.sessao() : null, v = sessao && sessao.perfil ? await s.diario.ver(c ? codigo : undefined) : null; if (!vale()) return;
      if (v) marcaDia(v); const feito = v && v.status === 'fim', nogrupo = v && v.grupo && v.grupo.some((p) => p.eu);
      if (c && !(feito && nogrupo)) {
        const de = amigo(c.de), semNome = Q.isGuest() && S().me.name === 'Visitante';
        root.innerHTML = moldura('#8A4B12', `${avatar(de, { size: 104, cara: 'feliz' })}<h1 class="titulo">${nome(de)} te desafiou</h1><p><b>Desafio do dia</b><br>${c.jogou && c.pontos !== null ? `${nome(de)} fez ${c.pontos} pontos. ` : ''}${feito ? 'Você já jogou o de hoje. Entre para comparar os pontos.' : 'São 7 perguntas, as mesmas para todo mundo, com 10 segundos cada.'}</p>
          <form>${semNome ? '<label class="sr-only" for="sl-n">Seu nome</label><input id="sl-n" maxlength="20" autocomplete="nickname" placeholder="Seu nome (se quiser)">' : ''}<button class="btn zap xl block" type="submit">${feito ? 'Comparar' : `${icon('play-fill')}Jogar agora`}</button></form>${semNome ? '<small>Não precisa de conta.</small>' : ''}`);
        $('form', root).onsubmit = (ev) => { ev.preventDefault(); const n = $('#sl-n', root), nm = n && n.value.trim().replace(/[<>]/g, ''); if (nm && nm.length > 1) { S().me.name = nm; Q.save(); Q.app.renderSide(); } jogaDia(codigo); };
        return;
      }
      root.innerHTML = `<header class="cabeca"><h1 class="titulo">Desafio do dia</h1></header>${codigo && !c ? '<p class="nota">Aquele link venceu, mas o desafio de hoje está aqui.</p>' : ''}<section class="cartao estreito">
        ${feito ? `<div class="dia-meu"><b class="num">${v.pontos}</b><span>pontos hoje, com ${(v.acertos || []).filter(Boolean).length} de 7 certas${v.sequencia > 1 ? `<small>${v.sequencia} dias seguidos</small>` : ''}</span></div>` : '<p>As mesmas 7 perguntas para todo mundo, uma vez por dia.</p>'}
        ${v ? htmlDia(v, !!c) : ''}<div class="acts">${feito ? '' : `<button type="button" class="btn zap" data-joga>${icon('play-fill')}Jogar</button>`}<button type="button" class="btn ${feito ? 'zap' : 'ghost'}" data-manda>${icon('share-network-fill')}Desafiar amigos</button></div></section>`;
      const j = $('[data-joga]', root); if (j) j.onclick = () => jogaDia(c ? codigo : undefined); $('[data-manda]', root).onclick = mandaDia;
    } catch (e) {
      if (!vale()) return; root.innerHTML = moldura('#3B2A63', `${avatar('orbi', { size: 104, cara: 'triste' })}<h1 class="titulo">O placar não abriu</h1><p>${esc(e.message)}</p><button type="button" class="btn zap block" data-de-novo>Tentar de novo</button>`); $('[data-de-novo]', root).onclick = () => telaDia(root, codigo);
    }
  }

  // ---------- Avisos no celular ----------
  const avisos = {
    da: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && Notification.permission !== 'denied',
    async ligado() { if (!avisos.da() || !tem()) return false; const s = await conecta(); return s.push.ligado(); },
    async liga(lembrete = false) { const s = await entra(); await s.push.ligar({ lembrete }); },
    async desliga() { const s = await conecta(); await s.push.desligar(); }
  };
  async function avisaErro(a) { const s = await entra(); await s.erros.avisar({ topic: a.quest, enunciado: a.q, motivo: a.motivo, midia: a.midia, certa: a.certa }); }

  Q.online = { jogaDia, placarDia, mandaDia, telaDia, tem, conecta, fonte, sala, convida, revanche, ouveRevanche, lista, avisos, avisaErro };
})();
