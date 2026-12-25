// Gera servidor/banco/*.json a partir de js/base.js e dados/ (rode antes node ferramentas/empacota.cjs), para carregar no servidor (veja LEIA-ME.md).
// Uso: node servidor/gerar-banco.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const raiz = path.join(__dirname, '..');
const c = { console }; c.window = c; vm.createContext(c);
const roda = (f) => vm.runInContext(fs.readFileSync(path.join(raiz, f), 'utf8'), c, { filename: f });
roda('js/base.js'); c.QP = (id, l) => { c.QDATA.Q[id] = l; };
for (const f of fs.readdirSync(path.join(raiz, 'dados')).filter((x) => x.endsWith('.js')).sort()) roda('dados/' + f);
const D = c.QDATA;

let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const mistura = (a) => a.map((x) => [r(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const linhas = []; // [topic, q, [certa, e1, e2, e3], img, alt, credito, dificuldade, curiosidade, som]
let puladas = 0;
for (const [t, qs] of Object.entries(D.Q)) for (const q of qs) {
  const ops = q.slice(1, 5).map(String);
  if (ops.length < 4 || ops.some((o) => !o) || new Set(ops).size < 4) { puladas++; continue; }
  const f = q[5] || {}; linhas.push([t, q[0], ops, f.img || null, f.alt || null, f.credito || null, f.d || null, f.c || null, f.som || null]);
}
// Quests que o jogo gera na hora: aqui viram perguntas prontas.
const paises = Object.entries(D.COUNTRIES);
const outros = (code, pool) => { const cont = D.COUNTRIES[code][2]; return mistura(pool.filter(([c, v]) => c !== code && v[2] === cont)).concat(mistura(pool.filter(([c, v]) => c !== code && v[2] !== cont))).slice(0, 3); };
const comCapital = paises.filter(([, v]) => v[1]);
for (const [code, [nome, cap]] of comCapital) {
  linhas.push(['capitais', `Qual é a capital de ${nome}?`, [cap, ...outros(code, comCapital).map(([, v]) => v[1])], null, null, null]);
  linhas.push(['capitais', `${cap} é a capital de qual país?`, [nome, ...outros(code, comCapital).map(([, v]) => v[0])], null, null, null]);
}
const GEMEAS = [['td', 'ro'], ['id', 'mc'], ['nl', 'lu']]; // iguais à js/core.js
const comBandeira = paises.filter(([k]) => fs.existsSync(path.join(raiz, 'assets/flags', k + '.svg')));
for (const [code, [nome]] of comBandeira) {
  const g = GEMEAS.find((x) => x.includes(code)) || [];
  linhas.push(['bandeiras', 'De onde é esta bandeira?', [nome, ...outros(code, comBandeira.filter(([k]) => !g.includes(k))).map(([, v]) => v[0])], 'flag:' + code, 'Bandeira a identificar', null]);
}
const contas = new Set();
while (contas.size < 600) {
  const k = Math.floor(r() * 5), n = (a, b) => a + Math.floor(r() * b); let q, x, d = 10;
  if (k === 0) { const a = n(12, 80), b = n(12, 80); q = `${a} + ${b}`; x = a + b; }
  else if (k === 1) { const a = n(50, 80), b = n(11, 38); q = `${a} − ${b}`; x = a - b; }
  else if (k === 2) { const a = n(3, 10), b = n(4, 12); q = `${a} × ${b}`; x = a * b; d = Math.max(a, b); }
  else if (k === 3) { const p = [10, 20, 25, 50, 75][n(0, 5)], b = [40, 60, 80, 120, 200, 240, 360][n(0, 7)]; q = `${p}% de ${b}`; x = b * p / 100; d = 15; }
  else { const a = n(4, 12); q = `${a}²`; x = a * a; d = 2 * a; }
  if (contas.has(q)) { if (k === 4) continue; continue; }
  contas.add(q); const ops = new Set([x]);
  while (ops.size < 4) { const v = x + Math.ceil(r() * d) * (r() < .5 ? -1 : 1); if (v > 0) ops.add(v); }
  linhas.push(['matematica', `Quanto é ${q}?`, [...ops].map(String), null, null, null]);
}
const dir = path.join(__dirname, 'banco'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
const POR = 4000; let n = 0;
for (let i = 0; i < linhas.length; i += POR) fs.writeFileSync(path.join(dir, `${++n}.json`), JSON.stringify(linhas.slice(i, i + POR)));
console.log(`${linhas.length} perguntas, ${new Set(linhas.map((l) => l[0])).size} quests, ${n} arquivos, ${puladas} puladas por falta de quatro alternativas diferentes`);
