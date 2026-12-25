-- Quest: link do Desafio do dia. Serve para um grupo inteiro: quem joga por ele vira amigo de quem mandou e aparece no placar do grupo.
create table app.diario_links (codigo text primary key, dono uuid not null references app.perfis(id) on delete cascade, dia date not null, unique (dono, dia));
create table app.lacos (codigo text not null references app.diario_links(codigo) on delete cascade, quem uuid not null references app.perfis(id) on delete cascade, primary key (codigo, quem));
create index on app.lacos (quem);
alter table app.diario_links enable row level security; alter table app.lacos enable row level security;

create function app.limpa_codigo(c text) returns text language sql immutable set search_path = '' as $$ select upper(regexp_replace(coalesce(c, ''), '\s', '', 'g')) $$;
create function app.grupo_diario(c text) returns setof uuid language sql stable security definer set search_path = '' as $$
  select dono from app.diario_links where codigo = app.limpa_codigo(c) union select quem from app.lacos where codigo = app.limpa_codigo(c) $$;

create or replace function app.amigos(u uuid) returns setof uuid language sql stable security definer set search_path = '' as $$
  select z.id from (select para id from app.seguidores where de = u
    union select case when p1 = u then p2 else p1 end from app.partidas where amigos and status = 'fim' and u in (p1, p2)
    union select l.dono from app.lacos a join app.diario_links l using (codigo) where a.quem = u
    union select a.quem from app.diario_links l join app.lacos a using (codigo) where l.dono = u) z
  where z.id is not null and z.id <> u and not app.bloqueado(u, z.id) $$;

create function public.diario_link() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); c text;
begin
  select codigo into c from app.diario_links where dono = u and dia = app.hoje();
  while c is null loop
    select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') into c from generate_series(1, 7);
    insert into app.diario_links values (c, u, app.hoje()) on conflict do nothing;
    select codigo into c from app.diario_links where dono = u and dia = app.hoje();
  end loop;
  return jsonb_build_object('codigo', c);
end $$;

-- Funciona sem sessão. O link vale por 7 dias e sempre abre o desafio de hoje.
create function public.ver_link_diario(codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('de', app.cartao(l.dono) - 'id' - 'code', 'jogou', p.id is not null, 'pontos', p.s1, 'pessoas', (select count(*) from app.grupo_diario(l.codigo)), 'dia', app.hoje())
  from app.diario_links l left join app.partidas p on p.p1 = l.dono and p.modo = 'diario' and p.dia = app.hoje() and p.status = 'fim'
  where l.codigo = app.limpa_codigo(ver_link_diario.codigo) and l.dia > app.hoje() - 7 $$;

create function app.entra_no_grupo(u uuid, c text) returns void language plpgsql security definer set search_path = '' as $$
declare l app.diario_links;
begin
  if c is null then return; end if;
  select * into l from app.diario_links where codigo = app.limpa_codigo(c) and dia > app.hoje() - 7;
  if l.dono is null or l.dono = u or app.bloqueado(u, l.dono) or (select count(*) from app.lacos where codigo = l.codigo) >= 200 then return; end if; -- o desafio abre do mesmo jeito
  insert into app.lacos values (l.codigo, u) on conflict do nothing;
end $$;

drop function public.diario(); drop function public.diario_jogar();
create function public.diario_jogar(codigo text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); d app.diario := app.monta_diario(app.hoje()); m uuid;
begin
  perform app.entra_no_grupo(u, diario_jogar.codigo);
  insert into app.partidas (topic, modo, status, p1, perguntas, ordens, inicio, prazo, dia) values ('diario', 'diario', 'jogando', u, d.perguntas, d.ordens, now(), (d.dia + 1)::timestamp at time zone 'America/Sao_Paulo', d.dia) on conflict do nothing;
  select id into m from app.partidas where p1 = u and modo = 'diario' and dia = d.dia;
  return jsonb_build_object('partida', m);
end $$;

create function public.diario(codigo text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); m app.partidas; h date := app.hoje();
begin
  select * into m from app.partidas where p1 = u and modo = 'diario' and dia = h;
  if m.id is not null then m := app.atualiza(m.id); end if;
  return jsonb_build_object('dia', h, 'partida', m.id, 'status', m.status, 'pontos', m.s1, 'sequencia', app.dias_seguidos(u),
    'acertos', case when m.status = 'fim' then (select jsonb_agg(pontos > 0 order by n) from app.jogadas where partida = m.id) end,
    'amigos', (select coalesce(jsonb_agg(app.cartao(z.p1) || jsonb_build_object('pontos', case when m.status = 'fim' or z.p1 = u then z.s1 end, 'pos', z.k, 'eu', z.p1 = u) order by z.k), '[]') from
      (select p1, s1, rank() over (order by s1 desc) k from app.partidas where modo = 'diario' and dia = h and status = 'fim' and (p1 = u or p1 in (select app.amigos(u)))) z),
    'grupo', (select coalesce(jsonb_agg(app.cartao(g.id) || jsonb_build_object('pontos', case when m.status = 'fim' or g.id = u then p.s1 end, 'jogou', p.id is not null, 'eu', g.id = u) order by p.s1 desc nulls last, g.id), '[]')
      from (select x.id from app.grupo_diario(diario.codigo) x(id) where not app.bloqueado(u, x.id)) g left join app.partidas p on p.p1 = g.id and p.modo = 'diario' and p.dia = h and p.status = 'fim' where u in (select app.grupo_diario(diario.codigo))),
    'jogaram', (select count(*) from app.partidas where modo = 'diario' and dia = h and status = 'fim'),
    'melhorQue', case when m.status = 'fim' then (select round(100.0 * count(*) filter (where s1 < m.s1) / nullif(count(*) - 1, 0)) from app.partidas where modo = 'diario' and dia = h and status = 'fim') end);
end $$;

-- O convidado que cria conta leva os grupos junto.
create or replace function public.juntar_convidado(passe uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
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
  update app.diario_links l set dono = u where dono = c.id and not exists (select 1 from app.diario_links k where k.dono = u and k.dia = l.dia);
  insert into app.lacos select codigo, u from app.lacos l where quem = c.id and not exists (select 1 from app.diario_links k where k.codigo = l.codigo and k.dono = u) on conflict do nothing;
  delete from auth.users where id = c.id;
  return public.eu_perfil();
end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, n.nspname s, p.proname nome from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'app' or (n.nspname = 'public' and p.proname = any(array['diario','diario_jogar','diario_link','ver_link_diario','juntar_convidado']))
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.s = 'public' then execute format('grant execute on function %s to authenticated', f.sig); end if;
    if f.nome = 'ver_link_diario' then execute format('grant execute on function %s to anon', f.sig); end if;
  end loop;
end $$;
