/* Quest — idioma da interface.
   Botão de idioma (canto da tela na entrada, menu lateral no jogo) que abre um seletor com os
   249 idiomas do Google Tradutor. O jogo é escrito em português; ao escolher outro idioma,
   a página inteira (menus, botões, tópicos e perguntas) é traduzida na hora pelo Google
   Tradutor. Nada é enviado ao Google enquanto o idioma for o original.
   A escolha fica em localStorage ('quest:lang'); as traduções, em 'quest:tr:<idioma>'.
   Lista de idiomas: translate.googleapis.com/translate_a/l (dez/2026). */
(function () {
  'use strict';
  const KEY = 'quest:lang';
  const ORIGINAL = 'pt-BR';
  // [código do Google, nome em português, nome em inglês]
  const LANGS = [['pt-BR', 'Português (Brasil)', 'Portuguese (Brazil)']].concat([["ab","Abecásio","Abkhaz"],["ace","Achinês","Acehnese"],["ach","Acholi","Acholi"],["aa","Afar","Afar"],["af","Africâner","Afrikaans"],["ay","Aimará","Aymara"],["sq","Albanês","Albanian"],["de","Alemão","German"],["alz","Alur","Alur"],["am","Amárico","Amharic"],["nr","Andebele (meridional)","Ndebele (South)"],["ar","Árabe","Arabic"],["hy","Armênio","Armenian"],["as","Assamês","Assamese"],["av","Avar","Avar"],["awa","Awadhi","Awadhi"],["az","Azerbaijano","Azerbaijani"],["ban","Balinês","Balinese"],["bal","Balúchi","Baluchi"],["bm","Bambara","Bambara"],["eu","Basco","Basque"],["ba","Bashkir","Bashkir"],["btx","Batak karo","Batak Karo"],["bts","Batak simalungun","Batak Simalungun"],["bbc","Batak toba","Batak Toba"],["bci","Baúle","Baoulé"],["bem","Bemba","Bemba"],["bn","Bengali","Bengali"],["bew","Betawi","Betawi"],["be","Bielorrusso","Belarusian"],["bik","Bikol","Bikol"],["bho","Boiapuri","Bhojpuri"],["bs","Bósnio","Bosnian"],["br","Bretão","Breton"],["bg","Búlgaro","Bulgarian"],["bua","Buriata","Buryat"],["kn","Canarês","Kannada"],["yue","Cantonês","Cantonese"],["ca","Catalão","Catalan"],["kk","Cazaque","Kazakh"],["ceb","Cebuano","Cebuano"],["ch","Chamorro","Chamorro"],["ce","Checheno","Chechen"],["ny","Chicheua","Chichewa"],["zh-CN","Chinês (simplificado)","Chinese (Simplified)"],["zh-TW","Chinês (tradicional)","Chinese (Traditional)"],["sn","Chona","Shona"],["chk","Chuquês","Chuukese"],["cv","Chuvache","Chuvash"],["si","Cingalês","Sinhala"],["kv","Cómi","Komi"],["gom","Concani","Konkani"],["ko","Coreano","Korean"],["co","Corso","Corsican"],["crs","Crioulo das Seichelles","Seychellois Creole"],["ht","Crioulo haitiano","Haitian Creole"],["mfe","Crioulo mauriciano","Mauritian Creole"],["hr","Croata","Croatian"],["ku","Curdo (kurmanji)","Kurdish (Kurmanji)"],["ckb","Curdo (sorâni)","Kurdish (Sorani)"],["fa-AF","Dari","Dari"],["da","Dinamarquês","Danish"],["din","Dinca","Dinka"],["dyu","Diúla","Dyula"],["dv","Diveí","Dhivehi"],["doi","Dogri","Dogri"],["dov","Dombe","Dombe"],["dz","Dzonga","Dzongkha"],["sk","Eslovaco","Slovak"],["sl","Esloveno","Slovenian"],["es","Espanhol","Spanish"],["eo","Esperanto","Esperanto"],["et","Estoniano","Estonian"],["fo","Faroês","Faroese"],["fj","Fijiano","Fijian"],["tl","Filipino","Filipino"],["fi","Finlandês","Finnish"],["fon","Fon","Fon"],["fr","Francês","French"],["fr-CA","Francês (Canadá)","French (Canada)"],["fy","Frísio","Frisian"],["fur","Friulano","Friulian"],["ff","Fulani","Fulani"],["gaa","Gaa","Ga"],["gd","Gaélico escocês","Scots Gaelic"],["gl","Galego","Galician"],["cy","Galês","Welsh"],["ka","Georgiano","Georgian"],["el","Grego","Greek"],["kl","Groenlandês","Kalaallisut"],["gn","Guarani","Guarani"],["gu","Guzerate","Gujarati"],["cnh","Hakha Chin","Hakha Chin"],["ha","Hauçá","Hausa"],["haw","Havaiano","Hawaiian"],["iw","Hebraico","Hebrew"],["hil","Hiligaynon","Hiligaynon"],["hi","Hindi","Hindi"],["hmn","Hmong","Hmong"],["nl","Holandês","Dutch"],["hu","Húngaro","Hungarian"],["hrx","Hunsrik","Hunsrik"],["sah","Iacuto","Yakut"],["iba","Iban","Iban"],["ig","Igbo","Igbo"],["yi","Iídiche","Yiddish"],["ilo","Ilocano","Ilocano"],["id","Indonésio","Indonesian"],["en","Inglês","English"],["iu-Latn","Inuíte (latino)","Inuktut (Latin)"],["iu","Inuktut","Inuktut (Syllabics)"],["yo","Iorubá","Yoruba"],["ga","Irlandês","Irish"],["is","Islandês","Icelandic"],["it","Italiano","Italian"],["yua","Iucateque","Yucatec Maya"],["ja","Japonês","Japanese"],["jw","Javanês","Javanese"],["ee","Jeje","Ewe"],["kac","Jingpho","Jingpo"],["kr","Kanuri","Kanuri"],["kha","Khasi","Khasi"],["km","Khmer","Khmer"],["ktu","Kituba","Kituba"],["trp","Kokborok","Kokborok"],["kri","Krio","Krio"],["lo","Laosiano","Lao"],["ltg","Latgálio","Latgalian"],["la","Latim","Latin"],["lv","Letão","Latvian"],["lij","Lígure","Ligurian"],["li","Limburguês","Limburgish"],["ln","Lingala","Lingala"],["lt","Lituano","Lithuanian"],["lmo","Lombardo","Lombard"],["lg","Luganda","Luganda"],["luo","Luo","Luo"],["lb","Luxemburguês","Luxembourgish"],["mk","Macedônio","Macedonian"],["mad","Madurês","Madurese"],["mai","Maithili","Maithili"],["mak","Makassarês","Makassar"],["ml","Malaiala","Malayalam"],["ms","Malaio","Malay"],["ms-Arab","Malaio (jawi)","Malay (Jawi)"],["mg","Malgaxe","Malagasy"],["mt","Maltês","Maltese"],["mam","Mam","Mam"],["gv","Manx","Manx"],["mi","Maori","Maori"],["mr","Marata","Marathi"],["chm","Mari das campinas","Meadow Mari"],["mh","Marshallês","Marshallese"],["mwr","Marwadi","Marwadi"],["mni-Mtei","Meiteilon (manipuri)","Meiteilon (Manipuri)"],["min","Minang","Minang"],["lus","Mizo","Mizo"],["mn","Mongol","Mongolian"],["my","Myanmar (Birmanês)","Myanmar (Burmese)"],["nhe","Náuatle (huasteca oriental)","Nahuatl (Eastern Huasteca)"],["ndc-ZW","Ndau","Ndau"],["new","Nepalbhasa (neuari)","Nepalbhasa (Newari)"],["ne","Nepalês","Nepali"],["bm-Nkoo","NKo","NKo"],["no","Norueguês","Norwegian"],["nus","Nuer","Nuer"],["oc","Occitânico","Occitan"],["or","Odia (Oriá)","Odia (Oriya)"],["om","Oromo","Oromo"],["os","Osseta","Ossetian"],["ps","Pachto","Pashto"],["pam","Pampango","Kapampangan"],["pag","Pangasinês","Pangasinan"],["pap","Papiamento","Papiamento"],["jam","Patoá jamaicano","Jamaican Patois"],["fa","Persa","Persian"],["pl","Polonês","Polish"],["pt-PT","Português (Portugal)","Portuguese (Portugal)"],["pa","Punjabi (gurmukhi)","Punjabi (Gurmukhi)"],["pa-Arab","Punjabi (shahmukhi)","Punjabi (Shahmukhi)"],["kek","Queqchi","Qʼeqchiʼ"],["qu","Quíchua","Quechua"],["kg","Quicongo","Kikongo"],["rw","Quiniaruanda","Kinyarwanda"],["ky","Quirguiz","Kyrgyz"],["rom","Romani","Romani"],["ro","Romeno","Romanian"],["cgg","Rukiga","Kiga"],["rn","Rundi","Rundi"],["ru","Russo","Russian"],["se","Sami (setentrional)","Sami (North)"],["sm","Samoano","Samoan"],["sg","Sango","Sango"],["sa","Sânscrito","Sanskrit"],["sat-Latn","Santali (latino)","Santali (Latin)"],["sat","Santali (ol chiki)","Santali (Ol Chiki)"],["nso","Sepedi","Sepedi"],["sr","Sérvio","Serbian"],["st","Sessoto","Sesotho"],["scn","Siciliano","Sicilian"],["szl","Silesiano","Silesian"],["sd","Sindi","Sindhi"],["so","Somali","Somali"],["sus","Sosso","Susu"],["sw","Suaíli","Swahili"],["ss","Suázi","Swati"],["sv","Sueco","Swedish"],["su","Sundanês","Sundanese"],["tg","Tadjique","Tajik"],["th","Tailandês","Thai"],["ty","Taitiano","Tahitian"],["ber-Latn","Tamazigue","Tamazight"],["ber","Tamazigue (tifinague)","Tamazight (Tifinagh)"],["ta","Tâmil","Tamil"],["tt","Tártaro","Tatar"],["crh","Tártaro da Crimeia (cirílico)","Crimean Tatar (Cyrillic)"],["crh-Latn","Tártaro da Crimeia (latino)","Crimean Tatar (Latin)"],["cs","Tcheco","Czech"],["te","Telugo","Telugu"],["tet","Tétum","Tetum"],["bo","Tibetano","Tibetan"],["ti","Tigrínia","Tigrinya"],["tiv","Tiv","Tiv"],["tpi","Tok pisin","Tok Pisin"],["to","Tonganês","Tongan"],["lua","Tshiluba","Tshiluba"],["ts","Tsonga","Tsonga"],["tn","Tsuana","Tswana"],["tcy","Tulu","Tulu"],["tum","Tumbuka","Tumbuka"],["tr","Turco","Turkish"],["tk","Turcomano","Turkmen"],["tyv","Tuvano","Tuvan"],["ak","Twi","Twi"],["uk","Ucraniano","Ukrainian"],["udm","Udmurte","Udmurt"],["ug","Uigur","Uyghur"],["ur","Urdu","Urdu"],["uz","Uzbeque","Uzbek"],["ve","Venda","Venda"],["vec","Vêneto","Venetian"],["vi","Vietnamita","Vietnamese"],["war","Waray","Waray"],["wo","Wolof","Wolof"],["shn","Xã","Shan"],["xh","Xhosa","Xhosa"],["zap","Zapoteca","Zapotec"],["zu","Zulu","Zulu"]]);
  const byCode = Object.fromEntries(LANGS.map((l) => [l[0], l]));

  const P = {
    translate: 'M247.15,212.42l-56-112a8,8,0,0,0-14.31,0l-21.71,43.43A88,88,0,0,1,108,126.93,103.65,103.65,0,0,0,135.69,64H160a8,8,0,0,0,0-16H104V32a8,8,0,0,0-16,0V48H32a8,8,0,0,0,0,16h87.63A87.76,87.76,0,0,1,96,116.35a87.74,87.74,0,0,1-19-31,8,8,0,1,0-15.08,5.34A103.63,103.63,0,0,0,84,127a87.55,87.55,0,0,1-52,17,8,8,0,0,0,0,16,103.46,103.46,0,0,0,64-22.08,104.18,104.18,0,0,0,51.44,21.31l-26.6,53.19a8,8,0,0,0,14.31,7.16L148.94,192h70.11l13.79,27.58A8,8,0,0,0,240,224a8,8,0,0,0,7.15-11.58ZM156.94,176,184,121.89,211.05,176Z',
    check: 'M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z',
    search: 'M229.66,218.34l-50.07-50.06a88.11,88.11,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.32ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z',
    x: 'M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z'
  };
  const svg = (n, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="${P[n]}"/></svg>`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fold = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

  function current() {
    let c = null; try { c = localStorage.getItem(KEY); } catch (e) { /* sem storage */ }
    return c && byCode[c] ? c : ORIGINAL;
  }
  function store(code) { try { if (code === ORIGINAL) localStorage.removeItem(KEY); else localStorage.setItem(KEY, code); } catch (e) { /* sem storage */ } }

  // Nome do idioma escrito nele mesmo (ex.: "Español", "日本語") e no idioma atual da tela.
  const dnCache = {};
  function dn(locale) {
    if (!(locale in dnCache)) { try { dnCache[locale] = new Intl.DisplayNames([locale, 'en'], { type: 'language', fallback: 'none' }); } catch (e) { dnCache[locale] = null; } }
    return dnCache[locale];
  }
  const cap = (s, loc) => { try { return s.charAt(0).toLocaleUpperCase(loc) + s.slice(1); } catch (e) { return s.charAt(0).toUpperCase() + s.slice(1); } };
  function nativeName(code) {
    const l = byCode[code]; if (code === ORIGINAL) return 'Português (Brasil)';
    const d = dn(code); let n = null; try { n = d && d.of(code); } catch (e) { n = null; }
    // Se o navegador não conhece o idioma, usa o nome em inglês.
    if (!n || n.toLowerCase() === code.toLowerCase()) return l[2];
    return cap(n, code);
  }
  function localName(code, ui) {
    const l = byCode[code];
    if (ui === ORIGINAL || ui === 'pt-PT') return l[1];
    const d = dn(ui); let n = null; try { n = d && d.of(code === ORIGINAL ? 'pt-BR' : code); } catch (e) { n = null; }
    if (!n || n.toLowerCase() === code.toLowerCase()) return l[2];
    return cap(n, ui);
  }

  /* ---------- Tradutor ----------
     Percorre os textos da página (e aria-label, title, placeholder, alt e o título da aba),
     manda os que ainda não conhece ao Google Tradutor em lotes e troca o texto na tela.
     Um MutationObserver repete isso a cada mudança, então telas novas, a partida, avisos e
     mensagens também saem traduzidos. As traduções ficam guardadas por idioma no
     localStorage, então perguntas já vistas aparecem traduzidas na hora. */
  const API = 'https://translate.googleapis.com/translate_a/t?client=gtx&sl=pt&dt=t&format=text&tl=';
  const ATTRS = ['aria-label', 'title', 'placeholder', 'alt'];
  const SKIP = 'script,style,noscript,textarea,svg,code,.notranslate,[translate="no"],.logo,.side-foot';
  const CACHE_MAX = 6000;
  let lang = null, cache = null, cacheKey = '', saveTimer = 0;
  const textMap = new WeakMap();   // nó de texto -> { o: original, t: traduzido }
  const attrMap = new WeakMap();   // elemento -> { atributo: { o, t } }
  let titleRec = null;
  const queue = new Map();         // texto original -> [funções que aplicam a tradução]
  let scanTimer = 0, flushing = false, firstDone = null;

  const worth = (s) => /\p{L}/u.test(s) && !/^\s*[\p{Lu}]{1,2}\s*$/u.test(s); // ignora números e iniciais de avatar ("RT")
  function loadCache() {
    cacheKey = 'quest:tr:' + lang;
    try { cache = new Map(Object.entries(JSON.parse(localStorage.getItem(cacheKey) || '{}'))); } catch (e) { cache = new Map(); }
  }
  function saveCache() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
      try { localStorage.setItem(cacheKey, JSON.stringify(Object.fromEntries(cache))); } catch (e) { cache.clear(); }
    }, 800);
  }
  // Pede a tradução de `src` e chama `put(traduzido)` quando chegar (na hora, se já estiver guardada).
  function want(src, put) {
    const core = src.trim(); if (!core || !worth(core)) return;
    const lead = src.slice(0, src.indexOf(core)), tail = src.slice(src.indexOf(core) + core.length);
    const done = (tr) => put(lead + tr + tail);
    if (cache.has(core)) { done(cache.get(core)); return; }
    if (!queue.has(core)) queue.set(core, []);
    queue.get(core).push(done);
  }
  function visitText(n) {
    const v = n.nodeValue; let r = textMap.get(n);
    if (r && v === r.t) return;                       // já traduzido por nós
    if (!r || v !== r.o) { r = { o: v, t: null }; textMap.set(n, r); }
    want(v, (tr) => { if (n.nodeValue === r.o || n.nodeValue === r.t) { r.t = tr; if (n.nodeValue !== tr) n.nodeValue = tr; } });
  }
  function visitAttrs(el) {
    for (const a of ATTRS) {
      if (!el.hasAttribute(a)) continue;
      const v = el.getAttribute(a); let m = attrMap.get(el); if (!m) { m = {}; attrMap.set(el, m); }
      let r = m[a];
      if (r && v === r.t) continue;
      if (!r || v !== r.o) { r = m[a] = { o: v, t: null }; }
      want(v, (tr) => { const cur = el.getAttribute(a); if (cur === r.o || cur === r.t) { r.t = tr; if (cur !== tr) el.setAttribute(a, tr); } });
    }
  }
  function scan(root) {
    if (root.nodeType === 3) { if (root.parentElement && !root.parentElement.closest(SKIP)) visitText(root); return; }
    if (root.nodeType !== 1 || root.closest(SKIP)) return;
    visitAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => n.nodeType === 1 ? (n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) : NodeFilter.FILTER_ACCEPT
    });
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) visitText(n); else visitAttrs(n); }
  }
  function scanTitle() {
    const v = document.title;
    if (titleRec && v === titleRec.t) return;
    if (!titleRec || v !== titleRec.o) titleRec = { o: v, t: null };
    const r = titleRec;
    want(v, (tr) => { if (document.title === r.o || document.title === r.t) { r.t = tr; document.title = tr; } });
  }
  async function flush() {
    if (flushing || !queue.size) { if (!queue.size && firstDone) { firstDone(); firstDone = null; } return; }
    flushing = true;
    const all = [...queue.keys()];
    // Lotes de até ~4.000 caracteres por pedido.
    const batches = []; let cur = [], len = 0;
    for (const s of all) { if (cur.length && (len + s.length > 4000 || cur.length >= 120)) { batches.push(cur); cur = []; len = 0; } cur.push(s); len += s.length; }
    if (cur.length) batches.push(cur);
    let failed = false;
    await Promise.all(batches.map(async (b) => {
      const body = new URLSearchParams(); b.forEach((s) => body.append('q', s));
      try {
        const res = await fetch(API + encodeURIComponent(lang), { method: 'POST', body });
        if (!res.ok) throw new Error(res.status);
        let out = await res.json(); if (!Array.isArray(out)) out = [out];
        b.forEach((s, i) => {
          let tr = out[i]; if (Array.isArray(tr)) tr = tr[0];
          if (typeof tr !== 'string') return;
          cache.set(s, tr);
          (queue.get(s) || []).forEach((f) => f(tr)); queue.delete(s);
        });
      } catch (e) { failed = true; b.forEach((s) => queue.delete(s)); }
    }));
    saveCache();
    flushing = false;
    if (failed && !flush.warned) { flush.warned = true; toast('Não foi possível traduzir agora. Confira a internet.'); }
    if (queue.size) flush(); else if (firstDone) { firstDone(); firstDone = null; }
  }
  const dirty = new Set();
  function schedule(node) {
    dirty.add(node);
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = 0;
      const nodes = [...dirty]; dirty.clear();
      nodes.forEach((n) => { if (n.isConnected) scan(n); });
      scanTitle(); flush();
    }, 30);
  }
  function startTranslating(code) {
    lang = code; loadCache();
    document.documentElement.lang = code;
    const badge = waitBadge(code);
    firstDone = () => badge.remove(); setTimeout(() => badge.remove(), 15000);
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'childList') m.addedNodes.forEach((n) => schedule(n));
        else if (m.type === 'characterData') schedule(m.target);
        else if (m.type === 'attributes') schedule(m.target);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    new MutationObserver(() => schedule(document.body)).observe(document.querySelector('title') || document.head, { childList: true, subtree: true, characterData: true });
    schedule(document.body);
    // Ao montar uma partida, já pede a tradução das 7 perguntas e alternativas, para elas
    // aparecerem traduzidas sem esperar a rede durante o tempo da rodada.
    if (window.Q && typeof Q.buildQuestions === 'function') {
      const build = Q.buildQuestions;
      Q.buildQuestions = function () {
        const qs = build.apply(this, arguments);
        try { (qs || []).forEach((q) => { if (q.q) want(q.q, () => {}); (q.opts || []).forEach((o) => o && o.text && want(String(o.text), () => {})); }); flush(); } catch (e) { /* ignora */ }
        return qs;
      };
    }
  }
  // Aviso "traduzindo" na primeira passada.
  function waitBadge(code) {
    const b = document.createElement('div');
    b.className = 'lang-wait notranslate'; b.setAttribute('translate', 'no'); b.setAttribute('role', 'status');
    b.innerHTML = `${svg('translate')}<span>${esc(nativeName(code))}…</span>`;
    document.body.append(b);
    return b;
  }
  function apply(code) {
    if (code === current()) return;
    store(code);
    // Recarrega para trocar o idioma a partir dos textos originais.
    location.reload();
  }

  function toast(msg) {
    let w = document.querySelector('.toast-wrap');
    if (!w) { w = document.createElement('div'); w.className = 'toast-wrap'; w.setAttribute('role', 'status'); document.body.append(w); }
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; w.append(t);
    setTimeout(() => t.remove(), 4000);
  }

  /* ---------- Botões ---------- */
  function shortCode(code) { return (code === ORIGINAL ? 'PT' : code.split('-')[0]).toUpperCase().slice(0, 3); }
  function btnLabel() { return `Idioma: ${nativeName(current())}. Trocar idioma`; }
  function refreshButtons() {
    document.querySelectorAll('[data-lang-btn]').forEach((b) => {
      b.setAttribute('aria-label', btnLabel()); b.title = 'Idioma / Language';
      const c = b.querySelector('.lang-code'); if (c) c.textContent = shortCode(current());
      const n = b.querySelector('.lang-now'); if (n) n.textContent = nativeName(current());
    });
  }
  function makeBtn(cls) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls + ' notranslate'; b.setAttribute('translate', 'no'); b.dataset.langBtn = '';
    b.innerHTML = `${svg('translate')}<span class="lang-code" aria-hidden="true"></span>`;
    b.addEventListener('click', open);
    return b;
  }
  // Botão flutuante nas telas sem menu (entrada, cadastro); com menu, fica no menu lateral.
  function placeButtons() {
    if (!document.querySelector('.lang-fab')) document.body.append(makeBtn('lang-fab'));
    const side = document.getElementById('side');
    if (side && side.firstElementChild && !side.querySelector('[data-lang-btn]')) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'lang-side'; b.dataset.langBtn = '';
      b.innerHTML = `${svg('translate')}<span>Idioma</span><b class="lang-now notranslate" translate="no"></b>`;
      b.addEventListener('click', open);
      const foot = side.querySelector('.side-foot');
      if (foot) { foot.classList.add('notranslate'); foot.setAttribute('translate', 'no'); foot.parentNode.prepend(b); } else side.append(b);
    }
    refreshButtons();
  }
  // Marca o que não deve ser traduzido (o logo "Quest") e repõe os botões quando a tela muda.
  let pending = false;
  function onMutate() {
    if (pending) return; pending = true;
    requestAnimationFrame(() => {
      pending = false;
      const side = document.getElementById('side');
      if ((side && side.firstElementChild && !side.querySelector('[data-lang-btn]'))) placeButtons();
      document.querySelectorAll('.logo:not(.notranslate), .side-foot:not(.notranslate)').forEach((l) => { l.classList.add('notranslate'); l.setAttribute('translate', 'no'); });
    });
  }

  /* ---------- Seletor ---------- */
  let dlg;
  function suggested() {
    const out = [ORIGINAL, 'en', 'es'];
    (navigator.languages || [navigator.language || '']).forEach((n) => {
      if (!n) return;
      const full = byCode[n] ? n : byCode[n.split('-')[0]] ? n.split('-')[0] : n.startsWith('zh') ? (/TW|HK|Hant/i.test(n) ? 'zh-TW' : 'zh-CN') : null;
      if (full && !out.includes(full) && !(full === 'pt' || n.toLowerCase() === 'pt-br')) out.splice(1, 0, full);
    });
    const cur = current(); if (!out.includes(cur)) out.splice(1, 0, cur);
    return out.slice(0, 6);
  }
  function item(code, ui, cur) {
    const on = code === cur;
    const nat = nativeName(code), loc = localName(code, ui);
    const sub = code === ORIGINAL ? 'Original' : (fold(nat) === fold(loc) ? byCode[code][2] : loc);
    return `<li><button type="button" class="lang-item${on ? ' on' : ''}" data-code="${esc(code)}" aria-current="${on}" lang="${esc(code)}">
      <span class="lang-names"><b>${esc(nat)}</b><small>${esc(sub)}</small></span>${on ? svg('check') : ''}</button></li>`;
  }
  function render(q) {
    const ui = current(), cur = current();
    const f = fold(q || '').trim();
    const list = dlg.querySelector('[data-list]');
    const sug = dlg.querySelector('[data-sug]');
    let codes = LANGS.map((l) => l[0]);
    const rows = codes.map((c) => ({ c, nat: nativeName(c), loc: localName(c, ui) }));
    let shown = rows;
    if (f) shown = rows.filter((r) => [r.nat, r.loc, byCode[r.c][1], byCode[r.c][2], r.c].some((s) => fold(s).includes(f)));
    shown.sort((a, b) => a.loc.localeCompare(b.loc, ui === ORIGINAL ? 'pt-BR' : ui));
    sug.hidden = !!f;
    dlg.querySelector('[data-sug-list]').innerHTML = suggested().map((c) => item(c, ui, cur)).join('');
    list.innerHTML = shown.map((r) => item(r.c, ui, cur)).join('') ||
      `<li class="lang-empty">Nenhum idioma encontrado para “${esc(q)}”.</li>`;
    dlg.querySelector('[data-count]').textContent = f ? `${shown.length} de ${LANGS.length}` : String(LANGS.length);
  }
  function build() {
    dlg = document.createElement('dialog');
    dlg.className = 'lang-dlg';
    dlg.setAttribute('aria-labelledby', 'lang-title');
    dlg.innerHTML = `
      <div class="lang-head">
        <span class="lang-badge">${svg('translate')}</span>
        <div><h2 id="lang-title">Idioma <span class="notranslate" translate="no">/ Language</span></h2>
        <p>Escolha o idioma do jogo. Menus, quests e perguntas são traduzidos automaticamente.</p></div>
        <button type="button" class="icon-btn" data-close aria-label="Fechar">${svg('x')}</button>
      </div>
      <label class="lang-search">${svg('search')}<span class="sr-only">Buscar idioma</span>
        <input type="search" data-q autocomplete="off" spellcheck="false" placeholder="Buscar idioma"></label>
      <div class="lang-scroll">
        <section data-sug><h3>Sugeridos</h3><ul class="lang-list notranslate" translate="no" data-sug-list></ul></section>
        <section><h3>Todos os idiomas <span class="lang-count" data-count></span></h3><ul class="lang-list notranslate" translate="no" data-list></ul></section>
      </div>
      <p class="lang-foot">Tradução automática pelo Google Tradutor: pode ter erros. Precisa de internet.</p>`;
    document.body.append(dlg);
    const q = dlg.querySelector('[data-q]');
    q.addEventListener('input', () => render(q.value));
    dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) { dlg.close(); return; }
      const b = e.target.closest('[data-code]'); if (!b) return;
      dlg.close(); apply(b.dataset.code);
    });
  }
  function open() {
    if (!dlg) build();
    const q = dlg.querySelector('[data-q]'); q.value = '';
    render('');
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    q.focus();
  }

  /* ---------- Início ---------- */
  function init() {
    // Limpa o cookie da versão anterior, que usava o tradutor de sites do Google.
    if (/(?:^|;\s*)googtrans=/.test(document.cookie)) document.cookie = 'googtrans=;path=/;expires=Thu, 01 Jan 1970 00:00:00 GMT';
    const cur = current();
    if (cur !== ORIGINAL) startTranslating(cur);
    placeButtons();
    const app = document.getElementById('app');
    if (app) new MutationObserver(onMutate).observe(app, { childList: true, subtree: true });
  }
  window.QLang = { open, current, set: apply, list: LANGS };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
