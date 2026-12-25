// Envia os avisos no celular que estão em app.push_fila. O agendamento do banco chama a cada minuto, com a senha de app.segredos.
import webpush from 'npm:web-push@3.6.7';
import postgres from 'npm:postgres@3.4.5';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 1 });

const TEXTOS: Record<string, (c: any) => [string, string, string]> = {
  desafio: (c) => ['Sua vez de jogar', `${c.de} chamou você para um duelo. Vale por 48 horas.`, '#/notificacoes'],
  revanche: (c) => ['Pediram revanche', `${c.de} quer jogar de novo com você.`, '#/notificacoes'],
  resultado: (c) => ['Saiu o resultado', `${c.de} terminou o duelo. Veja quem venceu.`, '#/notificacoes'],
  comentou: (c) => ['Resposta no seu post', `${c.de} respondeu você no feed.`, '#/notificacoes'],
  diario: (c) => ['Desafio do dia', c.dias > 1 ? `Sete perguntas novas. Você está há ${c.dias} dias seguidos.` : 'Sete perguntas novas, iguais para todo mundo.', '#/inicio']
};

async function segredo(nome: string): Promise<string | undefined> {
  return (await sql`select valor from app.segredos where nome = ${nome}`)[0]?.valor;
}

Deno.serve(async (req) => {
  const senha = await segredo('push_senha');
  if (!senha || req.headers.get('x-senha') !== senha) return new Response('não', { status: 401 });
  if (!(await segredo('vapid_privada'))) {
    const k = webpush.generateVAPIDKeys();
    // as duas entram juntas ou nenhuma, mesmo com duas chamadas ao mesmo tempo
    await sql`insert into app.segredos values ('vapid_privada', ${k.privateKey}), ('vapid_publica', ${k.publicKey}) on conflict do nothing`;
  }
  webpush.setVapidDetails('https://gabriel-ribeiro-borba.github.io/quest-site/', (await segredo('vapid_publica'))!, (await segredo('vapid_privada'))!);

  const fila = await sql`delete from app.push_fila where id in (select id from app.push_fila order by id limit 200 for update skip locked) returning quem, corpo`;
  let ok = 0, falhas = 0;
  for (const f of fila) {
    const t = TEXTOS[f.corpo.tipo]; if (!t) continue;
    const [titulo, texto, url] = t(f.corpo);
    for (const p of await sql`select endpoint, chaves from app.push where quem = ${f.quem}`) {
      try { await webpush.sendNotification({ endpoint: p.endpoint, keys: p.chaves }, JSON.stringify({ titulo, texto, url, tipo: f.corpo.tipo }), { TTL: 43200, timeout: 8000 }); ok++; }
      catch (e: any) { falhas++; if (e.statusCode === 404 || e.statusCode === 410) await sql`delete from app.push where endpoint = ${p.endpoint}`; else console.error('push', e.statusCode ?? e.message); }
    }
  }
  return Response.json({ fila: fila.length, ok, falhas });
});
