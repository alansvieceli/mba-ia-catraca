# Spec: F06 Cancelamento

Critérios F06.1 a F06.7 do [PRD](../../prd.md). F06 consome da [F02](../F02-eventos/spec.md) a situação do evento, a vitrine, a página de gestão e `loadOwnedEvent`; da [F03](../F03-compra/spec.md) o ingresso, o gateway e `availableSeats`; os efeitos aparecem na API da [F04](../F04-api-parceiros/spec.md) e no check-in e painel da [F05](../F05-checkin-painel/spec.md). A restrição por papel e a verificação de dono chegam com a página de gestão da F02: F06 acrescenta rotas sob esse caminho e não consome a F01 diretamente.

## Decisões técnicas

| Tema | Decisão | Motivo |
|---|---|---|
| Ponto único | `cancelEvent(eventId)` em `src/cancel.js` faz todo o cancelamento. | Uma só implementação de R11. |
| Transação | Uma única conexão: `BEGIN`; `UPDATE events SET status = 'cancelled' WHERE id = $1 AND status = 'published'`; o comando único dos ingressos (linha seguinte); `COMMIT`. Se o primeiro comando não alterar linha, nada mais é executado e nada muda. Falha em qualquer comando desfaz tudo e a resposta é `500`. | Não existe evento cancelado com ingressos por mudar. O `UPDATE` condicional deixa só um de dois cancelamentos simultâneos agir. |
| Ingressos | Um único comando: `UPDATE tickets SET status = case status when 'confirmed' then 'refunded' else 'cancelled' end WHERE event_id = $1 AND status in ('pending','confirmed')`. Não pode ser dividido em um comando por status. | O laço do gateway não trava o evento. Com dois comandos (primeiro os confirmados, depois os pendentes), ele pode confirmar um pendente no meio e sobra ingresso confirmado em evento cancelado. Com um só, uma linha que o laço esteja alterando é esperada e reavaliada: se virou `confirmed`, passa a `refunded`; se virou `declined`, fica como está. |
| Trava do evento | O `UPDATE` de `events` trava a linha até o `COMMIT` e disputa com o `FOR UPDATE` da compra, da edição (F03) e do check-in (F05). O comando dos ingressos vem depois dele. | Uma compra em andamento termina antes e o ingresso dela é cancelado; uma compra posterior encontra o evento cancelado. No isolamento padrão (`READ COMMITTED`), o segundo comando enxerga o que a transação anterior gravou. |
| Prazo | O cancelamento é síncrono: os status já mudaram quando a resposta é enviada. Não há tarefa em segundo plano. | R11 dá até 10 segundos. |
| Resposta tardia | Nenhuma mudança no gateway: o laço da F03 só altera ingresso `pending`, e o cancelamento não deixa nenhum. | R11. |
| Irreversível | Nenhuma rota tira um evento de `cancelled`. Publicar e editar evento cancelado são recusados com `409`. A edição confere a situação de novo dentro da transação, com a linha do evento travada. | R11. Uma edição iniciada antes do cancelamento não grava depois dele. |
| O que se preserva | Ingresso `declined` não muda. `checked_in_at`, `price_cents` e `code` não são alterados. | O ingresso estornado que passou pelo check-in continua respondendo `checkedIn: true` na API. |
| Demais telas e API | Vitrine, compra, API de parceiros, check-in, painel e `availableSeats` já decidem pela situação do evento e pelo status do ingresso; F06 não duplica essas regras. | F02 a F05 especificam o comportamento com evento cancelado. |
| Limitações | O botão cancela no primeiro clique, sem tela de confirmação. O estorno é só a mudança de status; não há movimentação de dinheiro, pois o gateway é simulado. Evento publicado pode ser cancelado mesmo com a data já passada; rascunho não. | O produto não usa JavaScript no navegador e o brief não pede confirmação nem estorno financeiro. |

### Interface para as outras features

`cancelEvent(eventId)` (`src/cancel.js`): recebe o `id` de um evento já verificado por `loadOwnedEvent`; devolve `true` se cancelou e `false` se o evento não estava publicado. Importar o módulo não inicia o servidor HTTP nem o laço do gateway.

## Modelo de dados

Nenhuma tabela ou coluna nova. F06 usa o valor `cancelled` de `events.status` (F02) e os valores `cancelled` e `refunded` de `tickets.status` (F03).

| Antes | Depois do cancelamento |
|---|---|
| evento `published` | `cancelled` |
| ingresso `confirmed`, com ou sem check-in | `refunded` |
| ingresso `pending` | `cancelled` |
| ingresso `declined` | `declined` |

## Rotas e telas

| Método e caminho | Quem | Comportamento |
|---|---|---|
| `POST /organizador/eventos/:id/cancelar` | dono | Evento publicado: chama `cancelEvent` e responde `303` para `/organizador/eventos/:id`. Rascunho ou já cancelado: `409` com "Só evento publicado pode ser cancelado"; nada muda. |
| `GET /organizador/eventos/:id` | dono | Publicado: acrescenta o formulário `action="/organizador/eventos/:id/cancelar"` com o botão "Cancelar evento". Rascunho: sem esse formulário. Cancelado: dados e situação "Cancelado", sem os formulários de edição, publicação e cancelamento; check-in e painel (F05) continuam. |
| `POST /organizador/eventos/:id` | dono | Evento cancelado: `409` com "Evento cancelado não pode ser alterado", com corpo válido ou não; nada muda. Nos demais, a edição de F02 e F03. |
| `POST /organizador/eventos/:id/publicar` | dono | Evento cancelado: `409` com "Evento cancelado não pode ser alterado". Nos demais, a publicação de F02. |
| `GET /organizador/eventos/:id/cancelar` e `GET /organizador/eventos/:id/publicar` | dono | São os endereços que ficam no navegador depois de uma recusa: respondem `303` para `/organizador/eventos/:id`, sem cancelar nem publicar. |

Nas seis rotas, visitante recebe `303` para `/entrar` e participante `403` (restrição montada em `/organizador`); outro organizador, evento inexistente ou `id` inválido recebem `404` de `loadOwnedEvent`, sem dado do evento e sem alteração.

## Regras cobertas

| Regra | Parte coberta por F06 | Critérios |
|---|---|---|
| R02 | Evento cancelado fora da vitrine e da API, sem compras. | F06.3, XF-08, XF-10 |
| R04 | Cancelamento na página de gestão. | F06.1, F06.2 |
| R05 | Vagas disponíveis zero em evento cancelado. | F06.6, XF-11 |
| R10 | Check-in de evento cancelado (regra da F05, exercitada com o cancelamento real). | XF-11 |
| R11 | Cancelamento irreversível, estorno, cancelamento dos pendentes e resposta tardia ignorada. | F06.1 a F06.5, XF-08, XF-09, XF-10, XF-11 |
| R12 | Painel depois do cancelamento. | XF-11 |
| R13 | Só o dono cancela. | F06.7 |
