# Spec: F03 Compra e gateway

Critérios F03.1 a F03.13 do [PRD](../../prd.md). F03 consome da [F01](../F01-contas/spec.md) a sessão de participante (`req.user`, `requireRole`) e da [F02](../F02-eventos/spec.md) o evento, a vitrine (`findPublishedEvent`), a função de edição e `formatBRL`. Provê o ingresso, o serviço de compra, as vagas disponíveis, o gateway simulado e "Meus ingressos".

## Decisões técnicas

| Tema | Decisão | Motivo |
|---|---|---|
| Serviço único | `purchase()` em `src/tickets.js` é o caminho de compra de todos os canais. Verifica nesta ordem: cartão (`^\d{16}$`), evento publicado, vaga. | Mesma regra na vitrine e na API de parceiros. |
| Concorrência | A compra é uma transação em uma única conexão: `SELECT ... FROM events WHERE id = $1 FOR UPDATE`, confere a situação, conta os ingressos `pending` e `confirmed`, insere e faz `COMMIT`. A contagem é uma instrução separada, posterior à trava; no isolamento padrão (`READ COMMITTED`) ela enxerga o que a transação anterior gravou. | R07. Compras do mesmo evento entram em fila no banco; eventos diferentes não se bloqueiam; sem repetição de transação. Consultar pelo pool dentro da transação esgotaria as conexões na rajada, por isso todas as consultas usam a conexão da transação. |
| Edição de lotação | A função de edição da F02 passa a rodar em transação: trava o evento com o mesmo `FOR UPDATE`, conta as ocupadas e só grava se a nova lotação for maior ou igual a elas. Caso contrário nada é gravado, em nenhum campo. | R03 sob compras simultâneas, com o mesmo mecanismo de R07. |
| Preço | `tickets.price_cents` recebe, dentro da transação, o preço do evento lido com a trava. | R03: mudança de preço vale só para compras posteriores. |
| Código | 8 caracteres sorteados com `crypto.randomInt` no alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (sem `I`, `O`, `0`, `1`), com restrição `UNIQUE`. Inserção com `ON CONFLICT (code) DO NOTHING`; sem linha de volta, sorteia outro (até 5 tentativas). | R09. A colisão não aborta a transação. |
| Gateway | Na compra, o resultado (pelo final do cartão) e o instante da resposta (`resolve_at = clock_timestamp() + atraso`) são gravados no ingresso. Um laço no próprio app, a cada 500 ms, executa `UPDATE tickets SET status = gateway_result WHERE status = 'pending' AND resolve_at <= now()`. Falha de uma volta é registrada no log e a volta seguinte tenta de novo. | R08. A pendência está no banco e sobrevive a reinício. Só ingresso pendente muda, então resposta tardia não sobrescreve outro status. |
| Atraso | Sorteado em 2500 a 3300 ms para os finais rápidos e em 32000 a 36000 ms para `0003` e `0004`. A resposta observada é o atraso mais até 500 ms do laço, o que deixa folga dentro das faixas de 2 a 5 s e de 30 a 40 s. | O laço não pode empurrar a resposta para fora da faixa do brief. |
| Atraso em teste | `GATEWAY_DELAY_FACTOR` multiplica o atraso sorteado; ausente ou vazia vale `1`. É definida só no ambiente de testes (`compose.test.yaml`, ex.: `0.01`), nunca em `compose.yaml`. O intervalo do laço não muda. | Testes rápidos sem alterar o modo padrão. |
| Cartão | O número não é gravado nem registrado em log; dele saem só o resultado e o atraso. | Não há uso posterior para o dado. |
| Resposta da compra | A resposta é enviada logo após o `COMMIT`, sem esperar o gateway. | R06. |
| Limitações | Resposta que venceu com o app parado é aplicada depois que ele volta, fora da faixa de tempo. Não há limite de compras por participante; reenviar o formulário compra outro ingresso. | O brief não limita compras; o produto roda em um único processo local. |

### Interface para as outras features

`src/tickets.js` expõe (importá-lo não inicia o servidor HTTP nem o laço do gateway):

- `purchase({ eventId, cardNumber, channel, userId = null, buyerEmail = null })`: devolve `{ ticket }` (linha de `tickets`, com `status = 'pending'`) ou `{ error }`, com `error` igual a `invalid_request` (cartão que não casa com `^\d{16}$`), `event_not_available` (evento inexistente, `id` que não seja inteiro válido, rascunho ou cancelado) ou `sold_out`, verificados nesta ordem. Nos três erros nada é criado. `channel` é `web` (com `userId`) ou `partner` (sem `userId`, com `buyerEmail`). Quem chama valida o que é seu (a F04 valida o corpo e o e-mail).
- `availableSeats(eventId, db = pool)`: lotação menos os ingressos `pending` e `confirmed`; `0` para evento cancelado ou inexistente. Recebe um `id` de evento válido. Usada pela vitrine, pela F04 e pela F05.
- `occupiedSeats(eventId, db = pool)`: quantos ingressos `pending` e `confirmed` o evento tem. Usada por `availableSeats` e pela verificação de lotação em `updateEvent` (F02), que passa a devolver `true` quando grava e `false`, sem gravar nada, quando a nova lotação é menor que as vagas ocupadas.

`src/gateway.js` expõe `gatewayDecision(cardNumber, factor)`, que devolve `{ result, delayMs }` (`factor` assume o valor de `GATEWAY_DELAY_FACTOR`), `resolveDue()`, uma volta do laço, e `startGateway()`, chamada no boot do app.

A F05 lê os ingressos por `code` e `event_id` e grava `checked_in_at`. A F06 muda a situação do evento e os status em uma transação que trava a linha do evento; assim nenhuma compra entra depois do cancelamento, e o laço ignora o que deixou de ser pendente. Os ingressos mudam em um único comando, `UPDATE tickets SET status = case status when 'confirmed' then 'refunded' else 'cancelled' end WHERE event_id = $1 AND status in ('pending','confirmed')`, porque o laço não trava o evento: com um comando para os confirmados seguido de outro para os pendentes, ele pode confirmar um pendente no meio e deixar ingresso confirmado em evento cancelado.

## Modelo de dados

Em `db/schema.sql`, idempotente. A seed não cria ingressos.

| Tabela | Coluna | Tipo e restrição |
|---|---|---|
| `tickets` | `id` | `integer generated always as identity`, chave primária |
| `tickets` | `event_id` | `integer not null references events(id)` |
| `tickets` | `user_id` | `integer references users(id)`; preenchido na vitrine, nulo na API |
| `tickets` | `buyer_email` | `text`; registro do comprador informado pelo parceiro (F04), já que a compra pela API não tem conta; nulo na vitrine; não vincula o ingresso a conta e nenhuma tela ou rota o devolve |
| `tickets` | `channel` | `text not null check (channel in ('web','partner'))` |
| `tickets` | `status` | `text not null default 'pending' check (status in ('pending','confirmed','declined','cancelled','refunded'))` |
| `tickets` | `code` | `text not null unique` |
| `tickets` | `price_cents` | `integer not null check (price_cents > 0)` |
| `tickets` | `gateway_result` | `text not null check (gateway_result in ('confirmed','declined'))` |
| `tickets` | `resolve_at` | `timestamptz not null` |
| `tickets` | `checked_in_at` | `timestamptz`; nulo até o check-in (F05) |
| `tickets` | `created_at` | `timestamptz not null default now()` |

Restrição da tabela: `check ((channel = 'web') = (user_id is not null))`.

| Final do cartão | `gateway_result` | Atraso sorteado |
|---|---|---|
| `0001` | `confirmed` | 2500 a 3300 ms |
| `0002` | `declined` | 2500 a 3300 ms |
| `0003` | `confirmed` | 32000 a 36000 ms |
| `0004` | `declined` | 32000 a 36000 ms |
| qualquer outro | `declined` | 2500 a 3300 ms |

## Rotas e telas

| Método e caminho | Quem | Comportamento |
|---|---|---|
| `GET /eventos/:id` | todos | Página da F02 (só evento publicado) acrescida da compra. Sem vaga, para qualquer pessoa: "Ingressos esgotados", sem formulário. Com vaga: participante vê o formulário (`action="/eventos/:id/comprar"`, campo `cartao`); visitante vê o link "Entrar para comprar" (`/entrar`); organizador vê "Só participantes compram ingressos". A disponibilidade é calculada a cada requisição. |
| `POST /eventos/:id/comprar` | participante | Visitante: `303` para `/entrar`. Organizador: `403`. Remove todos os espaços de `cartao` e chama `purchase()` com `channel: 'web'`. Sucesso: `303` para `/meus-ingressos`. Cartão inválido, ausente ou repetido: `422` com "Informe um cartão com 16 dígitos". Evento não disponível: `404`, mesmo com cartão inválido (não há página do evento para devolver). Sem vaga: `409` com "Ingressos esgotados". Outros campos enviados são ignorados. |
| `GET /meus-ingressos` | participante | Só os ingressos com `user_id` do participante logado, do mais novo ao mais antigo, em qualquer status. Cada ingresso é um `<tr>` escrito em uma única linha do HTML, com nome do evento, rótulo do status e código. Sem ingressos: "Você ainda não tem ingressos". Visitante: `303` para `/entrar`; organizador: `403`. |
| `POST /organizador/eventos/:id` | dono | Edição da F02 com a verificação de lotação: abaixo das vagas ocupadas, `422` com "A lotação não pode ser menor que as vagas ocupadas"; nada muda. Igual ou acima, grava. |

O cabeçalho comum passa a mostrar ao participante o link "Meus ingressos".

Rótulos na interface:

| `status` | Rótulo |
|---|---|
| `pending` | pendente |
| `confirmed` | confirmado |
| `declined` | recusado |
| `cancelled` | cancelado |
| `refunded` | estornado |

## Regras cobertas

| Regra | Parte coberta por F03 | Critérios |
|---|---|---|
| R02 | Só evento publicado aceita compra; a listagem da API é da F04. | F03.1, XF-03 |
| R03 | Lotação nunca abaixo das ocupadas; preço gravado em cada compra. | F03.11, F03.12 |
| R05 | Cálculo de vagas ocupadas e disponíveis. | F03.5, F03.11 |
| R06 | Um ingresso por compra, nasce pendente, ocupa vaga e não espera o gateway; a compra pela API é exposta pela F04. | F03.1, F03.2, F03.3 |
| R07 | Recusa sem vaga e lotação garantida sob compras simultâneas. | F03.6, F03.7 |
| R08 | Gateway simulado confirma ou recusa; a recusa libera a vaga. | F03.4, F03.5, F03.13 |
| R09 | Código único e "Meus ingressos". | F03.8, F03.9, F03.10 |
