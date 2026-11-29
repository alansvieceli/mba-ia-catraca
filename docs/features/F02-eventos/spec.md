# Spec: F02 Eventos e vitrine

Critérios F02.1 a F02.9 do [PRD](../../prd.md). F02 consome da [F01](../F01-contas/spec.md) a sessão (`req.user`) e a restrição por papel montada em `/organizador`. Provê o evento, a página de gestão com verificação de dono e a vitrine pública.

## Decisões técnicas

| Tema | Decisão | Motivo |
|---|---|---|
| Dono | `events.owner_id` recebe `req.user.id` na criação. Campo de dono ou de situação enviado na requisição é ignorado. | O dono e a situação são definidos pelo servidor. |
| Situação | `events.status`: `draft`, `published` ou `cancelled`, com rótulos "Rascunho", "Publicado" e "Cancelado". Todo evento nasce `draft`. Publicar é um `UPDATE` que só altera linha em `draft`. | R02. A ação de cancelar é da F06. |
| Preço | Texto em reais no formato brasileiro que, depois de remover os espaços das pontas, casa com `^(\d+\|[1-9]\d{0,2}(\.\d{3})+)(,\d{1,2})?$` (`150`, `150,00`, `1.500,5`). Convertido para centavos inteiros, sem ponto flutuante, entre 1 e 2147483647. `150.00`, `0.500` e `0.001` são rejeitados: o grupo de milhar não começa com zero. | Evita ler o ponto como vírgula e erro de arredondamento. |
| Exibição de preço | `R$ 1.500,00`, com espaço comum (U+0020) depois de `R$`. | Mesmo texto em todas as telas e verificável por `grep`. |
| Lotação | Texto casando com `^\d+$`, entre 1 e 2147483647. | R01; o teto é o do tipo `integer`. |
| Data e hora | Campo `datetime-local` (`AAAA-MM-DDTHH:MM`), interpretado e exibido no deslocamento fixo `-03:00`; exibição `DD/MM/AAAA HH:MM`. Data inexistente (ex.: 30/02) é rejeitada. O instante precisa ser posterior ao momento da requisição, na criação e em toda edição. | R01. O brief deixa o fuso livre. |
| Nome e local | Texto não vazio depois de remover espaços das pontas. | R01. |
| Validação | Uma função só, usada na criação e na edição, que devolve todos os erros encontrados. Campo ausente ou repetido (que não chegue como texto) é inválido. | Mesmas regras nas duas ações (F02.7). |
| Verificação de dono | `loadOwnedEvent(req, id)` busca por `id` **e** `owner_id = req.user.id`. Evento alheio, inexistente ou `id` que não seja inteiro válido resultam na mesma resposta `404`, com página genérica sem dado algum de evento no corpo e no `<title>`. Toda rota `/organizador/eventos/:id` e subcaminhos passa por ela antes de usar os campos enviados ou agir. Requisição que o servidor não consegue ler (ex.: corpo grande demais, charset não suportado) é recusada antes disso com erro `4xx` genérico, sem dado de evento. | R13 em um ponto só; quem não é dono não distingue evento alheio de inexistente. |
| Vitrine | Só eventos `published`. A data já ter passado não retira o evento. | R02 literal. |
| Saída HTML | Todo dado de evento passa pela função de escape da página base (F01). | Evita injeção de HTML. |
| Limitações | Não há exclusão nem despublicação de evento. A redução de lotação abaixo das vagas ocupadas (R03) é verificada pela F03, dona da contagem de vagas, na mesma função de edição. A recusa de editar ou publicar evento cancelado é da F06. | Fronteiras entre features definidas no PRD. |

### Interface para as outras features

`src/events.js` expõe:

- `loadOwnedEvent(req, id)`: a linha de `events` do organizador logado, ou `null` (a rota responde `404`). F05 e F06 usam nas rotas sob `/organizador/eventos/:id`.
- `listPublishedEvents()`: eventos `published`, por data de início. Usada na vitrine e pela F04.
- `findPublishedEvent(id)`: o evento `published`, ou `null`. Usada na página pública e disponível para F03 e F04.
- `updateEvent(id, dados)`: a função de edição. Grava todos os campos já validados (`name`, `startsAt`, `location`, `capacity`, `priceCents`) de um evento já verificado por `loadOwnedEvent`. É nela que a F03 verifica a lotação.

`src/money.js` expõe `parseBRL(texto)` (centavos, ou `null` se inválido) e `formatBRL(centavos)`.

A F03 acrescenta a compra à página pública `/eventos/:id` e a verificação de lotação à edição. A F05 e a F06 acrescentam check-in, painel e cancelamento à página de gestão.

## Modelo de dados

Em `db/schema.sql`, idempotente. A seed não cria eventos.

| Tabela | Coluna | Tipo e restrição |
|---|---|---|
| `events` | `id` | `integer generated always as identity`, chave primária |
| `events` | `owner_id` | `integer not null references users(id)` |
| `events` | `name` | `text not null` |
| `events` | `starts_at` | `timestamptz not null` |
| `events` | `location` | `text not null` |
| `events` | `capacity` | `integer not null check (capacity >= 1)` |
| `events` | `price_cents` | `integer not null check (price_cents > 0)` |
| `events` | `status` | `text not null default 'draft' check (status in ('draft','published','cancelled'))` |
| `events` | `created_at` | `timestamptz not null default now()` |

A situação do evento é a coluna `events.status`; evento cancelado é a linha com `status = 'cancelled'`.

## Rotas e telas

Todas as rotas sob `/organizador` já exigem papel de organizador (F01): visitante recebe `303` para `/entrar`, participante `403`. Formulários usam os campos `nome`, `inicio`, `local`, `lotacao` e `preco`.

| Método e caminho | Quem | Comportamento |
|---|---|---|
| `GET /` | todos | Vitrine: nome, data, local e preço de cada evento publicado, com link para `/eventos/:id`; cada evento é um `<li>` escrito em uma única linha do HTML. Sem eventos: "Nenhum evento publicado". |
| `GET /eventos/:id` | todos | Evento publicado: `200` com nome, data, local e preço. Rascunho, cancelado ou inexistente: `404`. |
| `GET /organizador` | organizador | Lista só dos próprios eventos, por data de início, com nome, data, situação e link para a gestão, e o link "Novo evento". |
| `GET /organizador/eventos/novo` | organizador | Formulário de criação. |
| `POST /organizador/eventos` | organizador | Válido: cria rascunho e responde `303` para `/organizador/eventos/:id`. Inválido: `422` com as mensagens; nada é criado. |
| `GET /organizador/eventos/:id` | dono | Página de gestão: dados, situação, formulário de edição preenchido (preço sem o `R$`, ex.: `1.500,00`) e, em rascunho, o botão "Publicar". |
| `POST /organizador/eventos/:id` | dono | Edição de todos os campos. Válida: grava e responde `303` para a gestão. Inválida: `422` com as mensagens; nada muda. |
| `POST /organizador/eventos/:id/publicar` | dono | Rascunho vira publicado; já publicado fica como está. Responde `303` para a gestão. |

Nas três últimas rotas, quem não é o dono recebe `404` e nada é alterado (requisição ilegível: o erro `4xx` genérico da decisão "Verificação de dono").

Mensagens de validação:

| Condição | Mensagem |
|---|---|
| Nome vazio | Informe o nome do evento |
| Local vazio | Informe o local do evento |
| Data ausente, mal formada ou inexistente | Informe uma data de início válida |
| Data que não está no futuro | A data de início precisa estar no futuro |
| Lotação inválida | A lotação deve ser um número inteiro de no mínimo 1 |
| Preço inválido | Informe um preço em reais maior que zero (ex.: 150,00) |

## Regras cobertas

| Regra | Parte coberta por F02 | Critérios |
|---|---|---|
| R01 | Campos do evento e validações, na criação e na edição. | F02.1, F02.2, F02.3, F02.7 |
| R02 | Nasce rascunho; só publicado aparece na vitrine. Listagem da API e compra são de F04 e F03. | F02.4, F02.5 |
| R04 | Página de gestão com URL própria, edição e publicação. Cancelar, check-in e painel são de F06 e F05. | F02.6, F02.7 |
| R13 | Lista e gestão restritas ao dono. | F02.8, F02.9 |
