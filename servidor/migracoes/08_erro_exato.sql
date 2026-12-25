-- Quest: há perguntas com o mesmo enunciado e imagem ou resposta diferente ("Qual país tem este contorno?").
-- O aviso de erro passa a aceitar a imagem ou o som e a resposta certa, para apontar a pergunta exata.
drop function public.avisar_erro(text, text, text, text);
create function public.avisar_erro(topic text, enunciado text, motivo text, detalhe text default '', midia text default null, certa text default null) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := app.eu(); i int;
begin
  select id into i from app.perguntas p where (avisar_erro.topic is null or avisar_erro.topic = 'diario' or p.topic = avisar_erro.topic) and p.q = enunciado
    order by (midia is not null and coalesce(p.img, p.som) = midia) desc, (avisar_erro.certa is not null and p.opcoes[1] = avisar_erro.certa) desc, ativa desc, id limit 1;
  if i is null then perform app.erro('nao_achou', 'Não achamos essa pergunta.'); end if;
  if motivo is null or motivo not in ('resposta_errada', 'duas_certas', 'desatualizada', 'escrita', 'imagem', 'outro') then perform app.erro('motivo', 'Escolha um motivo.'); end if;
  if (select count(*) from app.erros_pergunta where de = u and criado > now() - interval '1 day') >= 40 then perform app.erro('calma', 'Você já avisou muitos erros hoje. Obrigado!'); end if;
  insert into app.erros_pergunta (de, pergunta, motivo, detalhe, copia) select u, i, avisar_erro.motivo, left(app.limpa(avisar_erro.detalhe), 500), p.q || ' | ' || array_to_string(p.opcoes, ' | ') || coalesce(' | ' || coalesce(p.img, p.som), '') from app.perguntas p where p.id = i on conflict do nothing;
end $$;
revoke all on function public.avisar_erro(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.avisar_erro(text, text, text, text, text, text) to authenticated;
