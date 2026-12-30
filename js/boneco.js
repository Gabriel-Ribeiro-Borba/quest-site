/* Quest — avatares: todo avatar é o planeta do logo oficial (js e css usam o mesmo desenho). Mudam a cor e os acessórios.
   Q.boneco(visual, { size, cara, cls }) devolve o SVG. visual = { cor, chapeu, oculos, extra }.
   cara: normal | feliz | triste | pensa | surpresa | pisca. As peças ficam em Q.PECAS (id, nome, preço). */
(function () {
  'use strict';
  const Q = window.Q = window.Q || {};
  const OURO = '#FFC61A', LEITE = '#FCFBF8', T = '#2C1A35';

  // [id, nome, cor do planeta, preço]. O azul é o do logo, com a sombra e as crateras exatas dele.
  const CORES = [
    ['azul', 'Azul Orbi', '#3E63DD', 0, '#2A47A8', '#5677E6'], ['coral', 'Coral', '#E5533D', 0], ['menta', 'Menta', '#1F9D78', 0], ['sol', 'Sol', '#E08A0B', 0], ['uva', 'Uva', '#7D4FCB', 0], ['chiclete', 'Chiclete', '#DB5593', 0],
    ['ceu', 'Céu', '#2C95CF', 60], ['oliva', 'Oliva', '#76902B', 60], ['cacau', 'Cacau', '#8C573C', 60], ['nuvem', 'Nuvem', '#8E97B3', 90], ['carvao', 'Carvão', '#5F5876', 90], ['lava', 'Lava', '#C42B35', 120], ['turquesa', 'Turquesa', '#128C92', 120], ['pessego', 'Pêssego', '#EB7C48', 120]
  ];
  const mix = (hex, alvo, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + parseInt(alvo.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
  function tons(id) {
    const c = CORES.find((x) => x[0] === id) || (/^#[0-9a-f]{6}$/i.test(id) ? [0, 0, id] : CORES[0]);
    return { corpo: c[2], sombra: c[4] || mix(c[2], '#12082A', .3), cratera: c[5] || mix(c[2], '#FFFFFF', .14) };
  }

  // Quadro de 100 x 100, o mesmo do logo: planeta de raio 29 no centro (50, 54), olhos em (39, 50) e (61, 50).
  // Os acessórios são chapados, sem contorno, como o logo: a forma, uma sombra e um detalhe.
  const f = (d, c) => `<path d="${d}" fill="${c}"/>`, r = (d, c, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, o = (x, y, raio, c) => `<circle cx="${x}" cy="${y}" r="${raio}" fill="${c}"/>`;
  const S = 'rgb(20 8 40 / .2)', L = 'rgb(255 255 255 / .35)';
  const CHAPEUS = {
    nada: ['Sem nada', 0, ''],
    broto: ['Broto', 0, r('M50 27V16', '#3C8F3A') + f('M50 18C43 20 36 16 35 8 43 7 50 11 50 18Z', '#58B947') + f('M50 18C55 19 63 15 65 8 57 6 51 10 50 18Z', '#8BDB66')],
    bone: ['Boné', 0, f('M27 37C27 21 38 14 50 14S73 21 73 37Z', '#FFF3D6') + f('M50 14C62 14 73 21 73 37H59C61 27 57 18 50 14Z', S) + f('M48 33H82C90 33 90 41 82 41 71 38 59 37 48 37Z', '#E8503A') + o(50, 14, 2.6, '#E8503A')],
    laco: ['Laço', 40, f('M50 22L33 12C29 18 29 27 33 33Z', '#FF7FB0') + f('M50 22L67 12C71 18 71 27 67 33Z', '#FF7FB0') + f('M50 22L33 33C31 30 30 27 30 24ZM50 22L67 33C69 30 70 27 70 24Z', S) + '<rect x="45" y="16" width="10" height="13" rx="4" fill="#E0508A"/>'],
    fone: ['Fone de ouvido', 80, r('M21 52C18 10 82 10 79 52', '#A99DC9', 5) + '<rect x="14" y="44" width="12" height="20" rx="6" fill="#F2604B"/><rect x="74" y="44" width="12" height="20" rx="6" fill="#F2604B"/><rect x="22" y="46" width="5" height="16" rx="2.5" fill="#A83424"/><rect x="73" y="46" width="5" height="16" rx="2.5" fill="#A83424"/>'],
    pipoca: ['Balde de pipoca', 120, f('M36 34L32 15H68L64 34Q50 29 36 34Z', '#FFF') + f('M40 32.6L37 15H44L45.5 31.3ZM54.5 31.3L56 15H63L60 32.6ZM48 31V15H52V31Z', '#E8503A') + o(35, 13, 5, '#F5C95F') + o(43, 9, 6, '#FBDD8A') + o(52, 7, 6, '#F5C95F') + o(60, 10, 5.5, '#FBDD8A') + o(66, 14, 4.5, '#F5C95F')],
    faixa: ['Faixa de atleta', 80, f('M23.5 42Q50 28 76.5 42L74 34Q50 21 26 34Z', '#FFF') + f('M24.5 39.3Q50 25.5 75.5 39.3L74.9 37Q50 23.3 25.2 37Z', '#E8503A')],
    antena: ['Antena', 80, r('M50 26V12M37 29L30 17M63 29L70 17', '#C9C3DA', 2.6) + o(50, 9, 4.6, '#FFC93C') + o(29, 15, 3.8, '#F2604B') + o(71, 15, 3.8, '#53D1A7')],
    explorador: ['Explorador', 120, f('M31 33C31 18 40 12 50 12S69 18 69 33Z', '#D9A860') + f('M31 33L31.4 28Q50 21 68.6 28L69 33Z', '#7A4F24') + f('M17 37Q50 22 83 37 84 43 76 42 50 32 24 42 16 43 17 37Z', '#C08F48')],
    palha: ['Chapéu de palha', 100, f('M33 32C34 15 66 15 67 32Z', '#F9DD93') + f('M33 32L33.5 26Q50 20 66.5 26L67 32Z', '#2FA35C') + f('M12 38Q50 16 88 38 87 44 78 42 50 30 22 42 13 44 12 38Z', '#EFC25A')],
    boina: ['Boina', 100, r('M52 14l3-7', '#8E2A58') + f('M23 36C18 20 42 11 62 15 82 19 84 36 74 38 58 31 38 32 23 36Z', '#D14D8A') + f('M23 36C38 32 58 31 74 38 78 37 80 34 79 30 60 24 36 26 22 31Z', S)],
    cartola: ['Cartola', 150, f('M35 34L33 6Q50 2 67 6L65 34Z', '#6C5C8C') + f('M34.5 27Q50 22 65.5 27L65 34H35Z', '#E8503A') + f('M22 35Q50 23 78 35 78 42 71 40 50 32 29 40 22 42 22 35Z', '#54466F') + f('M38 8Q40 7 42 6.5L43 23Q41 23.5 39.3 24Z', L)],
    cozinheiro: ['Chef', 120, o(36, 17, 9, '#FFF') + o(50, 12, 11, '#FFF') + o(64, 17, 9, '#FFF') + f('M35 18H65V35Q50 28 35 35Z', '#FFF') + f('M35 29Q50 22 65 29V35Q50 28 35 35Z', '#D9D3E6') + r('M44 16V23M56 16V23', '#D9D3E6', 2)],
    romano: ['Capacete romano', 150, f('M46 14C38-4 74-4 84 18 78 12 66 9 54 17Z', '#E0403F') + f('M24 44C22 22 36 15 50 15S78 22 76 44L71 55 69 40Q50 30 31 40L29 55Z', '#E9BE5C') + f('M50 15C64 15 78 22 76 44L71 55 69 40Q66 38 62 37 64 24 50 15Z', S)],
    formatura: ['Capelo', 150, f('M33 24V34Q50 27 67 34V24Z', '#3F335A') + f('M50 7L84 19 50 31 16 19Z', '#6C5C8C') + r('M50 19L77 23V33', OURO, 2.4) + o(77, 35, 3.4, OURO)],
    flor: ['Flor', 60, [0, 72, 144, 216, 288].map((a) => `<ellipse cx="69" cy="21" rx="5" ry="7.5" transform="rotate(${a} 69 28)" fill="#FFF"/>`).join('') + o(69, 28, 4.6, '#FFC93C')],
    gato: ['Orelhas de gato', 120, f('M25 40L22 13 44 27Z', '#6C5C8C') + f('M75 40L78 13 56 27Z', '#6C5C8C') + f('M29 32L27.5 20.5 37 27ZM71 32L72.5 20.5 63 27Z', '#FF9DBF')],
    gorro: ['Gorro de frio', 100, f('M27 37C27 20 38 13 50 13S73 20 73 37Z', '#2F9FB3') + r('M38 17L35 31M50 14V29M62 17L65 31', '#1F7F90', 2.4) + f('M23 34Q50 22 77 34 79 41 76 43 50 31 24 43 21 41 23 34Z', '#FFF') + o(50, 10, 6, '#FFF')],
    festa: ['Chapéu de festa', 80, f('M36 32L52 1 65 32Q50 26 36 32Z', '#8A5BD6') + f('M42 20L46 12 58 16 60.5 22ZM36 32L38.5 27 63 27.5 65 32Q50 26 36 32Z', '#FFC93C') + o(52, 2, 4, '#FF7FB0')],
    mago: ['Mago', 200, f('M33 32Q44 20 45 0 58 8 68 31 50 24 33 32Z', '#4A5AD0') + f('M45 0Q58 8 68 31 62 28 57 27 57 12 45 0Z', S) + f('M18 38Q50 20 82 38 81 44 73 42 50 31 27 42 19 44 18 38Z', '#3543A8') + f('M49 12l1.7 3.6 4 .5-2.9 2.8.7 3.9-3.5-1.9-3.5 1.9.7-3.9-2.9-2.8 4-.5Z', '#FFC93C')],
    coroa: ['Coroa', 300, f('M30 35L26 12 39 21 50 6 61 21 74 12 70 35Q50 26 30 35Z', '#FFC93C') + f('M30 35L29 29.5Q50 21 71 29.5L70 35Q50 26 30 35Z', '#E09B12') + o(50, 21, 3, '#E8503A') + o(26, 11, 2.6, '#FFE9A8') + o(50, 5, 2.6, '#FFE9A8') + o(74, 11, 2.6, '#FFE9A8')],
    viking: ['Viking', 180, f('M30 34C14 32 8 20 12 7 18 17 24 21 34 23Z', '#E8C98D') + f('M70 34C86 32 92 20 88 7 82 17 76 21 66 23Z', '#E8C98D') + f('M26 38C26 21 38 14 50 14S74 21 74 38Q50 26 26 38Z', '#A9AFC6') + f('M46 14.3H54V29.5H46Z', '#7C839F') + f('M26 38L26.5 32Q50 21 73.5 32L74 38Q50 26 26 38Z', '#7C839F')],
    pirata: ['Pirata', 180, f('M16 36C22 18 34 8 50 8S78 18 84 36Q50 22 16 36Z', '#54466F') + f('M16 36Q50 22 84 36L83 32Q50 18 17 32Z', OURO) + o(50, 15.5, 4.5, '#FFF') + f('M47.5 18H52.5V22H47.5Z', '#FFF') + o(48.3, 15.5, 1.2, T) + o(51.7, 15.5, 1.2, T)],
    moicano: ['Moicano', 140, f('M34 30L27 17 38 20 36 7 47 14 50 1 55 14 65 7 63 20 74 17 66 30Q50 22 34 30Z', '#53D1A7') + f('M41 27L39 18 46 21 50 11 54 21 61 18 59 27Q50 23.5 41 27Z', '#1F9D78')],
    aureola: ['Auréola', 160, '<ellipse cx="50" cy="13" rx="19" ry="5.5" fill="none" stroke="#F5B921" stroke-width="4.4"/>'],
    astronauta: ['Astronauta', 250, `<circle cx="50" cy="51" r="37" fill="rgb(190 225 255 / .16)" stroke="#B3A9D0" stroke-width="4.5"/>` + r('M24 36Q30 25 41 21', '#FFF', 3.6) + '<rect x="7" y="43" width="8" height="17" rx="4" fill="#E8503A"/><rect x="85" y="43" width="8" height="17" rx="4" fill="#E8503A"/>']
  };
  // No rosto: ficam por cima dos olhos do logo, que continuam os mesmos.
  const ROSTO = {
    nada: ['Sem nada', 0, ''],
    oculos: ['Óculos redondos', 0, `<g fill="rgb(255 255 255 / .16)" stroke="${T}" stroke-width="3"><circle cx="38" cy="50" r="10"/><circle cx="62" cy="50" r="10"/><path d="M48 48.5q2-1.7 4 0M28 47l-6-2M72 47l6-2" fill="none"/></g>`],
    escuros: ['Óculos escuros', 80, f('M24 43H76L75 49C74 58 57 60 53 49H47C43 60 26 58 25 49Z', '#241630') + f('M30 46H37L32 54Q29 52 29 48ZM57 46H64L59 54Q56 52 55.5 48Z', L)],
    oculos3d: ['Óculos 3D', 100, '<rect x="23" y="41" width="54" height="18" rx="4" fill="#FFF"/><rect x="28" y="45" width="19" height="10" rx="2" fill="#E8503A"/><rect x="53" y="45" width="19" height="10" rx="2" fill="#2F8FE8"/>'],
    jaleco: ['Óculos de laboratório', 100, r('M21 48H79', '#F2A33C', 6) + '<rect x="26" y="39" width="48" height="21" rx="10" fill="#C4EEF5" fill-opacity=".55" stroke="#F4EFFA" stroke-width="3.4"/>' + r('M34 45l5-2M62 45l4-1.5', '#FFF', 2.6)],
    mergulho: ['Máscara de mergulho', 120, r('M80 60V22Q80 16 86 16', '#FFC93C', 4.6) + '<rect x="24" y="38" width="52" height="24" rx="9" fill="#9BE3EE" fill-opacity=".45" stroke="#F2604B" stroke-width="4.4"/>' + r('M32 45l5-2', '#FFF', 2.6)],
    monoculo: ['Monóculo', 90, `<circle cx="61" cy="50" r="10.5" fill="rgb(255 255 255 / .16)" stroke="${OURO}" stroke-width="3"/>` + r('M70.5 55Q77 64 71 75', OURO, 1.8)],
    tapaolho: ['Tapa-olho', 90, r('M22 44Q42 36 78 45', '#241630', 2.6) + f('M50.5 42Q61 38 71.5 43.5 72 58 61 60 51 58 50.5 42Z', '#241630')],
    heroi: ['Máscara de herói', 140, `<path fill-rule="evenodd" d="M21.5 44Q36 37 50 43 64 37 78.5 44 78 60 62 60.5 54 60 50 55 46 60 38 60.5 22 60 21.5 44ZM39 41.5a6 8.5 0 1 0 .1 0ZM61 41.5a6 8.5 0 1 0 .1 0Z" fill="#241630"/>`],
    bigode: ['Bigode', 70, f('M50 58Q42 54 37 60 33 64 28 60 30 68 39 67 46 66 50 61.5 54 66 61 67 70 68 72 60 67 64 63 60 58 54 50 58Z', '#3A2418')]
  };
  // Em volta do planeta: no pescoço, na órbita ou ao lado.
  const EXTRAS = {
    nada: ['Sem nada', 0, ''],
    lua: ['Lua', 0, o(12, 30, 8, '#D9DCE8') + o(9.5, 28, 2, '#B4B9CE') + o(14.5, 32.5, 1.5, '#B4B9CE')],
    gravata: ['Gravata borboleta', 60, f('M50 80L35 72V88ZM50 80L65 72V88Z', '#E8503A') + '<rect x="46" y="75.5" width="8" height="9" rx="3" fill="#A83424"/>'],
    cachecol: ['Cachecol', 80, f('M27 71Q50 88 73 71L75 78Q50 97 25 78Z', '#E8503A') + f('M60 82L70 79 74 96 64 98Z', '#E8503A') + r('M35 78l-2.5 6M46 82.5l-1 6.5M57 82l1.5 6.5M64.5 92l8-2', '#FFF3D6', 2.6)],
    medalha: ['Medalha', 120, f('M39 76L45 74 52 86 47 88ZM61 76L55 74 48 86 53 88Z', '#2F8FE8') + o(50, 90, 7.5, '#FFC93C') + f('M50 85.5l1.4 2.9 3.2.4-2.3 2.2.6 3.2-2.9-1.6-2.9 1.6.6-3.2-2.3-2.2 3.2-.4Z', '#E08A0B')],
    foguete: ['Foguete', 100, `<g transform="rotate(38 14 26)">${f('M14 10C20 15 20.5 24 19 31H9C7.5 24 8 15 14 10Z', '#F4EFFA') + f('M14 10C17 12.5 18.7 16 19.4 19H8.6C9.3 16 11 12.5 14 10Z', '#E8503A') + f('M9 26L4 34 9.5 32ZM19 26L24 34 18.5 32Z', '#E8503A') + o(14, 23, 2.7, '#2F8FE8') + f('M11 32.5H17L14 41Z', '#FFC93C')}</g>`],
    satelite: ['Satélite', 100, `<g transform="rotate(-28 15 27)">${f('M1 22H9V32H1ZM21 22H29V32H21Z', '#2F8FE8') + r('M9 27H21M5 22V32M25 22V32', '#D9DCE8', 1.5)}<rect x="10.5" y="20" width="9" height="14" rx="2.5" fill="#F4EFFA"/>${o(15, 24.5, 2, '#FFC93C')}</g>`],
    cometa: ['Cometa', 120, f('M9 34L31 6 17 35Z', '#F8CB5A') + f('M12 36L25 17 18 37Z', '#F0A31C') + o(12.5, 35.5, 5.5, '#F0A31C')],
    ovni: ['Disco voador', 160, `<g transform="rotate(-12 15 24)">${f('M7 24C7 12 23 12 23 24Z', '#9BE3EE') + '<ellipse cx="15" cy="25.5" rx="15" ry="5" fill="#A9AFC6"/>' + f('M1 27.5Q15 34 29 27.5 25 31 15 31 5 31 1 27.5Z', '#7C839F') + o(7, 26, 1.5, '#FFC93C') + o(15, 27.5, 1.5, '#F2604B') + o(23, 26, 1.5, '#FFC93C')}</g>`],
    estrelas: ['Estrelinhas', 60, ['M12 20q0 7 7 7-7 0-7 7 0-7-7-7 7 0 7-7Z', 'M24 9q0 4 4 4-4 0-4 4 0-4-4-4 4 0 4-4Z', 'M88 76q0 6 6 6-6 0-6 6 0-6-6-6 6 0 6-6Z'].map((d) => f(d, '#F0AE1C')).join('')],
    balao: ['Balão', 80, r('M12 40Q8 48 14 55 18 60 14 66', '#C9C3DA', 1.6) + f('M12 13C20 13 23 19 22 26 21 33 15 37 12 38 9 37 3 33 2 26 1 19 4 13 12 13Z', '#F2604B') + f('M9.5 41L12 37 14.5 41Z', '#B93526') + `<ellipse cx="7.5" cy="20" rx="2" ry="3.5" transform="rotate(25 7.5 20)" fill="${L}"/>`],
    coracao: ['Coração', 60, f('M13 38C4 31 1 26 2.5 21 4.5 16 11 16 13 21 15 16 21.5 16 23.5 21 25 26 22 31 13 38Z', '#FF7FB0') + `<ellipse cx="7" cy="22" rx="1.6" ry="2.7" transform="rotate(30 7 22)" fill="${L}"/>`]
  };

  const olho = (x, y = 50, rx = 4.93, ry = 7.54) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${LEITE}"/>`;
  const traco = (d, w = 2.9) => `<path d="${d}" fill="none" stroke="${LEITE}" stroke-width="${w}" stroke-linecap="round"/>`;
  const riso = (x) => traco(`M${x - 5} 51.5Q${x} 43.5 ${x + 5} 51.5`, 3.6);
  function olhos(cara) {
    if (cara === 'feliz') return riso(39) + riso(61);
    if (cara === 'triste') return olho(39, 52, 4.93, 6.4) + olho(61, 52, 4.93, 6.4) + traco('M32.5 43.5l8-3M67.5 43.5l-8-3', 2.4);
    if (cara === 'surpresa') return olho(39, 49, 5.6, 8.6) + olho(61, 49, 5.6, 8.6);
    if (cara === 'pisca') return olho(39) + riso(61);
    return olho(39) + olho(61);
  }
  function boca(cara) {
    if (cara === 'feliz') return traco('M43 61Q50 68.5 57 61', 3.2);
    if (cara === 'triste') return traco('M45 66.5Q50 62 55 66.5');
    if (cara === 'pensa') return traco('M46.5 64h7');
    if (cara === 'surpresa') return `<ellipse cx="50" cy="65.5" rx="3.2" ry="4" fill="${LEITE}"/>`;
    return traco('M45.65 61.6Q50 65.37 54.35 61.6');
  }
  // Avatares salvos antes deste desenho: o que ia no rosto estava junto dos chapéus. O resto das peças antigas não existe mais.
  Q.visualDe = (v) => {
    v = v || {}; const tem = (g, id) => (Object.hasOwn(g, id || '') ? id : null), noRosto = v.chapeu !== 'nada' && tem(ROSTO, v.chapeu);
    return { cor: CORES.some((c) => c[0] === v.cor) ? v.cor : 'azul', chapeu: tem(CHAPEUS, v.chapeu) || 'nada', oculos: tem(ROSTO, v.oculos) || noRosto || 'nada', extra: tem(EXTRAS, v.extra) || 'nada' };
  };
  function svg(visual, cara = 'normal') {
    const v = Q.visualDe(visual), c = tons(v.cor), anel = (d) => `<path d="${d}" transform="rotate(-14 50 54)" fill="none" stroke="${OURO}" stroke-width="5"/>`;
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(1 0) scale(.98)">${anel('M4 54A46 11 0 0 1 96 54')}
      <ellipse class="contorno" cx="50" cy="55.5" rx="31.4" ry="32.9" fill="#FFF"/>${o(50, 57, 29, c.sombra)}${o(50, 54, 29, c.corpo)}${o(67, 38, 4, c.cratera)}${o(34, 70, 3, c.cratera)}<ellipse cx="38" cy="36" rx="7" ry="4" fill="#FFF" opacity=".22" transform="rotate(-35 38 36)"/>
      <g class="olhos">${olhos(cara)}</g>${boca(cara)}${ROSTO[v.oculos][2]}${CHAPEUS[v.chapeu][2]}${anel('M4 54A46 11 0 0 0 96 54')}${EXTRAS[v.extra][2]}
      <path d="M86 13Q86 18 91 18Q86 18 86 23Q86 18 81 18Q86 18 86 13Z" fill="${OURO}"/></g></svg>`;
  }
  Q.boneco = (v, { size, cara = 'normal', cls = '' } = {}) => `<span class="boneco ${cls}" data-cara="${cara}"${size ? ` style="--sz:${size}px"` : ''} aria-hidden="true">${svg(v, cara)}</span>`;
  // Troca a expressão de um personagem já na tela, com um pulinho.
  Q.reage = (el, v, cara) => { if (!el || el.dataset.cara === cara) return; el.dataset.cara = cara; el.innerHTML = svg(v, cara); el.classList.remove('pulo'); void el.offsetWidth; el.classList.add('pulo'); };

  const lista = (o) => Object.entries(o).map(([id, [nome, preco]]) => ({ id, nome, preco }));
  Q.PECAS = {
    cor: { nome: 'Cor', itens: CORES.map(([id, nome, hex, preco]) => ({ id, nome, preco, hex })) },
    chapeu: { nome: 'Cabeça', itens: lista(CHAPEUS) }, oculos: { nome: 'Rosto', itens: lista(ROSTO) }, extra: { nome: 'Extra', itens: lista(EXTRAS) }
  };
  Q.VISUAL_ORBI = { cor: 'azul', chapeu: 'nada', oculos: 'nada', extra: 'nada' };
  // Símbolo de cada categoria, para os emblemas.
  const CAT_ICO = { tv: 'film-slate-fill', musica: 'music-notes-fill', esportes: 'trophy-fill', ciencia: 'flask-fill', natureza: 'leaf-fill', tec: 'cpu-fill', geo: 'globe-hemisphere-west-fill', br: 'flag-banner-fill', games: 'game-controller-fill', arte: 'palette-fill', letras: 'book-open-fill', idiomas: 'translate-fill', vida: 'sun-fill', comida: 'fork-knife-fill', hist: 'bank-fill', gerais: 'lightbulb-fill', tudo: 'cards-fill' };
  // Peças que combinam com cada categoria: os rivais tendem a usar a da quest preferida deles.
  Q.GUIAS = {
    tv: { chapeu: 'pipoca', oculos: 'oculos3d' }, musica: { chapeu: 'fone' }, esportes: { chapeu: 'faixa', extra: 'medalha' }, ciencia: { oculos: 'jaleco', extra: 'satelite' },
    natureza: { chapeu: 'broto' }, tec: { chapeu: 'antena', extra: 'ovni' }, geo: { chapeu: 'explorador', extra: 'balao' }, br: { chapeu: 'palha' },
    games: { chapeu: 'fone', oculos: 'heroi' }, arte: { chapeu: 'boina', oculos: 'bigode' }, letras: { oculos: 'oculos', extra: 'cachecol' }, idiomas: { chapeu: 'cartola', oculos: 'monoculo' },
    vida: { chapeu: 'flor', extra: 'coracao' }, comida: { chapeu: 'cozinheiro', oculos: 'bigode' }, hist: { chapeu: 'romano' }, gerais: { chapeu: 'formatura', extra: 'estrelas' }
  };
  const CAT_COR = { tv: '#B5402F', musica: '#A83A6E', esportes: '#16805C', ciencia: '#22709E', natureza: '#5F7A14', tec: '#4F4A6B', geo: '#0B7C82', br: '#A86200', games: '#6845A8', arte: '#C2542A', letras: '#855036', idiomas: '#3459CF', vida: '#B8407F', comida: '#BE5416', hist: '#B22C2C', gerais: '#5A5F7D' };
  Q.catCor = (id) => CAT_COR[id] || '#3459CF';
  // Emblema: três cartas em leque com o símbolo por cima. Q.guia usa o da categoria; Q.baralho, o da quest.
  const cartas = (cor, ic, size) => `<span class="emblema" style="--c:${cor};--sz:${size}px" aria-hidden="true"><i></i><i></i><span>${Q.icon(ic)}</span></span>`;
  Q.guia = (id, { size = 96 } = {}) => cartas(Q.catCor(id), CAT_ICO[id] || CAT_ICO.gerais, size);
  Q.baralho = (t, { size = 96 } = {}) => cartas(Q.catCor(t.cat), t.icon + '-fill', size);
  // O Orbi, o planeta da marca: Q.orbi(expressão, { size, cls }).
  Q.orbi = (cara = 'normal', o = {}) => Q.boneco(Q.VISUAL_ORBI, { size: o.size || 96, cara, cls: 'orbi ' + (o.cls || '') });
})();
