# Spec: F05 Check-in e painel

Critérios F05.1 a F05.7 do [PRD](../../prd.md). F05 consome da [F02](../F02-eventos/spec.md) a página de gestão, `loadOwnedEvent`, a situação do evento e `formatBRL`, e da [F03](../F03-compra/spec.md) o ingresso (`code`, `status`, `price_cents`, `channel`, `checked_in_at`) e `availableSeats`. A restrição por papel e a verificação de dono chegam com a página de gestão da F02: F05 acrescenta rotas sob esse caminho e não consome a F01 diretamente. F05 não consome a F04 nem a F06.

## Decisões técnicas

| Tema | Decisão | Motivo |
|---|---|---|
| Ponto único | `checkIn(eventId, codigo)` em `src/checkin.js` normaliza o código, avalia as situações e grava a marca. Devolve a mensagem. | Uma só implementação da ordem de R10. |
| Normalização | Espaços nas pontas removidos e letras em maiúsculas. Campo ausente, repetido (que não chegue como texto) ou requisição sem corpo valem como código vazio. Código com caractere nulo vale como inexistente. Espaços no meio do código não são removidos. | F05.1; entrada externa não derruba a rota. |
| Ordem | (1) não há ingresso com esse `code` **e** `event_id` do evento da página: "Ingresso inválido para este evento"; (2) evento `cancelled`: "Evento cancelado"; (3) `status` diferente de `confirmed`: "Ingresso não confirmado"; (4) `checked_in_at` preenchido: "Ingresso já utilizado"; (5) "Entrada liberada". Vale a primeira situação verdadeira. | R10 literal. |
| Gravação | Só na situação 5: `checked_in_at = now()`. O `status` não muda. Nas outras quatro, nada é gravado. | F05.3; o ingresso segue confirmado, conta como vaga ocupada e entra na Receita. |
| Concorrência | O check-in é uma transação em uma única conexão: `SELECT status FROM events WHERE id = $1 FOR UPDATE`, depois a leitura do ingresso, a gravação e o `COMMIT`. | A mesma trava da compra (F03). Duas leituras simultâneas do mesmo código liberam uma entrada só, e um cancelamento que trave o evento (F06) não se intercala com o check-in. |
| Campo em evento cancelado | O campo de check-in continua disponível em qualquer situação do evento, e a lista de R10 vale. Em rascunho não há ingresso, então todo código é inválido. | O brief permite as duas formas no evento cancelado; manter o campo dispensa um segundo caminho. |
| Painel | `eventPanel(eventId)` em `src/panel.js` conta os ingressos do evento em uma consulta, sem filtrar canal; Vagas disponíveis vem de `availableSeats` da F03. Os resultados de `count` e `sum` chegam do `pg` como texto e são convertidos para número. | R05 e R12; a regra de vagas, inclusive zero em evento cancelado, fica em um lugar só. |
| Receita | Soma de `price_cents` dos ingressos `confirmed` (zero se não houver), exibida com `formatBRL`: `R$ 350,00`, `R$ 0,00`. | R03: vale o preço de cada compra, não o preço atual do evento. |
| Limitações | Não há como desfazer um check-in. Recarregar a página de resultado reenvia o código, e o segundo envio de um ingresso liberado mostra "Ingresso já utilizado". Os números mudam só ao recarregar. Contagens e vagas são lidas em consultas separadas e podem divergir se uma venda entrar entre elas; a recarga seguinte corrige. | Atualização em tempo real está fora do escopo. |

### Interface para as outras features

- `checkIn(eventId, codigo)` (`src/checkin.js`): recebe o `id` de um evento já verificado por `loadOwnedEvent` e devolve uma das cinco mensagens.
- `eventPanel(eventId)` (`src/panel.js`): devolve `{ confirmed, pending, checkedIns, availableSeats, revenueCents, refunded }`, todos números.

A F04 lê `checked_in_at` para responder `checkedIn`. A F06 muda a situação do evento e os status em uma transação que trava a linha do evento; check-in e painel passam a refletir o cancelamento sem mudança em F05.

## Modelo de dados

Nenhuma tabela ou coluna nova. O check-in lê `tickets` por `code` e `event_id` e grava `tickets.checked_in_at`, coluna criada pela F03.

| Número do painel | Definição |
|---|---|
| Confirmados | ingressos `confirmed`, com ou sem check-in |
| Pendentes | ingressos `pending` |
| Check-ins | ingressos `confirmed` com `checked_in_at` preenchido |
| Vagas disponíveis | `availableSeats`: lotação menos pendentes e confirmados; `0` em evento cancelado |
| Receita | soma de `price_cents` dos ingressos `confirmed` |
| Estornados | ingressos `refunded` |

## Rotas e telas

| Método e caminho | Quem | Comportamento |
|---|---|---|
| `GET /organizador/eventos/:id` | dono | Página de gestão da F02 acrescida do formulário de check-in (`action="/organizador/eventos/:id/checkin"`, campo `codigo`) e do painel. |
| `POST /organizador/eventos/:id/checkin` | dono | Chama `checkIn` e responde `200` com a página de gestão: a mensagem, o formulário e o painel já atualizado. |
| `GET /organizador/eventos/:id/checkin` | dono | É o endereço que fica no navegador depois do envio: responde `303` para `/organizador/eventos/:id`, sem fazer check-in. |

Nas três rotas, visitante recebe `303` para `/entrar` e participante `403` (restrição montada em `/organizador`); outro organizador recebe `404` de `loadOwnedEvent`, antes de o código ser lido, sem dado do evento e sem gravação.

Formato no HTML:

- A mensagem do check-in fica em um elemento escrito em uma única linha, `<p id="checkin-resultado">Entrada liberada</p>`, presente só na resposta do `POST`.
- O painel é uma tabela com a abertura `<table id="painel">`, cada linha e o fechamento `</table>` em linhas separadas do HTML. Cada número ocupa uma linha, `<tr><th>Confirmados</th><td>3</td></tr>`, nesta ordem: Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita, Estornados.

## Regras cobertas

| Regra | Parte coberta por F05 | Critérios |
|---|---|---|
| R03 | A Receita usa o preço guardado em cada ingresso. | F05.6 |
| R04 | Check-in e painel na página de gestão. | F05.1, F05.4 |
| R05 | Exibição das vagas disponíveis, zero em evento cancelado. | F05.5 |
| R10 | Entrada do código, ordem das cinco situações e marca de check-in. | F05.1, F05.2, F05.3 |
| R12 | Os seis números do painel, com vendas da vitrine e da API. | F05.3, F05.4, F05.5, F05.6 |
| R13 | Check-in e painel só para o dono. | F05.7 |
