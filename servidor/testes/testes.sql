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

-- ---------- 05: convidado, link, diário, liga, erros e avisos ----------
insert into auth.users (id) values (pg_temp.id(7)), (pg_temp.id(8)), (pg_temp.id(9));
create or replace function pg_temp.anon(n int) returns void language sql as $$ select set_config('request.jwt.claims', '{"is_anonymous":true}', false), pg_temp.como(n) $$;
create or replace function pg_temp.gente(n int) returns void language sql as $$ select set_config('request.jwt.claims', '{}', false), pg_temp.como(n) $$;
set role authenticated;
select pg_temp.gente(7); select pg_temp.falha('select public.criar_convidado(''Zé'')', 'sem_perfil');
select pg_temp.anon(7); select pg_temp.falha('select public.criar_perfil(''Zé'', ''1990-01-01'')', 'conta');
select pg_temp.ok(public.criar_convidado('Zé')->>'convidado' = 'true', 'convidado só com apelido'); select pg_temp.falha('select public.feed_listar()', 'conta'); select pg_temp.falha('select public.seguir(pg_temp.id(2))', 'conta');
-- link: quem convida joga antes, o amigo entra depois
select pg_temp.gente(3); select set_config('t.m', x->>'partida', false), set_config('t.cod', x->>'codigo', false) from public.criar_sala('africa') x;
select pg_temp.falha('select public.pergunta(current_setting(''t.m'')::uuid)', 'esperando');
reset role; set role anon; select pg_temp.ok(x->>'topic' = 'africa' and x->'de'->>'nome' = 'Caio' and x->'de'->>'id' is null and (x->>'presente')::boolean, 'link mostra quem chamou, sem sessão') from public.ver_sala(current_setting('t.cod')) x; reset role; select pg_temp.gab(); set role authenticated;
select pg_temp.gente(3); select pg_temp.ok(public.jogar_ja(current_setting('t.m')::uuid)->>'modo' = 'desafio', 'jogar já'); select pg_temp.joga(3, true);
select pg_temp.ok(e->>'status' = 'jogando' and e->'rival' = 'null' and e->>'codigo' is not null, 'link continua aberto depois de jogar') from public.estado(current_setting('t.m')::uuid) e;
select pg_temp.anon(7); select pg_temp.ok(public.entrar_na_sala(current_setting('t.cod'))->>'modo' = 'desafio', 'amigo entra depois'); select pg_temp.falha('select public.entrar_na_sala(current_setting(''t.cod''))', 'sala');
select pg_temp.joga(7, false); select pg_temp.ok(public.estado(current_setting('t.m')::uuid)->'fim'->>'resultado' = 'lose', 'convidado termina');
select pg_temp.ok(jsonb_array_length(public.ranking(null, 'semana', 'amigos')) = 2, 'quem jogou por link vira amigo no ranking'); 
select pg_temp.gente(4); select pg_temp.ok(not public.ranking() @> '[{"nome":"Zé"}]', 'convidado fora do ranking geral');
-- revanche
select pg_temp.gente(3); select set_config('t.r', public.revanche(current_setting('t.m')::uuid)->>'partida', false); select pg_temp.anon(7); select pg_temp.ok(x->>'partida' = current_setting('t.r') and x->>'modo' = 'vivo', 'revanche ao vivo') from public.revanche(current_setting('t.m')::uuid) x;
select pg_temp.gente(4); select pg_temp.falha('select public.revanche(current_setting(''t.m'')::uuid)', 'nao_pode');
-- diário
select pg_temp.gente(3); select set_config('t.m', public.diario_jogar()->>'partida', false); select pg_temp.ok(public.diario_jogar()->>'partida' = current_setting('t.m'), 'uma tentativa por dia'); reset role; select pg_temp.gab(); set role authenticated; select pg_temp.joga(3, true);
select pg_temp.ok(d->>'pontos' = '160' and d->>'sequencia' = '1' and jsonb_array_length(d->'acertos') = 7, 'diário: ' || (d->>'pontos')) from public.diario() d;
select pg_temp.anon(7); select set_config('t.m', public.diario_jogar()->>'partida', false); select pg_temp.ok(public.diario()->'amigos'->0->>'pontos' is null, 'pontos dos amigos só depois de jogar'); select pg_temp.joga(7, false);
select pg_temp.ok(jsonb_array_length(d->'amigos') = 2 and d->'amigos'->0->>'nome' = 'Caio' and d->'amigos'->0->>'pontos' = '160', 'diário comparado com amigos') from public.diario() d;
-- liga
select pg_temp.gente(3); select pg_temp.ok((l->>'dentro')::boolean and l->>'divisao' = '1' and l->'grupo' @> '[{"eu":true}]', 'liga') from public.liga() l; select pg_temp.anon(7); select pg_temp.ok((public.liga()->>'precisaConta')::boolean and not (public.liga()->>'dentro')::boolean, 'convidado fora da liga');
reset role;
insert into auth.users (id) select ('10000000-0000-0000-0000-0000000000' || g)::uuid from generate_series(10, 49) g;
insert into app.perfis (id, code, nome, nascimento) select ('10000000-0000-0000-0000-0000000000' || g)::uuid, 'L' || g, 'L' || g, '1990-01-01' from generate_series(10, 49) g;
insert into app.liga select app.semana() - 7, id, 2, 1 from app.perfis where code like 'L%' and code < 'L30'; insert into app.xp_ganho (quem, topic, xp, criado) select id, 'africa', substr(code, 2)::int, app.semana_inicio(app.semana()) - interval '1 day' from app.perfis where code like 'L%' and code < 'L30';
select app.entra_na_liga(id) from app.perfis where code like 'L%';
select pg_temp.ok(count(*) filter (where divisao = 3) = 5 and count(*) filter (where divisao = 1 and code < 'L30') = 3, 'sobem 5 e descem 3 de 20') from app.liga join app.perfis on id = quem where semana = app.semana() and code like 'L%' and code < 'L30';
select pg_temp.ok(max(c) <= 30, 'grupos de até 30') from (select count(*) c from app.liga where semana = app.semana() group by divisao, grupo) z;
-- juntar convidado a uma conta nova
set role authenticated; select pg_temp.anon(7); select set_config('t.passe', public.passe_convidado()::text, false); select pg_temp.gente(8); select public.criar_perfil('José', '1990-01-01');
select pg_temp.ok((public.juntar_convidado(current_setting('t.passe')::uuid)->>'xp')::int > 0, 'XP do convidado vem junto'); select pg_temp.ok(public.diario()->>'status' = 'fim', 'diário vem junto'); select public.juntar_convidado(current_setting('t.passe')::uuid);
-- erro em pergunta
reset role; select set_config('t.q', q, false) from app.perguntas where topic = 'africa' limit 1; set role authenticated;
select public.avisar_erro('africa', current_setting('t.q'), 'duas_certas', 'x'), public.avisar_erro('africa', current_setting('t.q'), 'escrita'); select pg_temp.falha('select public.avisar_erro(''africa'', ''inventada?'', ''escrita'')', 'nao_achou'); select pg_temp.falha('select public.erros_fila()', 'nao_pode');
select pg_temp.gente(4); select pg_temp.ok(public.erros_fila()->0->>'total' = '1', 'fila de erros'); select public.erros_resolver((public.erros_fila()->0->>'id')::int, 'tirar'); select pg_temp.ok(jsonb_array_length(public.erros_fila()) = 0, 'erro resolvido');
-- push
select pg_temp.falha($$select public.push_ligar('{"endpoint":"https://interno.exemplo.com/x","keys":{"p256dh":"a","auth":"b"}}')$$, 'push'); select pg_temp.falha($$select public.push_ligar('{"endpoint":"https://evil.com/fcm.googleapis.com/","keys":{"p256dh":"a","auth":"b"}}')$$, 'push');
select public.push_ligar(jsonb_build_object('endpoint', 'https://fcm.googleapis.com/fcm/send/x', 'keys', jsonb_build_object('p256dh', repeat('a', 87), 'auth', repeat('b', 22))), true);
select pg_temp.gente(3); select public.desafiar(pg_temp.id(4), 'africa'); reset role; select pg_temp.ok((select corpo->>'tipo' = 'desafio' and corpo->>'de' = 'Caio' from app.push_fila where quem = pg_temp.id(4)), 'desafio entra na fila de avisos'); select app.lembra_diario(); select pg_temp.ok((select count(*) = 1 from app.push_fila where corpo->>'tipo' = 'diario'), 'lembrete só para quem pediu');
-- recarga do banco
select app.carregar('[["africa","Pergunta nova?",["a","b","c","d"],null,null,null,3,"Você sabia?",null]]', 'l2'); select app.carregar('[["africa","Pergunta nova?",["a","x","c","d"],null,null,null,1,"Outra",null]]', 'l2'); select pg_temp.ok((select count(*) = 1 and max(dificuldade) = 1 from app.perguntas where q = 'Pergunta nova?'), 'recarga atualiza a mesma pergunta');
select pg_temp.falha('select app.fechar_carga(''l2'')', 'lote');
select app.faxina();
-- 07: convidado criado pela função
select set_config('request.jwt.claims', '{"app_metadata":{"convidado":true}}', false), pg_temp.como(9); set role authenticated; select pg_temp.ok(public.criar_convidado('Nina')->>'convidado' = 'true', 'convidado pela função'); select pg_temp.falha('select app.libera_convidado(''1'')', 'permission denied'); reset role;
select pg_temp.ok((select count(*) filter (where app.libera_convidado('1.1.1.1')) from generate_series(1, 40)) = 30, 'limite por rede'); select pg_temp.ok(app.libera_convidado('2.2.2.2'), 'outra rede continua');
-- 08: aviso de erro na pergunta exata
insert into app.perguntas (topic, q, img, opcoes, chave) values ('africa', 'Que contorno?', 'a.svg', '{A,B,C,D}', 'x1'), ('africa', 'Que contorno?', 'b.svg', '{B,A,C,D}', 'x2');
select pg_temp.gente(3); set role authenticated; select public.avisar_erro('africa', 'Que contorno?', 'imagem', '', 'b.svg'); reset role; select pg_temp.ok((select p.img = 'b.svg' from app.erros_pergunta e join app.perguntas p on p.id = e.pergunta where p.q = 'Que contorno?'), 'aviso vai para a pergunta exata');
-- 09: link do Desafio do dia, com pessoas que nunca jogaram juntas
insert into auth.users (id) select ('20000000-0000-0000-0000-00000000000' || g)::uuid from generate_series(1, 4) g;
insert into app.perfis (id, code, nome, convidado) select ('20000000-0000-0000-0000-00000000000' || g)::uuid, 'G' || g, 'G' || g, true from generate_series(1, 4) g;
create or replace function pg_temp.g(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-00000000000' || n, false) $$;
create or replace function pg_temp.dia(n int, c text, acerta boolean) returns void language plpgsql as $$ declare k int; x int; begin perform pg_temp.g(n); perform set_config('t.m', public.diario_jogar(c)->>'partida', false);
  for k in 0..6 loop perform public.pergunta(current_setting('t.m')::uuid); x := app.certa((select p from app.partidas p where id = current_setting('t.m')::uuid), k); perform public.responder(current_setting('t.m')::uuid, k, case when acerta then x else (x + 1) % 4 end); end loop; end $$;
select pg_temp.g(1); select set_config('t.link', public.diario_link()->>'codigo', false); select pg_temp.ok(public.diario_link()->>'codigo' = current_setting('t.link'), 'um link por dia');
set role anon; select pg_temp.ok(v->'de'->>'nome' = 'G1' and not (v->>'jogou')::boolean and v->'de'->>'id' is null, 'link do diário sem sessão') from public.ver_link_diario(lower(current_setting('t.link'))) v; reset role;
select pg_temp.dia(1, null, true), pg_temp.dia(2, current_setting('t.link'), false), pg_temp.dia(3, current_setting('t.link'), true);
select pg_temp.ok((v->>'pontos')::int = 160 and v->>'pessoas' = '3', 'link mostra os pontos de quem mandou') from public.ver_link_diario(current_setting('t.link')) v;
select pg_temp.g(1); select pg_temp.ok(jsonb_array_length(public.diario()->'amigos') = 3, 'quem mandou vê os dois');
select pg_temp.g(2); select pg_temp.ok(jsonb_array_length(d->'amigos') = 2 and jsonb_array_length(d->'grupo') = 3, 'convidado vê quem mandou como amigo e o grupo inteiro') from public.diario(current_setting('t.link')) d;
select pg_temp.g(4); select pg_temp.ok(jsonb_array_length(public.diario(current_setting('t.link'))->'grupo') = 0, 'quem não jogou pelo link não vê o grupo');
select pg_temp.ok(public.diario_jogar('NADA')->>'partida' is not null, 'link inválido não impede de jogar');
select pg_temp.g(2); select set_config('t.passe', public.passe_convidado()::text, false); insert into auth.users (id) values ('30000000-0000-0000-0000-000000000001'); select set_config('request.jwt.claim.sub', '30000000-0000-0000-0000-000000000001', false); select public.criar_perfil('Gabi', '1990-01-01'), public.juntar_convidado(current_setting('t.passe')::uuid);
select pg_temp.ok(jsonb_array_length(public.diario(current_setting('t.link'))->'grupo') = 3, 'grupo vai junto para a conta');
