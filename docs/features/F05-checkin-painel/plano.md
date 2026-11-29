# Plano: F05 Check-in e painel

Parte da F01, da F02 e da F03 prontas e não depende da F04 nem da F06: evento cancelado e ingresso estornado são montados direto no banco. Decisões na [spec](spec.md). Os testes usam `node --test` com o banco de teste e rodam com `npm run gates`.

## Etapas

1. `src/checkin.js` (`checkIn`) com a normalização, a ordem das cinco situações e a gravação sob a trava do evento. Fecha com `test/f05-checkin.test.js`: cada mensagem; as precedências (código de outro evento em evento cancelado é inválido; ingresso pendente ou já usado em evento cancelado dá "Evento cancelado"; ingresso não confirmado com marca dá "Ingresso não confirmado"); minúsculas e espaços nas pontas; a marca é gravada só na liberação, sem mudar o status nem ser sobrescrita; 20 chamadas simultâneas com o mesmo código dão uma só "Entrada liberada"; uma chamada disparada enquanto outra transação segura o evento e o cancela recebe "Evento cancelado".
2. `src/panel.js` (`eventPanel`). Fecha com `test/f05-painel.test.js`: ingressos dos dois canais em todos os status, com quantidades diferentes entre si, dão os seis números certos; Receita com preços diferentes e zero sem confirmados; ingresso estornado com marca não conta como check-in; evento cancelado tem `0` vagas.
3. Página de gestão: formulário, `POST /organizador/eventos/:id/checkin` e a tabela do painel no formato da spec. Fecha com `test/f05-gestao.test.js`: o dono faz as compras pelo serviço nos dois canais, muda o preço, confere o painel e faz o check-in; requisição sem corpo ou com o campo repetido dá código inválido; outro organizador recebe `404` sem dados, participante `403` e visitante `303`, e nenhuma marca é gravada.
