// Link do Desafio do dia no servidor de verdade, com dois convidados que são apagados no fim. Uso: node servidor/testes/diario.js
const fs = require('fs'), path = require('path'), assert = require('assert'), ler = (f) => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8');
function aba() {
  const mem = {}, st = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; }, removeItem: (k) => { delete mem[k]; } }, w = { location: { origin: 'http://x', pathname: '/' }, QFLAGS: {} }, lib = {};
  new Function(ler('js/vendor/supabase.js') + ';this.s = supabase').call(lib);
  w.supabase = { createClient: (u, k, o) => lib.s.createClient(u, k, { ...o, auth: { ...o.auth, storage: st, detectSessionInUrl: false } }) };
  new Function('window', 'location', 'localStorage', 'navigator', ler('js/servidor-config.js') + ler('js/api-servidor.js'))(w, w.location, st, {}); return w.Q.servidor;
}
(async () => {
  const A = aba(), B = aba(), jogar = async (P, c) => { const id = await P.diario.jogar(c); for (let n = 0; n < 7; n++) { await P.partidas.pergunta(id); await P.partidas.responder(id, n, n % 4); } };
  await Promise.all([A.conta.convidado({ nome: 'Teste A' }), B.conta.convidado({ nome: 'Teste B' })]);
  try {
    const { codigo } = await A.diario.link(); assert.strictEqual((await aba().diario.verLink(codigo)).de.nome, 'Teste A');
    await Promise.all([jogar(A), jogar(B, codigo)]);
    const d = await B.diario.ver(codigo); assert.strictEqual(d.grupo.length, 2); assert.strictEqual(d.amigos.length, 2); assert.strictEqual((await A.diario.ver()).amigos.length, 2);
    console.log('diário por link: tudo certo', d.grupo.map((g) => `${g.nome} ${g.pontos}`).join(', '));
  } finally { await A.conta.apagar(); await B.conta.apagar(); }
})().catch((e) => { console.error(e); process.exit(1); });
