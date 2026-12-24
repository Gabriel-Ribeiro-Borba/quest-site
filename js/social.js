/* Quest — respostas prontas dos rivais (robôs) no chat. */
(function () {
  'use strict';
  const { pick, playerById, topicById } = Q;

  // Respostas no chat
  const REPLIES = {
    hello: ['Opa! Tudo certo?', 'E aí! Bora jogar?', 'Fala! Vi teu nome no ranking.'],
    challenge: ['Fechado. Me desafia em {f} que eu aceito.', 'Só se for em {f}, aí eu tenho chance.', 'Bora! Mas pega leve na última pergunta.'],
    gg: ['Boa partida! Revanche já já.', 'Jogou muito. Da próxima eu levo.', 'Aquela pergunta final foi cruel.'],
    generic: ['Haha verdade', 'Tô jogando {f} agora, depois te chamo', 'Já viu o ranking de {f} hoje?', 'Pode crer', 'Sério? Nunca tinha pensado nisso']
  };
  function reply(pid, text) {
    const p = playerById[pid], f = topicById[p.favs[0]].name;
    const s = text.toLowerCase();
    let pool = REPLIES.generic;
    if (/^(oi|ol[aá]|e a[ií]|opa|fala|salve|bom dia|boa tarde|boa noite)/.test(s)) pool = REPLIES.hello;
    else if (/desaf|partida|jogar|revanche|bora/.test(s)) pool = REPLIES.challenge;
    else if (/gg|boa|parab|jogou/.test(s)) pool = REPLIES.gg;
    return pick(pool).replace('{f}', f);
  }

  Q.social = { reply };
})();
