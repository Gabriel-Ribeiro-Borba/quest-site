// Duas pessoas jogando e publicando pelo js/api-servidor.js, contra o banco local dos testes (variáveis PG* do psql).
const fs = require('fs'), path = require('path'), vm = require('vm'), { execFile } = require('child_process');
const assert = require('assert');
const lit = (v) => v === null || v === undefined ? 'null' : Array.isArray(v) ? `array[${v.map(lit)}]::text[]` : typeof v === 'object' ? `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb` : typeof v === 'number' || typeof v === 'boolean' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
const sql = (q) => new Promise((ok, no) => execFile('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-c', q], (e, o, er) => (e ? no(new Error((er.match(/ERROR:\s+(.*)/) || [0, er])[1])) : ok(o.trim()))));
function pessoa(id) {
  const c = { console, setTimeout, clearTimeout, URL, location: { origin: 'http://x', pathname: '/' }, QSERVIDOR: { url: 'http://x', chave: 'k' }, QFLAGS: new Proxy({}, { get: () => 'data:bandeira' }) };
  c.window = c; c.supabase = { createClient: () => ({
    rpc: async (n, a = {}) => { try { const r = await sql(`set role authenticated; set request.jwt.claim.sub = '${id}'; select to_jsonb(public.${n}(${Object.entries(a).map(([k, v]) => `${k} => ${lit(v)}`)}))`); return { data: r ? JSON.parse(r) : null, error: null }; } catch (e) { return { data: null, error: { message: e.message } }; } },
    auth: { getSession: async () => ({ data: { session: { user: { id, email: 'a@b.c' } } }, error: null }) } }) };
  vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(__dirname, '../../js/api-servidor.js'), 'utf8'), c); return c.Q.servidor;
}
(async () => {
  const ids = ['a', 'b'].map((x) => `${x.repeat(8)}-0000-4000-8000-000000000001`);
  await sql(`delete from auth.users where id in ('${ids.join("','")}'); insert into auth.users (id) values ('${ids[0]}'), ('${ids[1]}')`);
  const [A, B] = ids.map(pessoa);
  assert.strictEqual((await A.conta.sessao()).perfil, null);
  await assert.rejects(A.feed.listar(), (e) => e.code === 'sem_perfil' && e.message === 'Complete seu perfil para continuar.');
  await A.conta.criarPerfil({ nome: "D'Ávila", nascimento: '1999-05-05', interesses: ['africa'], visual: { cor: 'azul', chapeu: 'mago' } });
  await B.conta.criarPerfil({ nome: 'Beto', nascimento: '1999-05-05' });
  const [m1, m2] = await Promise.all([A.partidas.procurar('bandeiras'), B.partidas.procurar('bandeiras')]);
  assert(m1 && m1 === m2, 'mesma partida');
  const joga = async (P, erra) => { for (let n = 0; n < 7; n++) { const q = await P.partidas.pergunta(m1); assert.strictEqual(q.n, n); assert.strictEqual(q.img, 'data:bandeira'); assert.strictEqual(q.opcoes.length, 4); await P.partidas.responder(m1, n, erra ? null : n % 4); await P.partidas.espera(m1, (e) => e.rodadas[n].rival_respondeu); } };
  await Promise.all([joga(A), joga(B, true)]);
  const [ea, eb] = await Promise.all([A, B].map((P) => P.partidas.estado(m1)));
  assert.strictEqual(ea.status, 'fim'); assert.strictEqual(ea.fim.meus, eb.fim.dele); assert.strictEqual(ea.rival.nome, 'Beto');
  assert.strictEqual((await A.conta.progresso()).stats.played, 1);
  const p = await A.feed.publicar({ texto: 'Olha isso', anexo: { tipo: 'resultado', partida: m1 } });
  assert.strictEqual(p.anexo.meus, ea.fim.meus); assert.strictEqual(p.autor.visual.chapeu, 'mago');
  assert((await B.feed.curtir(p.id)).curti); assert(!(await B.feed.curtir(p.id, false)).curti);
  assert.strictEqual((await B.feed.responder(p.id, 'revanche!')).respostas[0].autor.nome, 'Beto');
  await B.pessoas.seguir(ids[0]); assert.strictEqual((await B.feed.listar({ aba: 'seguindo' })).posts.length, 1);
  assert.strictEqual((await A.avisos.listar()).length, 3);
  assert.strictEqual(await A.partidas.procurar('capitais', { limite: 0 }), null);
  await A.pessoas.bloquear(ids[1]); assert.strictEqual((await A.pessoas.bloqueados())[0].nome, 'Beto'); assert.strictEqual((await B.feed.listar()).posts.length, 0);
  await A.conta.salvarEstado({ moedas: 3 }); assert.strictEqual((await A.conta.sessao()).perfil.estado.moedas, 3);
  console.log('cliente: tudo certo');
})().catch((e) => { console.error(e); process.exit(1); });
