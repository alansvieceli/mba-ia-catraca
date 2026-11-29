# Plano: F03 Compra e gateway

Parte da F01 e da F02 prontas. Decisões na [spec](spec.md). Os testes usam `node --test` com o banco de teste e rodam com `npm run gates`, com `GATEWAY_DELAY_FACTOR=0.01`.

## Etapas

1. Tabela `tickets` e `src/gateway.js` (`gatewayDecision`, `resolveDue`, `startGateway`). Fecha com `test/f03-gateway.test.js`: com fator `1`, muitos sorteios por final dão o resultado certo e atrasos dentro de 2500 a 3300 ms e de 32000 a 36000 ms; sem a variável de ambiente o fator é `1`; `resolveDue` resolve só o pendente vencido e não altera ingresso em outro status; um pendente já vencido no banco quando o laço é iniciado é resolvido (reinício).
2. `src/tickets.js`: `availableSeats` e `purchase` com trava no evento e código único. Fecha com `test/f03-compra.test.js`: a ordem dos três erros, sem criar ingresso (cartão de 15 dígitos incluído); pendente ocupa vaga e recusa libera; preço alterado não muda ingresso antigo; códigos com 8 caracteres e sem repetição; evento cancelado tem `0` vagas.
3. Prova de concorrência. Fecha com `test/f03-concorrencia.test.js`: em cada um de 5 eventos novos de lotação 5, 30 chamadas simultâneas a `purchase` dão 5 ingressos e 25 `sold_out`; uma compra disparada enquanto outra transação segura o evento e ocupa a última vaga recebe `sold_out`.
4. Verificação de lotação na edição. Fecha com `test/f03-lotacao.test.js`: reduzir abaixo das ocupadas é rejeitado sem alterar campo algum; igualar e aumentar são aceitos; recusado não conta; uma redução disparada enquanto outra transação segura o evento e insere um ingresso é rejeitada.
5. Vitrine e "Meus ingressos": formulário de compra, `POST /eventos/:id/comprar`, `/meus-ingressos`, link no cabeçalho e início do laço no boot. Fecha com `test/f03-vitrine.test.js`: participante compra e vê o ingresso pendente e depois confirmado; cartão com espaços é aceito; esgotado mostra "Ingressos esgotados" e responde `409`; visitante e organizador não compram; cada participante vê só os próprios ingressos, com os cinco rótulos.
