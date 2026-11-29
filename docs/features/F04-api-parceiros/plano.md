# Plano: F04 API de parceiros

Parte da F01, da F02 e da F03 prontas; não depende da F05. Decisões na [spec](spec.md). Os testes chamam a aplicação por HTTP, usam `node --test` com o banco de teste e rodam com `npm run gates`, com `GATEWAY_DELAY_FACTOR=0.01`. Situações que dependem de features posteriores (evento cancelado, ingresso com check-in) são montadas direto no banco.

## Etapas

1. `src/partner.js` montado em `/api/partner`, com a verificação da chave. Fecha com `test/f04-chave.test.js`: nas três rotas, sem cabeçalho e com chave errada (seis casos) dão `401` com o corpo exato; `401` também com JSON malformado, corpo grande, evento ou ingresso inexistente; `PARTNER_API_KEY` substitui a chave e vazia vale a padrão; nada é criado.
2. Listagem e consulta de ingresso. Fecha com `test/f04-leitura.test.js`: chaves e tipos exatos das duas respostas; `startsAt` com `-03:00`; rascunho e cancelado fora da lista; vagas contam pendentes e confirmados; consulta de ingresso dos canais `web` e `partner`; `checkedIn` falso e verdadeiro; ingresso inexistente e `id` não numérico dão `404`.
3. Compra. Fecha com `test/f04-compra.test.js`: `202` com as três chaves exatas; JSON malformado, campo faltando, e-mail mal formado, cartão fora do formato ou como número dão `422`, inclusive em evento inexistente ou esgotado; inexistente, rascunho e cancelado dão `404`, inclusive sem vaga; sem vaga dá `409`; nos erros nada é criado; compra com o e-mail do participante não aparece em "Meus ingressos".
4. Prova de concorrência por HTTP. Fecha com `test/f04-rajada.test.js`: em cada um de 2 eventos novos de lotação 5, 30 requisições de compra simultâneas dão exatamente 5 respostas `202` e 25 `409`.
