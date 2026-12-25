-- Quest: quem está chamando, texto permitido, perfis, seguidores e bloqueios.

-- Erros no formato "codigo|mensagem"; js/api-servidor.js separa os dois.
create function app.erro(codigo text, msg text) returns void language plpgsql set search_path = '' as $$
begin raise exception '%|%', codigo, msg; end $$;

create function app.eu() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); s timestamptz;
begin
  if u is null then perform app.erro('sem_sessao', 'Entre na sua conta para continuar.'); end if;
  select suspenso_ate into s from app.perfis where id = u;
  if not found then perform app.erro('sem_perfil', 'Complete seu perfil para continuar.'); end if;
  if s > now() then perform app.erro('suspenso', 'Sua conta está suspensa até ' || to_char(s at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') || '.'); end if;
  return u;
end $$;

-- Feed, busca, seguidores e desafios são a parte de rede social: 16 anos ou mais (ECA Digital, Lei 15.211/2025).
create function app.adulto_social(u uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from app.perfis where id = u and nascimento <= (now() at time zone 'America/Sao_Paulo')::date - interval '16 years') $$;
create function app.eu_social() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.eu();
begin
  if not app.adulto_social(u) then perform app.erro('idade', 'O feed e os seguidores são para maiores de 16 anos. As partidas continuam liberadas.'); end if;
  return u;
end $$;

create function app.bloqueado(a uuid, b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from app.bloqueios where (de = a and para = b) or (de = b and para = a)) $$;

create table app.palavras (p text primary key);
alter table app.palavras enable row level security;
insert into app.palavras values ('viado'), ('viadinho'), ('traveco'), ('sapatao'), ('macaco imundo'), ('retardado'), ('retardada'), ('mongoloide'), ('puta'), ('putinha'), ('vagabunda'), ('arrombado'), ('arrombada'), ('buceta'), ('caralho'), ('porra'), ('foda se'), ('estupro'), ('estuprar'), ('nudes'), ('se mata');

create function app.limpa(t text) returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(regexp_replace(coalesce(t, ''), '[\u0001-\u0009\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2069]', '', 'g'), '\n{3,}', E'\n\n', 'g')) $$;
create function app.texto(t text, maximo int, minimo int default 1) returns text language plpgsql stable security definer set search_path = '' as $$
declare v text := app.limpa(t); n text;
begin
  if char_length(v) < minimo then perform app.erro('texto_curto', case when minimo > 1 then 'Escreva pelo menos ' || minimo || ' letras.' else 'Escreva alguma coisa antes de enviar.' end); end if;
  if char_length(v) > maximo then perform app.erro('texto_longo', 'O texto passou de ' || maximo || ' letras.'); end if;
  if v ~ '[^\s@]+@[^\s@]+\.[^\s@]{2,}' or v ~ '(\d[\s().-]*){9,}' then perform app.erro('contato', 'Por segurança, não publique e-mail nem telefone.'); end if;
  if v ~* '(https?:|www\.|\m[a-z0-9-]+\.(com|net|org|gg|ly|xyz)\M)' then perform app.erro('link', 'Links não são permitidos aqui.'); end if;
  n := ' ' || regexp_replace(translate(lower(v), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), '[^a-z0-9]+', ' ', 'g') || ' ';
  if exists (select 1 from app.palavras where position(' ' || p || ' ' in n) > 0) then perform app.erro('ofensa', 'Esse texto tem uma palavra que não é permitida no Quest.'); end if;
  return v;
end $$;

-- O visual vira HTML na tela dos outros, então só passam textos curtos e simples.
create function app.visual(v jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
begin
  if v is null then return '{}'; end if;
  if jsonb_typeof(v) <> 'object' or (select count(*) from jsonb_object_keys(v)) > 12
     or exists (select 1 from jsonb_each(v) e where e.key !~ '^[a-z]{1,16}$' or jsonb_typeof(e.value) <> 'string' or (e.value #>> '{}') !~ '^[A-Za-z0-9#_-]{0,32}$')
  then perform app.erro('visual', 'Não foi possível salvar esse personagem.'); end if;
  return v;
end $$;

-- Pessoa como os outros a veem. Nunca inclui e-mail nem nascimento.
create function app.cartao(u uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('id', id, 'code', code, 'nome', nome, 'pais', pais, 'cor', cor, 'visual', visual, 'xp', xp, 'tipo', 'pessoa') from app.perfis where id = u),
    jsonb_build_object('id', null, 'nome', 'Conta apagada', 'pais', '', 'cor', '#6F6D78', 'visual', '{}'::jsonb, 'xp', 0, 'tipo', 'pessoa')) $$;
create function app.pessoa(u uuid, eu uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select app.cartao(u) || jsonb_build_object('bio', p.bio, 'criado', p.criado,
    'seguidores', (select count(*) from app.seguidores where para = u), 'seguindo', (select count(*) from app.seguidores where de = u),
    'sigo', exists (select 1 from app.seguidores where de = eu and para = u), 'me_segue', exists (select 1 from app.seguidores where de = u and para = eu),
    'bloqueei', exists (select 1 from app.bloqueios where de = eu and para = u))
  from app.perfis p where p.id = u $$;

create function app.avisa(quem uuid, origem uuid, t text, post bigint default null, part uuid default null, top text default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  if quem is null or quem = origem or app.bloqueado(quem, origem) then return; end if;
  if t in ('seguiu', 'curtiu', 'repostou') then delete from app.avisos where para = quem and de = origem and tipo = t and post_id is not distinct from post; end if;
  insert into app.avisos (para, de, tipo, post_id, partida, topic) values (quem, origem, t, post, part, top);
end $$;

-- ---------- Funções chamadas pelo jogo ----------
create function public.eu_perfil() returns jsonb language sql stable security definer set search_path = '' as $$
  select app.pessoa(id, id) || jsonb_build_object('interesses', interesses, 'estado', estado, 'social', app.adulto_social(id),
    'equipe', exists (select 1 from app.equipe e where e.id = p.id), 'suspenso_ate', case when suspenso_ate > now() then suspenso_ate end)
  from app.perfis p where id = auth.uid() $$;

create function public.criar_perfil(nome text, nascimento date, pais text default 'br', cor text default '#3E63DD', interesses text[] default '{}', visual jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); c text; hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if u is null then perform app.erro('sem_sessao', 'Entre na sua conta para continuar.'); end if;
  if exists (select 1 from app.perfis where id = u) then return public.eu_perfil(); end if;
  if nascimento is null or nascimento > hoje or nascimento < hoje - interval '120 years' then perform app.erro('nascimento', 'Confira a data de nascimento.'); end if;
  if nascimento > hoje - interval '13 years' then perform app.erro('idade', 'O Quest é para maiores de 13 anos.'); end if;
  if coalesce(pais, '') !~ '^[a-z]{2}$' then pais := 'br'; end if;
  if coalesce(cor, '') !~ '^#[0-9A-Fa-f]{6}$' then cor := '#3E63DD'; end if;
  loop
    c := (10000000 + floor(random() * 90000000))::int::text;
    exit when not exists (select 1 from app.perfis where code = c);
  end loop;
  insert into app.perfis (id, code, nome, nascimento, pais, cor, interesses, visual)
  values (u, c, app.texto(nome, 24, 2), nascimento, pais, cor, (select coalesce(array_agg(t.id), '{}') from app.topicos t where t.id = any(interesses)), app.visual(visual));
  return public.eu_perfil();
end $$;

create function public.salvar_perfil(dados jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu();
begin
  update app.perfis p set
    nome = case when dados ? 'nome' then app.texto(dados->>'nome', 24, 2) else p.nome end,
    bio = case when dados ? 'bio' then (case when app.limpa(dados->>'bio') = '' then '' else app.texto(dados->>'bio', 160) end) else p.bio end,
    pais = case when dados->>'pais' ~ '^[a-z]{2}$' then dados->>'pais' else p.pais end,
    cor = case when dados->>'cor' ~ '^#[0-9A-Fa-f]{6}$' then dados->>'cor' else p.cor end,
    visual = case when dados ? 'visual' then app.visual(dados->'visual') else p.visual end,
    interesses = case when jsonb_typeof(dados->'interesses') = 'array' then (select coalesce(array_agg(t.id), '{}') from app.topicos t where dados->'interesses' ? t.id) else p.interesses end
  where id = u;
  return public.eu_perfil();
end $$;

-- Moedas, itens, missões e preferências. Quem escreve é o navegador da própria pessoa: nada aqui vale para ranking.
create function public.salvar_estado(dados jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu();
begin
  if jsonb_typeof(dados) is distinct from 'object' or octet_length(dados::text) > 65536 then perform app.erro('estado', 'Não foi possível salvar o progresso.'); end if;
  update app.perfis set estado = dados where id = u;
end $$;

create function public.apagar_conta() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.erro('sem_sessao', 'Entre na sua conta para continuar.'); end if;
  delete from auth.users where id = auth.uid();
end $$;

create function public.ver_perfil(quem uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.eu(); r jsonb;
begin
  if exists (select 1 from app.bloqueios where de = quem and para = u) then perform app.erro('nao_achou', 'Perfil não encontrado.'); end if;
  select app.pessoa(id, u) || jsonb_build_object(
    'stats', jsonb_build_object('played', jogos, 'wins', vitorias, 'losses', derrotas, 'draws', empates, 'streak', seq, 'bestStreak', melhor_seq, 'perfect', perfeitas, 'correct', certas, 'answered', respondidas),
    'topicos', (select coalesce(jsonb_agg(jsonb_build_object('topic', x.topic, 'xp', x.xp, 'played', x.jogos, 'wins', x.vitorias) order by x.xp desc), '[]') from (select * from app.xp where app.xp.quem = p.id order by app.xp.xp desc limit 30) x),
    'retrospecto', (select jsonb_build_object('v', count(*) filter (where m > d), 'd', count(*) filter (where m < d), 'e', count(*) filter (where m = d)) from (
      select case when p1 = u then s1 else s2 end + case when desistiu = (case when p1 = u then 1 else 2 end) then -10000 else 0 end m, case when p1 = u then s2 else s1 end + case when desistiu = (case when p1 = u then 2 else 1 end) then -10000 else 0 end d
      from app.partidas where status = 'fim' and ((p1 = u and p2 = quem) or (p1 = quem and p2 = u))) z))
  into r from app.perfis p where id = quem;
  if r is null then perform app.erro('nao_achou', 'Perfil não encontrado.'); end if;
  return r;
end $$;

create function public.buscar_pessoas(termo text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.eu_social(); t text := app.limpa(termo); d text := regexp_replace(t, '[\s#]', '', 'g');
begin
  if char_length(t) < 2 then return '[]'; end if;
  return (select coalesce(jsonb_agg(app.pessoa(z.id, u)), '[]') from (
    select id from app.perfis where id <> u and app.adulto_social(id) and not app.bloqueado(u, id)
      and (code = d or (d !~ '^\d+$' and position(lower(t) in lower(nome)) > 0)) order by (code = d) desc, xp desc limit 20) z);
end $$;

create function public.seguir(quem uuid, ligado boolean default true) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu_social();
begin
  if not ligado then delete from app.seguidores where de = u and para = quem;
  else
    if quem = u or app.bloqueado(u, quem) or not app.adulto_social(quem) then perform app.erro('nao_pode', 'Não é possível seguir essa pessoa.'); end if;
    if (select count(*) from app.seguidores where de = u and criado > now() - interval '1 hour') >= 60 then perform app.erro('calma', 'Você seguiu muita gente em pouco tempo. Tente mais tarde.'); end if;
    insert into app.seguidores (de, para) values (u, quem) on conflict do nothing;
    if found then perform app.avisa(quem, u, 'seguiu'); end if;
  end if;
  return app.pessoa(quem, u);
end $$;

create function public.lista_pessoas(quem uuid, qual text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := app.eu_social();
begin
  if qual = 'bloqueados' then return (select coalesce(jsonb_agg(app.cartao(para) order by criado desc), '[]') from app.bloqueios where de = u); end if;
  if app.bloqueado(u, quem) then return '[]'; end if;
  return (select coalesce(jsonb_agg(app.pessoa(z.id, u) order by z.criado desc), '[]') from (
    select case when qual = 'seguindo' then para else de end id, criado from app.seguidores where (case when qual = 'seguindo' then de else para end) = quem order by criado desc limit 200) z
    where not app.bloqueado(u, z.id));
end $$;

create function public.bloquear(quem uuid, ligado boolean default true) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu();
begin
  if not ligado then delete from app.bloqueios where de = u and para = quem; return; end if;
  if quem = u or not exists (select 1 from app.perfis where id = quem) then perform app.erro('nao_pode', 'Não é possível bloquear essa pessoa.'); end if;
  insert into app.bloqueios (de, para) values (u, quem) on conflict do nothing;
  delete from app.seguidores where (de = u and para = quem) or (de = quem and para = u);
  delete from app.avisos where para = u and de = quem;
end $$;

create function public.avisos() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'tipo', a.tipo, 'lido', a.lido, 'criado', a.criado, 'de', app.cartao(a.de), 'post_id', a.post_id, 'partida', a.partida, 'topic', a.topic) order by a.id desc), '[]')
  from (select * from app.avisos where para = app.eu() order by id desc limit 60) a $$;
create function public.ler_avisos() returns void language sql security definer set search_path = '' as $$
  update app.avisos set lido = true where para = app.eu() and not lido $$;
