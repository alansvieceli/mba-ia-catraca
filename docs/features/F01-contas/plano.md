# Plano: F01 Contas e acesso

Parte da base já pronta: comando de subida, tabelas `users` e `sessions`, seed e gates. Decisões na [spec](spec.md). Os testes usam `node --test` com o banco de teste e rodam com `npm run gates`; os das etapas 2 a 4 fazem requisições HTTP ao app.

## Etapas

1. Senha e sessão em `src/auth.js`: verificação do hash `scrypt`, criação, leitura e remoção de sessão, middleware que define `req.user` e página base com escape de HTML. Fecha com `test/f01-sessao.test.js`: senha certa confere e errada não; token válido identifica o usuário; token apagado ou inexistente resulta em visitante.
2. Entrar e sair: `GET`/`POST /entrar`, `POST /sair`, cookie e cabeçalho comum. Fecha com `test/f01-entrar.test.js`: as três contas da seed entram; credencial errada responde `401` sem cookie; o cookie antigo deixa de valer depois de sair.
3. Cadastro: `GET`/`POST /cadastro`. Fecha com `test/f01-cadastro.test.js`: cadastro seguido de entrada; e-mail repetido (inclusive com outra caixa) e campos inválidos respondem `422` sem criar conta; POST com `role=organizer` cria participante; nome com HTML sai escapado.
4. Área de organizador: `requireRole` e montagem em `/organizador`. Fecha com `test/f01-acesso.test.js`: visitante recebe `303`, participante `403` (em `/organizador` e em um subcaminho, com GET e POST) e organizador `200`.
