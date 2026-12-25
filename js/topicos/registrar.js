/* Quest — tópicos extras.
   Cada arquivo de lote (js/topicos/lote-*.js) chama QTOPICOS([...]) com tópicos no formato:
   { id, name, full?, cat, color, icon, titles: [6 títulos], q: [[pergunta, correta, errada, errada, errada], ...] }
   name é o nome curto, que cabe em até 2 linhas no ícone da quest. full (opcional) é o nome completo,
   mostrado na tela de abertura da quest; sem full, a abertura usa o name.
   A primeira alternativa é sempre a correta (as alternativas são embaralhadas na partida).
   O sexto item é opcional, com campos também opcionais:
   { d: 1 (fácil), 2 (média) ou 3 (difícil); sem d, vale 2
     c: curiosidade de até cerca de 200 letras, mostrada depois da resposta
     img: 'assets/perguntas/<pasta>/arquivo.svg'   ou   som: 'assets/perguntas/<pasta>/arquivo.mp3' (até 8 s)
     alt: descrição que não entrega a resposta
     credito: 'Foto: Autor, licença' }
   Origem e licença de cada imagem ou som: assets/perguntas/CREDITOS.md. */
(function () {
  'use strict';
  const D = window.QDATA;

  // Categorias novas, encaixadas na ordem em que aparecem nas telas
  function addCat(cat, afterId) {
    if (D.CATEGORIES.some((c) => c.id === cat.id)) return;
    const i = D.CATEGORIES.findIndex((c) => c.id === afterId);
    D.CATEGORIES.splice(i < 0 ? D.CATEGORIES.length : i + 1, 0, cat);
  }
  addCat({ id: 'br', name: 'Brasil' }, 'geo');
  addCat({ id: 'hist', name: 'História' }, 'vida');
  addCat({ id: 'natureza', name: 'Natureza e Animais' }, 'ciencia');
  addCat({ id: 'comida', name: 'Comida e Bebida' }, 'vida');
  addCat({ id: 'letras', name: 'Livros e Literatura' }, 'arte');

  window.QTOPICOS = function (list) {
    for (const t of list) {
      if (D.Q[t.id] || D.TOPICS.some((x) => x.id === t.id)) { console.warn('Quest: tópico repetido ignorado:', t.id); continue; }
      D.TOPICS.push({ id: t.id, name: t.name, full: t.full || t.name, cat: t.cat, color: t.color, icon: t.icon, titles: t.titles });
      D.Q[t.id] = t.q;
    }
  };
  // Perguntas extras de um tópico que já existe (arquivos em js/perguntas/). Ignora as repetidas.
  window.QMAIS = function (id, list) {
    const arr = D.Q[id];
    if (!arr) { console.warn('Quest: perguntas extras para tópico inexistente:', id); return; }
    // A mesma pergunta pode voltar com outra imagem ("O que esta placa indica?") ou, quando ela depende das
    // alternativas ("Qual destes Pokémon é lendário?"), com outra resposta certa.
    const chave = (r) => r[0].trim().toLowerCase() + (r[5] && (r[5].img || r[5].som) || '') + (/\bdest[ea]s\b/i.test(r[0]) ? '|' + r[1] : '');
    const seen = new Set(arr.map(chave));
    for (const r of list) {
      const k = chave(r);
      if (seen.has(k)) continue;
      seen.add(k); arr.push(r);
    }
  };
})();
