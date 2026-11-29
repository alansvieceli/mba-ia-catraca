# Plano: F02 Eventos e vitrine

Parte da F01 pronta (sessão e restrição de `/organizador`). Decisões na [spec](spec.md). Os testes usam `node --test` com o banco de teste e rodam com `npm run gates`.

## Etapas

1. Tabela `events`, `src/money.js` e validação dos campos (preço, lotação, data em `-03:00`, nome e local). Fecha com `test/f02-validacao.test.js`: `150,00` vira `15000` e volta como `R$ 150,00`; `150.00`, preço zero, lotação `0` e `1.5`, data de ontem e data inexistente são rejeitados.
2. Criação e lista do organizador: formulário, `POST /organizador/eventos` e `GET /organizador`. Fecha com `test/f02-criacao.test.js`: evento válido nasce `draft` com o dono logado; entrada inválida responde `422` sem criar; a lista de um organizador não mostra evento do outro.
3. Gestão: `loadOwnedEvent`, página de gestão, edição e publicação. Fecha com `test/f02-gestao.test.js`: edição válida em rascunho e publicado; data de ontem rejeitada ao editar; publicar muda a situação; o organizador B recebe `404`, sem o nome do evento no corpo nem no `<title>`, ao ler, editar e publicar; visitante recebe `303` e participante `403`.
4. Vitrine: `GET /` e `GET /eventos/:id`. Fecha com `test/f02-vitrine.test.js`: rascunho e cancelado ficam fora e respondem `404`; publicado aparece para visitante e reflete edição; nome com HTML sai escapado.
