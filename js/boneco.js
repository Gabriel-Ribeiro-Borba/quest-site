/* Quest — os planetinhas: cada pessoa, cada rival e cada categoria é um personagem da família do Orbi.
   Q.boneco(visual, { size, cara, cls, corpo }) devolve o SVG. visual = { cor, padrao, rosto, chapeu, anel }.
   cara: normal | feliz | triste | pensa | surpresa | pisca. As peças ficam em Q.PECAS (id, nome, preço). */
(function () {
  'use strict';
  const Q = window.Q = window.Q || {};
  const T = '#2C1A35'; // tinta dos traços

  const CORES = [
    ['azul', 'Azul Orbi', '#4A74F0', 0], ['coral', 'Coral', '#F2604B', 0], ['menta', 'Menta', '#2FB58C', 0], ['sol', 'Sol', '#F7B52C', 0], ['uva', 'Uva', '#8A5BD6', 0], ['chiclete', 'Chiclete', '#EE6CA4', 0],
    ['ceu', 'Céu', '#46B5E8', 60], ['oliva', 'Oliva', '#8DA83A', 60], ['cacau', 'Cacau', '#9A6245', 60], ['nuvem', 'Nuvem', '#D9DCE8', 90], ['carvao', 'Carvão', '#565069', 90], ['lava', 'Lava', '#D93A3A', 120], ['turquesa', 'Turquesa', '#15A3A8', 120], ['pessego', 'Pêssego', '#FF9E6D', 120]
  ];
  const cor = (id) => (CORES.find((c) => c[0] === id) || [0, 0, /^#[0-9a-f]{6}$/i.test(id) ? id : '#4A74F0'])[2];
  const mix = (hex, alvo, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + parseInt(alvo.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

  // Desenhos no quadro de 120 x 120; o corpo é um círculo de raio 36 no centro (60, 68).
  const PADROES = {
    liso: ['Liso', 0, () => ''],
    crateras: ['Crateras', 0, (e) => `<circle cx="80" cy="50" r="6" fill="${e}"/><circle cx="36" cy="82" r="5" fill="${e}"/><circle cx="87" cy="82" r="3.5" fill="${e}"/><circle cx="44" cy="46" r="3" fill="${e}"/>`],
    listras: ['Listras', 80, (e) => `<path d="M20 50Q60 38 100 50V58Q60 46 20 58ZM20 88Q60 100 100 88V95Q60 108 20 95Z" fill="${e}"/>`],
    ondas: ['Ondas', 80, (e, c) => `<path d="M20 90q10-9 20 0t20 0 20 0 20 0V110H20Z" fill="${c}"/>`],
    pintas: ['Pintas', 100, (e, c) => [[38, 50], [60, 42], [82, 50], [32, 72], [88, 72], [44, 92], [76, 92]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="${c}"/>`).join('')],
    metade: ['Meio a meio', 120, (e, c) => `<path d="M60 20H110V110H60Z" fill="${c}"/>`],
    coracao: ['Coração', 150, (e, c) => `<path d="M60 102l-9-9a6 6 0 0 1 9-8 6 6 0 0 1 9 8Z" fill="${c}"/>`],
    raios: ['Raios', 150, (e, c) => `<path d="M60 68L40 20H52ZM60 68L68 20H82ZM60 68L110 44V60ZM60 68L10 50V66ZM60 68L30 120H46ZM60 68L78 120H94Z" fill="${c}"/>`]
  };
  const olho = (x, y = 66, rx = 4.6, ry = 7) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${T}"/><circle cx="${x + 1.6}" cy="${y - 2.6}" r="1.7" fill="#FFF"/>`;
  const arco = (x, y, w, h, s = 3.4) => `<path d="M${x - w} ${y}Q${x} ${y - h} ${x + w} ${y}" fill="none" stroke="${T}" stroke-width="${s}" stroke-linecap="round"/>`;
  const ROSTOS = {
    fofo: ['Fofo', 0, () => olho(47) + olho(73)],
    alegre: ['Alegre', 0, () => arco(47, 67, 6, 9) + arco(73, 67, 6, 9)],
    esperto: ['Esperto', 60, () => `${olho(47)}${olho(73)}<path d="M39 56l13 3M81 53l-13 5" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`],
    sono: ['Soninho', 60, () => arco(47, 64, 6, -7) + arco(73, 64, 6, -7)],
    grandao: ['Olhão', 80, () => [47, 73].map((x) => `<circle cx="${x}" cy="65" r="9.5" fill="#FFF"/><circle cx="${x + 1}" cy="66" r="5.4" fill="${T}"/><circle cx="${x + 3}" cy="63.6" r="1.8" fill="#FFF"/>`).join('')],
    ciclope: ['Um olho só', 120, () => `<circle cx="60" cy="63" r="13" fill="#FFF"/><circle cx="61" cy="64" r="7" fill="${T}"/><circle cx="64" cy="61" r="2.3" fill="#FFF"/>`],
    estrela: ['Deslumbrado', 150, () => [47, 73].map((x) => `<path d="M${x} 56l2.6 6 6.4.6-4.9 4.2 1.5 6.4L${x} 69.8l-5.6 3.4 1.5-6.4-4.9-4.2 6.4-.6Z" fill="#FFF6D6" stroke="${T}" stroke-width="2" stroke-linejoin="round"/>`).join('')]
  };
  const p = (d, f, x = '') => `<path d="${d}" fill="${f}" stroke="${T}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" ${x}/>`;
  const CHAPEUS = {
    nada: ['Sem nada', 0, ''],
    broto: ['Broto', 0, p('M60 34V20', 'none') + p('M60 22C52 24 45 19 44 11 53 10 60 14 60 22Z', '#58B947') + p('M60 22C66 23 74 19 76 12 68 9 61 13 60 22Z', '#7ED15C')],
    bone: ['Boné', 0, p('M33 42C34 26 46 20 60 20S86 26 87 42Z', '#E8503A') + p('M58 42H98C104 42 104 49 97 49 82 47 70 46 58 46Z', '#B93526') + `<circle cx="60" cy="20" r="3" fill="${T}"/>`],
    laco: ['Laço', 40, p('M60 32L42 22C38 28 38 36 42 42Z', '#FF7FB0') + p('M60 32L78 22C82 28 82 36 78 42Z', '#FF7FB0') + p('M54 26H66V38H54Z', '#E0508A')],
    fone: ['Fone de ouvido', 80, `<path d="M25 66C22 14 98 14 95 66" fill="none" stroke="${T}" stroke-width="9"/><path d="M25 66C22 14 98 14 95 66" fill="none" stroke="#FFC93C" stroke-width="4.5"/>` + p('M17 58h12v22H17q-4-11 0-22Z', '#F2604B') + p('M103 58H91v22h12q4-11 0-22Z', '#F2604B')],
    oculos: ['Óculos', 80, `<g fill="rgb(255 255 255 / .35)" stroke="${T}" stroke-width="3.4"><circle cx="46" cy="66" r="12"/><circle cx="74" cy="66" r="12"/><path d="M58 64q2-2 4 0M34 62l-8-3M86 62l8-3" fill="none"/></g>`],
    oculos3d: ['Óculos 3D', 100, p('M31 55H89V74H66L60 67 54 74H31Z', '#FFF') + '<path d="M36 59H55V70H36Z" fill="#E8503A"/><path d="M65 59H84V70H65Z" fill="#2F8FE8"/>'],
    pipoca: ['Balde de pipoca', 120, p('M42 38L38 18H82L78 38Z', '#FFF') + '<path d="M46 37L43 19H51L52 37ZM58 37V19H64V37ZM69 37L71 19H78L75 37Z" fill="#E8503A"/>' + p('M38 19q-3-8 6-8 2-7 9-3 6-6 12 0 7-3 9 4 9 0 8 7Z', '#FFE28A')],
    faixa: ['Faixa de atleta', 80, p('M27 52Q60 38 93 52V60Q60 46 27 60Z', '#FFF') + '<path d="M28 55Q60 42 92 55" fill="none" stroke="#E8503A" stroke-width="2.6"/>'],
    jaleco: ['Óculos de laboratório', 100, p('M33 40Q60 28 87 40V54Q74 58 66 50H54Q46 58 33 54Z', '#9BE3EE') + `<path d="M40 44l8-4M70 42l8-2" stroke="#FFF" stroke-width="3" stroke-linecap="round"/>`],
    antena: ['Antena', 80, `<path d="M60 34V16M44 38L36 22M76 38L84 22" stroke="${T}" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="13" r="5" fill="#FFC93C" stroke="${T}" stroke-width="2.4"/><circle cx="35" cy="20" r="4" fill="#F2604B" stroke="${T}" stroke-width="2.4"/><circle cx="85" cy="20" r="4" fill="#2FB58C" stroke="${T}" stroke-width="2.4"/>`],
    explorador: ['Explorador', 120, p('M38 38C38 22 48 16 60 16S82 22 82 38Z', '#D9A860') + p('M22 40Q60 28 98 40 100 47 92 47 60 38 28 47 20 47 22 40Z', '#C08F48') + '<path d="M39 34Q60 27 81 34" fill="none" stroke="#7A4F24" stroke-width="4"/>'],
    palha: ['Chapéu de palha', 100, p('M40 36C42 18 78 18 80 36Z', '#F6D27A') + p('M16 40Q60 22 104 40 102 48 92 46 60 36 28 46 18 48 16 40Z', '#EFC25A') + '<path d="M40 33Q60 25 80 33" fill="none" stroke="#2FA35C" stroke-width="4.5"/>'],
    boina: ['Boina', 100, p('M28 40C24 22 52 14 74 18 96 22 98 40 88 42 70 36 46 38 28 40Z', '#C2417C') + p('M62 17l3-8', 'none')],
    cartola: ['Cartola', 150, p('M42 38L40 10H80L78 38Z', '#46395A') + p('M28 38Q60 28 92 38 92 45 84 44 60 37 36 44 28 45 28 38Z', '#46395A') + '<path d="M42 30Q60 25 78 30L78 35Q60 30 42 35Z" fill="#E8503A"/>'],
    cozinheiro: ['Chef', 120, p('M42 40V28C28 26 32 8 46 12 52 2 68 2 74 12 88 8 92 26 78 28V40Q60 34 42 40Z', '#FFF')],
    romano: ['Capacete romano', 150, p('M60 24C40 0 84-2 94 24 88 16 76 14 66 22Z', '#D93A3A') + p('M32 50C30 28 44 20 60 20S90 28 88 50L82 58V46Q60 34 38 46V58Z', '#E0B04A')],
    formatura: ['Capelo', 150, p('M40 30V40Q60 32 80 40V30Z', '#3E3352') + p('M60 10L98 24 60 36 22 24Z', '#51446A') + `<path d="M60 23L90 28V42" fill="none" stroke="#FFC93C" stroke-width="3" stroke-linecap="round"/><circle cx="90" cy="44" r="4" fill="#FFC93C"/>`],
    flor: ['Flor', 60, [0, 72, 144, 216, 288].map((a) => `<ellipse cx="82" cy="24" rx="6" ry="9" transform="rotate(${a} 82 32)" fill="#FFF" stroke="${T}" stroke-width="2.2"/>`).join('') + `<circle cx="82" cy="32" r="5.5" fill="#FFC93C" stroke="${T}" stroke-width="2.2"/>`],
    gato: ['Orelhas de gato', 120, p('M32 46L30 20 52 34Z', '#565069') + p('M88 46L90 20 68 34Z', '#565069') + '<path d="M36 38L35 27 44 33ZM84 38L85 27 76 33Z" fill="#FF9DBF"/>'],
    gorro: ['Gorro de frio', 100, p('M34 42C34 24 46 17 60 17S86 24 86 42Z', '#2F9FB3') + p('M30 38H90Q93 47 90 48 60 40 30 48 27 47 30 38Z', '#FFF') + `<circle cx="60" cy="14" r="6.5" fill="#FFF" stroke="${T}" stroke-width="2.4"/>`],
    festa: ['Chapéu de festa', 80, p('M44 38L62 4 78 38Q60 32 44 38Z', '#8A5BD6') + '<circle cx="60" cy="16" r="2.6" fill="#FFC93C"/><circle cx="56" cy="28" r="2.6" fill="#FFF"/><circle cx="67" cy="27" r="2.6" fill="#FF7FB0"/><circle cx="62" cy="4" r="5" fill="#FFC93C"/>'],
    mago: ['Mago', 200, p('M38 38Q50 26 52 2 66 10 80 36 60 30 38 38Z', '#3F4FB8') + p('M22 42Q60 26 98 42 96 49 88 47 60 37 32 47 24 49 22 42Z', '#3F4FB8') + '<path d="M60 18l2 4 4 .4-3 3 1 4-4-2-4 2 1-4-3-3 4-.4Z" fill="#FFC93C"/>'],
    coroa: ['Coroa', 300, p('M38 40L34 16 48 26 60 10 72 26 86 16 82 40Q60 33 38 40Z', '#FFC93C') + '<circle cx="60" cy="27" r="3.4" fill="#E8503A"/>']
  };
  const ANEIS = {
    nenhum: ['Sem anel', 0, null], amarelo: ['Anel do Orbi', 0, ['#FFC93C']], coral: ['Anel coral', 60, ['#F2604B']], menta: ['Anel menta', 60, ['#53D1A7']], branco: ['Anel de gelo', 80, ['#FFFFFF']],
    duplo: ['Anel duplo', 150, ['#FFC93C', '#EE6CA4']], arcoiris: ['Arco-íris', 250, ['#F2604B', '#FFC93C', '#2FB58C']]
  };
  function anel(id, frente) {
    const cs = (ANEIS[id] || ANEIS.nenhum)[2]; if (!cs) return '';
    return cs.map((c, i) => { const rx = 55 - i * 5.4, ry = 14 - i * 2.4; return [[T, 7], [c, 4.4]].map(([k, w]) => frente ? `<path d="M${60 - rx} 80A${rx} ${ry} 0 0 0 ${60 + rx} 80" fill="none" stroke="${k}" stroke-width="${w}"/>` : `<path d="M${60 - rx} 80A${rx} ${ry} 0 0 1 ${60 + rx} 80" fill="none" stroke="${k}" stroke-width="${w}"/>`).join(''); }).join('');
  }
  function boca(cara) {
    if (cara === 'feliz') return `<path d="M51 78Q60 80 69 78 69 91 60 91T51 78Z" fill="${T}"/><path d="M55 87q5-4 10 0-2 4-5 4t-5-4Z" fill="#FF7F7F"/>`;
    if (cara === 'triste') return arco(60, 86, 6, 7);
    if (cara === 'pensa') return `<path d="M56 83h9" stroke="${T}" stroke-width="3.2" stroke-linecap="round"/>`;
    if (cara === 'surpresa') return `<ellipse cx="60" cy="84" rx="4.4" ry="5.6" fill="${T}"/>`;
    return arco(60, 80, 6, -7, 3.2);
  }
  function rosto(id, cara) {
    if (cara === 'feliz') return ROSTOS.alegre[2]();
    if (cara === 'triste') return olho(47, 68, 4.4, 5.6) + olho(73, 68, 4.4, 5.6) + `<path d="M39 60l11-4M81 60l-11-4" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`;
    if (cara === 'surpresa') return olho(47, 64, 5.4, 8.4) + olho(73, 64, 5.4, 8.4);
    if (cara === 'pisca') return olho(47) + arco(73, 67, 6, 7);
    return (ROSTOS[id] || ROSTOS.fofo)[2]();
  }
  let n = 0;
  function svg(v = {}, cara = 'normal') {
    const c = cor(v.cor), k = 'b' + (++n), ch = CHAPEUS[v.chapeu] || CHAPEUS.nada, porCima = /^oculos|^fone$/.test(v.chapeu || '');
    return `<svg viewBox="0 0 120 120" aria-hidden="true"><clipPath id="${k}"><circle cx="60" cy="68" r="36"/></clipPath>
      ${anel(v.anel, false)}<circle cx="60" cy="68" r="36" fill="${c}"/><g clip-path="url(#${k})">${(PADROES[v.padrao] || PADROES.liso)[2](mix(c, '#2C1A35', .2), mix(c, '#FFFFFF', .42))}
      <path d="M20 60Q24 108 100 88V120H10Z" fill="${mix(c, '#2C1A35', .3)}" opacity=".42"/><ellipse cx="42" cy="44" rx="10" ry="5.5" transform="rotate(-36 42 44)" fill="#FFF" opacity=".4"/></g>
      <circle cx="60" cy="68" r="36" fill="none" stroke="${T}" stroke-width="3"/>
      <ellipse cx="37" cy="77" rx="5.4" ry="3.4" fill="#FF6E7E" opacity=".55"/><ellipse cx="83" cy="77" rx="5.4" ry="3.4" fill="#FF6E7E" opacity=".55"/>
      ${porCima ? '' : ch[2]}<g class="olhos">${rosto(v.rosto, cara)}</g>${boca(cara)}${porCima ? ch[2] : ''}${anel(v.anel, true)}</svg>`;
  }
  Q.boneco = (v, { size, cara = 'normal', cls = '' } = {}) => `<span class="boneco ${cls}" data-cara="${cara}"${size ? ` style="--sz:${size}px"` : ''} aria-hidden="true">${svg(v, cara)}</span>`;
  // Troca a expressão de um personagem já na tela, com um pulinho.
  Q.reage = (el, v, cara) => { if (!el || el.dataset.cara === cara) return; el.dataset.cara = cara; el.innerHTML = svg(v, cara); el.classList.remove('pulo'); void el.offsetWidth; el.classList.add('pulo'); };

  const lista = (o) => Object.entries(o).map(([id, [nome, preco]]) => ({ id, nome, preco }));
  Q.PECAS = {
    cor: { nome: 'Cor', itens: CORES.map(([id, nome, hex, preco]) => ({ id, nome, preco, hex })) },
    rosto: { nome: 'Rosto', itens: lista(ROSTOS) }, chapeu: { nome: 'Acessório', itens: lista(CHAPEUS) },
    padrao: { nome: 'Superfície', itens: lista(PADROES) }, anel: { nome: 'Anel', itens: lista(ANEIS) }
  };
  Q.VISUAL_ORBI = { cor: 'azul', padrao: 'crateras', rosto: 'fofo', chapeu: 'nada', anel: 'amarelo' };
  // Um guia para cada categoria, com a cor que ela usa no jogo inteiro.
  Q.GUIAS = {
    tv: { cor: 'coral', chapeu: 'pipoca' }, musica: { cor: 'chiclete', chapeu: 'fone', rosto: 'alegre' }, esportes: { cor: 'menta', chapeu: 'faixa', rosto: 'esperto' }, ciencia: { cor: 'ceu', chapeu: 'jaleco', padrao: 'crateras' },
    natureza: { cor: 'oliva', chapeu: 'broto', padrao: 'pintas' }, tec: { cor: 'carvao', chapeu: 'antena', rosto: 'grandao' }, geo: { cor: 'turquesa', chapeu: 'explorador', padrao: 'ondas' }, br: { cor: 'sol', chapeu: 'palha' },
    games: { cor: 'uva', chapeu: 'oculos3d', padrao: 'raios' }, arte: { cor: 'pessego', chapeu: 'boina', rosto: 'sono' }, letras: { cor: 'cacau', chapeu: 'oculos' }, idiomas: { cor: 'azul', chapeu: 'cartola', padrao: 'listras' },
    vida: { cor: 'chiclete', chapeu: 'flor', rosto: 'sono', padrao: 'pintas' }, comida: { cor: 'pessego', chapeu: 'cozinheiro', rosto: 'alegre' }, hist: { cor: 'lava', chapeu: 'romano', rosto: 'esperto' }, gerais: { cor: 'nuvem', chapeu: 'formatura', anel: 'amarelo' }
  };
  const CAT_COR = { tv: '#CB3A28', musica: '#C93A78', esportes: '#16805C', ciencia: '#1B78B0', natureza: '#5F7A14', tec: '#4F4A6B', geo: '#0B7C82', br: '#A86200', games: '#7143C2', arte: '#C2542A', letras: '#855036', idiomas: '#3459CF', vida: '#B8407F', comida: '#BE5416', hist: '#B22C2C', gerais: '#5A5F7D' };
  Q.catCor = (id) => CAT_COR[id] || '#3459CF';
  Q.guia = (id, o) => Q.boneco({ padrao: 'liso', rosto: 'fofo', anel: 'nenhum', ...(Q.GUIAS[id] || Q.GUIAS.gerais) }, o);
  // O Orbi é o primeiro da família. Mantém a assinatura antiga: Q.orbi(expressão, { size, cls }).
  Q.orbi = (cara = 'normal', o = {}) => Q.boneco(Q.VISUAL_ORBI, { size: o.size || 96, cara, cls: 'orbi ' + (o.cls || '') });
})();
