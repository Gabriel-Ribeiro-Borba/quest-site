-- Quest: tabelas. Tudo fica no esquema "app", que a API não expõe.
-- O navegador só alcança as funções públicas dos arquivos seguintes, e cada uma confere quem está chamando.
create schema if not exists app;
revoke all on schema app from public;

create table app.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique,
  nome text not null,
  nascimento date not null,
  pais text not null default 'br',
  cor text not null default '#3E63DD',
  bio text not null default '',
  visual jsonb not null default '{}',
  interesses text[] not null default '{}',
  estado jsonb not null default '{}',
  xp int not null default 0,
  jogos int not null default 0, vitorias int not null default 0, derrotas int not null default 0, empates int not null default 0,
  seq int not null default 0, melhor_seq int not null default 0, perfeitas int not null default 0,
  certas int not null default 0, respondidas int not null default 0,
  suspenso_ate timestamptz,
  criado timestamptz not null default now()
);
create index on app.perfis (xp desc);
create table app.equipe (id uuid primary key references app.perfis(id) on delete cascade);

create table app.seguidores (
  de uuid not null references app.perfis(id) on delete cascade,
  para uuid not null references app.perfis(id) on delete cascade,
  criado timestamptz not null default now(),
  primary key (de, para), check (de <> para)
);
create index on app.seguidores (para);
create table app.bloqueios (
  de uuid not null references app.perfis(id) on delete cascade,
  para uuid not null references app.perfis(id) on delete cascade,
  criado timestamptz not null default now(),
  primary key (de, para), check (de <> para)
);
create index on app.bloqueios (para);

create table app.topicos (id text primary key);
create table app.perguntas (
  id int generated always as identity primary key,
  topic text not null references app.topicos(id) on delete cascade,
  q text not null, img text, alt text, credito text,
  opcoes text[] not null check (cardinality(opcoes) = 4) -- a primeira é a certa
);
create index on app.perguntas (topic);

create table app.partidas (
  id uuid primary key default gen_random_uuid(),
  topic text not null references app.topicos(id),
  modo text not null check (modo in ('vivo', 'desafio', 'robo')),
  status text not null check (status in ('esperando', 'jogando', 'fim', 'recusada', 'expirada')),
  p1 uuid references app.perfis(id) on delete set null,
  p2 uuid references app.perfis(id) on delete set null,
  robo text, codigo text,
  perguntas int[] not null, ordens jsonb not null,
  s1 int, s2 int, xp1 int, xp2 int, desistiu smallint,
  criado timestamptz not null default now(),
  inicio timestamptz, prazo timestamptz, fim timestamptz
);
create index on app.partidas (p1, criado desc);
create index on app.partidas (p2, criado desc);
create index on app.partidas (topic);
create unique index on app.partidas (codigo) where status = 'esperando';
create table app.jogadas (
  partida uuid not null references app.partidas(id) on delete cascade,
  lado smallint not null check (lado in (1, 2)),
  n smallint not null check (n between 0 and 6),
  servida timestamptz, respondida timestamptz,
  escolha smallint, ms int, pontos int not null default 0,
  primary key (partida, lado, n)
);
create table app.fila (
  quem uuid primary key references app.perfis(id) on delete cascade,
  topic text not null, visto timestamptz not null, partida uuid references app.partidas(id) on delete cascade
);
create index on app.fila (topic, visto);
create index on app.fila (partida);

create table app.xp (
  quem uuid not null references app.perfis(id) on delete cascade,
  topic text not null references app.topicos(id),
  xp int not null default 0, jogos int not null default 0, vitorias int not null default 0, melhor int not null default 0,
  primary key (quem, topic)
);
create index on app.xp (topic, xp desc);
create table app.xp_ganho (
  id bigint generated always as identity primary key,
  quem uuid not null references app.perfis(id) on delete cascade,
  topic text not null references app.topicos(id), xp int not null, criado timestamptz not null default now()
);
create index on app.xp_ganho (criado);
create index on app.xp_ganho (quem);
create index on app.xp_ganho (topic, criado);

create table app.posts (
  id bigint generated always as identity primary key,
  autor uuid not null references app.perfis(id) on delete cascade,
  texto text not null, anexo jsonb, certa smallint,
  topic text references app.topicos(id),
  oculto boolean not null default false, criado timestamptz not null default now()
);
create index on app.posts (autor, id desc);
create index on app.posts (topic, id desc);
create table app.curtidas (post bigint references app.posts(id) on delete cascade, quem uuid references app.perfis(id) on delete cascade, primary key (post, quem));
create index on app.curtidas (quem);
create table app.reposts (post bigint references app.posts(id) on delete cascade, quem uuid references app.perfis(id) on delete cascade, criado timestamptz not null default now(), primary key (post, quem));
create index on app.reposts (quem);
create table app.votos (post bigint references app.posts(id) on delete cascade, quem uuid references app.perfis(id) on delete cascade, opcao smallint not null, primary key (post, quem));
create index on app.votos (quem);
create table app.respostas (
  id bigint generated always as identity primary key,
  post bigint not null references app.posts(id) on delete cascade,
  autor uuid not null references app.perfis(id) on delete cascade,
  texto text not null, oculto boolean not null default false, criado timestamptz not null default now()
);
create index on app.respostas (post, id desc);
create index on app.respostas (autor, criado);

create table app.denuncias (
  id bigint generated always as identity primary key,
  de uuid references app.perfis(id) on delete set null,
  tipo text not null check (tipo in ('post', 'resposta', 'perfil')), alvo text not null,
  autor uuid references app.perfis(id) on delete cascade,
  motivo text not null check (motivo in ('ofensa', 'assedio', 'spam', 'improprio', 'outro')),
  detalhe text not null default '', copia text not null default '',
  criado timestamptz not null default now(), resolvida timestamptz, decisao text,
  unique (de, tipo, alvo)
);
create index on app.denuncias (autor);
create index on app.denuncias (tipo, alvo) where resolvida is null;

create table app.avisos (
  id bigint generated always as identity primary key,
  para uuid not null references app.perfis(id) on delete cascade,
  de uuid references app.perfis(id) on delete cascade,
  tipo text not null check (tipo in ('seguiu', 'curtiu', 'comentou', 'repostou', 'desafio', 'resultado')),
  post_id bigint references app.posts(id) on delete cascade,
  partida uuid references app.partidas(id) on delete cascade,
  topic text, lido boolean not null default false, criado timestamptz not null default now()
);
create index on app.avisos (para, id desc);
create index on app.avisos (de);
create index on app.avisos (post_id);
create index on app.avisos (partida);

-- Segunda barreira: com RLS ligada e nenhuma política, nem um esquema exposto por engano mostra dados.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'app' loop
    execute format('alter table app.%I enable row level security', t);
  end loop;
end $$;
