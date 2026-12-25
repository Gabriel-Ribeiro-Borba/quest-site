-- Quest: convidado sem conta, sala por link, desafio do dia, liga semanal, avisos de erro em pergunta e avisos no celular.

-- ---------- Banco de perguntas: campos novos e recarga sem perder o histórico ----------
alter table app.perguntas add dificuldade smallint check (dificuldade between 1 and 3), add curiosidade text, add som text, add ativa boolean not null default true, add chave text, add lote text;
update app.perguntas set chave = md5(concat_ws('|', topic, q, coalesce(img, som, ''), opcoes[1]));
delete from app.perguntas a using app.perguntas b where a.chave = b.chave and a.id > b.id;
alter table app.perguntas alter chave set not null, add unique (chave);
create index on app.perguntas (topic) where ativa;

-- Cada linha: [quest, pergunta, [certa, erradas...], img, alt, credito, dificuldade, curiosidade, som]
create function app.carregar(linhas jsonb, lote_ text) returns int language plpgsql set search_path = '' as $$
declare k int;
begin
  insert into app.topicos select distinct e->>0 from jsonb_array_elements(linhas) e on conflict do nothing;
  insert into app.perguntas (topic, q, opcoes, img, alt, credito, dificuldade, curiosidade, som, lote, chave)
  select distinct on (c) e->>0, e->>1, o, e->>3, e->>4, e->>5, (e->>6)::smallint, e->>7, e->>8, lote_, c
  from (select e, o, md5(concat_ws('|', e->>0, e->>1, coalesce(e->>3, e->>8, ''), o[1])) c from jsonb_array_elements(linhas) e, lateral (select array(select jsonb_array_elements_text(e->2)) o) z) y
  on conflict (chave) do update set opcoes = excluded.opcoes, alt = excluded.alt, credito = excluded.credito, dificuldade = excluded.dificuldade, curiosidade = excluded.curiosidade, som = excluded.som, lote = excluded.lote, ativa = true;
  get diagnostics k = row_count; return k;
end $$;
-- Depois do último arquivo: o que não veio no lote sai das partidas novas, mas continua no histórico.
create function app.fechar_carga(lote_ text) returns int language plpgsql set search_path = '' as $$
declare k int;
begin
  if (select count(*) from app.perguntas where lote = lote_) < 1000 then raise exception 'lote % pequeno demais', lote_; end if;
  update app.perguntas set ativa = false where lote is distinct from lote_ and ativa; get diagnostics k = row_count; return k;
end $$;

create or replace function app.nova_partida(top text, modo_ text, a uuid, b uuid, status_ text) returns app.partidas language plpgsql security definer set search_path = '' as $$
declare ids int[]; m app.partidas;
begin
  with s as (select id, char_length(opcoes[1]) > greatest(char_length(opcoes[2]), char_length(opcoes[3]), char_length(opcoes[4])) longa, random() r,
      exists (select 1 from (select perguntas from app.partidas where topic = top and (p1 in (a, b) or p2 in (a, b)) order by criado desc limit 12) h where t.id = any(h.perguntas)) vista
      from app.perguntas t where topic = top and ativa),
    o as (select id, vista, r, longa and row_number() over (partition by longa, vista order by r) > 1 sobra from s),
    e as (select id from o order by vista, sobra, r limit 7)
  -- da mais fácil para a mais difícil, quando a dificuldade é conhecida
  select array_agg(e.id order by coalesce(p.dificuldade, 2), random()) into ids from e join app.perguntas p using (id);
  if coalesce(cardinality(ids), 0) < 7 then perform app.erro('sem_perguntas', 'Essa quest ainda não tem partida online.'); end if;
  insert into app.partidas (topic, modo, status, p1, p2, perguntas, ordens, inicio, prazo)
  values (top, modo_, status_, a, b, ids, app.ordens(), case when status_ = 'jogando' and modo_ <> 'desafio' then now() end,
    case when modo_ = 'desafio' or status_ = 'esperando' then now() + interval '48 hours' else now() + interval '30 minutes' end)
  returning * into m;
  return m;
end $$;
create function app.ordens() returns jsonb language sql volatile set search_path = '' as $$
  select jsonb_agg((select jsonb_agg(x order by random()) from generate_series(1, 4) x where g > 0)) from generate_series(1, 7) g $$;

-- ---------- Convidado: entra só com um apelido ----------
alter table app.perfis alter nascimento drop not null, add convidado boolean not null default false, add visto timestamptz not null default now();
alter table app.perfis add check (convidado or nascimento is not null);
create table app.passes (token uuid primary key default gen_random_uuid(), quem uuid not null unique references app.perfis(id) on delete cascade, criado timestamptz not null default now());
alter table app.passes enable row level security;

create function app.anonimo() returns boolean language sql stable set search_path = '' as $$
  select coalesce((nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'is_anonymous')::boolean, false) $$;
create or replace function app.eu_social() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.eu();
begin
  if (select convidado from app.perfis where id = u) then perform app.erro('conta', 'Crie uma conta grátis para usar o feed, seguir pessoas e mandar desafios.'); end if;
  if not app.adulto_social(u) then perform app.erro('idade', 'O feed e os seguidores são para maiores de 16 anos. As partidas continuam liberadas.'); end if;
  return u;
end $$;
create function app.novo_code() returns text language plpgsql volatile security definer set search_path = '' as $$
declare c text;
begin loop c := (10000000 + floor(random() * 90000000))::int::text; exit when not exists (select 1 from app.perfis where code = c); end loop; return c; end $$;

create or replace function public.eu_perfil() returns jsonb language sql stable security definer set search_path = '' as $$
  select app.pessoa(id, id) || jsonb_build_object('interesses', interesses, 'estado', estado, 'social', app.adulto_social(id), 'convidado', convidado,
    'equipe', exists (select 1 from app.equipe e where e.id = p.id), 'suspenso_ate', case when suspenso_ate > now() then suspenso_ate end)
  from app.perfis p where id = auth.uid() $$;

create function public.criar_convidado(nome text, cor text default '#3E63DD', visual jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then perform app.erro('sem_sessao', 'Não foi possível entrar. Tente de novo.'); end if;
  if not exists (select 1 from app.perfis where id = u) then
    if not app.anonimo() then perform app.erro('sem_perfil', 'Complete seu perfil para continuar.'); end if;
    insert into app.perfis (id, code, nome, cor, visual, convidado) values (u, app.novo_code(), app.texto(nome, 24, 2), case when cor ~ '^#[0-9A-Fa-f]{6}$' then cor else '#3E63DD' end, app.visual(visual), true);
  end if;
  return public.eu_perfil();
end $$;

create or replace function public.criar_perfil(nome text, nascimento date, pais text default 'br', cor text default '#3E63DD', interesses text[] default '{}', visual jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if u is null then perform app.erro('sem_sessao', 'Entre na sua conta para continuar.'); end if;
  if app.anonimo() then perform app.erro('conta', 'Entre com Google ou e-mail para criar a conta.'); end if;
  if exists (select 1 from app.perfis where id = u) then return public.eu_perfil(); end if;
  if nascimento is null or nascimento > hoje or nascimento < hoje - interval '120 years' then perform app.erro('nascimento', 'Confira a data de nascimento.'); end if;
  if nascimento > hoje - interval '13 years' then perform app.erro('idade', 'O Quest é para maiores de 13 anos.'); end if;
  if coalesce(pais, '') !~ '^[a-z]{2}$' then pais := 'br'; end if;
  if coalesce(cor, '') !~ '^#[0-9A-Fa-f]{6}$' then cor := '#3E63DD'; end if;
  insert into app.perfis (id, code, nome, nascimento, pais, cor, interesses, visual)
  values (u, app.novo_code(), app.texto(nome, 24, 2), nascimento, pais, cor, (select coalesce(array_agg(t.id), '{}') from app.topicos t where t.id = any(interesses) and t.id <> 'diario'), app.visual(visual));
  return public.eu_perfil();
end $$;

-- O convidado guarda um passe no navegador; depois de criar a conta, ele traz as partidas e o XP.
create function public.passe_convidado() returns uuid language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); t uuid;
begin
  if not (select convidado from app.perfis where id = u) then return null; end if;
  insert into app.passes (quem) values (u) on conflict (quem) do update set criado = now() returning token into t; return t;
end $$;
create function public.juntar_convidado(passe uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); c app.perfis;
begin
  if (select convidado from app.perfis where id = u) then perform app.erro('conta', 'Crie a conta antes de trazer o progresso.'); end if;
  delete from app.passes where token = passe and criado > now() - interval '60 days' returning quem into c.id;
  if c.id is null then return public.eu_perfil(); end if;
  select * into c from app.perfis where id = c.id and convidado for update;
  if not found then return public.eu_perfil(); end if;
  delete from app.partidas a where a.p1 = c.id and (a.p2 = u or (a.modo = 'diario' and exists (select 1 from app.partidas b where b.p1 = u and b.modo = 'diario' and b.dia = a.dia)));
  delete from app.partidas a where a.p2 = c.id and a.p1 = u;
  update app.partidas set p1 = u where p1 = c.id; update app.partidas set p2 = u where p2 = c.id;
  update app.xp_ganho set quem = u where quem = c.id;
  insert into app.xp as x (quem, topic, xp, jogos, vitorias, melhor) select u, topic, xp, jogos, vitorias, melhor from app.xp where quem = c.id
    on conflict (quem, topic) do update set xp = x.xp + excluded.xp, jogos = x.jogos + excluded.jogos, vitorias = x.vitorias + excluded.vitorias, melhor = greatest(x.melhor, excluded.melhor);
  update app.perfis set xp = xp + c.xp, jogos = jogos + c.jogos, vitorias = vitorias + c.vitorias, derrotas = derrotas + c.derrotas, empates = empates + c.empates, seq = greatest(seq, c.seq), melhor_seq = greatest(melhor_seq, c.melhor_seq),
    perfeitas = perfeitas + c.perfeitas, certas = certas + c.certas, respondidas = respondidas + c.respondidas where id = u;
  delete from auth.users where id = c.id;
  return public.eu_perfil();
end $$;

-- ---------- Partidas: diário, sala por link e revanche ----------
alter table app.partidas drop constraint partidas_modo_check, add check (modo in ('vivo', 'desafio', 'robo', 'diario')),
  add dia date, add visto timestamptz, add amigos boolean not null default false, add revanche_de uuid unique references app.partidas(id) on delete set null;
create unique index on app.partidas (p1, dia) where modo = 'diario';
create index on app.partidas (dia, s1 desc) where modo = 'diario';
drop index if exists app.partidas_codigo_idx;
create unique index partidas_codigo on app.partidas (codigo); -- o código é apagado quando alguém entra ou a sala vence
insert into app.topicos values ('diario') on conflict do nothing;

create or replace function app.rival(m app.partidas, lado int) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when m.modo = 'robo' then jsonb_build_object('id', m.robo, 'tipo', 'simulado')
    when m.modo = 'diario' or m.codigo is not null or m.status = 'esperando' then null
    else app.cartao(case when lado = 1 then m.p2 else m.p1 end) end $$;

create or replace function app.premia(m app.partidas, lado int, vale boolean) returns int language plpgsql security definer set search_path = '' as $$
declare u uuid := case when lado = 1 then m.p1 else m.p2 end; pts int := case when lado = 1 then m.s1 else m.s2 end; solo boolean := m.modo = 'diario'; res text := case when solo then 'solo' else app.resultado(m, lado) end; cer int; ganho int;
begin
  if u is null then return 0; end if;
  select count(*) into cer from app.jogadas j where j.partida = m.id and j.lado = premia.lado and j.pontos > 0;
  ganho := case when m.desistiu = lado or not vale then 0 else pts + case res when 'win' then 50 when 'draw' then 25 when 'solo' then 40 else 0 end + case when cer = 7 then 30 else 0 end + 10 end;
  update app.perfis set xp = xp + ganho, jogos = jogos + (not solo)::int, vitorias = vitorias + (res = 'win')::int, derrotas = derrotas + (res = 'lose')::int, empates = empates + (res = 'draw')::int,
    seq = case when solo then seq when res = 'win' then seq + 1 else 0 end, melhor_seq = greatest(melhor_seq, case when res = 'win' then seq + 1 else 0 end),
    perfeitas = perfeitas + (cer = 7)::int, certas = certas + cer, respondidas = respondidas + 7, visto = now() where id = u;
  if not solo then insert into app.xp as x (quem, topic, xp, jogos, vitorias, melhor) values (u, m.topic, ganho, 1, (res = 'win')::int, pts)
    on conflict (quem, topic) do update set xp = x.xp + excluded.xp, jogos = x.jogos + 1, vitorias = x.vitorias + excluded.vitorias, melhor = greatest(x.melhor, excluded.melhor); end if;
  if ganho > 0 then
    insert into app.xp_ganho (quem, topic, xp) values (u, m.topic, ganho); perform app.entra_na_liga(u);
  end if;
  return ganho;
end $$;

create or replace function app.atualiza(pid uuid) returns app.partidas language plpgsql security definer set search_path = '' as $$
declare m app.partidas; l int; ult timestamptz; comecou boolean; vale boolean := true; agora timestamptz := clock_timestamp(); sozinho boolean;
begin
  select * into m from app.partidas where id = pid for update;
  if m.status = 'esperando' and m.prazo < now() then m.status := 'expirada'; update app.partidas set status = 'expirada', codigo = null where id = pid; end if;
  if m.id is null or m.status <> 'jogando' then return m; end if;
  sozinho := m.modo in ('robo', 'diario');
  update app.jogadas set respondida = servida + interval '10 seconds' where partida = pid and respondida is null and servida < agora - interval '12 seconds';
  for l in 1..2 loop
    if l = 2 and (sozinho or m.p2 is null and m.codigo is not null) then continue; end if;
    select max(greatest(servida, respondida)), count(*) > 0 into ult, comecou from app.jogadas where partida = pid and lado = l;
    if (m.modo = 'vivo' and coalesce(ult, m.inicio) < agora - interval '35 seconds')
       or (m.modo <> 'vivo' and comecou and ult < agora - interval '3 minutes') or (m.modo = 'robo' and m.prazo < agora) then
      insert into app.jogadas (partida, lado, n, respondida) select pid, l, g, agora from generate_series(0, 6) g on conflict do nothing;
      update app.jogadas set respondida = agora where partida = pid and lado = l and respondida is null;
    end if;
  end loop;
  if (select count(*) from app.jogadas where partida = pid and respondida is not null) = (case when m.modo = 'diario' then 7 else 14 end) or (m.desistiu is not null and (m.p2 is not null or sozinho)) then
    select coalesce(sum(pontos) filter (where lado = 1), 0), coalesce(sum(pontos) filter (where lado = 2), 0) into m.s1, m.s2 from app.jogadas where partida = pid;
    if m.modo = 'diario' then m.s2 := null; end if;
    if not sozinho then
      vale := (select count(*) from app.partidas where status = 'fim' and modo in ('vivo', 'desafio') and fim > now() - interval '1 day' and ((p1 = m.p1 and p2 = m.p2) or (p1 = m.p2 and p2 = m.p1))) < 10;
    end if;
    m.xp1 := app.premia(m, 1, vale); m.xp2 := case when sozinho then 0 else app.premia(m, 2, vale) end;
    m.status := 'fim'; m.fim := now();
    update app.partidas set status = 'fim', fim = m.fim, s1 = m.s1, s2 = m.s2, xp1 = m.xp1, xp2 = m.xp2 where id = pid;
    if m.modo = 'desafio' then
      perform app.avisa(m.p1, m.p2, 'resultado', null, pid, m.topic); perform app.avisa(m.p2, m.p1, 'resultado', null, pid, m.topic);
    end if;
  elsif m.desistiu is not null or (m.modo in ('desafio', 'diario') and m.prazo < now()) then
    m.status := 'expirada'; update app.partidas set status = 'expirada', codigo = null where id = pid;
  end if;
  return m;
end $$;

create or replace function public.pergunta(partida uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare x record; j app.jogadas; q app.perguntas; k int; decorrido int := 0;
begin
  select * into x from app.minha(partida);
  if (x.m).status = 'esperando' then perform app.erro('esperando', 'Seu amigo ainda não entrou.'); end if;
  if (x.m).status <> 'jogando' then perform app.erro('fechada', 'Essa partida já terminou.'); end if;
  select * into j from app.jogadas a where a.partida = (x.m).id and a.lado = x.lado and a.respondida is null order by n limit 1;
  if found then k := j.n; decorrido := (extract(epoch from clock_timestamp() - j.servida) * 1000)::int;
  else
    select count(*) into k from app.jogadas a where a.partida = (x.m).id and a.lado = x.lado;
    if k > 6 then return null; end if;
    insert into app.jogadas (partida, lado, n, servida) values ((x.m).id, x.lado, k, clock_timestamp());
  end if;
  select * into q from app.perguntas where id = (x.m).perguntas[k + 1];
  return jsonb_build_object('n', k, 'q', q.q, 'topic', q.topic, 'img', q.img, 'img_alt', q.alt, 'credito', q.credito, 'som', q.som, 'dificuldade', q.dificuldade, 'dobro', k = 6, 'restante', greatest(0, 10000 - decorrido),
    'opcoes', (select jsonb_agg(q.opcoes[v::int] order by i) from jsonb_array_elements_text((x.m).ordens->k) with ordinality o(v, i)));
end $$;

create or replace function public.responder(partida uuid, n int, escolha int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare x record; j app.jogadas; t int; c int; p int := 0; e int := escolha;
begin
  select * into x from app.minha(partida);
  select * into j from app.jogadas a where a.partida = (x.m).id and a.lado = x.lado and a.n = responder.n for update;
  if not found then perform app.erro('ordem', 'Essa pergunta ainda não foi aberta.'); end if;
  c := app.certa(x.m, n);
  if j.respondida is null then
    t := greatest(0, (extract(epoch from clock_timestamp() - j.servida) * 1000)::int - 250);
    if e not between 0 and 3 or t > 11000 then e := null; end if;
    if e = c then p := app.pontos(t, n); end if;
    update app.jogadas a set respondida = clock_timestamp(), escolha = e, ms = least(t, 10000), pontos = p where a.partida = (x.m).id and a.lado = x.lado and a.n = responder.n;
    perform app.atualiza(partida);
  else e := j.escolha; p := j.pontos; t := j.ms; end if;
  return jsonb_build_object('certa', c, 'escolha', e, 'pontos', p, 'ms', least(t, 10000), 'curiosidade', (select q.curiosidade from app.perguntas q where q.id = (x.m).perguntas[responder.n + 1]));
end $$;

create or replace function public.estado(partida uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare x record; m app.partidas; l int; nm int; meus int; dele int; r jsonb; aberta app.jogadas; pronto boolean;
begin
  select * into x from app.minha(partida); m := x.m; l := x.lado;
  if m.codigo is not null and l = 1 then update app.partidas set visto = now() where id = m.id; end if; -- quem criou está com a tela aberta
  select count(*) into nm from app.jogadas a where a.partida = m.id and a.lado = l and respondida is not null;
  select coalesce(sum(a.pontos), 0), coalesce(sum(b.pontos) filter (where b.respondida is not null), 0),
    coalesce(jsonb_agg(jsonb_build_object('n', a.n, 'minha', a.escolha, 'certa', app.certa(m, a.n), 'meus', a.pontos, 'rival_respondeu', b.respondida is not null,
      'dele', case when b.respondida is not null then b.pontos end, 'escolha_rival', case when b.respondida is not null then b.escolha end) order by a.n), '[]')
    into meus, dele, r
  from app.jogadas a left join app.jogadas b on b.partida = a.partida and b.n = a.n and b.lado = 3 - l where a.partida = m.id and a.lado = l and a.respondida is not null;
  select * into aberta from app.jogadas a where a.partida = m.id and a.lado = l and respondida is null order by n limit 1;
  if found then
    select respondida is not null and (m.modo <> 'robo' or (ms is not null and aberta.servida + make_interval(secs => ms / 1000.0) < clock_timestamp())) into pronto from app.jogadas a where a.partida = m.id and a.lado = 3 - l and a.n = aberta.n;
  end if;
  return jsonb_build_object('id', m.id, 'status', m.status, 'modo', m.modo, 'topic', m.topic, 'codigo', m.codigo, 'rival', app.rival(m, l),
    'n_meu', nm, 'meus', meus, 'dele', dele, 'rival_respondeu', coalesce(pronto, false), 'rodadas', r, 'prazo', m.prazo,
    'revanche', (select jsonb_build_object('partida', p.id, 'codigo', p.codigo, 'minha', p.p1 = x.u) from app.partidas p where p.revanche_de = m.id and p.status in ('esperando', 'jogando')),
    'fim', case when m.status = 'fim' then jsonb_build_object('resultado', case when m.modo = 'diario' then 'solo' else app.resultado(m, l) end, 'meus', case when l = 1 then m.s1 else m.s2 end, 'dele', case when l = 1 then m.s2 else m.s1 end, 'xp', case when l = 1 then m.xp1 else m.xp2 end, 'desistencia', m.desistiu is not null) end);
end $$;

create function app.nova_sala(top text, u uuid, rev uuid default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare m app.partidas; c text;
begin
  if top = 'diario' then perform app.erro('nao_achou', 'Quest não encontrada.'); end if;
  perform app.limite_partidas(u);
  update app.partidas set status = 'expirada', codigo = null where codigo is not null and prazo < now();
  if (select count(*) from app.partidas where p1 = u and codigo is not null) >= 20 then perform app.erro('calma', 'Você tem muitos convites abertos. Espere alguém entrar.'); end if;
  m := app.nova_partida(top, 'vivo', u, null, 'esperando');
  loop
    select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') into c from generate_series(1, 6);
    exit when not exists (select 1 from app.partidas where codigo = c);
  end loop;
  update app.partidas set codigo = c, visto = now(), amigos = true, revanche_de = rev where id = m.id;
  return jsonb_build_object('partida', m.id, 'codigo', c, 'topic', top);
end $$;
create or replace function public.criar_sala(topic text) returns jsonb language sql security definer set search_path = '' as $$ select app.nova_sala(topic, app.eu()) $$;

-- O que o link mostra antes de a pessoa entrar. É a única função aberta a quem ainda não tem sessão.
create function public.ver_sala(codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('topic', p.topic, 'de', app.cartao(p.p1) - 'id' - 'code', 'presente', p.status = 'esperando' and p.visto > now() - interval '6 seconds', 'jaJogou', p.modo = 'desafio', 'prazo', p.prazo)
  from app.partidas p where p.codigo = upper(regexp_replace(ver_sala.codigo, '\s', '', 'g')) and p.prazo > now() $$;

-- Quem criou não quer esperar: joga agora e o amigo joga quando abrir o link.
create function public.jogar_ja(partida uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare x record;
begin
  select * into x from app.minha(partida);
  if (x.m).status = 'esperando' and x.lado = 1 then update app.partidas set status = 'jogando', modo = 'desafio' where id = (x.m).id; end if;
  return public.estado(partida);
end $$;

create or replace function public.entrar_na_sala(codigo text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); m app.partidas; vivo boolean;
begin
  select * into m from app.partidas p where p.codigo = upper(regexp_replace(entrar_na_sala.codigo, '\s', '', 'g')) and p.prazo > now() for update;
  if not found or m.p1 is null or app.bloqueado(u, m.p1) then perform app.erro('sala', 'Esse convite não existe mais ou outra pessoa já entrou.'); end if;
  if m.p1 = u then return jsonb_build_object('partida', m.id, 'topic', m.topic, 'modo', m.modo, 'minha', true); end if;
  -- se quem convidou está com a tela aberta, é ao vivo; se não, cada um joga na sua hora
  vivo := m.status = 'esperando' and m.visto > now() - interval '6 seconds';
  update app.partidas p set p2 = u, codigo = null, status = 'jogando', modo = case when vivo then 'vivo' else 'desafio' end, inicio = now() where p.id = m.id;
  if m.status = 'esperando' and not vivo then perform app.avisa(m.p1, u, 'desafio', null, m.id, m.topic); end if;
  return jsonb_build_object('partida', m.id, 'topic', m.topic, 'modo', case when vivo then 'vivo' else 'desafio' end, 'minha', false);
end $$;

create function public.revanche(partida uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); m app.partidas; r app.partidas; rival_ uuid;
begin
  select * into m from app.partidas p where p.id = partida and u in (p.p1, p.p2) and p.status = 'fim' and p.modo in ('vivo', 'desafio') for update;
  rival_ := case when m.p1 = u then m.p2 else m.p1 end;
  if m.id is null or rival_ is null or app.bloqueado(u, rival_) then perform app.erro('nao_pode', 'Não dá para pedir revanche dessa partida.'); end if;
  select * into r from app.partidas p where p.revanche_de = m.id;
  if r.id is null then
    perform app.avisa(rival_, u, 'revanche', null, m.id, m.topic);
    return app.nova_sala(m.topic, u, m.id) || jsonb_build_object('minha', true);
  end if;
  if r.p1 = u or r.codigo is null then return jsonb_build_object('partida', r.id, 'codigo', r.codigo, 'topic', r.topic, 'minha', r.p1 = u); end if;
  return public.entrar_na_sala(r.codigo);
end $$;
alter table app.avisos drop constraint avisos_tipo_check, add check (tipo in ('seguiu', 'curtiu', 'comentou', 'repostou', 'desafio', 'resultado', 'revanche'));

create or replace function public.minhas_partidas() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); i uuid;
begin
  for i in select id from app.partidas where u in (p1, p2) and status in ('jogando', 'esperando') order by id limit 80 loop perform app.atualiza(i); end loop;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', (z.m).id, 'topic', (z.m).topic, 'modo', (z.m).modo, 'status', (z.m).status, 'rival', app.rival(z.m, z.l), 'codigo', (z.m).codigo, 'criado', (z.m).criado, 'prazo', (z.m).prazo,
      'meus', case when z.n = 7 or (z.m).status = 'fim' then z.pts end, 'dele', case when (z.m).status = 'fim' then case when z.l = 1 then (z.m).s2 else (z.m).s1 end end,
      'res', case when (z.m).status = 'fim' then app.resultado(z.m, z.l) end, 'recebido', z.l = 2, 'minha_vez', (z.m).status = 'jogando' and z.n < 7) order by (z.m).criado desc), '[]')
    from (select y.m, y.l, (select count(*) from app.jogadas j where j.partida = (y.m).id and j.lado = y.l and respondida is not null) n, (select coalesce(sum(pontos), 0) from app.jogadas j where j.partida = (y.m).id and j.lado = y.l) pts
      from (select p m, case when p.p1 = u then 1 else 2 end l from app.partidas p where u in (p.p1, p.p2) and p.modo <> 'diario' order by p.criado desc limit 50) y) z);
end $$;

-- ---------- Amigos: quem eu sigo e quem já jogou comigo por link ----------
create function app.amigos(u uuid) returns setof uuid language sql stable security definer set search_path = '' as $$
  select z.id from (select para id from app.seguidores where de = u union select case when p1 = u then p2 else p1 end from app.partidas where amigos and status = 'fim' and u in (p1, p2)) z
  where z.id is not null and not app.bloqueado(u, z.id) $$;

create or replace function public.ranking(topico text default null, periodo text default 'semana', so text default 'todos') returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.eu();
begin
  return (with am as materialized (select a id from app.amigos(u) a),
    tot as (
      select g.quem, sum(g.xp)::int xp from app.xp_ganho g where periodo = 'semana' and g.criado >= app.semana_inicio(app.semana()) and (topico is null or g.topic = topico) group by 1
      union all select x.quem, x.xp from app.xp x where periodo <> 'semana' and topico is not null and x.topic = topico and x.xp > 0
      union all select p.id, p.xp from app.perfis p where periodo <> 'semana' and topico is null and p.xp > 0),
    pos as (select t.quem, t.xp, rank() over (order by t.xp desc) k from tot t join app.perfis p on p.id = t.quem
      where (p.suspenso_ate is null or p.suspenso_ate < now()) and not app.bloqueado(u, t.quem) and (case when so = 'todos' then not p.convidado or t.quem = u else t.quem = u or t.quem in (select id from am) end))
    select coalesce(jsonb_agg(app.cartao(quem) || jsonb_build_object('pos', k, 'xp', xp, 'eu', quem = u) order by k, quem), '[]') from (select * from pos where k <= 100 or quem = u order by k limit 101) z);
end $$;

-- ---------- Desafio do dia: as mesmas sete perguntas para todo mundo, uma tentativa ----------
create table app.diario (dia date primary key, perguntas int[] not null, ordens jsonb not null);
alter table app.diario enable row level security;
create function app.hoje() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
create function app.monta_diario(d date) returns app.diario language plpgsql security definer set search_path = '' as $$
declare r app.diario; ids int[];
begin
  select * into r from app.diario where dia = d; if found then return r; end if;
  perform pg_advisory_xact_lock(hashtextextended('diario', 0));
  select * into r from app.diario where dia = d; if found then return r; end if;
  -- quests de conhecimento geral, uma pergunta por quest, sem repetir as dos últimos 90 dias
  with usadas as (select unnest(perguntas) id from app.diario where dia > d - 90),
    c as (select distinct on (topic) id, dificuldade from app.perguntas p where ativa and topic = any(array['ciencia','historia','brasil','cinema','animais','corpo','espaco','arte','futebol','culinaria','capitais','bandeiras','invencoes','curiosidades','oceanos','instrumentos','literatura','mitologia','europa','africa','asia','folclore','expressoes'])
      and id not in (select id from usadas) and char_length(opcoes[1]) <= greatest(char_length(opcoes[2]), char_length(opcoes[3]), char_length(opcoes[4])) order by topic, random())
  select array_agg(id order by coalesce(dificuldade, 2), random()) into ids from (select * from c order by random() limit 7) z;
  insert into app.diario values (d, ids, app.ordens()) returning * into r; return r;
end $$;

create function public.diario_jogar() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); d app.diario := app.monta_diario(app.hoje()); m uuid;
begin
  insert into app.partidas (topic, modo, status, p1, perguntas, ordens, inicio, prazo, dia) values ('diario', 'diario', 'jogando', u, d.perguntas, d.ordens, now(), (d.dia + 1)::timestamp at time zone 'America/Sao_Paulo', d.dia) on conflict do nothing;
  select id into m from app.partidas where p1 = u and modo = 'diario' and dia = d.dia;
  return jsonb_build_object('partida', m);
end $$;

create function app.dias_seguidos(u uuid) returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from (select dia, dia + (row_number() over (order by dia desc))::int g from app.partidas where p1 = u and modo = 'diario' and status = 'fim') z
  where g = (select max(dia) + 1 from app.partidas where p1 = u and modo = 'diario' and status = 'fim' and dia >= app.hoje() - 1) $$;

create function public.diario() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); m app.partidas; h date := app.hoje();
begin
  select * into m from app.partidas where p1 = u and modo = 'diario' and dia = h;
  if m.id is not null then m := app.atualiza(m.id); end if;
  return jsonb_build_object('dia', h, 'partida', m.id, 'status', m.status, 'pontos', m.s1, 'sequencia', app.dias_seguidos(u),
    'acertos', case when m.status = 'fim' then (select jsonb_agg(pontos > 0 order by n) from app.jogadas where partida = m.id) end,
    'amigos', (select coalesce(jsonb_agg(app.cartao(z.p1) || jsonb_build_object('pontos', case when m.status = 'fim' or z.p1 = u then z.s1 end, 'pos', z.k, 'eu', z.p1 = u) order by z.k), '[]') from
      (select p1, s1, rank() over (order by s1 desc) k from app.partidas where modo = 'diario' and dia = h and status = 'fim' and (p1 = u or p1 in (select app.amigos(u)))) z),
    'jogaram', (select count(*) from app.partidas where modo = 'diario' and dia = h and status = 'fim'),
    'melhorQue', case when m.status = 'fim' then (select round(100.0 * count(*) filter (where s1 < m.s1) / nullif(count(*) - 1, 0)) from app.partidas where modo = 'diario' and dia = h and status = 'fim') end);
end $$;

-- ---------- Liga semanal: grupos de até 30, de segunda a domingo ----------
create table app.liga (
  semana date not null, quem uuid not null references app.perfis(id) on delete cascade,
  divisao smallint not null default 1 check (divisao between 1 and 5), grupo int not null,
  primary key (semana, quem)
);
create index on app.liga (quem, semana desc); create index on app.liga (semana, divisao, grupo);
alter table app.liga enable row level security;
create function app.semana() returns date language sql stable set search_path = '' as $$ select date_trunc('week', now() at time zone 'America/Sao_Paulo')::date $$;
create function app.semana_inicio(s date) returns timestamptz language sql immutable set search_path = '' as $$ select s::timestamp at time zone 'America/Sao_Paulo' $$;
create function app.liga_tabela(s date, d int, g int) returns table (quem uuid, xp int, pos int, total int) language sql stable security definer set search_path = '' as $$
  select z.quem, z.xp, rank() over (order by z.xp desc)::int, count(*) over ()::int from (select l.quem, coalesce((select sum(x.xp) from app.xp_ganho x where x.quem = l.quem and x.criado >= app.semana_inicio(s) and x.criado < app.semana_inicio(s + 7)), 0)::int xp
    from app.liga l where l.semana = s and l.divisao = d and l.grupo = g) z $$;
-- quantos sobem e descem em um grupo de n pessoas
create function app.liga_sobem(n int) returns int language sql immutable set search_path = '' as $$ select case when n < 3 then 0 else least(7, ceil(n / 4.0)::int) end $$;
create function app.liga_descem(n int) returns int language sql immutable set search_path = '' as $$ select case when n < 12 then 0 else least(5, n / 6) end $$;
create function app.liga_final(u uuid, s date) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('semana', l.semana, 'divisao', l.divisao, 'pos', t.pos, 'xp', t.xp, 'nova', case when t.pos <= app.liga_sobem(t.total) then least(5, l.divisao + 1) when t.pos > t.total - app.liga_descem(t.total) then greatest(1, l.divisao - 1) else l.divisao end)
  from app.liga l, lateral app.liga_tabela(l.semana, l.divisao, l.grupo) t where l.quem = u and l.semana = s and t.quem = u $$;
create function app.entra_na_liga(u uuid) returns void language plpgsql security definer set search_path = '' as $$
declare s date := app.semana(); ant date; d int; g int;
begin
  if (select convidado from app.perfis where id = u) or exists (select 1 from app.liga where semana = s and quem = u) then return; end if;
  select max(semana) into ant from app.liga where quem = u;
  d := coalesce((app.liga_final(u, ant)->>'nova')::int, 1);
  perform pg_advisory_xact_lock(hashtextextended('liga' || s || d, 0));
  select grupo into g from app.liga where semana = s and divisao = d group by grupo having count(*) < 30 order by grupo limit 1;
  if g is null then select coalesce(max(grupo), 0) + 1 into g from app.liga where semana = s and divisao = d; end if;
  insert into app.liga values (s, u, d, g) on conflict do nothing;
end $$;
create function public.liga() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.eu(); s date := app.semana(); l app.liga; ant date; n int;
begin
  select * into l from app.liga where semana = s and quem = u;
  select max(semana) into ant from app.liga where quem = u and semana < s;
  select count(*) into n from app.liga where semana = s and divisao = l.divisao and grupo = l.grupo;
  return jsonb_build_object('semana', s, 'termina', app.semana_inicio(s + 7), 'dentro', l.quem is not null, 'precisaConta', (select convidado from app.perfis where id = u),
    'divisao', coalesce(l.divisao, (app.liga_final(u, ant)->>'nova')::int, 1), 'divisoes', jsonb_build_array('Bronze', 'Prata', 'Ouro', 'Diamante', 'Lendária'), 'sobem', app.liga_sobem(n), 'descem', app.liga_descem(n), 'anterior', app.liga_final(u, ant),
    'grupo', (select coalesce(jsonb_agg(case when app.bloqueado(u, t.quem) then jsonb_build_object('id', null, 'nome', 'Jogador', 'visual', '{}'::jsonb) else app.cartao(t.quem) end || jsonb_build_object('pos', t.pos, 'xp', t.xp, 'eu', t.quem = u) order by t.pos, t.quem), '[]') from app.liga_tabela(s, l.divisao, l.grupo) t));
end $$;

create or replace function public.progresso() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('xp', (select coalesce(jsonb_object_agg(topic, x.xp), '{}') from app.xp x where quem = p.id), 'xpTotal', p.xp,
    'topicStats', (select coalesce(jsonb_object_agg(topic, jsonb_build_object('played', x.jogos, 'wins', x.vitorias, 'best', x.melhor)), '{}') from app.xp x where quem = p.id),
    'stats', jsonb_build_object('played', jogos, 'wins', vitorias, 'losses', derrotas, 'draws', empates, 'streak', seq, 'bestStreak', melhor_seq, 'perfect', perfeitas, 'correct', certas, 'answered', respondidas))
  from app.perfis p where id = app.eu() $$;

-- ---------- Avisar de erro em uma pergunta ----------
create table app.erros_pergunta (
  id bigint generated always as identity primary key,
  de uuid references app.perfis(id) on delete set null, pergunta int not null references app.perguntas(id) on delete cascade,
  motivo text not null check (motivo in ('resposta_errada', 'duas_certas', 'desatualizada', 'escrita', 'imagem', 'outro')),
  detalhe text not null default '', copia text not null default '', criado timestamptz not null default now(), resolvido timestamptz, decisao text,
  unique (de, pergunta)
);
create index on app.erros_pergunta (pergunta) where resolvido is null;
alter table app.erros_pergunta enable row level security;
create function public.avisar_erro(topic text, enunciado text, motivo text, detalhe text default '') returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); i int;
begin
  select id into i from app.perguntas p where (avisar_erro.topic is null or avisar_erro.topic = 'diario' or p.topic = avisar_erro.topic) and p.q = enunciado order by ativa desc limit 1;
  if i is null then perform app.erro('nao_achou', 'Não achamos essa pergunta.'); end if;
  if motivo is null or motivo not in ('resposta_errada', 'duas_certas', 'desatualizada', 'escrita', 'imagem', 'outro') then perform app.erro('motivo', 'Escolha um motivo.'); end if;
  if (select count(*) from app.erros_pergunta where de = u and criado > now() - interval '1 day') >= 40 then perform app.erro('calma', 'Você já avisou muitos erros hoje. Obrigado!'); end if;
  insert into app.erros_pergunta (de, pergunta, motivo, detalhe, copia) select u, i, avisar_erro.motivo, left(app.limpa(avisar_erro.detalhe), 500), p.q || ' | ' || array_to_string(p.opcoes, ' | ') from app.perguntas p where p.id = i on conflict do nothing;
end $$;
create index on app.perguntas (md5(q));
create function public.erros_fila() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.so_equipe();
  return (select coalesce(jsonb_agg(z order by z.total desc), '[]') from (select p.id, p.topic, p.q, p.opcoes, p.img, count(*) total, jsonb_agg(jsonb_build_object('motivo', e.motivo, 'detalhe', e.detalhe, 'texto', e.copia)) avisos
    from app.erros_pergunta e join app.perguntas p on p.id = e.pergunta where e.resolvido is null group by p.id limit 200) z);
end $$;
create function public.erros_resolver(pergunta int, acao text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.so_equipe();
  if acao is null or acao not in ('manter', 'tirar') then perform app.erro('acao', 'Ação desconhecida.'); end if;
  if acao = 'tirar' then update app.perguntas set ativa = false where id = pergunta; end if;
  update app.erros_pergunta e set resolvido = now(), decisao = acao where e.pergunta = erros_resolver.pergunta and resolvido is null;
end $$;

-- ---------- Avisos no celular ----------
create table app.push (
  endpoint text primary key, quem uuid not null references app.perfis(id) on delete cascade, chaves jsonb not null,
  lembrete boolean not null default false, criado timestamptz not null default now()
);
create index on app.push (quem);
create table app.push_fila (id bigint generated always as identity primary key, quem uuid not null references app.perfis(id) on delete cascade, corpo jsonb not null, criado timestamptz not null default now());
create index on app.push_fila (quem);
create table app.segredos (nome text primary key, valor text not null);
alter table app.push enable row level security; alter table app.push_fila enable row level security; alter table app.segredos enable row level security;
insert into app.segredos values ('push_senha', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));

create function public.push_chave() returns text language sql stable security definer set search_path = '' as $$ select valor from app.segredos where nome = 'vapid_publica' and app.eu() is not null $$;
create function public.push_ligar(assinatura jsonb, lembrete boolean default false) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); e text := assinatura->>'endpoint';
begin
  -- só os serviços de aviso dos navegadores, para o servidor não ser usado para chamar outros endereços
  if e is null or char_length(e) > 1000 or e !~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/'
    or coalesce(assinatura->'keys'->>'p256dh', '') !~ '^[A-Za-z0-9_=-]{40,200}$' or coalesce(assinatura->'keys'->>'auth', '') !~ '^[A-Za-z0-9_=-]{10,60}$' then perform app.erro('push', 'Este navegador não aceita avisos do Quest.'); end if;
  insert into app.push values (e, u, jsonb_build_object('p256dh', assinatura->'keys'->>'p256dh', 'auth', assinatura->'keys'->>'auth'), push_ligar.lembrete) on conflict (endpoint) do update set quem = u, chaves = excluded.chaves, lembrete = excluded.lembrete;
  delete from app.push p where p.quem = u and p.endpoint not in (select endpoint from app.push q where q.quem = u order by criado desc limit 5);
end $$;
create function public.push_desligar(endereco text) returns void language sql security definer set search_path = '' as $$ delete from app.push where endpoint = endereco and quem = app.eu() $$;

create function app.push_do_aviso() returns trigger language plpgsql security definer set search_path = '' as $$
declare nome text; q text := new.topic;
begin
  if new.tipo not in ('desafio', 'resultado', 'revanche', 'comentou') or not exists (select 1 from app.push where quem = new.para) then return null; end if;
  select p.nome into nome from app.perfis p where p.id = new.de;
  insert into app.push_fila (quem, corpo) values (new.para, jsonb_build_object('tipo', new.tipo, 'de', nome, 'topic', q, 'partida', new.partida, 'post', new.post_id));
  return null;
end $$;
create trigger push_do_aviso after insert on app.avisos for each row execute function app.push_do_aviso();
create function app.lembra_diario() returns void language sql security definer set search_path = '' as $$
  insert into app.push_fila (quem, corpo) select distinct p.quem, jsonb_build_object('tipo', 'diario', 'dias', app.dias_seguidos(p.quem)) from app.push p
  where p.lembrete and not exists (select 1 from app.partidas m where m.p1 = p.quem and m.modo = 'diario' and m.dia = app.hoje()) $$;
create function app.faxina() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id in (select id from app.perfis where convidado and visto < now() - interval '60 days');
  delete from app.fila where visto < now() - interval '1 hour';
  delete from app.push_fila where criado < now() - interval '1 day' $$;

-- ---------- Permissões ----------
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, n.nspname s, p.proname nome from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'app' or (n.nspname = 'public' and p.proname = any(array['criar_convidado','passe_convidado','juntar_convidado','ver_sala','jogar_ja','revanche','diario','diario_jogar','liga','avisar_erro','erros_fila','erros_resolver','push_chave','push_ligar','push_desligar']))
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.s = 'public' then execute format('grant execute on function %s to authenticated', f.sig); end if;
    if f.nome = 'ver_sala' then execute format('grant execute on function %s to anon', f.sig); end if;
  end loop;
end $$;
