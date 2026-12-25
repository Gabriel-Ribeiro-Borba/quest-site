-- Quest: feed, denúncias e moderação.

create function app.post_visivel(pid bigint, u uuid) returns app.posts language plpgsql stable security definer set search_path = '' as $$
declare p app.posts;
begin
  select * into p from app.posts where id = pid;
  if not found or (p.oculto and p.autor <> u) or app.bloqueado(u, p.autor) then perform app.erro('nao_achou', 'Essa publicação não está mais disponível.'); end if;
  return p;
end $$;

create function app.resposta_json(r app.respostas, u uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'ts', floor(extract(epoch from r.criado) * 1000), 'autor', app.cartao(r.autor), 'texto', r.texto, 'meu', r.autor = u, 'oculto', r.oculto) $$;

create function app.post_json(p app.posts, u uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a jsonb := p.anexo; meu int; tipo text := p.anexo->>'tipo';
begin
  select opcao into meu from app.votos where post = p.id and quem = u;
  if tipo = 'enquete' then
    a := jsonb_build_object('tipo', tipo, 'meuVoto', meu, 'opcoes', (select jsonb_agg(jsonb_build_object('texto', o.v, 'votos', (select count(*) from app.votos where post = p.id and opcao = o.i - 1)) order by o.i) from jsonb_array_elements_text(p.anexo->'opcoes') with ordinality o(v, i)));
  elsif tipo = 'pergunta' then
    -- quem ainda não respondeu não recebe a certa; o autor já a conhece
    a := p.anexo || jsonb_build_object('minha', meu, 'certa', case when meu is not null or p.autor = u then p.certa end,
      'acertos', (select count(*) from app.votos where post = p.id and opcao = p.certa), 'total', (select count(*) from app.votos where post = p.id));
  end if;
  return jsonb_build_object('id', p.id, 'ts', floor(extract(epoch from p.criado) * 1000), 'autor', app.cartao(p.autor), 'texto', p.texto, 'anexo', a, 'topic', p.topic, 'oculto', p.oculto, 'meu', p.autor = u,
    'curtidas', (select count(*) from app.curtidas where post = p.id), 'curti', exists (select 1 from app.curtidas where post = p.id and quem = u),
    'reposts', (select count(*) from app.reposts where post = p.id), 'repostei', exists (select 1 from app.reposts where post = p.id and quem = u),
    'totalRespostas', (select count(*) from app.respostas r where r.post = p.id and not r.oculto and not app.bloqueado(u, r.autor)),
    'respostas', (select coalesce(jsonb_agg(app.resposta_json(z, u) order by z.id), '[]') from (select * from app.respostas r where r.post = p.id and (not r.oculto or r.autor = u) and not app.bloqueado(u, r.autor) order by r.id desc limit 30) z));
end $$;

create function public.feed_listar(aba text default 'tudo', cursor_id bigint default null, do_topico text default null, do_autor uuid default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.eu_social(); r jsonb;
begin
  select coalesce(jsonb_agg(app.post_json(z, u) || jsonb_build_object('repostadoPor', case when aba = 'seguindo' and z.autor <> u and not exists (select 1 from app.seguidores where de = u and para = z.autor)
      then (select app.cartao(rp.quem) from app.reposts rp join app.seguidores s on s.para = rp.quem and s.de = u where rp.post = z.id order by rp.criado desc limit 1) end) order by z.id desc), '[]') into r
  from (select p.* from app.posts p
    where (cursor_id is null or p.id < cursor_id) and (not p.oculto or p.autor = u) and not app.bloqueado(u, p.autor)
      and (do_topico is null or p.topic = do_topico) and (do_autor is null or p.autor = do_autor)
      and (case aba when 'meus' then p.autor = u
        when 'seguindo' then p.autor = u or exists (select 1 from app.seguidores s where s.de = u and s.para = p.autor)
          or exists (select 1 from app.reposts rp join app.seguidores s on s.para = rp.quem and s.de = u where rp.post = p.id)
        else true end)
    order by p.id desc limit 20) z;
  return jsonb_build_object('posts', r, 'proximo', case when jsonb_array_length(r) = 20 then r->19->'id' end);
end $$;

create function public.feed_ver(post bigint) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.eu_social();
begin return app.post_json(app.post_visivel(post, u), u); end $$;

create function public.feed_publicar(texto text, anexo jsonb default null, topico text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu_social(); tipo text := anexo->>'tipo'; a jsonb; c smallint; m app.partidas; p app.posts; ops jsonb; v text; eu1 boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended('post' || u, 0));
  if (select count(*) from app.posts where autor = u and criado > now() - interval '1 hour') >= 15 then perform app.erro('calma', 'Você publicou bastante na última hora. Tente de novo mais tarde.'); end if;
  if tipo in ('enquete', 'pergunta') then
    if jsonb_typeof(anexo->'opcoes') is distinct from 'array' then perform app.erro('anexo', 'Escreva as opções.'); end if;
    select coalesce(jsonb_agg(app.texto(case when jsonb_typeof(o.v) = 'object' then o.v->>'texto' else o.v #>> '{}' end, 60) order by o.i), '[]') into ops from jsonb_array_elements(anexo->'opcoes') with ordinality o(v, i);
    if jsonb_array_length(ops) not between 2 and 4 then perform app.erro('anexo', 'Use de 2 a 4 opções.'); end if;
    a := jsonb_build_object('tipo', tipo, 'opcoes', ops);
    if tipo = 'pergunta' then
      if coalesce(anexo->>'certa', '') !~ '^[0-3]$' or (anexo->>'certa')::int >= jsonb_array_length(ops) then perform app.erro('anexo', 'Marque a resposta certa.'); end if;
      c := (anexo->>'certa')::smallint; a := a || jsonb_build_object('q', app.texto(anexo->>'q', 200));
      if exists (select 1 from app.topicos where id = anexo->>'quest') then a := a || jsonb_build_object('quest', anexo->>'quest'); end if;
    end if;
  elsif tipo = 'resultado' then
    select * into m from app.partidas where id::text = anexo->>'partida' and status = 'fim' and u in (p1, p2);
    if not found then perform app.erro('anexo', 'Não achamos essa partida.'); end if;
    eu1 := m.p1 = u;
    a := jsonb_build_object('tipo', tipo, 'quest', m.topic, 'meus', case when eu1 then m.s1 else m.s2 end, 'deles', case when eu1 then m.s2 else m.s1 end,
      'rival', case when m.modo = 'robo' then jsonb_build_object('id', m.robo, 'tipo', 'simulado') else app.cartao(case when eu1 then m.p2 else m.p1 end) end, 'res', app.resultado(m, case when eu1 then 1 else 2 end));
    topico := m.topic;
  elsif tipo is not null then perform app.erro('anexo', 'Esse anexo não é aceito.');
  end if;
  v := case when a is not null and app.limpa(texto) = '' then '' else app.texto(texto, 280) end;
  if exists (select 1 from app.posts where autor = u and posts.texto = v and v <> '' and criado > now() - interval '10 minutes') then perform app.erro('repetido', 'Você acabou de publicar isso.'); end if;
  insert into app.posts (autor, texto, anexo, certa, topic) values (u, v, a, c, (select id from app.topicos where id = coalesce(topico, a->>'quest'))) returning * into p;
  return app.post_json(p, u);
end $$;

create function public.feed_curtir(post bigint, ligado boolean default true) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu_social(); p app.posts := app.post_visivel(post, u);
begin
  if ligado then insert into app.curtidas values (p.id, u) on conflict do nothing; if found then perform app.avisa(p.autor, u, 'curtiu', p.id); end if;
  else delete from app.curtidas c where c.post = p.id and c.quem = u; end if;
  return app.post_json(p, u);
end $$;
create function public.feed_repostar(post bigint, ligado boolean default true) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu_social(); p app.posts := app.post_visivel(post, u);
begin
  if ligado then insert into app.reposts values (p.id, u) on conflict do nothing; if found then perform app.avisa(p.autor, u, 'repostou', p.id); end if;
  else delete from app.reposts c where c.post = p.id and c.quem = u; end if;
  return app.post_json(p, u);
end $$;
create function public.feed_votar(post bigint, opcao int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu_social(); p app.posts := app.post_visivel(post, u);
begin
  if p.anexo->>'tipo' not in ('enquete', 'pergunta') or p.anexo is null or opcao is null or opcao < 0 or opcao >= jsonb_array_length(p.anexo->'opcoes') then perform app.erro('anexo', 'Essa opção não existe.'); end if;
  if p.autor = u and p.anexo->>'tipo' = 'pergunta' then perform app.erro('nao_pode', 'Você já sabe a resposta dessa.'); end if;
  insert into app.votos values (p.id, u, opcao) on conflict do nothing; -- o primeiro voto vale
  return app.post_json(p, u);
end $$;
create function public.feed_responder(post bigint, texto text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu_social(); p app.posts := app.post_visivel(post, u); v text := app.texto(texto, 280);
begin
  perform pg_advisory_xact_lock(hashtextextended('post' || u, 0));
  if (select count(*) from app.respostas where autor = u and criado > now() - interval '1 hour') >= 60 then perform app.erro('calma', 'Você respondeu bastante na última hora. Tente de novo mais tarde.'); end if;
  insert into app.respostas (post, autor, texto) values (p.id, u, v);
  perform app.avisa(p.autor, u, 'comentou', p.id);
  return app.post_json(p, u);
end $$;
create function public.feed_apagar(post bigint) returns void language sql security definer set search_path = '' as $$
  delete from app.posts where id = post and autor = app.eu() $$;
-- Quem publicou também pode tirar respostas do próprio post.
create function public.feed_apagar_resposta(resposta bigint) returns void language sql security definer set search_path = '' as $$
  delete from app.respostas r where r.id = resposta and (r.autor = app.eu() or exists (select 1 from app.posts p where p.id = r.post and p.autor = app.eu())) $$;

create function public.denunciar(tipo text, alvo text, motivo text, detalhe text default '') returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); quem uuid; txt text;
begin
  if motivo not in ('ofensa', 'assedio', 'spam', 'improprio', 'outro') or motivo is null then perform app.erro('motivo', 'Escolha um motivo.'); end if;
  if (select count(*) from app.denuncias where de = u and criado > now() - interval '1 day') >= 30 then perform app.erro('calma', 'Você já enviou muitas denúncias hoje.'); end if;
  if tipo = 'post' then select autor, texto || coalesce(' ' || anexo::text, '') into quem, txt from app.posts where id::text = alvo;
  elsif tipo = 'resposta' then select autor, texto into quem, txt from app.respostas where id::text = alvo;
  elsif tipo = 'perfil' then select id, nome || ' | ' || bio into quem, txt from app.perfis where id::text = alvo; end if;
  if quem is null or quem = u then perform app.erro('nao_achou', 'Não achamos o que você quer denunciar.'); end if;
  insert into app.denuncias (de, tipo, alvo, autor, motivo, detalhe, copia) values (u, tipo, alvo, quem, motivo, left(app.limpa(detalhe), 500), txt) on conflict do nothing;
  -- três pessoas diferentes: some do feed até alguém da equipe olhar
  if (select count(*) from app.denuncias d where d.tipo = denunciar.tipo and d.alvo = denunciar.alvo and d.resolvida is null) >= 3 then
    if tipo = 'post' then update app.posts set oculto = true where id::text = alvo;
    elsif tipo = 'resposta' then update app.respostas set oculto = true where id::text = alvo; end if;
  end if;
end $$;

create function app.so_equipe() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.eu();
begin
  if not exists (select 1 from app.equipe where id = u) then perform app.erro('nao_pode', 'Só a equipe do Quest vê isso.'); end if;
  return u;
end $$;
create function public.moderacao_fila() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.so_equipe();
  return (select coalesce(jsonb_agg(z order by z.total desc, z.primeira), '[]') from (
    select d.tipo, d.alvo, app.cartao((array_agg(d.autor))[1]) autor, min(d.copia) texto, count(*) total, min(d.criado) primeira, jsonb_agg(jsonb_build_object('motivo', d.motivo, 'detalhe', d.detalhe)) motivos
    from app.denuncias d where d.resolvida is null group by d.tipo, d.alvo limit 100) z);
end $$;
create function public.moderar(tipo text, alvo text, acao text, dias int default 7) returns void language plpgsql security definer set search_path = '' as $$
declare quem uuid;
begin
  perform app.so_equipe();
  if acao not in ('manter', 'remover', 'suspender') or acao is null then perform app.erro('acao', 'Ação desconhecida.'); end if;
  select autor into quem from app.denuncias d where d.tipo = moderar.tipo and d.alvo = moderar.alvo limit 1;
  if tipo = 'post' then update app.posts set oculto = acao <> 'manter' where id::text = alvo;
  elsif tipo = 'resposta' then update app.respostas set oculto = acao <> 'manter' where id::text = alvo;
  elsif acao = 'remover' then update app.perfis set nome = 'Jogador ' || right(code, 4), bio = '' where id = quem; end if;
  if acao = 'suspender' then update app.perfis set suspenso_ate = now() + make_interval(days => least(greatest(dias, 1), 3650)) where id = quem; end if;
  update app.denuncias d set resolvida = now(), decisao = acao where d.tipo = moderar.tipo and d.alvo = moderar.alvo and d.resolvida is null;
end $$;
