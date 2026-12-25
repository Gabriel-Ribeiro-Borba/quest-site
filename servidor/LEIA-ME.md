# Servidor do Quest

Banco Postgres no Supabase (projeto `quest`, São Paulo). O navegador fala só com funções `public.*`; as tabelas ficam no esquema `app`, fora da API.

- `migracoes/`: tabelas, contas, feed e partidas. Mudança nova = arquivo novo com o próximo número; não edite os já aplicados.
- `gerar-banco.js`: gera `banco/*.json` a partir das perguntas do jogo. O resultado fica na branch `online/banco`, para o servidor carregar. Ao mudar perguntas do jogo, gere e carregue de novo.
- `testes/`: em um Postgres 16 vazio, rode `base_local.sql`, as migrações em ordem, o banco de perguntas, `testes.sql` e depois `node cliente.js`.
- `../js/api-servidor.js`: o que as telas usam (`Q.servidor`).

## Regras que não podem se perder
- Resposta certa, relógio, pontos e XP são decididos no servidor.
- Toda função nova em `public` precisa de `revoke ... from public, anon` e de `app.eu()` ou `app.eu_social()`.
- 13 anos para jogar; 16 para feed, busca, seguidores e desafios (ECA Digital, Lei 15.211/2025).
- `perfis.estado` (moedas, itens, missões) é escrito pelo navegador: não vale para ranking nem para nada vendido por dinheiro.
- Moderador: `insert into app.equipe select id from app.perfis where code = 'ID DE 8 DÍGITOS';`
