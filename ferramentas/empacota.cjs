/* Quest — gera o que o navegador baixa a partir das fontes das perguntas.
   Fontes (é nelas que se edita): js/data.js (objeto Q), js/topicos/*.js e js/perguntas/*.js.
   Saídas (não editar): dados/<quest>.js, um arquivo por quest, baixado só quando ela é jogada;
   js/base.js, países, categorias e rivais, sem perguntas; js/icones.js, só os ícones que o jogo usa (de ferramentas/icones); js/catalogo.js, a lista das quests com o total de perguntas,
   a contagem por dificuldade [fácil, médio, difícil] e a versão de cada arquivo.
   Também atualiza o ?v= de tudo o que mudou no index.html e a versão do sw.js.
   Uso: node ferramentas/empacota.cjs */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const R = path.join(__dirname, '..'), le = (f) => fs.readFileSync(path.join(R, f), 'utf8'), grava = (f, t) => { if (!fs.existsSync(path.join(R, f)) || le(f) !== t) fs.writeFileSync(path.join(R, f), t); };
const v = (t) => crypto.createHash('sha1').update(t).digest('hex').slice(0, 8);

const w = { console }; w.window = w; vm.createContext(w);
const lotes = fs.readdirSync(path.join(R, 'js/topicos')).filter((f) => /^lote-\d+\.js$/.test(f)).sort((a, b) => a.match(/\d+/)[0] - b.match(/\d+/)[0]);
['js/data.js', 'js/topicos/registrar.js', ...lotes.map((f) => 'js/topicos/' + f), ...fs.readdirSync(path.join(R, 'js/perguntas')).filter((f) => f.endsWith('.js')).sort().map((f) => 'js/perguntas/' + f)].forEach((f) => vm.runInContext(le(f), w, { filename: f }));
const D = w.QDATA, linha = (x) => JSON.stringify(x).replace(/\u2028|\u2029/g, ' ');

const usados = new Set(), topicos = D.TOPICS.map((t) => {
  const l = D.Q[t.id], x = { id: t.id, name: t.name, ...(t.full && t.full !== t.name ? { full: t.full } : {}), cat: t.cat, color: t.color, icon: t.icon, titles: t.titles };
  if (!l) return x; // capitais, bandeiras e matemática são geradas na hora
  l.forEach((r, i) => { if (r.length < 5 || r.slice(0, 5).some((s) => typeof s !== 'string' || !s.trim())) throw new Error(`${t.id}, pergunta ${i + 1}: linha incompleta`); });
  const txt = `QP(${linha(t.id)},[\n${l.map(linha).join(',\n')}\n]);\n`; usados.add(t.id + '.js'); grava(`dados/${t.id}.js`, txt);
  const d = [1, 2, 3].map((n) => l.filter((r) => ((r[5] || {}).d || 2) === n).length);
  return { ...x, n: l.length, ...(d[0] || d[2] ? { d } : {}), v: v(txt) };
});
fs.readdirSync(path.join(R, 'dados')).filter((f) => !usados.has(f)).forEach((f) => fs.unlinkSync(path.join(R, 'dados', f)));
const { Q: _q, TOPICS: _t, ...base } = D;
grava('js/base.js', `/* Gerado por ferramentas/empacota.cjs a partir de js/data.js. Não edite aqui. */\nwindow.QDATA = ${linha({ ...base, Q: {}, TOPICS: [] })};\n`);
grava('js/catalogo.js', `/* Gerado por ferramentas/empacota.cjs. Não edite aqui. */\nwindow.QDATA.TOPICS = [\n${topicos.map(linha).join(',\n')}\n];\n`);

// Ícones: entram os das quests e os que aparecem entre aspas no código.
fs.readdirSync(path.join(R, 'ferramentas/icones')).filter((f) => f.endsWith('.js')).sort((a, b) => a.length - b.length).forEach((f) => vm.runInContext(le('ferramentas/icones/' + f), w, { filename: f }));
const codigo = fs.readdirSync(path.join(R, 'js')).filter((f) => f.endsWith('.js') && !['data.js', 'base.js', 'catalogo.js', 'icones.js'].includes(f)).map((f) => le('js/' + f)).join('\n');
const icones = Object.fromEntries(Object.entries(w.QICONS).filter(([k]) => topicos.some((t) => t.icon + '-fill' === k) || codigo.includes(`'${k}'`)));
grava('js/icones.js', `/* Gerado por ferramentas/empacota.cjs. Ícones: Phosphor Icons (MIT), https://phosphoricons.com */\nwindow.QICONS = ${linha(icones)};\n`);

let h = le('index.html'); const casca = ['./', 'manifest.webmanifest', 'assets/fonts/bricolage.woff2', 'assets/fonts/figtree.woff2', 'assets/app/icone-192.png'];
h = h.replace(/((?:src|href)=")((?:js|css)\/[\w./-]+)(?:\?v=\w*)?"/g, (m, a, f) => { const x = `${f}?v=${v(fs.readFileSync(path.join(R, f)))}`; casca.push(x); return `${a}${x}"`; });
grava('index.html', h);
grava('sw.js', le('sw.js').replace(/const CASCA = \[[^\]]*\];/, `const CASCA = ${JSON.stringify(casca)};`).replace(/const VERSAO = '\w*';/, `const VERSAO = '${v(h)}';`));
console.log(`${topicos.length} quests, ${topicos.reduce((n, t) => n + (t.n || 0), 0)} perguntas, ${casca.length} arquivos na casca`);
