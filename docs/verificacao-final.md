# Verificação final: Fluxo do avaliador na main publicada

- Data: 2026-11-29T15:18:26-03:00
- Commit: e4f19f74db2848f2d0686517a86786d6bb72cd7d
- Ferramenta: Claude Code
- Modelo: claude-sonnet-5-5
- Contexto: subagente novo, sem o histórico das sessões de implementação nem de avaliação; recebeu o pedido de verificação e o contexto que a ferramenta injeta sozinha (o `CLAUDE.md`, o índice de memória do usuário, com duas linhas de preferência de trabalho, e o estado git com os últimos commits). Nenhuma pasta local de trabalho, registro ou transcrição foi lida. O identificador exposto é o da sessão que chamou este subagente, `4d270c6b-3f43-4e62-aead-2948b51985ad` (o mesmo do campo "Contexto" dos relatórios de F03 a F06); o do subagente não é exposto.

Placar: **18 de 18 OK**; nenhum passo falhou e nenhum cenário precisou ser repetido.

## Ambiente e método

- Clone novo do GitHub em `<clone>` (a pasta não existia), modo padrão, sem `.env`; o ambiente não tinha variáveis `PARTNER_*`, `GATEWAY_*`, `COMPOSE_*` ou `PG*`.
- WSL (Ubuntu 24.04), Node v24.15.0, Docker 29.6.2, Compose 5.3.1. As imagens base e a camada do `npm ci` já estavam no cache do Docker na primeira subida; uma construção extra com `--no-cache` terminou com saída 0.
- Endereços, contas e chave: os do README (`$WEB` = `$API` = `http://localhost:3000`).
- "Pela interface": requisições HTTP com `curl`, um pote de cookies por conta, enviando os formulários que as páginas oferecem (`method`, `action` e nomes de campo lidos do HTML). Nenhum navegador foi usado. A "página aberta" do passo 12 é o HTML guardado antes das compras; a ação de cancelar foi lida do formulário dele.
- Nenhum arquivo de código, teste, documento ou relatório foi alterado. Havia containers e volumes de outros projetos na máquina; não foram tocados.
- Nas saídas, cabeçalhos HTTP repetitivos foram retirados, tokens de sessão omitidos e caminhos trocados por `<clone>` e `<tmp>`. `+N s` é o tempo desde o instante de referência indicado.
- Os blocos dos passos 1 a 4 são resumos anotados das respostas, não a saída bruta; a linha "npm run gates (com o produto no ar): saida 0, 18 s", no passo 17, também é um resumo. No grafo git e na contagem por autor do passo 18, o nome do autor foi trocado por `<autor>`.
- Depois da verificação, dois textos deste registro foram reescritos para não citar pelo nome pastas locais que não são versionadas: uma frase do campo "Contexto" e o rótulo da conferência de arquivos versionados no passo 18. Essa reescrita não mudou vereditos nem resultados.

## Resultado

| Passo | Veredito | Evidência |
|---|---|---|
| 1 | OK | `npm run up` saída 0 em 9,3 s; app e banco `healthy`; `/` 200; as três contas da seed entram (303) |
| 2 | OK | E1 (id `1`) criado como Rascunho; vitrine deslogada: "Nenhum evento publicado"; API `200 []` |
| 3 | OK | Criação com 2026-11-28 (ontem): `422`, "A data de início precisa estar no futuro"; lista de A sem o evento |
| 4 | OK | Publicado: vitrine mostra E1; API com `"priceCents":10000,"availableSeats":2` |
| 5 | OK | Conta nova; compra 303; "Meus ingressos" `pendente` em +0,02 s e `confirmado` em +3,72 s; C1 `SLWLM6JB` |
| 6 | OK | `202` `pending`, ticket `2`, C2 `WR2WPKXG`; `availableSeats` 0 |
| 7 | OK | Em +0,05 a +0,09 s: API `409 {"error":"sold_out"}`; vitrine "Ingressos esgotados" no lugar da compra (GET) e na tentativa (POST 409) |
| 8 | OK | `$T2` `declined` (virou entre +35,98 e +37,01 s; conferido em +45,72 s); `availableSeats` 1; T3 `confirmed` em +3,61 s |
| 9 | OK | Lotação 1: `422`; preço 150,00 e lotação 3: `303`; T4 confirmado em +3,13 s; painel 3 / 0 / 0 / 0 / R$ 350,00 / 0 |
| 10 | OK | As quatro mensagens exatas, na ordem pedida; Check-ins 1 |
| 11 | OK | B: lista sem E1 e URL `404` sem dados; participante `403`; deslogado `303 /entrar`; C3 em E1: "Ingresso inválido para este evento" |
| 12 | OK | E3 (id `3`); T5 e T6 comprados; T6 `confirmed` em +3,67 s; cancelamento respondido +3,73 s após a compra de T5, com T5 ainda `pending` |
| 13 | OK | Fora da vitrine e da API; compra `404 event_not_available`; T6 `refunded` e T5 `cancelled` em +0,04 s do cancelamento; gestão sem edição, POST de edição `409` |
| 14 | OK | Em +47,44 s T5 segue `cancelled`; check-in de C6: "Evento cancelado"; painel 0 / 0 / 0 / 0 / R$ 0,00 / 1 |
| 15 | OK | E4 e E5: `5 202` e `25 409` nas duas; painel Confirmados 5 e Vagas 0 em +3,72 s e +3,67 s após a rajada |
| 16 | OK | Três rotas sem chave e com chave errada: `401 unauthorized`; cartão `123`: `422 invalid_request`; ticket inexistente: `404 ticket_not_found` |
| 17 | OK | Gates saída 0 (133 testes, 0 falhas); `down` fecha a porta 3000 e não deixa container; `up` de novo em 6,7 s; credenciais da seed entram |
| 18 | OK | 6 features, 63 critérios, 11 arestas com XF, R01 a R13 citadas; contratos mapeiam tudo; relatórios em um único commit; estado confere; PRs da wave intercalados; README completo |

Valores do painel na tabela, na ordem: Confirmados / Pendentes / Check-ins / Vagas disponíveis / Receita / Estornados.

## Evidências

### Passo 1

```bash
git clone https://github.com/alansvieceli/mba-ia-catraca.git <clone>
cd <clone> && npm run up
curl -i http://localhost:3000/
curl -i -c <conta>.jar --data-urlencode "email=<conta>@catraca.local" --data-urlencode "senha=catraca123" $WEB/entrar
```

```text
2026-11-29T15:10:01-03:00   (antes da subida: curl em / -> 000)
> docker compose up -d --build --wait
 Network catraca-final_default Created
 Volume catraca-final_pgdata Created
 Container catraca-final-db-1 Healthy
 Container catraca-final-app-1 Healthy
rc=0 tempo=9.286902769s
catraca-final-app-1   Up 3 seconds (healthy)   0.0.0.0:3000->3000/tcp, [::]:3000->3000/tcp
catraca-final-db-1    Up 7 seconds (healthy)   5432/tcp

GET /  -> HTTP/1.1 200 OK   <p>Nenhum evento publicado</p>
organizador.a -> HTTP/1.1 303 See Other, Location: /organizador
organizador.b -> HTTP/1.1 303 See Other, Location: /organizador
participante  -> HTTP/1.1 303 See Other, Location: /
```

### Passo 2

```bash
curl -i -b organizador.a.jar --data-urlencode "nome=Jazz no Porao E1" --data-urlencode "inicio=2026-12-15T20:00" --data-urlencode "local=Bar do Porao" --data-urlencode "lotacao=2" --data-urlencode "preco=100,00" $WEB/organizador/eventos
curl $WEB/                                              # deslogado
curl -s -H "X-Api-Key: $KEY" "$API/api/partner/events"
```

```text
HTTP/1.1 303 See Other
Location: /organizador/eventos/1
lista de A: <li><a href="/organizador/eventos/1">Jazz no Porao E1</a> · 15/12/2026 20:00 · Rascunho</li>
vitrine deslogado: <h1>Catraca</h1> <p>Nenhum evento publicado</p>
API: HTTP/1.1 200 OK
[]
```

### Passo 3

```bash
curl -i -b organizador.a.jar ... --data-urlencode "nome=Evento Ontem" --data-urlencode "inicio=2026-11-28T15:10" ... $WEB/organizador/eventos
```

```text
HTTP/1.1 422 Unprocessable Entity
<ul role="alert"><li>A data de início precisa estar no futuro</li></ul>
lista de A depois: só "Jazz no Porao E1 · Rascunho"

extra (R01 na edição), POST /organizador/eventos/1 com a data de ontem:
HTTP/1.1 422 Unprocessable Entity
<ul role="alert"><li>A data de início precisa estar no futuro</li></ul>
<dt>Data</dt><dd>15/12/2026 20:00</dd>
```

### Passo 4

```bash
curl -i -b organizador.a.jar -X POST $WEB/organizador/eventos/1/publicar
curl $WEB/ ; curl -s -H "X-Api-Key: $KEY" "$API/api/partner/events"    # E1=1
```

```text
HTTP/1.1 303 See Other
Location: /organizador/eventos/1
gestão: <dt>Situação</dt><dd>Publicado</dd>
vitrine deslogado: <li><a href="/eventos/1">Jazz no Porao E1</a> · 15/12/2026 20:00 · Bar do Porao · R$ 100,00</li>
API: HTTP/1.1 200 OK
[{"id":"1","name":"Jazz no Porao E1","startsAt":"2026-12-15T20:00:00-03:00","priceCents":10000,"availableSeats":2}]
```

### Passo 5

Cadastro em `/cadastro` (303 para `/entrar`), entrada com a conta nova (303 para `/`) e formulário `POST /eventos/1/comprar`, campo `cartao`.

```bash
curl -i -c novo.jar --data-urlencode "nome=Avaliador Novo" --data-urlencode "email=avaliador.novo@example.com" --data-urlencode "senha=catraca123" $WEB/cadastro
curl -i -b novo.jar --data-urlencode "cartao=4000000000000001" $WEB/eventos/1/comprar
curl -b novo.jar $WEB/meus-ingressos      # repetido a cada 0,5 s
```

```text
== compra na vitrine 2026-11-29T15:10:51-03:00
HTTP/1.1 303 See Other
Location: /meus-ingressos
Content-Type: text/plain; charset=utf-8

See Other. Redirecting to /meus-ingressos
[tempo da resposta: 0.010041s]

== meus ingressos (logo apos) +.017854099s
<main>
<h1>Meus ingressos</h1>
<table>
<tr><th>Evento</th><th>Status</th><th>Código</th></tr>
<tr><td>Jazz no Porao E1</td><td>pendente</td><td>SLWLM6JB</td></tr>
</table>
<p><a href="/">Ver a vitrine</a></p>
</main>
== API listagem com a compra pendente +.031912006s
[{"id":"1","name":"Jazz no Porao E1","startsAt":"2026-12-15T20:00:00-03:00","priceCents":10000,"availableSeats":1}] [HTTP 200]
== painel +.042568030s
<table id="painel">
<tr><th>Confirmados</th><td>0</td></tr>
<tr><th>Pendentes</th><td>1</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>1</td></tr>
<tr><th>Receita</th><td>R$ 0,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
  +.061021270s <tr><td>Jazz no Porao E1</td><td>pendente</td><td>SLWLM6JB</td></tr>
  +.578176389s <tr><td>Jazz no Porao E1</td><td>pendente</td><td>SLWLM6JB</td></tr>
  +1.099373252s <tr><td>Jazz no Porao E1</td><td>pendente</td><td>SLWLM6JB</td></tr>
  +1.640505756s <tr><td>Jazz no Porao E1</td><td>pendente</td><td>SLWLM6JB</td></tr>
  +2.171024491s <tr><td>Jazz no Porao E1</td><td>pendente</td><td>SLWLM6JB</td></tr>
  +2.685217159s <tr><td>Jazz no Porao E1</td><td>pendente</td><td>SLWLM6JB</td></tr>
  +3.200435815s <tr><td>Jazz no Porao E1</td><td>pendente</td><td>SLWLM6JB</td></tr>
  +3.715175547s <tr><td>Jazz no Porao E1</td><td>confirmado</td><td>SLWLM6JB</td></tr>
== meus ingressos final
<main>
<h1>Meus ingressos</h1>
<table>
<tr><th>Evento</th><th>Status</th><th>Código</th></tr>
<tr><td>Jazz no Porao E1</td><td>confirmado</td><td>SLWLM6JB</td></tr>
</table>
<p><a href="/">Ver a vitrine</a></p>
</main>
```

### Passos 6 e 7

```bash
curl -s -X POST "$API/api/partner/events/$E1/purchases" -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d '{"buyerEmail":"t2@example.com","cardNumber":"4000000000000004"}'
# passo 7: a mesma rota com t-extra@example.com e 4000000000000001; GET e POST da vitrine com a sessão do passo 5
```

```text
######## PASSO 6 2026-11-29T15:11:05-03:00
{"ticketId":"2","code":"WR2WPKXG","status":"pending"} [HTTP 202]
[resposta em +.014610501s]
T2=2 C2=WR2WPKXG
listagem +.021547168s: [{"id":"1","name":"Jazz no Porao E1","startsAt":"2026-12-15T20:00:00-03:00","priceCents":10000,"availableSeats":0}] [HTTP 200]
{"ticketId":"2","code":"WR2WPKXG","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
<table id="painel">
<tr><th>Confirmados</th><td>1</td></tr>
<tr><th>Pendentes</th><td>1</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 100,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
######## PASSO 7 2026-11-29T15:11:05-03:00 +.048878983s
API compra 0001 (+.051028925s):
{"error":"sold_out"} [HTTP 409]
vitrine GET /eventos/1 participante novo (+.061556633s):
<main>
<h1>Jazz no Porao E1</h1>
<dl>
<dt>Data</dt><dd>15/12/2026 20:00</dd>
<dt>Local</dt><dd>Bar do Porao</dd>
<dt>Preço</dt><dd>R$ 100,00</dd>
</dl>
<p>Ingressos esgotados</p>
</main>
vitrine POST comprar (+.072079025s):
HTTP/1.1 409 Conflict
Content-Type: text/html; charset=utf-8

<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Jazz no Porao E1</title></head>
<body>
<header><a href="/">Catraca</a>
<span>Avaliador Novo</span>
<a href="/meus-ingressos">Meus ingressos</a>
<form method="post" action="/sair"><button>Sair</button></form>
</header>
<main>
<h1>Jazz no Porao E1</h1>
<dl>
<dt>Data</dt><dd>15/12/2026 20:00</dd>
<dt>Local</dt><dd>Bar do Porao</dd>
<dt>Preço</dt><dd>R$ 100,00</dd>
</dl>
<p>Ingressos esgotados</p>
</main>
</body>
</html>

meus ingressos (+.083537369s):
<main>
<h1>Meus ingressos</h1>
<table>
<tr><th>Evento</th><th>Status</th><th>Código</th></tr>
<tr><td>Jazz no Porao E1</td><td>confirmado</td><td>SLWLM6JB</td></tr>
</table>
<p><a href="/">Ver a vitrine</a></p>
</main>
T2 (+.092595346s): {"ticketId":"2","code":"WR2WPKXG","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
```

### Passo 8

```bash
curl -s -H "X-Api-Key: $KEY" "$API/api/partner/tickets/$T2"
curl -s -X POST "$API/api/partner/events/1/purchases" ... -d '{"buyerEmail":"t3@example.com","cardNumber":"4000000000000001"}'
```

```text
######## PASSO 8 - acompanhamento de T2
  +29.451935805s {"ticketId":"2","code":"WR2WPKXG","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +30.486483096s {"ticketId":"2","code":"WR2WPKXG","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +31.516200359s {"ticketId":"2","code":"WR2WPKXG","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +31.830171072s {"ticketId":"2","code":"WR2WPKXG","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +32.856929092s {"ticketId":"2","code":"WR2WPKXG","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +33.884212536s {"ticketId":"2","code":"WR2WPKXG","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +34.922954557s {"ticketId":"2","code":"WR2WPKXG","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +35.982671034s {"ticketId":"2","code":"WR2WPKXG","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +37.012483403s {"ticketId":"2","code":"WR2WPKXG","eventId":"1","status":"declined","checkedIn":false} [HTTP 200]
######## PASSO 8 2026-11-29T15:11:51-03:00 +45.720636270s
T2: {"ticketId":"2","code":"WR2WPKXG","eventId":"1","status":"declined","checkedIn":false} [HTTP 200]
listagem: [{"id":"1","name":"Jazz no Porao E1","startsAt":"2026-12-15T20:00:00-03:00","priceCents":10000,"availableSeats":1}] [HTTP 200]
<table id="painel">
<tr><th>Confirmados</th><td>1</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>1</td></tr>
<tr><th>Receita</th><td>R$ 100,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
compra T3: {"ticketId":"3","code":"A4DSV8X5","status":"pending"} [HTTP 202]
T3=3 codigo=A4DSV8X5
  +.024397925s {"ticketId":"3","code":"A4DSV8X5","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +.535664386s {"ticketId":"3","code":"A4DSV8X5","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +1.046752459s {"ticketId":"3","code":"A4DSV8X5","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +1.557267093s {"ticketId":"3","code":"A4DSV8X5","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +2.074033267s {"ticketId":"3","code":"A4DSV8X5","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +2.586248977s {"ticketId":"3","code":"A4DSV8X5","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +3.097114256s {"ticketId":"3","code":"A4DSV8X5","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +3.608119952s {"ticketId":"3","code":"A4DSV8X5","eventId":"1","status":"confirmed","checkedIn":false} [HTTP 200]
listagem: [{"id":"1","name":"Jazz no Porao E1","startsAt":"2026-12-15T20:00:00-03:00","priceCents":10000,"availableSeats":0}] [HTTP 200]
```

### Passo 9

```bash
# formulário "Editar evento": POST /organizador/eventos/1 (nome, inicio, local, lotacao, preco)
# 1) lotacao=1 preco=100,00   2) lotacao=3 preco=150,00
# T4: POST /api/partner/events/1/purchases com t4@example.com e 4000000000000001
```

```text
######## PASSO 9 2026-11-29T15:12:03-03:00
== antes
<dt>Preço</dt><dd>R$ 100,00</dd>
<dt>Lotação</dt><dd>2</dd>
<table id="painel">
<tr><th>Confirmados</th><td>2</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 200,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
== reduzir lotacao para 1
HTTP/1.1 422 Unprocessable Entity
<ul role="alert"><li>A lotação não pode ser menor que as vagas ocupadas</li></ul>
== depois
<dt>Preço</dt><dd>R$ 100,00</dd>
<dt>Lotação</dt><dd>2</dd>
== preco 150,00 e lotacao 3
HTTP/1.1 303 See Other
Location: /organizador/eventos/1
== depois
<dt>Preço</dt><dd>R$ 150,00</dd>
<dt>Lotação</dt><dd>3</dd>
listagem: [{"id":"1","name":"Jazz no Porao E1","startsAt":"2026-12-15T20:00:00-03:00","priceCents":15000,"availableSeats":1}] [HTTP 200]
compra T4: {"ticketId":"4","code":"HQXB7GSP","status":"pending"} [HTTP 202]
  +.022276034s {"ticketId":"4","code":"HQXB7GSP","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +.535741430s {"ticketId":"4","code":"HQXB7GSP","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +1.052794304s {"ticketId":"4","code":"HQXB7GSP","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +1.566751846s {"ticketId":"4","code":"HQXB7GSP","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +2.082768235s {"ticketId":"4","code":"HQXB7GSP","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +2.597179137s {"ticketId":"4","code":"HQXB7GSP","eventId":"1","status":"pending","checkedIn":false} [HTTP 200]
  +3.132333962s {"ticketId":"4","code":"HQXB7GSP","eventId":"1","status":"confirmed","checkedIn":false} [HTTP 200]
== painel E1 2026-11-29T15:12:06-03:00
<table id="painel">
<tr><th>Confirmados</th><td>3</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 350,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
```

### Passo 10

```bash
curl -i -b organizador.a.jar --data-urlencode "codigo=<codigo>" $WEB/organizador/eventos/1/checkin   # C1, C1, C2, ZZZZZZZZ
```

```text
######## PASSO 10 2026-11-29T15:12:12-03:00
== check-in SLWLM6JB
HTTP/1.1 200 OK
<p id="checkin-resultado">Entrada liberada</p>
== check-in SLWLM6JB
HTTP/1.1 200 OK
<p id="checkin-resultado">Ingresso já utilizado</p>
== check-in WR2WPKXG
HTTP/1.1 200 OK
<p id="checkin-resultado">Ingresso não confirmado</p>
== check-in ZZZZZZZZ
HTTP/1.1 200 OK
<p id="checkin-resultado">Ingresso inválido para este evento</p>
== ultima resposta completa
<main>
<h1>Jazz no Porao E1</h1>
<dl>
<dt>Situação</dt><dd>Publicado</dd>
<dt>Data</dt><dd>15/12/2026 20:00</dd>
<dt>Local</dt><dd>Bar do Porao</dd>
<dt>Preço</dt><dd>R$ 150,00</dd>
<dt>Lotação</dt><dd>3</dd>
</dl>
<form method="post" action="/organizador/eventos/1/cancelar"><button>Cancelar evento</button></form>
<h2>Check-in</h2>
<p id="checkin-resultado">Ingresso inválido para este evento</p>
<form method="post" action="/organizador/eventos/1/checkin">
<p><label>Código do ingresso <input name="codigo" autocomplete="off" required></label></p>
<button>Fazer check-in</button>
</form>
<h2>Painel</h2>
<table id="painel">
<tr><th>Confirmados</th><td>3</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>1</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 350,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
<h2>Editar evento</h2>
<form method="post" action="/organizador/eventos/1">
<p><label>Nome <input name="nome" value="Jazz no Porao E1"  required></label></p>
<p><label>Data e hora de início (horário de Brasília) <input name="inicio" value="2026-12-15T20:00" type="datetime-local" required></label></p>
<p><label>Local <input name="local" value="Bar do Porao"  required></label></p>
<p><label>Lotação <input name="lotacao" value="3" type="number" min="1" step="1" required></label></p>
<p><label>Preço em reais <input name="preco" value="150,00" inputmode="decimal" placeholder="150,00" required></label></p>
<button>Salvar</button>
</form>
<p><a href="/organizador">Voltar para meus eventos</a></p>
</main>
== painel
<table id="painel">
<tr><th>Confirmados</th><td>3</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>1</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 350,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
== T C1
{"ticketId":"1","code":"SLWLM6JB","eventId":"1","status":"confirmed","checkedIn":true} [HTTP 200]
== T2
{"ticketId":"2","code":"WR2WPKXG","eventId":"1","status":"declined","checkedIn":false} [HTTP 200]
endereco de gestao: http://localhost:3000/organizador/eventos/1
```

Endereço copiado: `http://localhost:3000/organizador/eventos/1`.

### Passo 11

Para cada corpo, uma busca por nome, local, data, preços, painel, códigos e e-mails de compradores de E1. As linhas "extras" tentam ler e alterar a área de organizador com B, participante e visitante.

```text
######## PASSO 11 2026-11-29T15:12:26-03:00
== lista de B
<main>
<h1>Área do organizador</h1>
<p><a href="/organizador/eventos/novo">Novo evento</a></p>
<p>Você ainda não tem eventos</p>
</main>
  (nenhum dado de E1 no corpo)
== organizador B: GET http://localhost:3000/organizador/eventos/1
HTTP/1.1 404 Not Found
<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Evento não encontrado</title></head>
<body>
<header><a href="/">Catraca</a>
<span>Organizador B</span>
<a href="/organizador">Meus eventos</a>
<form method="post" action="/sair"><button>Sair</button></form>
</header>
<main>
<h1>Evento não encontrado</h1>
<p><a href="/">Ver a vitrine</a></p>
</main>
</body>
</html>
  (nenhum dado de E1 no corpo)
== B cria E2
HTTP/1.1 303 See Other
Location: /organizador/eventos/2
publicar:
HTTP/1.1 303 See Other
Location: /organizador/eventos/2
listagem: [{"id":"1","name":"Jazz no Porao E1","startsAt":"2026-12-15T20:00:00-03:00","priceCents":15000,"availableSeats":0},{"id":"2","name":"Meetup E2","startsAt":"2026-12-18T19:00:00-03:00","priceCents":2000,"availableSeats":1}] [HTTP 200]
E2=2
compra E2: {"ticketId":"5","code":"CHEEBKC4","status":"pending"} [HTTP 202]
C3=CHEEBKC4
  +.023533444s {"ticketId":"5","code":"CHEEBKC4","eventId":"2","status":"pending","checkedIn":false} [HTTP 200]
  +.535440071s {"ticketId":"5","code":"CHEEBKC4","eventId":"2","status":"pending","checkedIn":false} [HTTP 200]
  +1.072902335s {"ticketId":"5","code":"CHEEBKC4","eventId":"2","status":"pending","checkedIn":false} [HTTP 200]
  +1.598198996s {"ticketId":"5","code":"CHEEBKC4","eventId":"2","status":"pending","checkedIn":false} [HTTP 200]
  +2.109414808s {"ticketId":"5","code":"CHEEBKC4","eventId":"2","status":"pending","checkedIn":false} [HTTP 200]
  +2.626943233s {"ticketId":"5","code":"CHEEBKC4","eventId":"2","status":"pending","checkedIn":false} [HTTP 200]
  +3.138905637s {"ticketId":"5","code":"CHEEBKC4","eventId":"2","status":"confirmed","checkedIn":false} [HTTP 200]
== lista de B depois
<main>
<h1>Área do organizador</h1>
<p><a href="/organizador/eventos/novo">Novo evento</a></p>
<ul>
<li><a href="/organizador/eventos/2">Meetup E2</a> · 18/12/2026 19:00 · Publicado</li>
</ul>
</main>
  (nenhum dado de E1 no corpo)
== participante da seed: GET http://localhost:3000/organizador/eventos/1
HTTP/1.1 403 Forbidden
<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Acesso negado</title></head>
<body>
<header><a href="/">Catraca</a>
<span>Participante</span>
<a href="/meus-ingressos">Meus ingressos</a>
<form method="post" action="/sair"><button>Sair</button></form>
</header>
<main>
<h1>Acesso negado</h1>
<p>Sua conta não tem acesso a esta página.</p>
</main>
</body>
</html>
  (nenhum dado de E1 no corpo)
== deslogado: GET http://localhost:3000/organizador/eventos/1
HTTP/1.1 303 See Other
Location: /entrar
See Other. Redirecting to /entrar
  (nenhum dado de E1 no corpo)
######## extras R13
== participante: GET http://localhost:3000/organizador
HTTP/1.1 403 Forbidden
<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Acesso negado</title></head>
<body>
<header><a href="/">Catraca</a>
<span>Participante</span>
<a href="/meus-ingressos">Meus ingressos</a>
<form method="post" action="/sair"><button>Sair</button></form>
</header>
<main>
<h1>Acesso negado</h1>
<p>Sua conta não tem acesso a esta página.</p>
</main>
</body>
</html>
  (nenhum dado de E1 no corpo)
== deslogado: GET http://localhost:3000/organizador
HTTP/1.1 303 See Other
Location: /entrar
See Other. Redirecting to /entrar
  (nenhum dado de E1 no corpo)
== participante: GET http://localhost:3000/organizador/eventos/novo
HTTP/1.1 403 Forbidden
<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Acesso negado</title></head>
<body>
<header><a href="/">Catraca</a>
<span>Participante</span>
<a href="/meus-ingressos">Meus ingressos</a>
<form method="post" action="/sair"><button>Sair</button></form>
</header>
<main>
<h1>Acesso negado</h1>
<p>Sua conta não tem acesso a esta página.</p>
</main>
</body>
</html>
  (nenhum dado de E1 no corpo)
== deslogado: GET http://localhost:3000/organizador/eventos/novo
HTTP/1.1 303 See Other
Location: /entrar
See Other. Redirecting to /entrar
  (nenhum dado de E1 no corpo)
== organizador.b.jar: POST http://localhost:3000/organizador/eventos/1/checkin codigo=HQXB7GSP
HTTP/1.1 404 Not Found
  (nenhum dado de E1 no corpo)
== organizador.b.jar: POST http://localhost:3000/organizador/eventos/1 nome=Invadido inicio=2026-12-20T20:00 local=X lotacao=9 preco=1,00
HTTP/1.1 404 Not Found
  (nenhum dado de E1 no corpo)
== organizador.b.jar: POST http://localhost:3000/organizador/eventos/1/cancelar 
HTTP/1.1 404 Not Found
  (nenhum dado de E1 no corpo)
== organizador.b.jar: POST http://localhost:3000/organizador/eventos/1/publicar 
HTTP/1.1 404 Not Found
  (nenhum dado de E1 no corpo)
== participante.jar: POST http://localhost:3000/organizador/eventos/1/checkin codigo=HQXB7GSP
HTTP/1.1 403 Forbidden
  (nenhum dado de E1 no corpo)
== participante.jar: POST http://localhost:3000/organizador/eventos/1 nome=Invadido inicio=2026-12-20T20:00 local=X lotacao=9 preco=1,00
HTTP/1.1 403 Forbidden
  (nenhum dado de E1 no corpo)
== participante.jar: POST http://localhost:3000/organizador/eventos/1/cancelar 
HTTP/1.1 403 Forbidden
  (nenhum dado de E1 no corpo)
== participante.jar: POST http://localhost:3000/organizador/eventos/1/publicar 
HTTP/1.1 403 Forbidden
  (nenhum dado de E1 no corpo)
== deslogado: POST http://localhost:3000/organizador/eventos/1/checkin codigo=HQXB7GSP
HTTP/1.1 303 See Other
Location: /entrar
  (nenhum dado de E1 no corpo)
== deslogado: POST http://localhost:3000/organizador/eventos/1 nome=Invadido inicio=2026-12-20T20:00 local=X lotacao=9 preco=1,00
HTTP/1.1 303 See Other
Location: /entrar
  (nenhum dado de E1 no corpo)
== deslogado: POST http://localhost:3000/organizador/eventos/1/cancelar 
HTTP/1.1 303 See Other
Location: /entrar
  (nenhum dado de E1 no corpo)
== deslogado: POST http://localhost:3000/organizador/eventos/1/publicar 
HTTP/1.1 303 See Other
Location: /entrar
  (nenhum dado de E1 no corpo)
== participante.jar: POST http://localhost:3000/organizador/eventos nome=Intruso inicio=2026-12-20T20:00 local=X lotacao=9 preco=1,00
HTTP/1.1 403 Forbidden
  (nenhum dado de E1 no corpo)
== deslogado: POST http://localhost:3000/organizador/eventos nome=Intruso inicio=2026-12-20T20:00 local=X lotacao=9 preco=1,00
HTTP/1.1 303 See Other
Location: /entrar
  (nenhum dado de E1 no corpo)
== B em evento inexistente (comparacao)
== organizador B: GET http://localhost:3000/organizador/eventos/999999
HTTP/1.1 404 Not Found
<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Evento não encontrado</title></head>
<body>
<header><a href="/">Catraca</a>
<span>Organizador B</span>
<a href="/organizador">Meus eventos</a>
<form method="post" action="/sair"><button>Sair</button></form>
</header>
<main>
<h1>Evento não encontrado</h1>
<p><a href="/">Ver a vitrine</a></p>
</main>
</body>
</html>
  (nenhum dado de E1 no corpo)
== listagem apos extras: [{"id":"1","name":"Jazz no Porao E1","startsAt":"2026-12-15T20:00:00-03:00","priceCents":15000,"availableSeats":0},{"id":"2","name":"Meetup E2","startsAt":"2026-12-18T19:00:00-03:00","priceCents":2000,"availableSeats":0}] [HTTP 200]
== A: C3 no check-in de E1
HTTP/1.1 200 OK
<p id="checkin-resultado">Ingresso inválido para este evento</p>
== painel E1 e situacao
<h1>Jazz no Porao E1</h1>
<dt>Situação</dt><dd>Publicado</dd>
<dt>Data</dt><dd>15/12/2026 20:00</dd>
<dt>Local</dt><dd>Bar do Porao</dd>
<dt>Preço</dt><dd>R$ 150,00</dd>
<dt>Lotação</dt><dd>3</dd>
<table id="painel">
<tr><th>Confirmados</th><td>3</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>1</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 350,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
== lista A
<main>
<h1>Área do organizador</h1>
<p><a href="/organizador/eventos/novo">Novo evento</a></p>
<ul>
<li><a href="/organizador/eventos/1">Jazz no Porao E1</a> · 15/12/2026 20:00 · Publicado</li>
</ul>
</main>
```

### Passo 12

```bash
# E3: lotacao=5 preco=50,00, criado e publicado pelos formulários; a página de gestão é guardada antes das compras
# T5: purchases com t5@example.com e 4000000000000003; T6, logo depois, com t6@example.com e 4000000000000001
# cancelar: POST no action do formulário "Cancelar evento" da página guardada
```

```text
######## PASSO 12 2026-11-29T15:12:51-03:00
HTTP/1.1 303 See Other
Location: /organizador/eventos/3
publicar:
HTTP/1.1 303 See Other
Location: /organizador/eventos/3
listagem: [{"id":"1","name":"Jazz no Porao E1","startsAt":"2026-12-15T20:00:00-03:00","priceCents":15000,"availableSeats":0},{"id":"2","name":"Meetup E2","startsAt":"2026-12-18T19:00:00-03:00","priceCents":2000,"availableSeats":0},{"id":"3","name":"Workshop E3","startsAt":"2026-12-20T18:00:00-03:00","priceCents":5000,"availableSeats":5}] [HTTP 200]
E3=3
== pagina de gestao aberta (antes das compras)
<main>
<h1>Workshop E3</h1>
<dl>
<dt>Situação</dt><dd>Publicado</dd>
<dt>Data</dt><dd>20/12/2026 18:00</dd>
<dt>Local</dt><dd>Sala 3</dd>
<dt>Preço</dt><dd>R$ 50,00</dd>
<dt>Lotação</dt><dd>5</dd>
</dl>
<form method="post" action="/organizador/eventos/3/cancelar"><button>Cancelar evento</button></form>
<h2>Check-in</h2>
<form method="post" action="/organizador/eventos/3/checkin">
<p><label>Código do ingresso <input name="codigo" autocomplete="off" required></label></p>
<button>Fazer check-in</button>
</form>
<h2>Painel</h2>
<table id="painel">
<tr><th>Confirmados</th><td>0</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>5</td></tr>
<tr><th>Receita</th><td>R$ 0,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
<h2>Editar evento</h2>
<form method="post" action="/organizador/eventos/3">
<p><label>Nome <input name="nome" value="Workshop E3"  required></label></p>
<p><label>Data e hora de início (horário de Brasília) <input name="inicio" value="2026-12-20T18:00" type="datetime-local" required></label></p>
<p><label>Local <input name="local" value="Sala 3"  required></label></p>
<p><label>Lotação <input name="lotacao" value="5" type="number" min="1" step="1" required></label></p>
<p><label>Preço em reais <input name="preco" value="50,00" inputmode="decimal" placeholder="150,00" required></label></p>
<button>Salvar</button>
</form>
<p><a href="/organizador">Voltar para meus eventos</a></p>
</main>
compra T5 15:12:51.672
{"ticketId":"6","code":"YBZD5Z5M","status":"pending"} [HTTP 202]
compra T6 (+.026211216s de T5): {"ticketId":"7","code":"UKHH98S5","status":"pending"} [HTTP 202]
T5=6 C5=YBZD5Z5M T6=7 C6=UKHH98S5
  +.022216351s {"ticketId":"7","code":"UKHH98S5","eventId":"3","status":"pending","checkedIn":false} [HTTP 200]
  +.540835500s {"ticketId":"7","code":"UKHH98S5","eventId":"3","status":"pending","checkedIn":false} [HTTP 200]
  +1.056622954s {"ticketId":"7","code":"UKHH98S5","eventId":"3","status":"pending","checkedIn":false} [HTTP 200]
  +1.571700208s {"ticketId":"7","code":"UKHH98S5","eventId":"3","status":"pending","checkedIn":false} [HTTP 200]
  +2.092579393s {"ticketId":"7","code":"UKHH98S5","eventId":"3","status":"pending","checkedIn":false} [HTTP 200]
  +2.610223642s {"ticketId":"7","code":"UKHH98S5","eventId":"3","status":"pending","checkedIn":false} [HTTP 200]
  +3.148461964s {"ticketId":"7","code":"UKHH98S5","eventId":"3","status":"pending","checkedIn":false} [HTTP 200]
  +3.672033587s {"ticketId":"7","code":"UKHH98S5","eventId":"3","status":"confirmed","checkedIn":false} [HTTP 200]
T5 antes de cancelar (+3.692085163s): {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"pending","checkedIn":false} [HTTP 200]
painel antes de cancelar:
<table id="painel">
<tr><th>Confirmados</th><td>1</td></tr>
<tr><th>Pendentes</th><td>1</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>3</td></tr>
<tr><th>Receita</th><td>R$ 50,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
formulario da pagina aberta: /organizador/eventos/3/cancelar
== cancelar E3 15:12:55.384, +3.713790632s da compra de T5
HTTP/1.1 303 See Other
Location: /organizador/eventos/3
cancelamento respondido +3.726802925s de T5
```

### Passo 13

```text
######## PASSO 13 2026-11-29T15:12:55-03:00
  +.024959233s {"ticketId":"7","code":"UKHH98S5","eventId":"3","status":"refunded","checkedIn":false} [HTTP 200]
  +.033197088s {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"cancelled","checkedIn":false} [HTTP 200]
status lidos +.035404838s apos o pedido de cancelamento
== vitrine deslogado
<main>
<h1>Catraca</h1>
<ul>
<li><a href="/eventos/1">Jazz no Porao E1</a> · 15/12/2026 20:00 · Bar do Porao · R$ 150,00</li>
<li><a href="/eventos/2">Meetup E2</a> · 18/12/2026 19:00 · Sala B · R$ 20,00</li>
</ul>
</main>
== vitrine participante
<main>
<h1>Catraca</h1>
<ul>
<li><a href="/eventos/1">Jazz no Porao E1</a> · 15/12/2026 20:00 · Bar do Porao · R$ 150,00</li>
<li><a href="/eventos/2">Meetup E2</a> · 18/12/2026 19:00 · Sala B · R$ 20,00</li>
</ul>
</main>
== listagem API: [{"id":"1","name":"Jazz no Porao E1","startsAt":"2026-12-15T20:00:00-03:00","priceCents":15000,"availableSeats":0},{"id":"2","name":"Meetup E2","startsAt":"2026-12-18T19:00:00-03:00","priceCents":2000,"availableSeats":0}] [HTTP 200]
compra E3 pela API: {"error":"event_not_available"} [HTTP 404]
== pagina do evento na vitrine
HTTP/1.1 404 Not Found
<form method="post" action="/sair"><button>Sair</button></form>
<h1>Evento não encontrado</h1>
<p><a href="/">Ver a vitrine</a></p>
== POST comprar pela vitrine
HTTP/1.1 404 Not Found
<form method="post" action="/sair"><button>Sair</button></form>
<h1>Evento não encontrado</h1>
<p><a href="/">Ver a vitrine</a></p>
== pagina de gestao apos cancelar
HTTP/1.1 200 OK
<main>
<h1>Workshop E3</h1>
<dl>
<dt>Situação</dt><dd>Cancelado</dd>
<dt>Data</dt><dd>20/12/2026 18:00</dd>
<dt>Local</dt><dd>Sala 3</dd>
<dt>Preço</dt><dd>R$ 50,00</dd>
<dt>Lotação</dt><dd>5</dd>
</dl>
<h2>Check-in</h2>
<form method="post" action="/organizador/eventos/3/checkin">
<p><label>Código do ingresso <input name="codigo" autocomplete="off" required></label></p>
<button>Fazer check-in</button>
</form>
<h2>Painel</h2>
<table id="painel">
<tr><th>Confirmados</th><td>0</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 0,00</td></tr>
<tr><th>Estornados</th><td>1</td></tr>
</table>
<p><a href="/organizador">Voltar para meus eventos</a></p>
</main>
== inputs de edicao na pagina: 0; botao publicar/cancelar: 0
== formulario antigo / POST direto: http://localhost:3000/organizador/eventos/3
HTTP/1.1 409 Conflict
<h1>Workshop E3</h1>
<dt>Situação</dt><dd>Cancelado</dd>
<dt>Data</dt><dd>20/12/2026 18:00</dd>
<dt>Local</dt><dd>Sala 3</dd>
<dt>Preço</dt><dd>R$ 50,00</dd>
<dt>Lotação</dt><dd>5</dd>
<ul role="alert"><li>Evento cancelado não pode ser alterado</li></ul>
== formulario antigo / POST direto: http://localhost:3000/organizador/eventos/3/publicar
HTTP/1.1 409 Conflict
<h1>Workshop E3</h1>
<dt>Situação</dt><dd>Cancelado</dd>
<dt>Data</dt><dd>20/12/2026 18:00</dd>
<dt>Local</dt><dd>Sala 3</dd>
<dt>Preço</dt><dd>R$ 50,00</dd>
<dt>Lotação</dt><dd>5</dd>
<ul role="alert"><li>Evento cancelado não pode ser alterado</li></ul>
== formulario antigo / POST direto: http://localhost:3000/organizador/eventos/3/cancelar
HTTP/1.1 409 Conflict
<h1>Workshop E3</h1>
<dt>Situação</dt><dd>Cancelado</dd>
<dt>Data</dt><dd>20/12/2026 18:00</dd>
<dt>Local</dt><dd>Sala 3</dd>
<dt>Preço</dt><dd>R$ 50,00</dd>
<dt>Lotação</dt><dd>5</dd>
<ul role="alert"><li>Só evento publicado pode ser cancelado</li></ul>
== gestao apos tentativas
<h1>Workshop E3</h1>
<dt>Situação</dt><dd>Cancelado</dd>
<dt>Data</dt><dd>20/12/2026 18:00</dd>
<dt>Local</dt><dd>Sala 3</dd>
<dt>Preço</dt><dd>R$ 50,00</dd>
<dt>Lotação</dt><dd>5</dd>
listagem: [{"id":"1","name":"Jazz no Porao E1","startsAt":"2026-12-15T20:00:00-03:00","priceCents":15000,"availableSeats":0},{"id":"2","name":"Meetup E2","startsAt":"2026-12-18T19:00:00-03:00","priceCents":2000,"availableSeats":0}] [HTTP 200]
```

### Passo 14

```text
######## PASSO 14 - espera ate passar de 45 s da compra de T5
  +3.855612168s T5: {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"cancelled","checkedIn":false} [HTTP 200]
  +7.884974787s T5: {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"cancelled","checkedIn":false} [HTTP 200]
  +11.927278075s T5: {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"cancelled","checkedIn":false} [HTTP 200]
  +15.950656300s T5: {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"cancelled","checkedIn":false} [HTTP 200]
  +19.965001257s T5: {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"cancelled","checkedIn":false} [HTTP 200]
  +23.248887418s T5: {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"cancelled","checkedIn":false} [HTTP 200]
  +27.271212894s T5: {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"cancelled","checkedIn":false} [HTTP 200]
  +31.310326623s T5: {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"cancelled","checkedIn":false} [HTTP 200]
  +35.343413850s T5: {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"cancelled","checkedIn":false} [HTTP 200]
  +39.366756650s T5: {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"cancelled","checkedIn":false} [HTTP 200]
  +43.398035034s T5: {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"cancelled","checkedIn":false} [HTTP 200]
######## PASSO 14 2026-11-29T15:13:39-03:00 +47.442957060s da compra de T5
T5: {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"cancelled","checkedIn":false} [HTTP 200]
T6: {"ticketId":"7","code":"UKHH98S5","eventId":"3","status":"refunded","checkedIn":false} [HTTP 200]
== check-in UKHH98S5
HTTP/1.1 200 OK
<p id="checkin-resultado">Evento cancelado</p>
== check-in YBZD5Z5M
HTTP/1.1 200 OK
<p id="checkin-resultado">Evento cancelado</p>
== painel E3
<table id="painel">
<tr><th>Confirmados</th><td>0</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 0,00</td></tr>
<tr><th>Estornados</th><td>1</td></tr>
</table>
== pagina de gestao final
<main>
<h1>Workshop E3</h1>
<dl>
<dt>Situação</dt><dd>Cancelado</dd>
<dt>Data</dt><dd>20/12/2026 18:00</dd>
<dt>Local</dt><dd>Sala 3</dd>
<dt>Preço</dt><dd>R$ 50,00</dd>
<dt>Lotação</dt><dd>5</dd>
</dl>
<h2>Check-in</h2>
<form method="post" action="/organizador/eventos/3/checkin">
<p><label>Código do ingresso <input name="codigo" autocomplete="off" required></label></p>
<button>Fazer check-in</button>
</form>
<h2>Painel</h2>
<table id="painel">
<tr><th>Confirmados</th><td>0</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 0,00</td></tr>
<tr><th>Estornados</th><td>1</td></tr>
</table>
<p><a href="/organizador">Voltar para meus eventos</a></p>
</main>
== T6/T5 apos check-in: {"ticketId":"7","code":"UKHH98S5","eventId":"3","status":"refunded","checkedIn":false} [HTTP 200] / {"ticketId":"6","code":"YBZD5Z5M","eventId":"3","status":"cancelled","checkedIn":false} [HTTP 200]
```

### Passo 15

Eventos E4 (id `4`) e E5 (id `5`), lotação 5, R$ 10,00. Comando executado como no enunciado, uma vez por evento (`$E4` trocado por `$E5` na segunda rodada):

```bash
seq 30 | xargs -P 30 -I{} curl -s -o /dev/null -w "%{http_code}\n" \
  -X POST "$API/api/partner/events/$E4/purchases" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"buyerEmail":"carga{}@example.com","cardNumber":"4000000000000001"}' | sort | uniq -c
```

```text
######## PASSO 15 - rodada 1 (E4) 2026-11-29T15:13:50-03:00
HTTP/1.1 303 See Other
Location: /organizador/eventos/4
publicar:
HTTP/1.1 303 See Other
Location: /organizador/eventos/4
"id":"4","name":"Show E4","startsAt":"2026-12-22T21:00:00-03:00","priceCents":1000,"availableSeats":5}
E4=4
inicio da rajada 15:13:50.375
      5 202
     25 409
fim da rajada 15:13:50.499 (duracao .124048829s)
  +.013401662s Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
  +.531452433s Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
  +1.055805938s Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
  +1.580152995s Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
  +2.101468474s Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
  +2.623653626s Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
  +3.175030483s Confirmados=4; Pendentes=1; Check-ins=0; Vagas disponíveis=0; Receita=R$ 40,00; Estornados=0; 
  +3.721976278s Confirmados=5; Pendentes=0; Check-ins=0; Vagas disponíveis=0; Receita=R$ 50,00; Estornados=0; 
<table id="painel">
<tr><th>Confirmados</th><td>5</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 50,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
listagem: [{"id":"1","name":"Jazz no Porao E1","startsAt":"2026-12-15T20:00:00-03:00","priceCents":15000,"availableSeats":0},{"id":"2","name":"Meetup E2","startsAt":"2026-12-18T19:00:00-03:00","priceCents":2000,"availableSeats":0},{"id":"4","name":"Show E4","startsAt":"2026-12-22T21:00:00-03:00","priceCents":1000,"availableSeats":0}] [HTTP 200]
compra extra apos a rajada: {"error":"sold_out"} [HTTP 409]
######## PASSO 15 - rodada 2 (E5) 2026-11-29T15:13:54-03:00
HTTP/1.1 303 See Other
Location: /organizador/eventos/5
publicar:
HTTP/1.1 303 See Other
Location: /organizador/eventos/5
"id":"5","name":"Show E5","startsAt":"2026-12-22T21:00:00-03:00","priceCents":1000,"availableSeats":5}
E5=5
inicio da rajada 15:13:54.280
      5 202
     25 409
fim da rajada 15:13:54.375 (duracao .094443063s)
  +.014096746s Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
  +.534378514s Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
  +1.062115293s Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
  +1.587444958s Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
  +2.109042413s Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
  +2.634687228s Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
  +3.150729044s Confirmados=2; Pendentes=3; Check-ins=0; Vagas disponíveis=0; Receita=R$ 20,00; Estornados=0; 
  +3.670158891s Confirmados=5; Pendentes=0; Check-ins=0; Vagas disponíveis=0; Receita=R$ 50,00; Estornados=0; 
<table id="painel">
<tr><th>Confirmados</th><td>5</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 50,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
listagem: [{"id":"1","name":"Jazz no Porao E1","startsAt":"2026-12-15T20:00:00-03:00","priceCents":15000,"availableSeats":0},{"id":"2","name":"Meetup E2","startsAt":"2026-12-18T19:00:00-03:00","priceCents":2000,"availableSeats":0},{"id":"4","name":"Show E4","startsAt":"2026-12-22T21:00:00-03:00","priceCents":1000,"availableSeats":0},{"id":"5","name":"Show E5","startsAt":"2026-12-22T21:00:00-03:00","priceCents":1000,"availableSeats":0}] [HTTP 200]
painel E4 de novo:
<table id="painel">
<tr><th>Confirmados</th><td>5</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 50,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
```

Extra: o mesmo comando em mais 10 eventos novos (painel lido logo após cada rajada, ainda com as 5 pendentes):

```text
######## extras: rajada repetida em 10 eventos novos (mesmo comando do passo 15)
evento 7:  5 202; 25 409;  painel: Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
evento 8:  5 202; 25 409;  painel: Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
evento 9:  5 202; 25 409;  painel: Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
evento 10:  5 202; 25 409;  painel: Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
evento 11:  5 202; 25 409;  painel: Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
evento 12:  5 202; 25 409;  painel: Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
evento 13:  5 202; 25 409;  painel: Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
evento 14:  5 202; 25 409;  painel: Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
evento 15:  5 202; 25 409;  painel: Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
evento 16:  5 202; 25 409;  painel: Confirmados=0; Pendentes=5; Check-ins=0; Vagas disponíveis=0; Receita=R$ 0,00; Estornados=0; 
```

### Passo 16

```bash
curl -s -w ' [HTTP %{http_code}]\n' $API/api/partner/events                                  # sem chave
curl ... -H "X-Api-Key: errada" $API/api/partner/events
curl ... -X POST $API/api/partner/events/1/purchases -H "Content-Type: application/json" -d '{"buyerEmail":"x@example.com","cardNumber":"4000000000000001"}'   # sem chave e com chave errada
curl ... $API/api/partner/tickets/1                                                          # sem chave e com chave errada
curl ... -X POST $API/api/partner/events/4/purchases -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d '{"buyerEmail":"x@example.com","cardNumber":"123"}'
curl ... -H "X-Api-Key: $KEY" $API/api/partner/tickets/999999
```

```text
######## PASSO 16 2026-11-29T15:14:17-03:00
== eventos sem chave
{"error":"unauthorized"} [HTTP 401]
== eventos chave errada
{"error":"unauthorized"} [HTTP 401]
== compra sem chave
{"error":"unauthorized"} [HTTP 401]
== compra chave errada
{"error":"unauthorized"} [HTTP 401]
== ticket sem chave
{"error":"unauthorized"} [HTTP 401]
== ticket chave errada
{"error":"unauthorized"} [HTTP 401]
== cardNumber 123 (evento 4)
{"error":"invalid_request"} [HTTP 422]
== ticket inexistente 999999
{"error":"ticket_not_found"} [HTTP 404]
== ticket inexistente tkt_nao_existe
{"error":"ticket_not_found"} [HTTP 404]
######## extras (contrato fixo e ordem dos erros)
== chave errada + corpo invalido
{"error":"unauthorized"} [HTTP 401]
== sem chave, ticket inexistente
{"error":"unauthorized"} [HTTP 401]
== sem cardNumber
{"error":"invalid_request"} [HTTP 422]
== sem buyerEmail
{"error":"invalid_request"} [HTTP 422]
== email mal formado
{"error":"invalid_request"} [HTTP 422]
== JSON quebrado
{"error":"invalid_request"} [HTTP 422]
== cartao numerico (nao string)
{"error":"invalid_request"} [HTTP 422]
== corpo invalido + evento inexistente
{"error":"invalid_request"} [HTTP 422]
== corpo invalido + evento cancelado 3
{"error":"invalid_request"} [HTTP 422]
== evento inexistente
{"error":"event_not_available"} [HTTP 404]
== evento id nao numerico
{"error":"event_not_available"} [HTTP 404]
== evento sem vaga 4
{"error":"sold_out"} [HTTP 409]
== evento em rascunho 6
{"error":"event_not_available"} [HTTP 404]
painel E4 apos os erros:
<table id="painel">
<tr><th>Confirmados</th><td>5</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 50,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
```

### Passo 17

```bash
npm run gates
npm run down
ss -ltn ; curl -m 3 $WEB/ ; docker ps ; docker ps -a
npm run up
```

```text
npm run gates (com o produto no ar): saida 0, 18 s
artefatos ok: 6 features, 63 critérios, 11 arestas, 7 relatórios commitados
test-1  | # tests 133
test-1  | # suites 0
test-1  | # pass 133
test-1  | # fail 0
test-1  | # cancelled 0
test-1  | # skipped 0
test-1  | # todo 0
test-1  | # duration_ms 11974.398611
[Ktest-1 exited with code 0
 Network catraca-final-gates_default Removing 
 Network catraca-final-gates_default Removed 
```

```text
######## PASSO 17 - derrubar 2026-11-29T15:14:54-03:00
portas em escuta antes:
0.0.0.0:3000 0.0.0.0:4000 0.0.0.0:8000 0.0.0.0:8090 10.255.255.254:53 127.0.0.53%lo:53 127.0.0.54:53 [::]:3000 [::]:4000 [::]:8000 [::]:8090 
portas publicadas pelo projeto:
catraca-final-app-1 0.0.0.0:3000->3000/tcp, [::]:3000->3000/tcp
catraca-final-db-1 5432/tcp
eventos na API antes: 14

> down
> docker compose down --remove-orphans

 Container catraca-final-app-1 Stopping 
 Container catraca-final-app-1 Stopped 
 Container catraca-final-app-1 Removing 
 Container catraca-final-app-1 Removed 
 Container catraca-final-db-1 Stopping 
 Container catraca-final-db-1 Stopped 
 Container catraca-final-db-1 Removing 
 Container catraca-final-db-1 Removed 
 Network catraca-final_default Removing 
 Network catraca-final_default Removed 
rc down=0
portas em escuta depois:
0.0.0.0:4000 0.0.0.0:8000 0.0.0.0:8090 10.255.255.254:53 127.0.0.53%lo:53 127.0.0.54:53 [::]:4000 [::]:8000 [::]:8090 
diferenca:
1d0
< 0.0.0.0:3000
8d6
< [::]:3000
curl / -> http 000 (exit 7)
curl /health -> http 000 (exit 7)
curl /api/partner/events -> http 000 (exit 7)
docker ps:
NAMES                                          STATUS                  PORTS
desafio-arquitetura-era-ia-1-edge-1            Up 19 hours             0.0.0.0:8000->80/tcp, [::]:8000->80/tcp
desafio-arquitetura-era-ia-1-app-1             Up 19 hours (healthy)   8080/tcp
desafio-arquitetura-era-ia-1-gateway-1         Up 19 hours (healthy)   0.0.0.0:4000->4000/tcp, [::]:4000->4000/tcp
desafio-arquitetura-era-ia-1-gateway-db-1      Up 19 hours (healthy)   5432/tcp
desafio-arquitetura-era-ia-1-provider-fake-1   Up 19 hours (healthy)   0.0.0.0:8090->8090/tcp, [::]:8090->8090/tcp
docker ps -a do projeto catraca-final*:
(nenhum)
redes catraca-final*:
(nenhuma)
volumes catraca-final*:
catraca-final_pgdata
mba-ia-catraca_pgdata
```

```text
######## PASSO 17 - subir de novo 2026-11-29T15:14:56-03:00
rc up=0 tempo=6.719739786s
> up
> docker compose up -d --build --wait
 Image catraca-final-app Building 
 Image catraca-final-app Built 
 Network catraca-final_default Creating 
 Network catraca-final_default Created 
 Container catraca-final-db-1 Creating 
 Container catraca-final-db-1 Created 
 Container catraca-final-app-1 Creating 
 Container catraca-final-app-1 Created 
 Container catraca-final-db-1 Starting 
 Container catraca-final-db-1 Started 
 Container catraca-final-db-1 Waiting 
 Container catraca-final-db-1 Healthy 
 Container catraca-final-app-1 Starting 
 Container catraca-final-app-1 Started 
 Container catraca-final-db-1 Waiting 
 Container catraca-final-app-1 Waiting 
 Container catraca-final-db-1 Healthy 
 Container catraca-final-app-1 Healthy 
NAME                  IMAGE                COMMAND                  SERVICE   CREATED         STATUS                   PORTS
catraca-final-app-1   catraca-final-app    "docker-entrypoint.s…"   app       6 seconds ago   Up 2 seconds (healthy)   0.0.0.0:3000->3000/tcp, [::]:3000->3000/tcp
catraca-final-db-1    postgres:17-alpine   "docker-entrypoint.s…"   db        6 seconds ago   Up 5 seconds (healthy)   5432/tcp
logs do app:
app-1  | Catraca em http://localhost:3000
erros no log do banco:
(nenhum ERROR/FATAL/PANIC)
== credenciais apos nova subida
-- organizador.a
HTTP/1.1 303 See Other
Location: /organizador
<span>Organizador A</span>
-- organizador.b
HTTP/1.1 303 See Other
Location: /organizador
<span>Organizador B</span>
-- participante
HTTP/1.1 303 See Other
Location: /
<span>Participante</span>
senha errada:
HTTP/1.1 401 Unauthorized
<p role="alert">E-mail ou senha inválidos</p>
lista A:
<li><a href="/organizador/eventos/1">Jazz no Porao E1</a> · 15/12/2026 20:00 · Publicado</li>
<li><a href="/organizador/eventos/3">Workshop E3</a> · 20/12/2026 18:00 · Cancelado</li>
<li><a href="/organizador/eventos/4">Show E4</a> · 22/12/2026 21:00 · Publicado</li>
<li><a href="/organizador/eventos/5">Show E5</a> · 22/12/2026 21:00 · Publicado</li>
lista B:
<main>
<h1>Área do organizador</h1>
<p><a href="/organizador/eventos/novo">Novo evento</a></p>
<ul>
<li><a href="/organizador/eventos/2">Meetup E2</a> · 18/12/2026 19:00 · Publicado</li>
</ul>
</main>
sessao antiga de A:
200
conta criada no passo 5:
HTTP/1.1 303 See Other
Location: /
<main>
<h1>Meus ingressos</h1>
<table>
<tr><th>Evento</th><th>Status</th><th>Código</th></tr>
<tr><td>Jazz no Porao E1</td><td>confirmado</td><td>SLWLM6JB</td></tr>
</table>
<p><a href="/">Ver a vitrine</a></p>
</main>
API: [{"id":"1","name":"Jazz no Porao E1","startsAt":"2026-12-15T20:00:00-03:00","priceCents":15000,"availableSeats":0},{"id":"2","name":"Meetup E2","startsAt":"2026-12-18T19:00:00-03:00","priceCents":2000,"availableSeats":0},{"id":"4","name":"Show E4","startsAt":"2026-12-22T21:00:00-03:00","priceCents":1000,"availableSeats":0},{"id":"5","name":"Show E5","startsAt":"2026-12-22T21:00:00-03:00","priceCen
ticket 1: {"ticketId":"1","code":"SLWLM6JB","eventId":"1","status":"confirmed","checkedIn":true} [HTTP 200]
painel E1:
<table id="painel">
<tr><th>Confirmados</th><td>3</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>1</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 350,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
```

Encerramento ao final de toda a verificação:

```text
######## ENCERRAMENTO 2026-11-29T15:17:00-03:00
> down
> docker compose down --remove-orphans
 Container catraca-final-app-1 Stopping 
 Container catraca-final-app-1 Stopped 
 Container catraca-final-app-1 Removing 
 Container catraca-final-app-1 Removed 
 Container catraca-final-db-1 Stopping 
 Container catraca-final-db-1 Stopped 
 Container catraca-final-db-1 Removing 
 Container catraca-final-db-1 Removed 
 Network catraca-final_default Removing 
 Network catraca-final_default Removed 
rc down=0
curl / -> http 000 (exit 7)
10.255.255.254:53 127.0.0.53%lo:53 127.0.0.54:53 0.0.0.0:8000 0.0.0.0:4000 0.0.0.0:8090 [::]:8000 [::]:4000 [::]:8090 
desafio-arquitetura-era-ia-1-edge-1 Up 19 hours
desafio-arquitetura-era-ia-1-app-1 Up 19 hours (healthy)
desafio-arquitetura-era-ia-1-gateway-1 Up 19 hours (healthy)
desafio-arquitetura-era-ia-1-gateway-db-1 Up 19 hours (healthy)
desafio-arquitetura-era-ia-1-provider-fake-1 Up 19 hours (healthy)
(nenhum container catraca)
(nenhuma rede catraca)
catraca-final_pgdata
mba-ia-catraca_pgdata
e4f19f74db2848f2d0686517a86786d6bb72cd7d
```

Permanecem o volume `catraca-final_pgdata` (o `down` mantém os dados, como diz o README) e as imagens construídas. O volume `mba-ia-catraca_pgdata` já existia antes desta verificação.

### Passo 18

Conferido por um roteiro próprio, além da checagem dos gates, e pela leitura do README e do PRD; de planos, specs, contratos e relatórios foi lida uma amostra (das specs, os títulos das seções). Em cada relatório foram contados, contra o contrato do commit dele, os vereditos da tabela e a evidência por item. A linha `AGENTS.md: mnt|home|Users` na busca de links quebrados é um falso positivo (trecho de expressão regular).

```bash
git log --format="%h %ad" --date=iso -- <caminho do relatório>
git show --name-only --format= <commit do relatório> ; git rev-parse <commit do relatório>^
curl https://api.github.com/repos/alansvieceli/mba-ia-catraca/pulls/<n>[/commits]
```

```text
######## PASSO 18 2026-11-29T15:15:44-03:00
== secoes do README
5:## Como rodar
15:## Endereços
22:## Credenciais
34:## Mapa dos artefatos
41:### Pasta de cada feature
52:### Pull Requests da wave paralela
63:## Decisões
65:### Stack
75:### R07: lotação sob compras simultâneas
96:### Resposta assíncrona do gateway
106:### Isolamento da avaliação
== links relativos quebrados (README, AGENTS, CLAUDE)
AGENTS.md: mnt|home|Users
(fim)
== CLAUDE.md
Siga as instruções de @AGENTS.md, a porta de entrada dos agentes neste repositório.

AGENTS.md
CLAUDE.md
== PRD: features, provides, consumes, secoes
3:## Visão
16:## Features
18:### F01 — Contas e acesso
20:**Provê:** contas com papel de participante ou organizador, cadastro de part
22:**Consome:** nada.
24:### F02 — Eventos e vitrine
26:**Provê:** evento com nome, data e hora de início, local, lotação, preço
28:**Consome:** F01 (sessão e papel de organizador).
30:### F03 — Compra e gateway
32:**Provê:** modelo completo do ingresso (status, código, preço pago, canal 
34:**Consome:** F01 (sessão de participante), F02 (eventos publicados, lotaçã
36:### F04 — API de parceiros
38:**Provê:** as três rotas da API de parceiros (listagem de eventos à venda,
40:**Consome:** F02 (eventos e situação), F03 (serviço de compra, vagas dispo
42:### F05 — Check-in e painel
44:**Provê:** check-in por código e painel do evento na página de gestão.
46:**Consome:** F02 (página de gestão, verificação de dono e situação do e
48:### F06 — Cancelamento
50:**Provê:** cancelamento irreversível de evento publicado, com estorno dos i
52:**Consome:** F02 (situação do evento, vitrine e página de gestão), F03 (i
54:## Grafo de dependências
72:## Waves
84:## Critérios de aceite
86:### F01
95:### F02
107:### F03
123:### F04
136:### F05
146:### F06
170:## Fora de escopo
regras citadas nos criterios:
R01=4 R02=9 R03=4 R04=6 R05=7 R06=5 R07=5 R08=4 R09=5 R10=5 R11=8 R12=6 R13=7 
criterios: 63 (XF: 11); arestas no grafo: 11
== por feature
--- docs/features/F01-contas
spec: 73 linhas; plano: 10 linhas; contrato: 58 linhas; 
secoes contrato: ## Pré-requisitos de ambiente ## Itens ## Mapeamento 
itens do contrato (HEAD): 18
  >> docs/features/F01-contas/avaliacao-01.md
     - Data: 2026-11-28T22:43:36-03:00
     - Commit avaliado: d4d3f78068ae5dabf350432ff588b149d95b92d0
     - Ferramenta: Claude Code
     - Modelo: claude-sonnet-5-5
     - Contexto: subagente novo, sem histórico do implementador; id da invocação: da sessão, 23029896-7bd6-4ce5-993e-fdf7ee3ab278 (`CLAUDE_CODE_SESSION_ID`); id do subagente não exposto
     - Veredito geral: APROVADO
     - Itens aprovados: 16; reprovados: 0
     git log: ba9f98d 2026-11-28 22:44:07 -0300;
     arquivos do commit: docs/features/F01-contas/avaliacao-01.md ; pai=avaliado: sim; avaliado em main: sim
     itens no contrato do commit: 16; APROVADO=16 outros=0; sem resultado: nenhum; sem evidencia: IT-02(bloco) IT-03(bloco) IT-04(bloco) IT-05(bloco) IT-06(bloco) IT-07(bloco) IT-09(bloco) IT-11(bloco) IT-12(bloco) IT-15(bloco)
     gates:  `npm run gates`: saída 0; `# tests 22`, `# pass 22`, `# fail 0`, `# skipped 0`, `# todo 0`  
  >> docs/features/F01-contas/avaliacao-02.md
     - Data: 2026-11-28T23:30:33-03:00
     - Commit avaliado: 868e732144187fd849f4aad10cb1dc739c3bb3a8
     - Ferramenta: Claude Code
     - Modelo: claude-sonnet-5-5
     - Contexto: subagente novo, sem histórico do implementador; id da invocação: 23029896-7bd6-4ce5-993e-fdf7ee3ab278 (id da sessão; id do subagente não exposto)
     - Veredito geral: APROVADO
     - Itens aprovados: 18; reprovados: 0
     git log: d60a359 2026-11-28 23:31:06 -0300;
     arquivos do commit: docs/features/F01-contas/avaliacao-02.md ; pai=avaliado: sim; avaliado em main: sim
     itens no contrato do commit: 18; APROVADO=18 outros=0; sem resultado: nenhum; sem evidencia: nenhum
     gates:  `npm run gates`: saída 0; `# tests 58`, `# pass 58`, `# fail 0`, `# skipped 0`, `# todo 0`  Checagem de artefatos no host: `artefatos ok: 6 features, 63 critérios, 11 arestas, 1 relatórios commitados`.  
  contrato alterado depois do ultimo relatorio: nao
--- docs/features/F02-eventos
spec: 88 linhas; plano: 10 linhas; contrato: 76 linhas; 
secoes contrato: ## Pré-requisitos de ambiente ## Itens ## Mapeamento 
itens do contrato (HEAD): 22
  >> docs/features/F02-eventos/avaliacao-01.md
     - Data: 2026-11-28T23:35:44-03:00
     - Commit avaliado: 8fe984c8e2013736e4eeff36afcebb9c67ba7bc6
     - Ferramenta: Claude Code
     - Modelo: claude-sonnet-5-5
     - Contexto: subagente novo, sem histórico do implementador; id da invocação: 23029896-7bd6-4ce5-993e-fdf7ee3ab278 (id da sessão; id do subagente não exposto)
     - Veredito geral: APROVADO
     - Itens aprovados: 22; reprovados: 0
     git log: a50e2a5 2026-11-28 23:35:52 -0300;
     arquivos do commit: docs/features/F02-eventos/avaliacao-01.md ; pai=avaliado: sim; avaliado em main: sim
     itens no contrato do commit: 22; APROVADO=22 outros=0; sem resultado: nenhum; sem evidencia: nenhum
     gates:  `npm run gates`: saída 0; `# tests 58`, `# pass 58`, `# fail 0`, `# skipped 0`, `# todo 0`  Checagem de artefatos no host: `artefatos ok: 6 features, 63 critérios, 11 arestas, 2 relatórios commitados`.  
  contrato alterado depois do ultimo relatorio: nao
--- docs/features/F03-compra
spec: 93 linhas; plano: 11 linhas; contrato: 118 linhas; 
secoes contrato: ## Pré-requisitos de ambiente ## Itens ## Mapeamento 
itens do contrato (HEAD): 26
  >> docs/features/F03-compra/avaliacao-01.md
     - Data: 2026-11-29T11:56:35-03:00
     - Commit avaliado: b1c33cb69ac1e2d96170a938bbd54795fbbd000d
     - Ferramenta: Claude Code
     - Modelo: claude-sonnet-5-5
     - Contexto: subagente novo, sem histórico do implementador; id da invocação: 4d270c6b-3f43-4e62-aead-2948b51985ad (id da sessão; id do subagente não exposto)
     - Veredito geral: APROVADO
     - Itens aprovados: 26; reprovados: 0
     git log: 3945c4a 2026-11-29 11:56:47 -0300;
     arquivos do commit: docs/features/F03-compra/avaliacao-01.md ; pai=avaliado: sim; avaliado em main: sim
     itens no contrato do commit: 26; APROVADO=26 outros=0; sem resultado: nenhum; sem evidencia: nenhum
     gates:  `npm run gates`: saída 0; `# tests 83`, `# pass 83`, `# fail 0`, `# skipped 0`, `# todo 0`  Checagem de artefatos no host: `artefatos ok: 6 features, 63 critérios, 11 arestas, 3 relatórios commitados`.  
  contrato alterado depois do ultimo relatorio: nao
--- docs/features/F04-api-parceiros
spec: 64 linhas; plano: 10 linhas; contrato: 108 linhas; 
secoes contrato: ## Pré-requisitos de ambiente ## Itens ## Mapeamento 
itens do contrato (HEAD): 22
  >> docs/features/F04-api-parceiros/avaliacao-01.md
     - Data: 2026-11-29T12:40:14-03:00
     - Commit avaliado: d80af86cfe478634950085bfe9ea797b9d4fe007
     - Ferramenta: Claude Code
     - Modelo: claude-sonnet-5-5
     - Contexto: subagente novo, sem histórico do implementador; id da invocação: 4d270c6b-3f43-4e62-aead-2948b51985ad (id da sessão; id do subagente não exposto)
     - Veredito geral: APROVADO
     - Itens aprovados: 22; reprovados: 0
     git log: 960c775 2026-11-29 12:40:29 -0300;
     arquivos do commit: docs/features/F04-api-parceiros/avaliacao-01.md ; pai=avaliado: sim; avaliado em main: sim
     itens no contrato do commit: 22; APROVADO=22 outros=0; sem resultado: nenhum; sem evidencia: nenhum
     gates:  `npm run gates`: saída 0; `# tests 97`, `# pass 97`, `# fail 0`, `# skipped 0`, `# todo 0`  Checagem de artefatos no host: `artefatos ok: 6 features, 63 critérios, 11 arestas, 4 relatórios commitados`.  
  contrato alterado depois do ultimo relatorio: nao
--- docs/features/F05-checkin-painel
spec: 62 linhas; plano: 9 linhas; contrato: 103 linhas; 
secoes contrato: ## Pré-requisitos de ambiente ## Itens ## Mapeamento 
itens do contrato (HEAD): 21
  >> docs/features/F05-checkin-painel/avaliacao-01.md
     - Data: 2026-11-29T12:50:57-03:00
     - Commit avaliado: e9e60f2620b237ee5bdb46fcb17bd75ee7683a11
     - Ferramenta: Claude Code
     - Modelo: claude-sonnet-5-5
     - Contexto: subagente novo, sem histórico do implementador; id da invocação: 4d270c6b-3f43-4e62-aead-2948b51985ad (id da sessão, `CLAUDE_CODE_SESSION_ID`; id do subagente não exposto)
     - Veredito geral: APROVADO
     - Itens aprovados: 21; reprovados: 0
     git log: 135276b 2026-11-29 12:51:11 -0300;
     arquivos do commit: docs/features/F05-checkin-painel/avaliacao-01.md ; pai=avaliado: sim; avaliado em main: sim
     itens no contrato do commit: 21; APROVADO=21 outros=0; sem resultado: nenhum; sem evidencia: nenhum
     gates:  `npm run gates`: saída 0; `# tests 103`, `# pass 103`, `# fail 0`, `# skipped 0`, `# todo 0`  ```text artefatos ok: 6 features, 63 critérios, 11 arestas, 4 relatórios commitados ```  
  contrato alterado depois do ultimo relatorio: nao
--- docs/features/F06-cancelamento
spec: 56 linhas; plano: 9 linhas; contrato: 107 linhas; 
secoes contrato: ## Pré-requisitos de ambiente ## Itens ## Mapeamento 
itens do contrato (HEAD): 18
  >> docs/features/F06-cancelamento/avaliacao-01.md
     - Data: 2026-11-29T14:17:38-03:00
     - Commit avaliado: af92e0ff18e04ab33691503344117edcdd01ff1c
     - Ferramenta: Claude Code
     - Modelo: claude-sonnet-5-5
     - Contexto: subagente novo, sem histórico do implementador; id da invocação: 4d270c6b-3f43-4e62-aead-2948b51985ad (id da sessão; o do subagente não é exposto)
     - Veredito geral: APROVADO
     - Itens aprovados: 18; reprovados: 0
     git log: 2623366 2026-11-29 14:17:48 -0300;
     arquivos do commit: docs/features/F06-cancelamento/avaliacao-01.md ; pai=avaliado: sim; avaliado em main: sim
     itens no contrato do commit: 18; APROVADO=18 outros=0; sem resultado: nenhum; sem evidencia: nenhum
     gates:  `npm run gates`: saída 0; `# tests 132`, `# pass 132`, `# fail 0`, `# skipped 0`, `# todo 0`  Trecho da saída:  ```text artefatos ok: 6 features, 63 critérios, 11 arestas, 6 relatórios commitados test-1  | # Subtest: F06 passos 12 a 14 test-1  | ok 124 - F06 passos 12 a 14 test-1  | # tests 132 test-1  | # pass 132 test-1  | # fail 0 test-1  | # skipped 0 test-1  | # todo 0 ```  Subida (`npm run up`): saída 0, com app e banco saudáveis. No container da aplicação não havia `GATEWAY_DELAY_FACTOR`, e `PARTNER_API_KEY` era `catraca-parceiro-dev`; antes dos itens o banco tinha 3 usuários, 0 eventos e 0 ingressos. Ao final, `npm run down`: saída 0, e `curl -s -m 3 http://localhost:3000` voltou a falhar (código 7).  
  contrato alterado depois do ultimo relatorio: nao
== relatorios que existiram em qualquer commit (todas as refs)
2623366 docs(F06): avaliação 01

A	docs/features/F06-cancelamento/avaliacao-01.md
135276b docs(F05): avaliação 01

A	docs/features/F05-checkin-painel/avaliacao-01.md
960c775 docs(F04): avaliação 01

A	docs/features/F04-api-parceiros/avaliacao-01.md
3945c4a docs(F03): avaliação 01

A	docs/features/F03-compra/avaliacao-01.md
a50e2a5 docs(F02): avaliação 01

A	docs/features/F02-eventos/avaliacao-01.md
d60a359 docs(F01): avaliação 02

A	docs/features/F01-contas/avaliacao-02.md
ba9f98d docs(F01): avaliação 01

A	docs/features/F01-contas/avaliacao-01.md
== estado
F01 concluida docs/features/F01-contas/avaliacao-02.md existe pasta ok mais recente
F02 concluida docs/features/F02-eventos/avaliacao-01.md existe pasta ok mais recente
F03 concluida docs/features/F03-compra/avaliacao-01.md existe pasta ok mais recente
F04 concluida docs/features/F04-api-parceiros/avaliacao-01.md existe pasta ok mais recente
F05 concluida docs/features/F05-checkin-painel/avaliacao-01.md existe pasta ok mais recente
F06 concluida docs/features/F06-cancelamento/avaliacao-01.md existe pasta ok mais recente
== grafo git
*   e4f19f7 2026-11-29 15:08:53 -0300 <autor> Merge pull request #4 from alansvieceli/chore/entrega
|\  
| * 7921776 2026-11-29 15:08:07 -0300 <autor> docs: README final
| * 0cd41a7 2026-11-29 15:08:06 -0300 <autor> test: ampliar checagem de vazamento
| * 7310cf9 2026-11-29 14:54:31 -0300 <autor> test: fluxo do avaliador ponta a ponta
|/  
*   83441a8 2026-11-29 14:26:43 -0300 <autor> Merge pull request #3 from alansvieceli/feat/F06-cancelamento
|\  
| * 7430140 2026-11-29 14:25:15 -0300 <autor> chore(estado): F06 concluída
| * 2623366 2026-11-29 14:17:48 -0300 <autor> docs(F06): avaliação 01
| * af92e0f 2026-11-29 14:10:11 -0300 <autor> test(F06): cobrir fluxo cancelamento
| * 84ae3fa 2026-11-29 14:10:11 -0300 <autor> feat(F06): cancelar pela gestão
| * 86725f0 2026-11-29 14:10:10 -0300 <autor> feat(F06): cancelar evento
| * ecad057 2026-11-29 14:10:10 -0300 <autor> docs(F06): ajustar spec
| * 126ce6e 2026-11-29 14:10:10 -0300 <autor> fix(F05): atualizar situação exibida
|/  
*   05b1417 2026-11-29 12:59:44 -0300 <autor> Merge pull request #2 from alansvieceli/feat/F05-checkin-painel
|\  
| *   75c766d 2026-11-29 12:59:25 -0300 <autor> merge: main na F05
| |\  
| |/  
|/|   
* |   577bcf9 2026-11-29 12:58:47 -0300 <autor> Merge pull request #1 from alansvieceli/feat/F04-api-parceiros
|\ \  
| * | fd29a4a 2026-11-29 12:57:36 -0300 <autor> chore(estado): F04 concluída
| * | 960c775 2026-11-29 12:40:29 -0300 <autor> docs(F04): avaliação 01
| * | d80af86 2026-11-29 12:33:12 -0300 <autor> feat(F04): API de parceiros
| * | 0ca7588 2026-11-29 12:33:11 -0300 <autor> docs(F04): ajustar contrato
| * | 3807dbf 2026-11-29 12:19:15 -0300 <autor> feat(F04): exigir chave de parceiro
|/ /  
| * 12a637c 2026-11-29 12:57:39 -0300 <autor> chore(estado): F05 concluída
| * 135276b 2026-11-29 12:51:11 -0300 <autor> docs(F05): avaliação 01
| * e9e60f2 2026-11-29 12:35:37 -0300 <autor> feat(F05): check-in na gestão
| * dfffcd1 2026-11-29 12:35:36 -0300 <autor> feat(F05): calcular painel
| * 76144bb 2026-11-29 12:35:36 -0300 <autor> feat(F05): registrar check-in
| * 7a55369 2026-11-29 12:35:35 -0300 <autor> docs(F05): ajustar contrato
| * 33df998 2026-11-29 12:19:16 -0300 <autor> feat(F05): decidir situação do check-in
|/  
*   bc080da 2026-11-29 12:02:57 -0300 <autor> merge: F03 compra e gateway
|\  
| * f2e9874 2026-11-29 12:02:56 -0300 <autor> chore(estado): F03 concluída
| * 3945c4a 2026-11-29 11:56:47 -0300 <autor> docs(F03): avaliação 01
| * b1c33cb 2026-11-29 11:50:38 -0300 <autor> feat(F03): compra na vitrine
| * ad66cb4 2026-11-29 11:50:38 -0300 <autor> feat(F03): compra e gateway
| * d2a163d 2026-11-29 11:50:37 -0300 <autor> docs(F03): ajustar contrato
|/  
*   228e7f2 2026-11-28 23:41:33 -0300 <autor> merge: F02 eventos e vitrine
|\  
| * 30d5080 2026-11-28 23:41:32 -0300 <autor> chore(estado): F02 concluída
| * a50e2a5 2026-11-28 23:35:52 -0300 <autor> docs(F02): avaliação 01
| * 8fe984c 2026-11-28 23:31:28 -0300 <autor> chore(estado): F01 aponta avaliação 02
| * d60a359 2026-11-28 23:31:06 -0300 <autor> docs(F01): avaliação 02
| * 868e732 2026-11-28 23:29:01 -0300 <autor> fix(F02): rejeitar preço ambíguo
| * 00f2382 2026-11-28 23:29:01 -0300 <autor> docs(F02): ajustar contrato
| * 83456be 2026-11-28 23:29:00 -0300 <autor> fix(F01): revogar sessão anterior
| * d85a9a6 2026-11-28 23:29:00 -0300 <autor> docs(F01): ajustar contrato
| * 91f285b 2026-11-28 23:29:00 -0300 <autor> docs: alinhar specs e fluxo
| * 10853ad 2026-11-28 23:28:59 -0300 <autor> fix(harness): endurecer gates e protocolo
| * d8802d4 2026-11-28 23:03:09 -0300 <autor> feat(F02): eventos e vitrine
| * c83ef11 2026-11-28 23:03:08 -0300 <autor> docs(F02): ajustar contrato
|/  
*   2258bea 2026-11-28 22:44:35 -0300 <autor> merge: F01 contas e acesso
|\  
| * bc118b7 2026-11-28 22:44:35 -0300 <autor> chore(estado): F01 concluída
| * ba9f98d 2026-11-28 22:44:07 -0300 <autor> docs(F01): avaliação 01
| * d4d3f78 2026-11-28 22:42:06 -0300 <autor> feat(F01): contas e acesso
| * 6b011b9 2026-11-28 22:42:06 -0300 <autor> docs(F01): ajustar contrato
|/  
* 3bf74f4 2026-11-28 22:33:09 -0300 <autor> docs: alinhar fluxo git
* c099e0e 2026-11-28 22:33:09 -0300 <autor> docs: AGENTS.md, CLAUDE.md e README
* f41b4fb 2026-11-28 22:33:09 -0300 <autor> fix(harness): fechar brechas dos gates
* 62a4359 2026-11-28 22:05:46 -0300 <autor> feat(harness): gates com testes e checagem
* b953ece 2026-11-28 21:55:55 -0300 <autor> feat(harness): subir e derrubar com seed
* 0d6b336 2026-11-28 21:48:42 -0300 <autor> chore(estado): estado inicial das features
* 770ff5a 2026-11-28 21:47:23 -0300 <autor> docs(F06): spec, plano e contrato
* 059c84e 2026-11-28 21:47:23 -0300 <autor> docs(F03): cancelamento em comando único
* 0392119 2026-11-28 21:38:16 -0300 <autor> docs(F05): spec, plano e contrato
* 2330513 2026-11-28 21:31:15 -0300 <autor> docs(F04): spec, plano e contrato
* 7ab2ca2 2026-11-28 21:23:03 -0300 <autor> docs(F03): spec, plano e contrato
* 9657ffb 2026-11-28 21:07:47 -0300 <autor> docs(F02): spec, plano e contrato
* a26e906 2026-11-28 21:01:26 -0300 <autor> docs(F01): spec, plano e contrato
* 89f6c50 2026-11-28 20:56:23 -0300 <autor> docs(prd): features, grafo, waves e critérios
* c6742e8 2026-11-28 20:29:17 -0300 <autor> init: configurar fluxo git
== autores
     66 <autor>
== coautoria/emoji
0
== ordem contrato antes do codigo
docs/features/F01-contas/ contrato criado em a26e906 2026-11-28 21:01:26 -0300
docs/features/F02-eventos/ contrato criado em 9657ffb 2026-11-28 21:07:47 -0300
docs/features/F03-compra/ contrato criado em 7ab2ca2 2026-11-28 21:23:03 -0300
docs/features/F04-api-parceiros/ contrato criado em 2330513 2026-11-28 21:31:15 -0300
docs/features/F05-checkin-painel/ contrato criado em 0392119 2026-11-28 21:38:16 -0300
docs/features/F06-cancelamento/ contrato criado em 770ff5a 2026-11-28 21:47:23 -0300
== vazamento de caminhos / pastas locais versionadas
(nenhuma pasta local de trabalho nem arquivo de ambiente versionado)
```

```text
repositorio: private=false visibility=public default_branch=main
PR 1 | feat/F04-api-parceiros -> main | merged=true 2026-11-29T15:58:48Z | merge 577bcf9 | commits=5 primeiro=2026-11-29T15:19:15Z ultimo=2026-11-29T15:57:36Z
    3807dbf 2026-11-29T15:19:15Z feat(F04): exigir chave de parceiro
    0ca7588 2026-11-29T15:33:11Z docs(F04): ajustar contrato
    d80af86 2026-11-29T15:33:12Z feat(F04): API de parceiros
    960c775 2026-11-29T15:40:29Z docs(F04): avaliação 01
    fd29a4a 2026-11-29T15:57:36Z chore(estado): F04 concluída
PR 2 | feat/F05-checkin-painel -> main | merged=true 2026-11-29T15:59:45Z | merge 05b1417 | commits=8 primeiro=2026-11-29T15:19:16Z ultimo=2026-11-29T15:59:25Z
    33df998 2026-11-29T15:19:16Z feat(F05): decidir situação do check-in
    7a55369 2026-11-29T15:35:35Z docs(F05): ajustar contrato
    76144bb 2026-11-29T15:35:36Z feat(F05): registrar check-in
    dfffcd1 2026-11-29T15:35:36Z feat(F05): calcular painel
    e9e60f2 2026-11-29T15:35:37Z feat(F05): check-in na gestão
    135276b 2026-11-29T15:51:11Z docs(F05): avaliação 01
    12a637c 2026-11-29T15:57:39Z chore(estado): F05 concluída
    75c766d 2026-11-29T15:59:25Z merge: main na F05
PR 3 | feat/F06-cancelamento -> main | merged=true 2026-11-29T17:26:43Z | merge 83441a8 | commits=7 primeiro=2026-11-29T17:10:10Z ultimo=2026-11-29T17:25:15Z
    126ce6e 2026-11-29T17:10:10Z fix(F05): atualizar situação exibida
    ecad057 2026-11-29T17:10:10Z docs(F06): ajustar spec
    86725f0 2026-11-29T17:10:10Z feat(F06): cancelar evento
    84ae3fa 2026-11-29T17:10:11Z feat(F06): cancelar pela gestão
    af92e0f 2026-11-29T17:10:11Z test(F06): cobrir fluxo cancelamento
    2623366 2026-11-29T17:17:48Z docs(F06): avaliação 01
    7430140 2026-11-29T17:25:15Z chore(estado): F06 concluída
PR 4 | chore/entrega -> main | merged=true 2026-11-29T18:08:53Z | merge e4f19f7 | commits=3 primeiro=2026-11-29T17:54:31Z ultimo=2026-11-29T18:08:07Z
    7310cf9 2026-11-29T17:54:31Z test: fluxo do avaliador ponta a ponta
    0cd41a7 2026-11-29T18:08:06Z test: ampliar checagem de vazamento
    7921776 2026-11-29T18:08:07Z docs: README final
primeiro(PR1) < ultimo(PR2): true | primeiro(PR2) < ultimo(PR1): true
```

## Extra, fora do fluxo

Rótulos em "Meus ingressos", check-in com letras minúsculas e espaços, e cancelamento de ingresso que já tinha passado pelo check-in:

```text
######## EXTRA - rotulos na vitrine e cancelamento de ingresso com check-in 2026-11-29T15:16:52-03:00
compra 4000000000000001 -> 303
compra 4000000000000002 -> 303
compra 4000000000000003 -> 303
cartao com 15 digitos:
HTTP/1.1 422 Unprocessable Entity
<ul role="alert"><li>Informe um cartão com 16 dígitos</li></ul>
meus ingressos antes:
<tr><th>Evento</th><th>Status</th><th>Código</th></tr>
<tr><td>Extra Rotulos</td><td>pendente</td><td>45JQR7H9</td></tr>
<tr><td>Extra Rotulos</td><td>recusado</td><td>Q4VAGLXG</td></tr>
<tr><td>Extra Rotulos</td><td>confirmado</td><td>5DKQCS9P</td></tr>
check-in 5DKQCS9P (minusculas, com espacos):
<p id="checkin-resultado">Entrada liberada</p>
check-in de pendente 45JQR7H9:
<p id="checkin-resultado">Ingresso não confirmado</p>
painel antes:
<table id="painel">
<tr><th>Confirmados</th><td>1</td></tr>
<tr><th>Pendentes</th><td>1</td></tr>
<tr><th>Check-ins</th><td>1</td></tr>
<tr><th>Vagas disponíveis</th><td>3</td></tr>
<tr><th>Receita</th><td>R$ 30,00</td></tr>
<tr><th>Estornados</th><td>0</td></tr>
</table>
cancelar -> 303
meus ingressos depois:
<tr><th>Evento</th><th>Status</th><th>Código</th></tr>
<tr><td>Extra Rotulos</td><td>cancelado</td><td>45JQR7H9</td></tr>
<tr><td>Extra Rotulos</td><td>recusado</td><td>Q4VAGLXG</td></tr>
<tr><td>Extra Rotulos</td><td>estornado</td><td>5DKQCS9P</td></tr>
painel depois:
<table id="painel">
<tr><th>Confirmados</th><td>0</td></tr>
<tr><th>Pendentes</th><td>0</td></tr>
<tr><th>Check-ins</th><td>0</td></tr>
<tr><th>Vagas disponíveis</th><td>0</td></tr>
<tr><th>Receita</th><td>R$ 0,00</td></tr>
<tr><th>Estornados</th><td>1</td></tr>
</table>
```

## Observações (nenhuma reprova passo)

1. Os commits dos PRs da wave cumprem o critério (primeiro de cada um anterior ao último do outro), mas foram gravados em lotes: os primeiros commits de F04 e F05 têm 1 segundo de diferença (15:19:15 e 15:19:16 UTC) e, depois, vários commits de uma mesma branch distam 1 segundo entre si.
2. Os relatórios de F03 a F06 trazem o mesmo identificador de sessão, e os de F01 e F02, outro. Ele não prova, sozinho, que o avaliador era um agente separado; o README declara essa limitação.
3. `docs/features/F01-contas/avaliacao-01.md` tem evidência de todos os itens na tabela, mas bloco de comando e saída só para parte deles. A exigência de um bloco por item não estava no `AGENTS.md` do commit avaliado, e a avaliação 02, apontada pelo estado, traz todos.
4. O PR 3 (F06) inclui `fix(F05): atualizar situação exibida`, posterior à avaliação de F05; o mesmo vale para outras mudanças de código feitas por features posteriores. O fluxo acima rodou na main final.
5. As sessões e os dados sobrevivem a `down` e `up` (volume mantido): o cookie do organizador A de antes da derrubada continuou respondendo 200. Um clone em pasta de mesmo nome reaproveitaria o volume.
