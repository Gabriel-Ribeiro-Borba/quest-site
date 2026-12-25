/* Quest — ligação com o servidor: contas, feed, pessoas, rankings e partidas online.
   Tudo devolve Promise e, em erro, lança Error com mensagem pronta para a tela e err.code.
   Carregue depois de js/vendor/supabase.js e js/servidor-config.js. */
(function () {
  'use strict';
  const cfg = window.QSERVIDOR || {};
  const ligado = !!(cfg.url && cfg.chave && window.supabase);
  const sb = ligado ? window.supabase.createClient(cfg.url, cfg.chave, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, storageKey: 'quest:conta' } }) : null;

  function erro(code, msg) { const e = new Error(msg); e.code = code; return e; }
  // Mensagens do login do Supabase, que vêm em inglês.
  const AUTH = {
    invalid_credentials: 'E-mail ou senha incorretos.', email_not_confirmed: 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
    user_already_exists: 'Já existe uma conta com esse e-mail.', email_exists: 'Já existe uma conta com esse e-mail.',
    weak_password: 'Essa senha é fraca. Use pelo menos 8 caracteres, com letras e números.', same_password: 'A senha nova precisa ser diferente da atual.',
    over_email_send_rate_limit: 'Muitos e-mails enviados. Espere um pouco e tente de novo.', over_request_rate_limit: 'Muitas tentativas. Espere um pouco e tente de novo.',
    email_address_invalid: 'Confira o e-mail, parece ter algo errado.', email_address_not_authorized: 'O envio de e-mails do jogo ainda não foi configurado.', signup_disabled: 'A criação de contas está fechada no momento.', email_provider_disabled: 'A criação de contas por e-mail está fechada no momento.'
  };
  const semRede = () => erro('sem_rede', 'Sem conexão com o servidor. Confira sua internet e tente de novo.');
  function traduz(e) {
    if (e && e.code && AUTH[e.code]) return erro(e.code, AUTH[e.code]);
    const m = String((e && e.message) || ''), p = m.match(/^([a-z_]+)\|(.+)$/s);
    if (p) return erro(p[1], p[2]);
    if (/fetch|network|load failed/i.test(m)) return semRede();
    return erro((e && e.code) || 'erro', 'Algo deu errado. Tente de novo.');
  }
  async function pede(promessa) {
    if (!sb) throw semRede();
    let r; try { r = await promessa(); } catch (e) { throw traduz(e); }
    if (r.error) throw traduz(r.error);
    return r.data;
  }
  const rpc = (nome, args) => pede(() => sb.rpc(nome, args));
  const volta = () => location.origin + location.pathname;

  // ---------- Conta ----------
  const PASSE = 'quest:passe';
  let provs = null;
  const conta = {
    disponivel: () => ligado,
    async sessao() {
      const d = await pede(() => sb.auth.getSession());
      if (!d.session) return null;
      return { user: { id: d.session.user.id, email: d.session.user.email }, perfil: await rpc('eu_perfil') };
    },
    // Só mostra os botões de Google e Facebook que estiverem ligados no painel do Supabase.
    async provedores() {
      if (!ligado) return { google: false, facebook: false };
      if (!provs) {
        try { const r = await fetch(cfg.url + '/auth/v1/settings', { headers: { apikey: cfg.chave } }); if (!r.ok) throw 0; const e = (await r.json()).external || {}; provs = { google: !!e.google, facebook: !!e.facebook }; }
        catch { return { google: false, facebook: false }; }
      }
      return provs;
    },
    async criarConta(email, senha) {
      const d = await pede(() => sb.auth.signUp({ email: email.trim(), password: senha, options: { emailRedirectTo: volta() } }));
      return { confirmar: !d.session };
    },
    async entrar(email, senha) { await pede(() => sb.auth.signInWithPassword({ email: email.trim(), password: senha })); return conta.sessao(); },
    async entrarCom(provider) { await pede(() => sb.auth.signInWithOAuth({ provider, options: { redirectTo: volta() } })); },
    async sair() { await pede(() => sb.auth.signOut({ scope: 'local' })); },
    async esqueciSenha(email) { await pede(() => sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: volta() })); },
    async trocarSenha(nova) { await pede(() => sb.auth.updateUser({ password: nova })); },
    async reenviarConfirmacao(email) { await pede(() => sb.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: volta() } })); },
    // fn recebe 'entrou', 'saiu' ou 'recuperar' (a pessoa abriu o link de senha nova).
    aoMudarSessao(fn) {
      if (!sb) return () => {};
      const nomes = { SIGNED_IN: 'entrou', SIGNED_OUT: 'saiu', PASSWORD_RECOVERY: 'recuperar' };
      // fora do retorno do Supabase: chamar a API ali dentro trava a sessão
      const { data } = sb.auth.onAuthStateChange((ev) => { if (nomes[ev]) setTimeout(() => fn(nomes[ev]), 0); });
      return () => data.subscription.unsubscribe();
    },
    // Quem jogou como convidado neste navegador leva as partidas e o XP para a conta nova.
    async criarPerfil({ nome, nascimento, pais, cor, interesses, visual }) {
      const p = await rpc('criar_perfil', { nome, nascimento, pais: pais || 'br', cor: cor || '#3E63DD', interesses: interesses || [], visual: visual || {} });
      let passe = null; try { passe = localStorage.getItem(PASSE); } catch { /* sem armazenamento */ }
      if (!passe) return p;
      try { const junto = await rpc('juntar_convidado', { passe }); localStorage.removeItem(PASSE); return junto; } catch { return p; }
    },
    // Joga sem conta: só um apelido. Reaproveita a sessão que já existir neste navegador.
    async convidado({ nome, cor, visual } = {}) {
      const d = await pede(() => sb.auth.getSession());
      if (!d.session) {
        let r; try { r = await fetch(cfg.url + '/functions/v1/convidado', { method: 'POST', headers: { apikey: cfg.chave } }); } catch { throw semRede(); }
        if (r.status === 429) throw erro('calma', 'Muita gente entrou sem conta desta rede agora. Tente daqui a pouco ou crie uma conta.');
        if (!r.ok) throw erro('erro', 'Não foi possível entrar sem conta. Tente de novo.');
        const c = await r.json();
        await pede(() => sb.auth.signInWithPassword({ email: c.email, password: c.senha }));
      }
      const p = await rpc('criar_convidado', { nome, cor: cor || '#3E63DD', visual: visual || {} });
      try { const t = p.convidado && await rpc('passe_convidado'); if (t) localStorage.setItem(PASSE, t); } catch { /* sem armazenamento: o progresso não passa para a conta */ }
      return p;
    },
    salvarPerfil: (dados) => rpc('salvar_perfil', { dados }),
    salvarEstado: (dados) => rpc('salvar_estado', { dados }),
    async apagar() { await rpc('apagar_conta'); try { await sb.auth.signOut({ scope: 'local' }); } catch { /* a conta já não existe */ } },
    progresso: () => rpc('progresso')
  };

  // ---------- Feed ----------
  const feed = {
    async listar({ aba = 'tudo', cursor = null, topic = null, autor = null } = {}) { return rpc('feed_listar', { aba, cursor_id: cursor, do_topico: topic, do_autor: autor }); },
    ver: (id) => rpc('feed_ver', { post: id }),
    publicar: ({ texto = '', anexo = null, topic = null }) => rpc('feed_publicar', { texto, anexo, topico: topic }),
    curtir: (id, sim = true) => rpc('feed_curtir', { post: id, ligado: sim }),
    repostar: (id, sim = true) => rpc('feed_repostar', { post: id, ligado: sim }),
    votar: (id, opcao) => rpc('feed_votar', { post: id, opcao }),
    responder: (id, texto) => rpc('feed_responder', { post: id, texto }),
    apagar: (id) => rpc('feed_apagar', { post: id }),
    apagarResposta: (id) => rpc('feed_apagar_resposta', { resposta: id }),
    denunciar: (id, motivo, detalhe = '') => rpc('denunciar', { tipo: 'post', alvo: String(id), motivo, detalhe }),
    denunciarResposta: (id, motivo, detalhe = '') => rpc('denunciar', { tipo: 'resposta', alvo: String(id), motivo, detalhe })
  };

  // ---------- Pessoas, rankings e avisos ----------
  const pessoas = {
    perfil: (id) => rpc('ver_perfil', { quem: id }),
    buscar: (termo) => rpc('buscar_pessoas', { termo }),
    seguir: (id, sim = true) => rpc('seguir', { quem: id, ligado: sim }),
    seguidores: (id) => rpc('lista_pessoas', { quem: id, qual: 'seguidores' }),
    seguindo: (id) => rpc('lista_pessoas', { quem: id, qual: 'seguindo' }),
    bloquear: (id, sim = true) => rpc('bloquear', { quem: id, ligado: sim }),
    bloqueados: () => rpc('lista_pessoas', { quem: null, qual: 'bloqueados' }),
    denunciar: (id, motivo, detalhe = '') => rpc('denunciar', { tipo: 'perfil', alvo: String(id), motivo, detalhe }),
    ranking: ({ topic = null, periodo = 'semana', so = 'todos' } = {}) => rpc('ranking', { topico: topic, periodo, so })
  };
  const avisos = { listar: () => rpc('avisos'), ler: () => rpc('ler_avisos') };
  const moderacao = { fila: () => rpc('moderacao_fila'), decidir: (tipo, alvo, acao, dias = 7) => rpc('moderar', { tipo, alvo: String(alvo), acao, dias }) };

  // ---------- Partidas ----------
  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const partidas = {
    // Procura uma pessoa de verdade por até `limite` ms. Devolve o id da partida, ou null se ninguém apareceu.
    // `cancelou()` é consultada a cada volta: devolva true para parar.
    async procurar(topic, { limite = 12000, cancelou = () => false } = {}) {
      const fim = Date.now() + limite;
      while (!cancelou()) {
        const r = await rpc('procurar', { topic });
        if (r.partida) return r.partida;
        if (Date.now() >= fim) break;
        await espera(1500);
      }
      await rpc('parar_busca');
      // alguém pode ter entrado entre a última volta e a saída da fila
      if (!cancelou()) { const r = await rpc('procurar', { topic }); if (r.partida) return r.partida; await rpc('parar_busca'); }
      return null;
    },
    contraRobo: async (topic, robo, skill) => (await rpc('contra_robo', { topic, robo, skill })).partida,
    criarSala: (topic) => rpc('criar_sala', { topic }),
    verSala: (codigo) => rpc('ver_sala', { codigo }), // funciona antes de entrar; null = convite vencido ou usado
    link: (codigo) => volta() + '#/sala/' + codigo,
    jogarJa: (partida) => rpc('jogar_ja', { partida }),
    revanche: (partida) => rpc('revanche', { partida }),
    entrarNaSala: (codigo) => rpc('entrar_na_sala', { codigo }),
    desafiar: async (quem, topic) => (await rpc('desafiar', { quem, topic })).partida,
    recusar: (partida) => rpc('recusar', { partida }),
    desistir: (partida) => rpc('desistir', { partida }),
    minhas: () => rpc('minhas_partidas'),
    async pergunta(partida) {
      const q = await rpc('pergunta', { partida });
      if (q && q.img && q.img.startsWith('flag:')) q.img = (window.QFLAGS || {})[q.img.slice(5)] || '';
      return q;
    },
    responder: (partida, n, escolha) => rpc('responder', { partida, n, escolha }),
    estado: (partida) => rpc('estado', { partida }),
    // Espera até pronto(estado) ser verdade; devolve o último estado mesmo se o tempo acabar.
    async espera(partida, pronto, { limite = 40000, cancelou = () => false } = {}) {
      const fim = Date.now() + limite; let e;
      for (;;) { e = await rpc('estado', { partida }); if (pronto(e) || cancelou() || Date.now() >= fim) return e; await espera(700); }
    }
  };

  // Com o código de um link, jogar() entra no grupo dele e ver() traz também o placar do grupo.
  const diario = {
    ver: (codigo = null) => rpc('diario', { codigo }),
    jogar: async (codigo = null) => (await rpc('diario_jogar', { codigo })).partida,
    async link() { const { codigo } = await rpc('diario_link'); return { codigo, link: volta() + '#/dia/' + codigo }; },
    verLink: (codigo) => rpc('ver_link_diario', { codigo }) // funciona sem sessão; null = link vencido
  };
  const liga = { ver: () => rpc('liga') };
  const erros = {
    // midia (imagem ou som, como está em dados/) e certa apontam a pergunta exata quando o enunciado se repete
    avisar: ({ topic = null, enunciado, motivo, detalhe = '', midia = null, certa = null }) => rpc('avisar_erro', { topic, enunciado, motivo, detalhe, midia, certa }),
    fila: () => rpc('erros_fila'), resolver: (pergunta, acao) => rpc('erros_resolver', { pergunta, acao })
  };

  // ---------- Avisos no celular (precisam do service worker do jogo) ----------
  const bytes = (b64) => Uint8Array.from(atob((b64 + '==='.slice((b64.length + 3) % 4)).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const push = {
    suportado: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
    async ligado() { if (!push.suportado()) return false; const reg = await navigator.serviceWorker.getRegistration(); return !!(reg && await reg.pushManager.getSubscription()); },
    // Chame a partir de um toque: o navegador só mostra o pedido de permissão assim.
    async ligar({ lembrete = false } = {}) {
      if (!push.suportado()) throw erro('push', 'Este navegador não aceita avisos. No iPhone, instale o Quest na tela de início primeiro.');
      if (await Notification.requestPermission() !== 'granted') throw erro('push', 'Os avisos estão bloqueados para o Quest neste navegador.');
      const chave = await rpc('push_chave'); if (!chave) throw erro('push', 'Os avisos ainda não estão prontos. Tente mais tarde.');
      const reg = await navigator.serviceWorker.ready;
      const a = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) });
      await rpc('push_ligar', { assinatura: a.toJSON(), lembrete });
    },
    async desligar() { const reg = await navigator.serviceWorker.getRegistration(), a = reg && await reg.pushManager.getSubscription(); if (a) { await rpc('push_desligar', { endereco: a.endpoint }); await a.unsubscribe(); } }
  };

  window.Q = window.Q || {};
  window.Q.servidor = { conta, feed, pessoas, avisos, moderacao, partidas, diario, liga, erros, push };
})();
