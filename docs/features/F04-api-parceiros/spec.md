# Spec: F04 API de parceiros

Critérios F04.1 a F04.10 do [PRD](../../prd.md). F04 consome da [F02](../F02-eventos/spec.md) os eventos publicados (`listPublishedEvents`) e da [F03](../F03-compra/spec.md) o serviço de compra (`purchase`), as vagas disponíveis (`availableSeats`) e os ingressos. Provê as três rotas do contrato fixo do [brief](../../../ENUNCIADO.md).

## Decisões técnicas

| Tema | Decisão | Motivo |
|---|---|---|
| Local | Um roteador em `src/partner.js`, montado em `/api/partner` antes dos leitores de corpo e do middleware de sessão da aplicação. | A chave é conferida antes de o corpo ser lido; a API não usa cookie nem sessão. |
| Chave | Primeiro passo do roteador. Valor esperado: `PARTNER_API_KEY`; ausente ou vazia vale `catraca-parceiro-dev`. O cabeçalho `X-Api-Key` precisa ser igual a ele, diferenciando maiúsculas; a comparação usa `timingSafeEqual` sobre o SHA-256 dos dois valores. | A resposta `401` precede qualquer outra verificação. |
| Corpo | `express.json()` só na rota de compra, depois da chave. Erro de leitura do corpo (JSON malformado, grande demais, codificação não suportada), corpo ausente ou `Content-Type` com tipo de mídia diferente de `application/json` (parâmetros como `charset=utf-8` são aceitos) resultam em `422`. | Todo corpo que não dá para ler é corpo inválido. |
| Validação | `buyerEmail` é texto que casa com `^[^@\s\x00]+@[^@\s\x00]+$` (a regra da F01, sem o caractere nulo, que o banco não grava). `cardNumber` é texto que casa com `^\d{16}$`, sem remover espaços; número ou lista são recusados. Outros campos são ignorados. | Entrada externa conferida na borda; o contrato mostra os dois campos como texto. |
| Ordem dos erros | Chave (`401`), corpo (`422`), e então o retorno de `purchase()`: `event_not_available` (`404`) antes de `sold_out` (`409`). A F04 não consulta evento nem vaga por conta própria na compra. | Ordem do brief; a trava que garante a lotação fica em um lugar só. |
| Compra | `purchase({ eventId, cardNumber, channel: 'partner', buyerEmail })`, sem `userId`, mesmo que a requisição traga cookie ou o e-mail seja o de uma conta. A resposta não espera o gateway. | Compra de parceiro não se vincula a conta. |
| IDs | O `id` inteiro do banco em texto, para eventos e ingressos. `id` que não seja inteiro válido é tratado como inexistente (`404`). | O brief deixa o formato livre; nenhuma coluna nova. |
| Data | `startsAt` no deslocamento fixo `-03:00` da F02, no formato `AAAA-MM-DDTHH:MM:SS-03:00`. | ISO 8601 com fuso. |
| Listagem | Eventos de `listPublishedEvents()`, na ordem dela, cada um com `availableSeats(id)`. Evento esgotado continua na lista com `0`; data já passada não retira o evento. | Publicado e não cancelado; mesma regra da vitrine. |
| Limitações | Uma chave só; sem paginação e sem limite de requisições; a listagem faz uma consulta de vagas por evento; repetir a requisição de compra compra outro ingresso; o e-mail não exige ponto no domínio. | O brief não pede; o produto só roda localmente. |

### Interface para as outras features

F04 não exporta nada que outra feature importe além do roteador montado na aplicação. A F06 não precisa alterá-la: evento cancelado sai de `listPublishedEvents()`, `purchase()` responde `event_not_available` e a consulta lê o status gravado. O `checkedIn` reflete `tickets.checked_in_at`, que a F05 grava.

## Modelo de dados

F04 não cria tabela nem coluna. Campos das respostas:

| Campo | Origem |
|---|---|
| `id`, `name` | `events.id` (texto) e `events.name` |
| `startsAt`, `priceCents` | `events.starts_at` (formatado) e `events.price_cents` (inteiro) |
| `availableSeats` | `availableSeats()` da F03 (inteiro) |
| `ticketId`, `code`, `status` | `tickets.id` (texto), `tickets.code` e `tickets.status` |
| `eventId` | `tickets.event_id` (texto, igual ao `id` da listagem) |
| `checkedIn` | booleano: `tickets.checked_in_at` não nulo |

## Rotas e telas

Não há telas. Todas as respostas são JSON, com exatamente as chaves mostradas.

| Método e caminho | Resposta de sucesso | Erros, na ordem de verificação |
|---|---|---|
| `GET /api/partner/events` | `200` com uma lista de `{ id, name, startsAt, priceCents, availableSeats }` | `401` |
| `POST /api/partner/events/:eventId/purchases` | `202` com `{ ticketId, code, status: "pending" }` | `401`, `422`, `404` `event_not_available`, `409` |
| `GET /api/partner/tickets/:ticketId` | `200` com `{ ticketId, code, eventId, status, checkedIn }`, de qualquer canal de venda | `401`, `404` `ticket_not_found` |

| Status | Corpo |
|---|---|
| `401` | `{"error":"unauthorized"}` |
| `422` | `{"error":"invalid_request"}` |
| `404` | `{"error":"event_not_available"}` ou `{"error":"ticket_not_found"}` |
| `409` | `{"error":"sold_out"}` |

## Regras cobertas

| Regra | Parte coberta por F04 | Critérios |
|---|---|---|
| R02 | Rascunho e cancelado fora da listagem e sem compra. | F04.2, F04.5, XF-04 |
| R05 | Vagas disponíveis na listagem. | F04.2, XF-05 |
| R06 | Compra de um ingresso pela API, pendente, sem esperar o gateway. | F04.3 |
| R07 | Recusa sem vaga e lotação garantida sob requisições simultâneas. | F04.6, F04.7, XF-05 |
| R08 | Compra pela API segue o gateway simulado da F03. | XF-05 |
| R09 | Compra pela API não aparece em "Meus ingressos". | F04.10 |
| Brief, "API de parceiros" | Chave, validação do corpo e consulta de ingresso. | F04.1, F04.4, F04.8, F04.9 |
