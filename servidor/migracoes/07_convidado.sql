-- Quest: entrada de convidado pela função enviada em servidor/funcoes/convidado, sem depender do "Allow anonymous sign-ins".
create or replace function app.anonimo() returns boolean language sql stable set search_path = '' as $$
  select coalesce((c->>'is_anonymous')::boolean, false) or coalesce((c->'app_metadata'->>'convidado')::boolean, false) from (select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}') c) z $$;

-- Limite de criação: 30 por hora na mesma rede e 600 por hora no total. Guarda só um resumo do endereço, por um dia.
create table app.convidados_ip (id bigint generated always as identity primary key, rede text not null, criado timestamptz not null default now());
create index on app.convidados_ip (criado);
alter table app.convidados_ip enable row level security;
create function app.libera_convidado(ip text) returns boolean language plpgsql security definer set search_path = '' as $$
declare r text := md5(coalesce(ip, '') || (select valor from app.segredos where nome = 'push_senha'));
begin
  perform pg_advisory_xact_lock(hashtextextended('convidado', 0));
  if (select count(*) >= 600 or count(*) filter (where rede = r) >= 30 from app.convidados_ip where criado > now() - interval '1 hour') then return false; end if;
  insert into app.convidados_ip (rede) values (r); return true;
end $$;

create or replace function app.faxina() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id in (select id from app.perfis where convidado and visto < now() - interval '60 days');
  delete from auth.users u where u.raw_app_meta_data->>'convidado' = 'true' and u.created_at < now() - interval '1 day' and not exists (select 1 from app.perfis p where p.id = u.id);
  delete from app.partidas where p1 is null and p2 is null;
  delete from app.convidados_ip where criado < now() - interval '1 day';
  delete from app.fila where visto < now() - interval '1 hour';
  delete from app.push_fila where criado < now() - interval '1 day' $$;
revoke all on function app.anonimo(), app.libera_convidado(text), app.faxina() from public, anon, authenticated;
