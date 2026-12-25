// Duas contas de teste jogando e publicando no servidor de verdade. No fim, apaga as duas.
// Uso: SENHA=... node servidor/testes/internet.js email-a email-b   (contas já criadas e confirmadas)
const fs = require('fs'), path = require('path'), assert = require('assert'), raiz = path.join(__dirname, '../..');
const ler = (f) => fs.readFileSync(path.join(raiz, f), 'utf8');
function aba() {
  const mem = {}, w = { location: { origin: 'http://x', pathname: '/' }, QFLAGS: {}, localStorage: { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; }, removeItem: (k) => { delete mem[k]; } } };
  const lib = {}; new Function('exports', 'module', 'self', 'window', 'localStorage', ler('js/vendor/supabase.js') + ';this.supabase = typeof supabase !== "undefined" ? supabase : module.exports').call(lib, {}, { exports: {} }, globalThis, undefined, undefined);
  w.supabase = { createClient: (u, k, o) => lib.supabase.createClient(u, k, { ...o, auth: { ...o.auth, storage: w.localStorage, detectSessionInUrl: false } }) };
  new Function('window', 'location', 'localStorage', 'navigator', ler('js/servidor-config.js') + ler('js/api-servidor.js'))(w, w.location, w.localStorage, {});
  return w.Q.servidor;
}
(async () => {
  const [A, B] = [aba(), aba()], [ea, eb] = process.argv.slice(2);
  assert.strictEqual(await A.partidas.verSala('ZZZZZZ'), null);
  await assert.rejects(A.conta.entrar(ea, 'errada'), (e) => e.message === 'E-mail ou senha incorretos.');
  assert.strictEqual((await A.conta.entrar(ea, process.env.SENHA)).perfil, null); await B.conta.entrar(eb, process.env.SENHA);
  const convidados = [];
  try {
    await A.conta.criarPerfil({ nome: 'Teste A', nascimento: '1990-01-01' }); await B.conta.criarPerfil({ nome: 'Teste B', nascimento: '1990-01-01' });
    const sala = await A.partidas.criarSala('cinema'); assert.strictEqual((await aba().partidas.verSala(sala.codigo)).de.nome, 'Teste A');
    const ent = await B.partidas.entrarNaSala(sala.codigo); assert.strictEqual(ent.modo, 'vivo');
    const t = []; const joga = async (P, k) => { for (let n = 0; n < 7; n++) { let t0 = Date.now(); const q = await P.partidas.pergunta(sala.partida); t.push(Date.now() - t0); assert.strictEqual(q.n, n); t0 = Date.now(); await P.partidas.responder(sala.partida, n, (n + k) % 4); t.push(Date.now() - t0); await P.partidas.espera(sala.partida, (e) => e.rodadas[n].rival_respondeu); } };
    await Promise.all([joga(A, 0), joga(B, 1)]);
    const e = await A.partidas.estado(sala.partida); assert.strictEqual(e.status, 'fim'); console.log('partida ao vivo:', e.fim, 'tempo médio por chamada:', Math.round(t.reduce((a, b) => a + b) / t.length) + ' ms');
    const [r1, r2] = [await A.partidas.revanche(sala.partida), await B.partidas.revanche(sala.partida)]; assert.strictEqual(r1.partida, r2.partida);
    const d = await A.diario.jogar(); for (let n = 0; n < 7; n++) { const q = await A.partidas.pergunta(d); console.log('  diário', n + 1, q.topic, '|', q.q); await A.partidas.responder(d, n, 0); }
    assert.strictEqual((await A.diario.ver()).status, 'fim'); assert((await A.liga.ver()).dentro);
    const p = await A.feed.publicar({ texto: 'Teste', anexo: { tipo: 'resultado', partida: sala.partida } }); await B.feed.curtir(p.id); assert.strictEqual((await A.avisos.listar()).length >= 1, true);
    assert.strictEqual((await B.pessoas.ranking({ so: 'amigos' })).length, 2);
    if (process.env.PERGUNTA) await B.erros.avisar(JSON.parse(process.env.PERGUNTA)); // confere uma pergunta recém-carregada
    // link: a conta A convida, joga antes, e um convidado sem conta entra
    const C = aba(), l = await A.partidas.criarSala('animais'); await A.partidas.jogarJa(l.partida);
    assert.strictEqual((await C.partidas.verSala(l.codigo)).de.nome, 'Teste A'); convidados.push(C);
    assert.strictEqual((await C.conta.convidado({ nome: 'Visita' })).convidado, true);
    assert.strictEqual((await C.partidas.entrarNaSala(l.codigo)).modo, 'desafio');
    await Promise.all([A, C].map(async (P) => { for (let n = 0; n < 7; n++) { await P.partidas.pergunta(l.partida); await P.partidas.responder(l.partida, n, 1); } }));
    const f = await C.partidas.estado(l.partida); assert.strictEqual(f.status, 'fim'); await assert.rejects(C.feed.listar(), (e) => e.code === 'conta'); console.log('convidado sem conta:', f.fim);
  } finally { for (const P of [A, B, ...convidados]) await P.conta.apagar(); }
  await assert.rejects(A.conta.entrar(ea, process.env.SENHA)); console.log('internet: tudo certo, contas de teste apagadas');
})().catch((e) => { console.error(e); process.exit(1); });
