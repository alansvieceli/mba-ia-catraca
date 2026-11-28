# PRD: Catraca (MVP)

## Visão

A Catraca vende ingressos para eventos pequenos, como shows em bar, workshops e meetups. O MVP precisa que compra, check-in, cancelamento, painel e API de parceiros funcionem juntos: evento cancelado não deixa entrar, estorno não conta como receita e a lotação vale também sob compras simultâneas.

Quem usa:

- **Visitante**: sem login, vê a vitrine de eventos.
- **Participante**: cria a própria conta, entra, sai, compra ingressos e vê os próprios ingressos.
- **Organizador**: conta criada pela seed; cria e opera os próprios eventos.
- **Parceiro**: sistema externo que vende ingressos pela API de parceiros, autenticado por chave.

As regras do produto são identificadas de R01 a R13 e citadas nos critérios de aceite. A fonte delas é o brief em [`ENUNCIADO.md`](../ENUNCIADO.md).

## Features

### F01 — Contas e acesso

**Provê:** contas com papel de participante ou organizador, cadastro de participante, entrada e saída, sessão e restrição da área de organizador por papel.

**Consome:** nada.

### F02 — Eventos e vitrine

**Provê:** evento com nome, data e hora de início, local, lotação, preço, dono e situação (`draft`, `published`, `cancelled`); criação, edição e publicação; lista do organizador; página de gestão com URL própria e verificação de dono; vitrine pública. A ação de cancelar pertence à F06.

**Consome:** F01 (sessão e papel de organizador).

### F03 — Compra e gateway

**Provê:** modelo completo do ingresso (status, código, preço pago, canal de venda `web` ou `partner`, marca de check-in ainda vazia); serviço de compra e cálculo de vagas disponíveis usados por todos os canais; compra na vitrine; gateway simulado assíncrono; "Meus ingressos"; proteção da lotação na compra e na edição do evento.

**Consome:** F01 (sessão de participante), F02 (eventos publicados, lotação, preço, vitrine e edição do evento).

### F04 — API de parceiros

**Provê:** as três rotas da API de parceiros (listagem de eventos à venda, compra e consulta de ingresso), autenticadas por chave.

**Consome:** F02 (eventos e situação), F03 (serviço de compra, vagas disponíveis e ingressos).

### F05 — Check-in e painel

**Provê:** check-in por código e painel do evento na página de gestão.

**Consome:** F02 (página de gestão, verificação de dono e situação do evento), F03 (ingressos, códigos, preço pago, marca de check-in e vagas disponíveis).

### F06 — Cancelamento

**Provê:** cancelamento irreversível de evento publicado, com estorno dos ingressos confirmados e cancelamento dos pendentes.

**Consome:** F02 (situação do evento, vitrine e página de gestão), F03 (ingressos e gateway), F04 (API de parceiros), F05 (check-in e painel).

## Grafo de dependências

Cada linha lê-se "De consome Para".

| De | Para | O que é consumido | Critérios XF |
|---|---|---|---|
| F02 | F01 | sessão e papel de organizador | XF-01 |
| F03 | F01 | sessão de participante | XF-02 |
| F03 | F02 | eventos publicados, lotação, preço, vitrine e edição do evento | XF-03 |
| F04 | F02 | eventos e situação de publicação | XF-04 |
| F04 | F03 | serviço de compra, vagas disponíveis e ingressos | XF-05 |
| F05 | F02 | página de gestão, verificação de dono e situação do evento | XF-06 |
| F05 | F03 | ingressos, códigos, preço pago, marca de check-in e vagas | XF-07 |
| F06 | F02 | situação do evento, vitrine e página de gestão | XF-08 |
| F06 | F03 | ingressos e gateway | XF-09 |
| F06 | F04 | listagem, compra e consulta da API | XF-10 |
| F06 | F05 | check-in e painel | XF-11 |

## Waves

As waves são entregues na ordem. F04 e F05 não dependem uma da outra e são implementadas em paralelo.

| Wave | Features | Modo |
|---|---|---|
| W1 | F01 | sequencial |
| W2 | F02 | sequencial |
| W3 | F03 | sequencial |
| W4 | F04, F05 | paralela |
| W5 | F06 | sequencial |

## Critérios de aceite

### F01

- F01.1 O visitante cria uma conta de participante com nome, e-mail e senha e consegue entrar com ela.
- F01.2 Cadastro com e-mail já existente é rejeitado com mensagem, sem criar outra conta.
- F01.3 O usuário entra com e-mail e senha; credencial errada não abre sessão; depois de sair, a sessão deixa de valer.
- F01.4 As contas da seed (organizador A, organizador B e participante) conseguem entrar.
- F01.5 O produto não cadastra organizador: todo cadastro cria participante, mesmo que a requisição peça outro papel.
- F01.6 Participante e visitante não acessam a área de organizador (R13).

### F02

- F02.1 O organizador cria um evento com nome, data e hora de início, local, lotação e preço; lotação que não seja inteiro de no mínimo 1 e preço que não seja maior que zero são rejeitados (R01).
- F02.2 O preço é informado em reais no formato brasileiro (ex.: `150,00`) e exibido com o mesmo valor (R01).
- F02.3 Data de início no passado é rejeitada ao criar e ao editar (R01).
- F02.4 Todo evento nasce como rascunho e não aparece na vitrine (R02).
- F02.5 O organizador publica o evento; publicado, ele aparece na vitrine para visitante sem login (R02).
- F02.6 Cada evento tem uma página de gestão com URL própria, onde o dono edita e publica (R04).
- F02.7 Todos os campos do evento podem ser editados em rascunho e publicado, com as mesmas validações da criação (R01, R04).
- F02.8 A lista da área de organizador mostra só os eventos do próprio organizador (R13).
- F02.9 Outro organizador que abra ou envie dados à URL de gestão recebe 404, sem nenhum dado do evento no corpo nem no título da página, e nada é alterado (R13).

### F03

- F03.1 O participante compra um ingresso por vez na vitrine, sem limite de compras; visitante e organizador não compram pela vitrine (R06).
- F03.2 A compra nasce pendente, já ocupa vaga e é respondida sem esperar o gateway; "Meus ingressos" a mostra pendente logo em seguida (R06).
- F03.3 O cartão precisa ter 16 dígitos (a vitrine ignora espaços); fora disso a compra é rejeitada e nenhum ingresso é criado (R06).
- F03.4 No modo padrão, o gateway simulado responde conforme o final do cartão: `0001` aprova em 2 a 5 s; `0002` recusa em 2 a 5 s; `0003` aprova em 30 a 40 s; `0004` recusa em 30 a 40 s; qualquer outro recusa em 2 a 5 s. O ingresso fica confirmado ou recusado conforme a resposta (R08).
- F03.5 Em evento não cancelado, vagas ocupadas são os ingressos pendentes mais os confirmados; vagas disponíveis são a lotação menos as ocupadas; a recusa libera a vaga. Em evento cancelado vale F06.6 (R05, R08).
- F03.6 Sem vaga, a vitrine exibe **Ingressos esgotados**, no lugar da compra ou como resposta à tentativa, e nenhum ingresso é criado (R07).
- F03.7 Em cada evento novo com lotação 5, 30 compras simultâneas no serviço de compra resultam em exatamente 5 aceitas e 25 recusadas por falta de vaga (R07).
- F03.8 Cada ingresso tem um código único (R09).
- F03.9 "Meus ingressos" mostra, para cada ingresso comprado pelo participante e só para os dele, o evento, o status e o código, inclusive os recusados (R09).
- F03.10 A interface exibe o status com os rótulos pendente, confirmado, recusado, cancelado e estornado, que correspondem na API aos valores `pending`, `confirmed`, `declined`, `cancelled` e `refunded` (R09).
- F03.11 Reduzir a lotação abaixo das vagas ocupadas é rejeitado, mesmo com compras simultâneas à edição; aumentar é aceito (R03, R05).
- F03.12 Cada ingresso guarda o preço vigente na compra; mudança de preço vale só para as compras feitas depois dela (R03).
- F03.13 Compra pendente no momento de um reinício do produto é resolvida pelo gateway depois que ele volta (R08).

### F04

- F04.1 Nas três rotas, sem o cabeçalho `X-Api-Key` ou com chave inválida, a resposta é `401` com `{"error":"unauthorized"}`, antes de qualquer outra verificação.
- F04.2 `GET /api/partner/events` responde `200` com a lista dos eventos publicados e não cancelados, cada um com exatamente `id` (string), `name`, `startsAt` (ISO 8601 com fuso), `priceCents` (inteiro) e `availableSeats`; rascunho fica fora (R02, R05).
- F04.3 `POST /api/partner/events/{eventId}/purchases` com `buyerEmail` e `cardNumber` válidos responde `202` com exatamente `ticketId` (string), `code` e `status` igual a `pending`, sem esperar o gateway (R06).
- F04.4 Campo faltando, e-mail mal formado, cartão sem 16 dígitos ou JSON malformado respondem `422` com `{"error":"invalid_request"}`, mesmo que o evento não exista ou esteja sem vaga, e nenhum ingresso é criado.
- F04.5 Com corpo válido, evento inexistente, em rascunho ou cancelado responde `404` com `{"error":"event_not_available"}`, mesmo sem vaga (R02).
- F04.6 Sem vaga, a compra responde `409` com `{"error":"sold_out"}` (R07).
- F04.7 Em duas rodadas, cada uma em um evento novo com lotação 5, 30 compras simultâneas pela API resultam em exatamente 5 respostas `202` e 25 respostas `409` (R07).
- F04.8 `GET /api/partner/tickets/{ticketId}` responde `200` com exatamente `ticketId`, `code`, `eventId`, `status` e `checkedIn`, para ingresso de qualquer canal de venda; `ticketId` e `eventId` são strings (`eventId` igual ao `id` da listagem); `checkedIn` é o booleano `true` quando o ingresso tem a marca de check-in e `false` caso contrário.
- F04.9 Consulta de ingresso inexistente responde `404` com `{"error":"ticket_not_found"}`.
- F04.10 Compra pela API não fica vinculada a conta de participante, mesmo que `buyerEmail` seja o de uma conta: não aparece em "Meus ingressos" (R09).

### F05

- F05.1 Na página de gestão, o dono informa o código de um ingresso; espaços nas pontas são ignorados e letras minúsculas valem como maiúsculas (R04, R10).
- F05.2 O check-in avalia as situações na ordem e exibe a mensagem da primeira verdadeira: (1) código inexistente ou de outro evento: **Ingresso inválido para este evento**; (2) evento cancelado: **Evento cancelado**; (3) ingresso não confirmado: **Ingresso não confirmado**; (4) ingresso que já passou pelo check-in: **Ingresso já utilizado**; (5) nenhuma das anteriores: **Entrada liberada** (R10).
- F05.3 O check-in grava a marca de check-in no ingresso (modelo de F03) e não muda o status: ele continua confirmado e passa a contar como check-in (R10, R12).
- F05.4 A página de gestão mostra o painel com Confirmados (inclusive os que já passaram pelo check-in), Pendentes, Check-ins (confirmados com check-in) e Estornados, contando as vendas da vitrine e da API (R04, R12).
- F05.5 Em evento não cancelado, o painel mostra Vagas disponíveis como a lotação menos os ingressos pendentes e confirmados; em evento cancelado vale F06.6 (R05, R12).
- F05.6 O painel mostra a Receita como a soma do valor pago pelos ingressos confirmados, com o preço vigente em cada compra, no formato `R$ 350,00` (R03, R12).
- F05.7 Check-in e painel de um evento só são acessíveis ao dono; outro organizador, participante e visitante não veem dados nem registram check-in (R13).

### F06

- F06.1 Na página de gestão, o dono cancela um evento publicado; rascunho não pode ser cancelado (R04, R11).
- F06.2 O evento cancelado não pode ser editado, republicado nem cancelado de novo: a página de gestão não oferece essas ações e o servidor rejeita a tentativa (R11).
- F06.3 O evento cancelado sai da vitrine e não aceita compras (R02, R11).
- F06.4 Em até 10 segundos, os ingressos confirmados passam a estornados, inclusive os que passaram pelo check-in, e os pendentes a cancelados (R11).
- F06.5 Resposta do gateway que chegue depois do cancelamento não muda o status de nenhum ingresso (R11).
- F06.6 Vagas disponíveis de evento cancelado são zero (R05).
- F06.7 Só o dono cancela: outro organizador, participante e visitante não conseguem cancelar o evento (R13).

### Cross-feature

- XF-01 (F02→F01): o organizador da seed entra e chega à lista e à criação de eventos, e o evento criado fica vinculado a ele; participante e visitante que abrem essas telas ou a URL de gestão não veem nenhum dado de evento (R13).
- XF-02 (F03→F01): um participante recém-cadastrado compra na vitrine e vê o ingresso em "Meus ingressos"; depois de sair, não consegue comprar nem ver os ingressos (R06, R09).
- XF-03 (F03→F02): evento publicado em F02 aparece na vitrine e aceita compra pelo preço atual do evento; rascunho responde 404 na vitrine e não aceita compra (R02, R03).
- XF-04 (F04→F02): evento criado e publicado pelo organizador passa a constar na listagem da API com o nome, a data, o preço em centavos e as vagas do evento, e reflete uma edição posterior; rascunho não consta (R02).
- XF-05 (F04→F03): compra pela API ocupa vaga também para a vitrine, segue o gateway pelo final do cartão e libera a vaga na recusa; a consulta pela API devolve o status atual de ingresso comprado na vitrine ou na API (R05, R07, R08).
- XF-06 (F05→F02): o dono usa o check-in e vê o painel na página de gestão criada em F02; outro organizador recebe 404 nessa URL, sem números nem ingressos (R04, R13).
- XF-07 (F05→F03): ingressos criados pelo serviço de compra nos canais `web` e `partner` entram no painel e no check-in; após mudança de preço, a Receita soma o valor pago em cada ingresso; código de ingresso de outro evento resulta em **Ingresso inválido para este evento** (R10, R12).
- XF-08 (F06→F02): evento publicado e depois cancelado some da vitrine, e a página de gestão deixa de permitir edição e publicação (R02, R11).
- XF-09 (F06→F03): ao cancelar, o ingresso confirmado aparece como estornado e o pendente como cancelado em "Meus ingressos", nova compra é recusada, e os status se mantêm depois do prazo de resposta do gateway (R11).
- XF-10 (F06→F04): o evento cancelado sai da listagem da API, a compra responde `404` com `{"error":"event_not_available"}` e a consulta dos ingressos devolve `refunded` ou `cancelled`, com `checkedIn: true` no ingresso que passou pelo check-in antes do cancelamento (R02, R11).
- XF-11 (F06→F05): o check-in com código de ingresso do evento cancelado resulta em **Evento cancelado**, ou a mensagem aparece no lugar do campo; o painel mostra Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita `R$ 0,00` e em Estornados a quantidade que estava confirmada (R05, R10, R12).

## Fora de escopo

Do brief:

- Deploy e qualquer ambiente além do local.
- Gateway de pagamento real, e-mail e notificações.
- App mobile e qualidade visual: nenhum critério avalia design.
- Cadastro de organizador pelo produto.
- Mais de um ingresso por compra, mapa de assentos, cancelamento ou transferência de ingresso pelo participante.
- Atualização em tempo real: recarregar a página para ver o status novo basta.
- Fuso horário: use o que preferir; o fluxo só usa datas com pelo menos um dia de folga.

Também não pedidos:

- Recuperação de senha, confirmação de e-mail e perfil de usuário.
- Exclusão, despublicação e duplicação de evento.
- Paginação, busca e filtros na vitrine ou na API.
- Edição de conta de organizador, mais de uma chave de parceiro e gestão de chaves.
- Relatórios e exportações além do painel.
- Integração contínua hospedada: os gates são um comando local.
- Webhooks para o parceiro.
