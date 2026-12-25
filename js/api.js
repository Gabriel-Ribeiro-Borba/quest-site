/* Quest — de onde vêm os dados do feed. Este é o lado local: tudo fica neste navegador.
   As telas só conhecem Q.api.feed e Q.api.pessoas; quando houver conta online, js/api-servidor.js entra no lugar com os mesmos nomes.
   Nada aqui inventa movimento: quem publica é a pessoa, o próprio jogo (perguntas, enquetes e curiosidades do banco de perguntas)
   e os rivais simulados, que só falam de partidas que aconteceram e sempre levam a etiqueta "simulado". */
(function () {
  'use strict';
  const { D, rng, pick, uid, topicById, playerById } = Q;
  const S = () => Q.S;
  const HORA = 36e5;

  // ---------- Autores ----------
  function autor(id) {
    if (id === 'orbi') return { id, nome: 'Orbi', visual: Q.visual('orbi'), tipo: 'jogo' };
    if (id === 'me') return { id, nome: S().me.name, visual: Q.visual('me'), tipo: 'pessoa' };
    const p = playerById[id]; return { id, nome: p.name, visual: Q.visual(id), tipo: 'simulado' };
  }

  // ---------- Posts do jogo: iguais para todos, tirados do banco de perguntas ----------
  const ENQUETES = [
    ['Qual destas quests merece mais perguntas?', null], ['O que decide uma partida?', ['Velocidade', 'Calma', 'Sorte na última', 'Conhecer o rival']], ['Qual é o melhor horário para um duelo?', ['De manhã', 'Depois do almoço', 'De noite', 'De madrugada']],
    ['Errou a última, que vale o dobro. E agora?', ['Revanche na hora', 'Vou estudar', 'Troco de quest', 'Culpo a internet']], ['Com quem você joga em casa?', ['Família', 'Amigos', 'Colegas', 'Sozinho mesmo']], ['Qual ajuda salva mais?', ['Meio a meio', 'Mais tempo', 'Trocar', 'Não uso ajuda']]
  ];
  const CHAMADAS = ['Pergunta relâmpago!', 'Essa derruba muita gente.', 'Valendo o respeito da mesa:', 'Sem pesquisar, hein?', 'Quem sabe, sabe:', 'Rapidinha antes do próximo duelo:'];
  async function doDia(d) {
    const k = Q.dia(d), r = rng('feed:' + k), base = new Date(d); base.setHours(0, 0, 0, 0);
    const at = (h) => base.getTime() + h * HORA + Math.floor(r() * 50) * 6e4, qs = (await Q.mistura(8, { r, metas: Array(8).fill(2) })).filter((q) => !q.som), quest = pick(D.TOPICS, rng('dia:' + k)), out = [];
    qs.slice(0, 1).forEach((q, i) => out.push({ id: `o-${k}-q${i}`, ts: at(9), de: 'orbi', texto: pick(CHAMADAS, r), anexo: { tipo: 'pergunta', quest: q.tid, q: q.q, img: q.img, opcoes: q.opts.map((o) => o.text), certa: q.correct } }));
    out.push({ id: `o-${k}-d`, ts: at(0), de: 'orbi', texto: `A quest de hoje é ${quest.full || quest.name}. É a mesma para todo mundo.`, anexo: { tipo: 'quest', quest: quest.id } });
    const c = qs[1]; out.push({ id: `o-${k}-c`, ts: at(12), de: 'orbi', texto: `${c.saiba ? `Você sabia?\n${c.saiba}` : `${c.q}\nResposta: ${c.opts[c.correct].text}.`}`, anexo: { tipo: 'quest', quest: c.tid } });
    const [t, ops] = pick(ENQUETES, r);
    out.push({ id: `o-${k}-e`, ts: at(18), de: 'orbi', texto: t, anexo: { tipo: 'enquete', opcoes: ops || Q.shuffle(D.TOPICS, r).slice(0, 4).map((x) => x.name) } });
    return out;
  }
  // Os quatro últimos dias. Sem internet para baixar as perguntas, o feed segue só com o que é das pessoas.
  let guardados = [], guardadosEm = '';
  async function carregaJogo() { if (guardadosEm === Q.dia()) return; try { guardados = (await Promise.all([0, 1, 2, 3].map((n) => doDia(Q.diasAtras(n))))).flat(); guardadosEm = Q.dia(); } catch { /* tenta de novo na próxima visita */ } }
  const doJogo = () => guardados.filter((p) => p.ts <= Date.now());

  // Forma que as telas recebem. A resposta certa só vai junto depois que a pessoa responde.
  function monta(p) {
    const s = S(), x = s.reacoes[p.id] || {}, a = p.anexo; let anexo = a || null;
    if (a && a.tipo === 'enquete') anexo = { tipo: 'enquete', opcoes: a.opcoes.map((texto, i) => ({ texto, votos: x.voto === i ? 1 : 0 })), meuVoto: x.voto ?? null };
    if (a && a.tipo === 'pergunta') { const minha = x.voto ?? null, minhaMesmo = p.de === 'me'; anexo = { ...a, minha, certa: minha === null && !minhaMesmo ? null : a.certa }; }
    const respostas = (x.respostas || []).concat(p.respostas || []).filter((r) => !s.bloqueados.includes(r.de)).sort((m, n) => m.ts - n.ts).map((r) => ({ id: r.id, ts: r.ts, texto: r.texto, autor: autor(r.de), meu: r.de === 'me' }));
    return { id: p.id, ts: p.ts, autor: autor(p.de), texto: p.texto, anexo, curtidas: x.curti ? 1 : 0, curti: !!x.curti, reposts: x.repostei ? 1 : 0, repostei: x.repostei || null, respostas: respostas.slice(-30), totalRespostas: respostas.length, meu: p.de === 'me' };
  }
  const todos = () => S().posts.concat(doJogo()).filter((p) => !S().bloqueados.includes(p.de) && !S().ocultos.includes(p.id));
  const acha = (id) => { const p = todos().find((x) => x.id === id); if (!p) throw new Error('Este post não está mais aqui.'); return p; };
  const reacao = (id) => (S().reacoes[id] = S().reacoes[id] || {});
  const pronto = async (id) => { Q.save(); return monta(acha(id)); };

  const PAG = 12;
  const feed = {
    async listar({ aba = 'tudo', cursor = 0, autor: de } = {}) {
      await carregaJogo(); const s = S(); let l = todos();
      if (de) l = l.filter((p) => p.de === de || (de === 'me' && (s.reacoes[p.id] || {}).repostei));
      else if (aba === 'meus') l = l.filter((p) => p.de === 'me' || (s.reacoes[p.id] || {}).repostei);
      else if (aba === 'seguindo') l = l.filter((p) => p.de === 'me' || s.followsPlayers.includes(p.de));
      const quando = (p) => (aba === 'meus' || de ? (s.reacoes[p.id] || {}).repostei || p.ts : p.ts);
      l.sort((a, b) => quando(b) - quando(a));
      return { posts: l.slice(cursor, cursor + PAG).map(monta), proximo: cursor + PAG < l.length ? cursor + PAG : null };
    },
    async ver(id) { await carregaJogo(); return monta(acha(id)); },
    async publicar({ texto = '', anexo = null }) {
      texto = texto.trim().slice(0, 280); if (!texto && !anexo) throw new Error('Escreva alguma coisa antes de publicar.');
      if (/https?:\/\/|www\.|\S+@\S+\.\S+|\(?\d{2}\)?[\s-]?9?\d{4}[\s-]?\d{4}/i.test(texto)) throw new Error('Para a segurança de todos, posts não podem ter links, e-mails nem telefones.');
      if (anexo && anexo.tipo === 'resultado' && anexo.partida) { const h = S().history.find((x) => x.id === anexo.partida); if (!h) throw new Error('Essa partida não foi encontrada.'); anexo = { tipo: 'resultado', quest: h.topic, meus: h.my, deles: h.their, rival: autor(h.opp).nome, rivalId: h.opp, res: h.res }; }
      const p = { id: uid(), ts: Date.now(), de: 'me', texto, anexo, respostas: [] };
      S().posts.unshift(p); S().posts = S().posts.slice(0, 120); return pronto(p.id);
    },
    async curtir(id, on) { reacao(id).curti = !!on; return pronto(id); },
    async repostar(id, on) { reacao(id).repostei = on ? Date.now() : 0; return pronto(id); },
    async votar(id, i) { const x = reacao(id); if (x.voto === undefined) x.voto = i; return pronto(id); },
    async responder(id, texto) { texto = texto.trim().slice(0, 280); if (!texto) throw new Error('Escreva a resposta primeiro.'); acha(id); const x = reacao(id); (x.respostas = x.respostas || []).push({ id: uid(), ts: Date.now(), de: 'me', texto }); return pronto(id); },
    async apagar(id) { S().posts = S().posts.filter((p) => p.id !== id); Q.save(); },
    async apagarResposta(rid) { Object.values(S().reacoes).forEach((x) => { if (x.respostas) x.respostas = x.respostas.filter((r) => r.id !== rid); }); Q.save(); },
    async denunciar(id) { S().ocultos.push(id); Q.save(); }
  };

  // ---------- Rivais simulados: comentam a partida que acabou de acontecer ----------
  const FALAS = {
    win: ['Perdi de {m} a {d} em {q}. Quero revanche!', '{q} não era meu dia. Boa partida!', 'Levei uma aula de {q} agora. Respeito.'],
    lose: ['Ganhei em {q} por {d} a {m}. Quem é o próximo?', '{q} é a minha casa. Bom jogo!', 'Essa foi por pouco? Não foi não. {d} a {m} em {q}.'],
    draw: ['Empate em {q}, {m} a {d}. Alguém precisa desempatar isso.']
  };
  const troca = (t, h) => t.replace('{m}', h.my).replace('{d}', h.their).replace('{q}', topicById[h.topic].name);
  function rivalPosta(h) {
    const s = S(); if (!playerById[h.opp] || playerById[h.opp].bot || s.bloqueados.includes(h.opp)) return;
    const de = { win: 'lose', lose: 'win', draw: 'draw' }[h.res], rival = s.me.name;
    s.posts.unshift({ id: uid(), ts: Date.now() + 1, de: h.opp, texto: troca(pick(FALAS[h.res]), h), anexo: { tipo: 'resultado', quest: h.topic, meus: h.their, deles: h.my, rival, rivalId: 'me', res: de }, respostas: [] });
    s.posts = s.posts.slice(0, 120);
  }
  // Quem estava na partida publicada responde ao post.
  const REPLICAS = { win: ['Foi merecido. Amanhã eu levo.', 'Você só ganhou na última!', 'Revanche?'], lose: ['Boa partida! Quase.', 'Treina mais e volta.', 'Gostei do jogo, bora outra.'], draw: ['Desempate já!'] };
  function rivalResponde(id) {
    const s = S(), p = s.posts.find((x) => x.id === id), a = p && p.anexo; if (!a || a.tipo !== 'resultado' || !playerById[a.rivalId] || playerById[a.rivalId].bot || s.bloqueados.includes(a.rivalId)) return false;
    p.respostas.push({ id: uid(), ts: Date.now(), de: a.rivalId, texto: pick(REPLICAS[a.res]) }); Q.notify('feed', { from: a.rivalId, post: id }); Q.save(); return true;
  }

  const pessoas = {
    async bloquear(id) { const s = S(); if (!s.bloqueados.includes(id)) s.bloqueados.push(id); s.followsPlayers = s.followsPlayers.filter((x) => x !== id); s.notifs = s.notifs.filter((n) => n.from !== id); Q.save(); },
    async desbloquear(id) { S().bloqueados = S().bloqueados.filter((x) => x !== id); Q.save(); },
    async bloqueados() { return S().bloqueados.map(autor); }
  };
  // Avisos de erro em perguntas: vão para o servidor e ficam guardados aqui também, para não se perderem sem internet.
  const perguntas = { async avisar(a) { await Q.online.avisaErro(a).catch(() => { /* fica na lista deste navegador */ }); S().avisos.push({ ...a, ts: Date.now() }); S().avisos = S().avisos.slice(-100); Q.save(); } };
  Q.api = { local: true, feed, pessoas, perguntas, rivalPosta, rivalResponde };
})();
