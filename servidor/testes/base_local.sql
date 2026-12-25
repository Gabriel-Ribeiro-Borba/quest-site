-- Imita o mínimo do Supabase para rodar os testes em um Postgres comum.
create role anon nologin; create role authenticated nologin;
create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_app_meta_data jsonb, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
