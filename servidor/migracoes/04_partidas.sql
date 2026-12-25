-- Quest: partidas, XP e rankings. Pergunta, resposta certa, tempo e pontos são decididos aqui.

create function app.resultado(m app.partidas, lado int) returns text language sql immutable set search_path = '' as $$
  select case when m.desistiu = lado then 'lose' when m.desistiu is not null then 'win'
    when m.s1 = m.s2 then 'draw' when (m.s1 > m.s2) = (lado = 1) then 'win' else 'lose' end $$;
create function app.pontos(ms int, n int) returns int language sql immutable set search_path = '' as $$
  select greatest(1, ceil((10000 - least(ms, 10000)) / 500.0)::int) * case when n = 6 then 2 else 1 end $$;

create function app.nova_partida(top text, modo_ text, a uuid, b uuid, status_ text) returns app.partidas language plpgsql security definer set search_path = '' as $$
declare ids int[]; m app.partidas;
begin
  -- no máximo uma pergunta em que a certa é a mais comprida, como no jogo original; completa com o que houver
  with s as (select id, char_length(opcoes[1]) > greatest(char_length(opcoes[2]), char_length(opcoes[3]), char_length(opcoes[4])) longa, random() r,
      -- perguntas das últimas partidas dos dois ficam para o fim da fila
      exists (select 1 from (select perguntas from app.partidas where topic = top and (p1 in (a, b) or p2 in (a, b)) order by criado desc limit 12) h where t.id = any(h.perguntas)) vista
      from app.perguntas t where topic = top),
    o as (select id, vista, r, longa and row_number() over (partition by longa, vista order by r) > 1 sobra from s)
  select array_agg(id order by random()) into ids from (select id from o order by vista, sobra, r limit 7) z;
  if coalesce(cardinality(ids), 0) < 7 then perform app.erro('sem_perguntas', 'Essa quest ainda não tem partida online.'); end if;
  insert into app.partidas (topic, modo, status, p1, p2, perguntas, ordens, inicio, prazo)
  values (top, modo_, status_, a, b, ids, (select jsonb_agg((select jsonb_agg(x order by random()) from generate_series(1, 4) x where g > 0)) from generate_series(1, 7) g),
    case when status_ = 'jogando' and modo_ <> 'desafio' then now() end, case modo_ when 'desafio' then now() + interval '48 hours' else now() + interval '30 minutes' end)
  returning * into m;
  return m;
end $$;

create function app.certa(m app.partidas, n int) returns int language sql immutable set search_path = '' as $$
  select (i - 1)::int from jsonb_array_elements(m.ordens->n) with ordinality o(v, i) where v = '1'::jsonb $$;

create function app.premia(m app.partidas, lado int, vale boolean) returns int language plpgsql security definer set search_path = '' as $$
declare u uuid := case when lado = 1 then m.p1 else m.p2 end; pts int := case when lado = 1 then m.s1 else m.s2 end; res text := app.resultado(m, lado); cer int; ganho int;
begin
  if u is null then return 0; end if;
  select count(*) into cer from app.jogadas j where j.partida = m.id and j.lado = premia.lado and j.pontos > 0;
  ganho := case when m.desistiu = lado or not vale then 0 else pts + case res when 'win' then 50 when 'draw' then 25 else 0 end + case when cer = 7 then 30 else 0 end + 10 end;
  update app.perfis set xp = xp + ganho, jogos = jogos + 1, vitorias = vitorias + (res = 'win')::int, derrotas = derrotas + (res = 'lose')::int, empates = empates + (res = 'draw')::int,
    seq = case when res = 'win' then seq + 1 else 0 end, melhor_seq = greatest(melhor_seq, case when res = 'win' then seq + 1 else 0 end),
    perfeitas = perfeitas + (cer = 7)::int, certas = certas + cer, respondidas = respondidas + 7 where id = u;
  insert into app.xp as x (quem, topic, xp, jogos, vitorias, melhor) values (u, m.topic, ganho, 1, (res = 'win')::int, pts)
    on conflict (quem, topic) do update set xp = x.xp + excluded.xp, jogos = x.jogos + 1, vitorias = x.vitorias + excluded.vitorias, melhor = greatest(x.melhor, excluded.melhor);
  if ganho > 0 then insert into app.xp_ganho (quem, topic, xp) values (u, m.topic, ganho); end if;
  return ganho;
end $$;

-- Fecha o que o tempo já decidiu (resposta que não veio, rival que sumiu, desafio vencido) e encerra a partida.
create function app.atualiza(pid uuid) returns app.partidas language plpgsql security definer set search_path = '' as $$
declare m app.partidas; l int; u uuid; ult timestamptz; comecou boolean; vale boolean := true; agora timestamptz := clock_timestamp();
begin
  select * into m from app.partidas where id = pid for update;
  if not found or m.status <> 'jogando' then return m; end if;
  update app.jogadas set respondida = servida + interval '10 seconds' where partida = pid and respondida is null and servida < agora - interval '12 seconds';
  for l in 1..2 loop
    if l = 2 and m.modo = 'robo' then continue; end if;
    select max(greatest(servida, respondida)), count(*) > 0 into ult, comecou from app.jogadas where partida = pid and lado = l;
    if (m.modo = 'vivo' and coalesce(ult, m.inicio) < agora - interval '35 seconds')
       or (m.modo <> 'vivo' and comecou and ult < agora - interval '3 minutes') or (m.modo = 'robo' and m.prazo < agora) then
      insert into app.jogadas (partida, lado, n, respondida) select pid, l, g, agora from generate_series(0, 6) g on conflict do nothing;
      update app.jogadas set respondida = agora where partida = pid and lado = l and respondida is null;
    end if;
  end loop;
  if (select count(*) from app.jogadas where partida = pid and respondida is not null) = 14 or m.desistiu is not null then
    select coalesce(sum(pontos) filter (where lado = 1), 0), coalesce(sum(pontos) filter (where lado = 2), 0) into m.s1, m.s2 from app.jogadas where partida = pid;
    -- a mesma dupla só ganha XP nas dez primeiras partidas do dia, para ninguém subir no ranking combinando resultado
    if m.modo <> 'robo' then
      vale := (select count(*) from app.partidas where status = 'fim' and modo <> 'robo' and fim > now() - interval '1 day' and ((p1 = m.p1 and p2 = m.p2) or (p1 = m.p2 and p2 = m.p1))) < 10;
    end if;
    m.xp1 := app.premia(m, 1, vale); m.xp2 := case when m.modo = 'robo' then 0 else app.premia(m, 2, vale) end;
    m.status := 'fim'; m.fim := now();
    update app.partidas set status = 'fim', fim = m.fim, s1 = m.s1, s2 = m.s2, xp1 = m.xp1, xp2 = m.xp2 where id = pid;
    if m.modo = 'desafio' then
      perform app.avisa(m.p1, m.p2, 'resultado', null, pid, m.topic); perform app.avisa(m.p2, m.p1, 'resultado', null, pid, m.topic);
    end if;
  elsif m.modo = 'desafio' and m.prazo < now() then
    m.status := 'expirada'; update app.partidas set status = 'expirada' where id = pid;
  end if;
  return m;
end $$;

-- Partida da pessoa, já atualizada; devolve o lado dela.
create function app.minha(pid uuid, out m app.partidas, out lado int, out u uuid) language plpgsql security definer set search_path = '' as $$
begin
  u := app.eu(); m := app.atualiza(pid);
  lado := case when m.p1 = u then 1 when m.p2 = u then 2 end;
  if lado is null then perform app.erro('nao_achou', 'Partida não encontrada.'); end if;
end $$;

create function app.rival(m app.partidas, lado int) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when m.modo = 'robo' then jsonb_build_object('id', m.robo, 'tipo', 'simulado')
    when m.modo = 'vivo' and m.status = 'esperando' then null
    else app.cartao(case when lado = 1 then m.p2 else m.p1 end) end $$;

create function public.pergunta(partida uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare x record; j app.jogadas; q app.perguntas; k int; decorrido int := 0;
begin
  select * into x from app.minha(partida);
  if (x.m).status <> 'jogando' then perform app.erro('fechada', 'Essa partida já terminou.'); end if;
  select * into j from app.jogadas a where a.partida = (x.m).id and a.lado = x.lado and a.respondida is null order by n limit 1;
  if found then k := j.n; decorrido := (extract(epoch from clock_timestamp() - j.servida) * 1000)::int; -- recarregar a página não zera o relógio
  else
    select count(*) into k from app.jogadas a where a.partida = (x.m).id and a.lado = x.lado;
    if k > 6 then return null; end if;
    insert into app.jogadas (partida, lado, n, servida) values ((x.m).id, x.lado, k, clock_timestamp());
  end if;
  select * into q from app.perguntas where id = (x.m).perguntas[k + 1];
  return jsonb_build_object('n', k, 'q', q.q, 'img', q.img, 'img_alt', q.alt, 'credito', q.credito, 'dobro', k = 6, 'restante', greatest(0, 10000 - decorrido),
    'opcoes', (select jsonb_agg(q.opcoes[v::int] order by i) from jsonb_array_elements_text((x.m).ordens->k) with ordinality o(v, i)));
end $$;

create function public.responder(partida uuid, n int, escolha int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare x record; j app.jogadas; t int; c int; p int := 0; e int := escolha;
begin
  select * into x from app.minha(partida);
  select * into j from app.jogadas a where a.partida = (x.m).id and a.lado = x.lado and a.n = responder.n for update;
  if not found then perform app.erro('ordem', 'Essa pergunta ainda não foi aberta.'); end if;
  c := app.certa(x.m, n);
  if j.respondida is null then
    t := greatest(0, (extract(epoch from clock_timestamp() - j.servida) * 1000)::int - 250); -- desconta a viagem pela internet
    if e not between 0 and 3 or t > 11000 then e := null; end if;
    if e = c then p := app.pontos(t, n); end if;
    update app.jogadas a set respondida = clock_timestamp(), escolha = e, ms = least(t, 10000), pontos = p where a.partida = (x.m).id and a.lado = x.lado and a.n = responder.n;
    perform app.atualiza(partida);
  else e := j.escolha; p := j.pontos; t := j.ms; end if;
  return jsonb_build_object('certa', c, 'escolha', e, 'pontos', p, 'ms', least(t, 10000));
end $$;

create function public.estado(partida uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare x record; m app.partidas; l int; nm int; meus int; dele int; r jsonb; aberta app.jogadas; pronto boolean;
begin
  select * into x from app.minha(partida); m := x.m; l := x.lado;
  select count(*) into nm from app.jogadas a where a.partida = m.id and a.lado = l and respondida is not null;
  -- a jogada do rival só aparece nas rodadas que eu já respondi
  select coalesce(sum(a.pontos), 0), coalesce(sum(b.pontos) filter (where b.respondida is not null), 0),
    coalesce(jsonb_agg(jsonb_build_object('n', a.n, 'minha', a.escolha, 'certa', app.certa(m, a.n), 'meus', a.pontos, 'rival_respondeu', b.respondida is not null,
      'dele', case when b.respondida is not null then b.pontos end, 'escolha_rival', case when b.respondida is not null then b.escolha end) order by a.n), '[]')
    into meus, dele, r
  from app.jogadas a left join app.jogadas b on b.partida = a.partida and b.n = a.n and b.lado = 3 - l where a.partida = m.id and a.lado = l and a.respondida is not null;
  select * into aberta from app.jogadas a where a.partida = m.id and a.lado = l and respondida is null order by n limit 1;
  if found then
    select respondida is not null and (m.modo <> 'robo' or (ms is not null and aberta.servida + make_interval(secs => ms / 1000.0) < clock_timestamp())) into pronto from app.jogadas a where a.partida = m.id and a.lado = 3 - l and a.n = aberta.n;
  end if;
  return jsonb_build_object('id', m.id, 'status', m.status, 'modo', m.modo, 'topic', m.topic, 'codigo', case when m.status = 'esperando' then m.codigo end, 'rival', app.rival(m, l),
    'n_meu', nm, 'meus', meus, 'dele', dele, 'rival_respondeu', coalesce(pronto, false), 'rodadas', r, 'prazo', m.prazo,
    'fim', case when m.status = 'fim' then jsonb_build_object('resultado', app.resultado(m, l), 'meus', case when l = 1 then m.s1 else m.s2 end, 'dele', case when l = 1 then m.s2 else m.s1 end, 'xp', case when l = 1 then m.xp1 else m.xp2 end, 'desistencia', m.desistiu is not null) end);
end $$;

create function public.procurar(topic text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); f app.fila; o uuid; m app.partidas;
begin
  perform pg_advisory_xact_lock(hashtextextended('fila' || topic, 0));
  select * into f from app.fila where quem = u;
  if f.partida is not null then
    delete from app.fila where quem = u;
    select * into m from app.partidas where id = f.partida and status = 'jogando' and inicio > now() - interval '20 seconds' and partidas.topic = procurar.topic;
    if found then return jsonb_build_object('partida', m.id); end if;
  end if;
  select quem into o from app.fila q where q.topic = procurar.topic and q.partida is null and q.quem <> u and q.visto > now() - interval '5 seconds' and not app.bloqueado(u, q.quem) order by q.visto limit 1 for update;
  if found then
    m := app.nova_partida(topic, 'vivo', o, u, 'jogando');
    update app.fila set partida = m.id where quem = o; delete from app.fila where quem = u;
    return jsonb_build_object('partida', m.id);
  end if;
  insert into app.fila (quem, topic, visto) values (u, procurar.topic, now()) on conflict (quem) do update set topic = excluded.topic, visto = now(), partida = null;
  return jsonb_build_object('esperando', true);
end $$;
create function public.parar_busca() returns void language sql security definer set search_path = '' as $$ delete from app.fila where quem = app.eu() and partida is null $$;

create function app.limite_partidas(u uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from app.partidas where p1 = u and criado > now() - interval '1 hour') >= 60 then perform app.erro('calma', 'Muitas partidas em pouco tempo. Descanse um pouco e volte.'); end if;
end $$;

-- Rival simulado: o jogo escolhe quem ele é, o servidor decide como ele responde.
create function public.contra_robo(topic text, robo text, skill real default .65) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); m app.partidas; k int; c int; ok boolean; t int; s real := least(greatest(coalesce(skill, .65), .4), .9);
begin
  if coalesce(robo, '') !~ '^[a-z0-9_-]{1,32}$' then perform app.erro('nao_achou', 'Rival não encontrado.'); end if;
  perform app.limite_partidas(u);
  m := app.nova_partida(topic, 'robo', u, null, 'jogando');
  update app.partidas p set robo = contra_robo.robo where p.id = m.id;
  for k in 0..6 loop
    ok := random() < s; c := app.certa(m, k); t := (1300 + (1 - s) * 4200 + random() * 3200)::int;
    if not ok and random() < .18 then insert into app.jogadas (partida, lado, n, respondida) values (m.id, 2, k, now());
    else insert into app.jogadas (partida, lado, n, respondida, escolha, ms, pontos) values (m.id, 2, k, now(), case when ok then c else (c + 1 + floor(random() * 3)::int) % 4 end, t, case when ok then app.pontos(t, k) else 0 end); end if;
  end loop;
  return jsonb_build_object('partida', m.id);
end $$;

create function public.criar_sala(topic text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); m app.partidas; c text;
begin
  perform app.limite_partidas(u);
  update app.partidas set status = 'expirada' where status = 'esperando' and (p1 = u or prazo < now());
  m := app.nova_partida(topic, 'vivo', u, null, 'esperando');
  loop
    select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') into c from generate_series(1, 6);
    exit when not exists (select 1 from app.partidas where codigo = c and status = 'esperando');
  end loop;
  update app.partidas set codigo = c where id = m.id;
  return jsonb_build_object('partida', m.id, 'codigo', c);
end $$;
create function public.entrar_na_sala(codigo text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); m app.partidas;
begin
  select * into m from app.partidas p where p.codigo = upper(regexp_replace(entrar_na_sala.codigo, '\s', '', 'g')) and p.status = 'esperando' and p.prazo > now() for update;
  if not found or app.bloqueado(u, m.p1) then perform app.erro('sala', 'Essa sala não existe ou já começou.'); end if;
  if m.p1 = u then return jsonb_build_object('partida', m.id, 'topic', m.topic); end if;
  update app.partidas set p2 = u, status = 'jogando', inicio = now() where id = m.id;
  return jsonb_build_object('partida', m.id, 'topic', m.topic);
end $$;

create function public.desafiar(quem uuid, topic text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu_social(); m app.partidas;
begin
  if quem = u or app.bloqueado(u, quem) or not app.adulto_social(quem) then perform app.erro('nao_pode', 'Não é possível desafiar essa pessoa.'); end if;
  perform pg_advisory_xact_lock(hashtextextended('desafio' || u, 0));
  perform app.limite_partidas(u);
  if (select count(*) from app.partidas where p1 = u and p2 = quem and modo = 'desafio' and status = 'jogando' and prazo > now()) >= 3 then perform app.erro('calma', 'Espere essa pessoa jogar os desafios que você já mandou.'); end if;
  m := app.nova_partida(topic, 'desafio', u, quem, 'jogando');
  perform app.avisa(quem, u, 'desafio', null, m.id, topic);
  return jsonb_build_object('partida', m.id);
end $$;
create function public.recusar(partida uuid) returns void language sql security definer set search_path = '' as $$
  update app.partidas p set status = 'recusada' where p.id = partida and p.p2 = app.eu() and p.modo = 'desafio' and p.status = 'jogando' and not exists (select 1 from app.jogadas j where j.partida = p.id and j.lado = 2) $$;

create function public.desistir(partida uuid) returns void language plpgsql security definer set search_path = '' as $$
declare x record;
begin
  select * into x from app.minha(partida);
  if (x.m).status = 'esperando' then update app.partidas set status = 'expirada' where id = (x.m).id;
  elsif (x.m).status = 'jogando' then
    update app.partidas set desistiu = x.lado where id = (x.m).id; perform app.atualiza(partida);
  end if;
end $$;

create function public.minhas_partidas() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); i uuid;
begin
  for i in select id from app.partidas where u in (p1, p2) and status = 'jogando' order by id limit 50 loop perform app.atualiza(i); end loop;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', (z.m).id, 'topic', (z.m).topic, 'modo', (z.m).modo, 'status', (z.m).status, 'rival', app.rival(z.m, z.l), 'criado', (z.m).criado, 'prazo', (z.m).prazo,
      'meus', case when z.n = 7 or (z.m).status = 'fim' then z.pts end, 'dele', case when (z.m).status = 'fim' then case when z.l = 1 then (z.m).s2 else (z.m).s1 end end,
      'res', case when (z.m).status = 'fim' then app.resultado(z.m, z.l) end, 'recebido', z.l = 2, 'minha_vez', (z.m).status = 'jogando' and z.n < 7) order by (z.m).criado desc), '[]')
    from (select y.m, y.l, (select count(*) from app.jogadas j where j.partida = (y.m).id and j.lado = y.l and respondida is not null) n, (select coalesce(sum(pontos), 0) from app.jogadas j where j.partida = (y.m).id and j.lado = y.l) pts
      from (select p m, case when p.p1 = u then 1 else 2 end l from app.partidas p where u in (p.p1, p.p2) and p.status <> 'esperando' order by p.criado desc limit 50) y) z);
end $$;

create function public.progresso() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('xp', (select coalesce(jsonb_object_agg(topic, x.xp), '{}') from app.xp x where quem = p.id),
    'topicStats', (select coalesce(jsonb_object_agg(topic, jsonb_build_object('played', x.jogos, 'wins', x.vitorias, 'best', x.melhor)), '{}') from app.xp x where quem = p.id),
    'stats', jsonb_build_object('played', jogos, 'wins', vitorias, 'losses', derrotas, 'draws', empates, 'streak', seq, 'bestStreak', melhor_seq, 'perfect', perfeitas, 'correct', certas, 'answered', respondidas))
  from app.perfis p where id = app.eu() $$;

create function public.ranking(topico text default null, periodo text default 'semana', so text default 'todos') returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.eu();
begin
  return (with tot as (
      select g.quem, sum(g.xp)::int xp from app.xp_ganho g where periodo = 'semana' and g.criado >= date_trunc('week', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo' and (topico is null or g.topic = topico) group by 1
      union all select x.quem, x.xp from app.xp x where periodo <> 'semana' and topico is not null and x.topic = topico and x.xp > 0
      union all select p.id, p.xp from app.perfis p where periodo <> 'semana' and topico is null and p.xp > 0),
    pos as (select t.quem, t.xp, rank() over (order by t.xp desc) k from tot t join app.perfis p on p.id = t.quem
      where (p.suspenso_ate is null or p.suspenso_ate < now()) and not app.bloqueado(u, t.quem) and (so <> 'seguindo' or t.quem = u or exists (select 1 from app.seguidores s where s.de = u and s.para = t.quem)))
    select coalesce(jsonb_agg(app.cartao(quem) || jsonb_build_object('pos', k, 'xp', xp, 'eu', quem = u) order by k, quem), '[]') from (select * from pos where k <= 100 or quem = u order by k limit 101) z);
end $$;

-- ---------- Permissões: só quem entrou na conta chama, e só as funções desta lista ----------
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, n.nspname s from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'app' or (n.nspname = 'public' and p.proname = any(array['eu_perfil','criar_perfil','salvar_perfil','salvar_estado','apagar_conta','ver_perfil','buscar_pessoas','seguir','lista_pessoas','bloquear','avisos','ler_avisos',
      'feed_listar','feed_ver','feed_publicar','feed_curtir','feed_repostar','feed_votar','feed_responder','feed_apagar','feed_apagar_resposta','denunciar','moderacao_fila','moderar',
      'pergunta','responder','estado','procurar','parar_busca','contra_robo','criar_sala','entrar_na_sala','desafiar','recusar','desistir','minhas_partidas','progresso','ranking']))
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.s = 'public' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
