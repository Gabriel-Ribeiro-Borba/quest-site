# Servidor do Quest

Banco Postgres no Supabase (projeto `quest`, São Paulo). O navegador fala só com funções `public.*`; as tabelas ficam no esquema `app`, fora da API.

- `migracoes/`: tabelas, contas, feed e partidas. Mudança nova = arquivo novo com o próximo número; não edite os já aplicados.
- `gerar-banco.js`: gera `banco/*.json` a partir de `dados/` (rode antes `node ferramentas/empacota.cjs`); vai para a branch `online/banco`. Recarga: `select app.carregar(<json>, lote)` por arquivo e, no fim, `select app.fechar_carga(lote)`. Perguntas que sumiram ficam inativas, sem apagar.
- `funcoes/enviar-avisos`: envia os avisos no celular; o banco a chama a cada minuto.
- `testes/`: em um Postgres 16 vazio, rode `base_local.sql`, as migrações 01 a 04 e, depois do banco, a 05, o banco de perguntas, `testes.sql` e depois `node cliente.js`.
- `../js/api-servidor.js`: o que as telas usam (`Q.servidor`).

## Regras que não podem se perder
- Resposta certa, relógio, pontos e XP são decididos no servidor.
- Toda função nova em `public` precisa de `revoke ... from public, anon` e de `app.eu()` ou `app.eu_social()`.
- 13 anos para ter conta; 16 para feed, busca, seguidores e desafios (ECA Digital, Lei 15.211/2025). Convidado joga por link só com um apelido, fora do ranking geral e da liga.
- `perfis.estado` (moedas, itens, missões) é escrito pelo navegador: não vale para ranking nem para nada vendido por dinheiro.
- Moderador: `insert into app.equipe select id from app.perfis where code = 'ID DE 8 DÍGITOS';`
