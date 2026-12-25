// Cria uma entrada de convidado para quem abre um link do Quest sem ter conta. É pública, como um cadastro, e tem limite por rede.
import postgres from 'npm:postgres@3.4.5';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 1 });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const resposta = (corpo: unknown, status = 200) => Response.json(corpo, { status, headers: CORS });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return resposta({ code: 'metodo' }, 405);
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '';
  const [{ ok }] = await sql`select app.libera_convidado(${ip}) ok`;
  if (!ok) return resposta({ code: 'calma' }, 429);
  const email = `${crypto.randomUUID()}@convidado.invalid`, senha = crypto.randomUUID() + crypto.randomUUID();
  const chave = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/admin/users`, {
    method: 'POST', headers: { apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: senha, email_confirm: true, app_metadata: { convidado: true } })
  });
  if (!r.ok) { console.error('convidado', r.status, await r.text()); return resposta({ code: 'erro' }, 500); }
  return resposta({ email, senha });
});
