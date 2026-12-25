-- Testes do servidor. Rodam em um banco local vazio com as migrações e o banco de perguntas (LEIA-ME.md).
\set ON_ERROR_STOP 1
set client_min_messages = warning;
create or replace function pg_temp.como(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', case when n = 0 then '' else ('00000000-0000-0000-0000-00000000000' || n) end, false) $$;
create or replace function pg_temp.id(n int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-00000000000' || n)::uuid $$;
create or replace function pg_temp.ok(c boolean, nome text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FALHOU: %', nome; end if; raise warning 'ok  %', nome; end $$;
create or replace function pg_temp.falha(cmd text, cod text) returns void language plpgsql as $$ declare e text; begin begin execute cmd; exception when others then e := sqlerrm; end; perform pg_temp.ok(coalesce(e, 'passou') like cod || '%', cmd || ' -> ' || coalesce(e, 'passou')); end $$;
insert into auth.users (id) select pg_temp.id(g) from generate_series(1, 6) g;
set role authenticated;

select pg_temp.como(0); select pg_temp.falha('select public.progresso()', 'sem_sessao');
select pg_temp.como(1); select pg_temp.falha('select public.progresso()', 'sem_perfil');
select pg_temp.falha('select public.criar_perfil(''Kid'', (now() - interval ''12 years'')::date)', 'idade');
select pg_temp.falha('select public.criar_perfil(''fulano@x.com'', ''2000-01-01'')', 'contato');
select public.criar_perfil('Ana', '2000-01-01', 'br', '#112233', array['africa', 'naoexiste'], '{"cor":"azul"}');
select pg_temp.ok(public.eu_perfil()->'interesses' = '["africa"]', 'interesse inexistente cai fora');
select pg_temp.falha('select public.criar_perfil(''X"><img>'', ''2000-01-01'', ''br'', ''#112233'', ''{}'', ''{"cor":"\"><script>"}'')', 'passou'); -- já tem perfil: devolve o atual
select pg_temp.falha($$select public.salvar_perfil('{"visual":{"cor":"\"><script>"}}')$$, 'visual');
select pg_temp.como(2); select public.criar_perfil('Bia', '2000-01-01'); select pg_temp.como(3); select public.criar_perfil('Caio', '2000-01-01');
select pg_temp.como(4); select public.criar_perfil('Davi', '2000-01-01');
select pg_temp.como(5); select public.criar_perfil('Teen', (now() - interval '14 years')::date);

-- acesso direto
select pg_temp.falha('select * from app.perfis', 'permission denied'); select pg_temp.falha('select app.premia(null, 1, true)', 'permission denied');
reset role; set role anon; select pg_temp.falha('select public.ranking()', 'permission denied'); reset role; set role authenticated;

-- feed
select pg_temp.falha('select public.feed_listar()', 'idade');
select pg_temp.como(1);
select pg_temp.falha('select public.feed_publicar(''veja www.golpe.com'')', 'link'); select pg_temp.falha('select public.feed_publicar(''me liga 11 98888-7777'')', 'contato');
select pg_temp.ok((public.feed_publicar('A guerra foi de 1939-1945, legal.me diz'))->>'texto' is not null, 'data e frase comum passam');
select public.feed_publicar('', '{"tipo":"pergunta","q":"Capital da França?","opcoes":["Lyon","Paris"],"certa":1}', 'africa') as p1 \gset
select public.feed_publicar('Qual?', '{"tipo":"enquete","opcoes":[{"texto":"A"},{"texto":"B"}]}') as p2 \gset
select pg_temp.falha('select public.feed_publicar(''venci'', ''{"tipo":"resultado","partida":"x"}'')', 'anexo');
select pg_temp.como(2);
select set_config('t.p1', (:'p1'::jsonb)->>'id', false), set_config('t.p2', (:'p2'::jsonb)->>'id', false);
select pg_temp.ok(public.feed_ver(current_setting('t.p1')::bigint)->'anexo'->>'certa' is null, 'certa escondida antes do voto');
select pg_temp.ok(public.feed_votar(current_setting('t.p1')::bigint, 0)->'anexo'->>'certa' = '1', 'certa aparece depois');
select pg_temp.ok(public.feed_votar(current_setting('t.p1')::bigint, 1)->'anexo'->>'minha' = '0', 'primeiro voto vale');
select pg_temp.ok((public.feed_curtir(current_setting('t.p2')::bigint))->>'curtidas' = '1', 'curtir'); select public.feed_curtir(current_setting('t.p2')::bigint);
select pg_temp.ok((public.feed_responder(current_setting('t.p2')::bigint, 'boa'))->>'totalRespostas' = '1', 'responder');
select public.feed_apagar(current_setting('t.p2')::bigint); select pg_temp.ok(public.feed_ver(current_setting('t.p2')::bigint) is not null, 'não apaga post dos outros');
select public.seguir(pg_temp.id(1)); select pg_temp.ok(jsonb_array_length(public.feed_listar('seguindo')->'posts') = 3, 'aba seguindo');
select pg_temp.falha('select public.seguir(pg_temp.id(5))', 'nao_pode');
select pg_temp.como(1); select pg_temp.ok(jsonb_array_length(public.avisos()) = 3, 'avisos sem repetição');
-- bloqueio
select public.bloquear(pg_temp.id(2)); select pg_temp.ok(public.feed_ver(current_setting('t.p2')::bigint)->>'totalRespostas' = '0', 'bloqueio esconde respostas');
select pg_temp.como(2); select pg_temp.ok(jsonb_array_length(public.feed_listar()->'posts') = 0, 'bloqueio esconde feed'); select pg_temp.falha('select public.ver_perfil(pg_temp.id(1))', 'nao_achou');
select pg_temp.como(1); select public.bloquear(pg_temp.id(2), false);
-- denúncias
select pg_temp.falha('select public.moderacao_fila()', 'nao_pode');
select pg_temp.como(g), public.denunciar('post', current_setting('t.p2'), 'spam') from generate_series(2, 4) g;
select pg_temp.como(3); select pg_temp.falha('select public.feed_ver(current_setting(''t.p2'')::bigint)', 'nao_achou');
reset role; insert into app.equipe values (pg_temp.id(4)); set role authenticated;
select pg_temp.como(4); select pg_temp.ok(public.moderacao_fila()->0->>'total' = '3', 'fila de moderação'); select public.moderar('post', current_setting('t.p2'), 'manter');
select pg_temp.como(3); select pg_temp.ok(public.feed_ver(current_setting('t.p2')::bigint) is not null, 'moderação devolve o post');

-- partida ao vivo
select pg_temp.como(1); select pg_temp.ok(public.procurar('africa')->>'esperando' = 'true', 'espera na fila');
select pg_temp.como(2); select set_config('t.m', public.procurar('africa')->>'partida', false);
select pg_temp.como(1); select pg_temp.ok(public.procurar('africa')->>'partida' = current_setting('t.m'), 'os dois na mesma partida');
select pg_temp.como(3); select pg_temp.falha('select public.estado(current_setting(''t.m'')::uuid)', 'nao_achou');
create or replace function pg_temp.joga(quem int, acerta boolean, de int default 0, ate int default 6) returns void language plpgsql as $$
declare m uuid := current_setting('t.m')::uuid; q jsonb; r jsonb; c int; k int; begin
  for k in de..ate loop perform pg_temp.como(quem); q := public.pergunta(m); if (q->>'n')::int <> k or q ? 'certa' then raise 'pergunta errada %', q; end if;
    c := current_setting('t.c' || k)::int; r := public.responder(m, k, case when acerta then c else (c + 1) % 4 end);
    if (r->>'certa')::int <> c or (acerta and (r->>'pontos')::int <> case k when 6 then 40 else 20 end) then raise 'resposta errada %', r; end if; end loop; end $$;
create or replace function pg_temp.gab() returns void language sql security definer as $$ select 1 $$;
reset role;
create or replace function pg_temp.gab() returns void language plpgsql as $$ declare k int; begin for k in 0..6 loop perform set_config('t.c' || k, (select app.certa(p, k) from app.partidas p where id = current_setting('t.m')::uuid)::text, false); end loop; end $$;
select pg_temp.gab(); set role authenticated;
select pg_temp.como(1); select pg_temp.falha('select public.responder(current_setting(''t.m'')::uuid, 3, 1)', 'ordem');
select pg_temp.joga(1, true, 0, 0); select pg_temp.ok(public.estado(current_setting('t.m')::uuid)->'rodadas'->0->>'dele' is null, 'jogada do rival escondida');
select pg_temp.joga(2, false); select pg_temp.joga(1, true, 1, 6);
select pg_temp.ok(e->'fim'->>'resultado' = 'win' and e->'fim'->>'meus' = '160' and e->'fim'->>'xp' = '250', 'vitória 160 e 250 XP: ' || (e->>'fim')) from public.estado(current_setting('t.m')::uuid) e;
select pg_temp.ok(public.progresso()->'xp'->>'africa' = '250', 'XP no progresso'); select pg_temp.ok(public.ranking()->0->>'nome' = 'Ana', 'ranking da semana'); select pg_temp.ok(public.ranking('africa', 'sempre')->0->>'xp' = '250', 'ranking da quest');
select pg_temp.ok(public.feed_publicar('', jsonb_build_object('tipo', 'resultado', 'partida', current_setting('t.m')))->'anexo'->>'res' = 'win', 'post de resultado vem do servidor');
select pg_temp.falha('select public.pergunta(current_setting(''t.m'')::uuid)', 'fechada');

-- desafio, resposta atrasada e desistência
select set_config('t.m', public.desafiar(pg_temp.id(2), 'capitais')->>'partida', false); reset role; select pg_temp.gab(); set role authenticated;
select pg_temp.joga(1, true); select pg_temp.como(2); select pg_temp.ok(public.minhas_partidas()->0->>'minha_vez' = 'true' and public.minhas_partidas()->0->>'dele' is null, 'desafio recebido, sem ver os pontos');
select public.pergunta(current_setting('t.m')::uuid); reset role; update app.jogadas set servida = servida - interval '15 seconds' where partida = current_setting('t.m')::uuid and lado = 2; set role authenticated;
select pg_temp.ok(public.responder(current_setting('t.m')::uuid, 0, current_setting('t.c0')::int)->>'pontos' = '0', 'resposta atrasada não pontua');
select public.desistir(current_setting('t.m')::uuid); select pg_temp.ok(public.estado(current_setting('t.m')::uuid)->'fim'->>'xp' = '0', 'quem desiste não ganha XP');
-- rival que some
select pg_temp.como(1); select set_config('t.m', x->>'partida', false), set_config('t.cod', x->>'codigo', false) from public.criar_sala('matematica') x; select pg_temp.ok(public.estado(current_setting('t.m')::uuid)->>'status' = 'esperando', 'sala esperando');
select pg_temp.como(2); select public.entrar_na_sala(lower(current_setting('t.cod'))); reset role; select pg_temp.gab(); set role authenticated; select pg_temp.joga(1, true);
reset role; update app.partidas set inicio = inicio - interval '60 seconds' where id = current_setting('t.m')::uuid; set role authenticated;
select pg_temp.como(1); select pg_temp.ok(public.estado(current_setting('t.m')::uuid)->'fim'->>'resultado' = 'win', 'rival sumiu, partida fecha');
-- robô
select set_config('t.m', public.contra_robo('bandeiras', 'marina', .8)->>'partida', false); reset role; select pg_temp.gab(); set role authenticated;
select pg_temp.ok(public.pergunta(current_setting('t.m')::uuid)->>'img' like 'flag:%', 'bandeira'); select pg_temp.ok(public.estado(current_setting('t.m')::uuid)->>'rival_respondeu' = 'false', 'robô ainda pensando'); select pg_temp.joga(1, true); select pg_temp.ok(public.estado(current_setting('t.m')::uuid)->>'status' = 'fim', 'robô termina');
-- apagar conta
select public.apagar_conta(); select pg_temp.como(2); select pg_temp.ok(jsonb_array_length(public.minhas_partidas()) = 3, 'partidas do rival continuam'); select pg_temp.ok(jsonb_array_length(public.feed_listar()->'posts') = 0, 'posts da conta apagada somem');
reset role; select pg_temp.ok(not exists (select 1 from app.perfis where nome = 'Ana'), 'perfil apagado');
