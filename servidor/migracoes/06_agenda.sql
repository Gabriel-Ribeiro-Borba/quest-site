-- Quest: tarefas agendadas. Usa pg_cron e pg_net, que só existem no Supabase; os testes locais param na 05.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Das 8h às 22h de Brasília; o que chega de noite espera a manhã.
create function app.chama_push() returns void language plpgsql security definer set search_path = '' as $$
begin
  if extract(hour from now() at time zone 'America/Sao_Paulo') not between 8 and 21 or not exists (select 1 from app.push_fila) then return; end if;
  perform net.http_post(url := 'https://xxahwdzeuiqcrdziocaj.supabase.co/functions/v1/enviar-avisos', body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-senha', (select valor from app.segredos where nome = 'push_senha')));
end $$;
revoke all on function app.chama_push() from public, anon, authenticated;
select cron.schedule('quest-avisos', '* * * * *', 'select app.chama_push()');
select cron.schedule('quest-lembrete', '0 22 * * *', 'select app.lembra_diario()'); -- 19h em Brasília
select cron.schedule('quest-faxina', '30 7 * * *', 'select app.faxina()');
