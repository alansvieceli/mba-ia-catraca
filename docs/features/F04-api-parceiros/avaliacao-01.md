# Avaliação 01: F04 API de parceiros

- Data: 2026-11-29T12:40:14-03:00
- Commit avaliado: d80af86cfe478634950085bfe9ea797b9d4fe007
- Ferramenta: Claude Code
- Modelo: claude-sonnet-5-5
- Contexto: subagente novo, sem histórico do implementador; id da invocação: 4d270c6b-3f43-4e62-aead-2948b51985ad (id da sessão; id do subagente não exposto)

## Ambiente

- Gates, subida e itens executados em um clone próprio em `<tmp>/aval-f04-xlrnxhxa`, no commit avaliado e com `git status --porcelain` vazio.
- Banco: volume novo (`aval-f04-xlrnxhxa_pgdata`), criado pelo `npm run up` desta avaliação; antes do roteiro havia 3 usuários da seed, 0 eventos e 0 ingressos.
- WSL (Ubuntu 24.04), Node v24.15.0, Docker Compose v5.3.1, modo padrão: `PARTNER_API_KEY` e `GATEWAY_DELAY_FACTOR` ausentes no shell; no container da aplicação, `PARTNER_API_KEY=catraca-parceiro-dev` e sem `GATEWAY_DELAY_FACTOR`.
- Porta 3000 livre antes da subida (`curl` saiu com 7); `npm run up` saiu com 0, com app e banco saudáveis.
- Preparo e comandos extraídos do contrato do clone por script (trocando só `\|` por `|`) e carregados em ordem no mesmo shell bash, com `TMPDIR` apontando para a pasta temporária da avaliação. Valores do preparo: `S=1795966657`, `DIA=2027-01-08`, `DIA2=2027-01-18`, `B=1`, `K=1`. O roteiro saiu com 0.
- Depois do roteiro, o log da aplicação tinha só a linha de início. `npm run down` saiu com 0 e a porta 3000 ficou livre.

## Gates

`npm run gates`: saída 0; `# tests 97`, `# pass 97`, `# fail 0`, `# skipped 0`, `# todo 0`

Checagem de artefatos no host: `artefatos ok: 6 features, 63 critérios, 11 arestas, 4 relatórios commitados`.

## Itens

| Item | Veredito | Evidência |
|---|---|---|
| IT-01 | APROVADO | três `401 {"error":"unauthorized"}`; `1` |
| IT-02 | APROVADO | 21 linhas `401 {"error":"unauthorized"}`; `1` |
| IT-03 | APROVADO | `INSERT 0 1` e seis linhas `401 {"error":"unauthorized"}` |
| IT-04 | APROVADO | `200 application/json; charset=utf-8`; uma combinação de chaves e tipos; `true true true`; item de `id` `3` com `2` vagas, `10000` e `2027-01-08T21:00:00-03:00`; `3` |
| IT-05 | APROVADO | `ausente`; item `"id":"4"`; `UPDATE 1`; item com `2026-11-28T12:37:41-03:00`; `UPDATE 1`; `ausente` |
| IT-06 | APROVADO | `ausente`; item com `4`, `150050`, `2027-01-08T21:00:00-03:00`; `303`; item com `Xf novo`, `7`, `9000`, `2027-01-18T20:30:00-03:00` |
| IT-07 | APROVADO | cinco `INSERT 0 1`; `"availableSeats":8`; `INSERT 0 1`; `"availableSeats":0` |
| IT-08 | APROVADO | `202` em `0.007056` s, JSON; `code`, `status` e `ticketId` strings; `pending`; `1`; `t\|t\|pending\|partner\|t\|10000` |
| IT-09 | APROVADO | 20 linhas `422 {"error":"invalid_request"}`; `0` |
| IT-10 | APROVADO | dez linhas `422 {"error":"invalid_request"}`; `0` |
| IT-11 | APROVADO | `UPDATE 1`; cinco `404 {"error":"event_not_available"}`; `0`; `0` |
| IT-12 | APROVADO | 20 linhas `422 {"error":"invalid_request"}`; `1` |
| IT-13 | APROVADO | nas duas situações: `INSERT 0 1`; `UPDATE 1`; `404 {"error":"event_not_available"}`; `1` |
| IT-14 | APROVADO | `202` (com `charset`); `409 {"error":"sold_out"}`; `confirmed`; `409`; `1` |
| IT-15 | APROVADO | 3 execuções, 6 rodadas, todas com `5 202`, `25 409`, `5` e `"availableSeats":0` |
| IT-16 | APROVADO | 3 execuções, todas com `409 {"error":"sold_out"}` e `1`, após 6,11 s, 6,10 s e 5,51 s |
| IT-17 | APROVADO | `202`; `303`; ingressos `24` e `25`: `200`, `"eventId":"18"`, `pending`, `checkedIn` `false`, cinco chaves, código igual ao gravado; item `"id":"18"` |
| IT-18 | APROVADO | dez linhas `200`: `confirmed`, `declined`, `cancelled`, `refunded`, `pending`, cada uma com `false` e depois `true` |
| IT-19 | APROVADO | cinco linhas `404 {"error":"ticket_not_found"}` |
| IT-20 | APROVADO | `202`; `303`; `0`; `1`; `partner\|t` |
| IT-21 | APROVADO | `202`; `409`; `1`; `0` vagas; `declined`; `1` vaga; `1`; `303`; `0` vagas; `409 {"error":"sold_out"}`; `2` |
| IT-22 | APROVADO | `303`; seis `pending`; `confirmed declined pending pending declined confirmed`; `confirmed declined confirmed declined declined confirmed`; `"availableSeats":3` |

## Evidências

### IT-01

```bash
rotas; N $B
```

```text
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
1
```

### IT-02

```bash
for c in errada "${KEY}x" "${KEY%?}" CATRACA-PARCEIRO-DEV; do rotas -H "X-Api-Key: $c"; done; rotas -H 'X-Api-Key;'; rotas -b $T/a; rotas -H "Authorization: Bearer $KEY"; N $B
```

```text
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
1
```

### IT-03

```bash
P=$API/api/partner/events; for c in '{"buyerEmail":' '{}'; do req -H 'Content-Type: application/json' -d "$c" $P/999999999/purchases; done; F=$(novo "Lotado $S" 1); SQL "$(INS $F)"; req -H 'Content-Type: application/json' -d "$OK" $P/$F/purchases; req $API/api/partner/tickets/999999999; head -c 200000 /dev/zero | tr '\0' a > $T/g; for t in application/json application/x-www-form-urlencoded; do req -H "Content-Type: $t" --data-binary @$T/g $P/$B/purchases; done
```

```text
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
INSERT 0 1
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
401 {"error":"unauthorized"}
```

### IT-04

```bash
E=$(novo "Lista $S" 2); curl -s -m 10 -H "X-Api-Key: $KEY" -o $T/r -w '%{http_code} %{content_type}\n' $API/api/partner/events; tipos; formatos; ev $E; echo $E
```

```text
200 application/json; charset=utf-8
availableSeats:number id:string name:string priceCents:number startsAt:string
true true true
{"availableSeats":2,"id":"3","name":"Lista 1795966657","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
3
```

### IT-05

```bash
R=$(rascunho "Rasc $S" 5); ev $R; publica $R; ev $R; SQL "update events set starts_at=now()-interval '1 day' where id=$R"; ev $R; SQL "update events set status='cancelled' where id=$R"; ev $R
```

```text
ausente
{"availableSeats":5,"id":"4","name":"Rasc 1795966657","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
UPDATE 1
{"availableSeats":5,"id":"4","name":"Rasc 1795966657","priceCents":10000,"startsAt":"2026-11-28T12:37:41-03:00"}
UPDATE 1
ausente
```

### IT-06

```bash
X=$(rascunho "Xf $S" 4 1.500,50); ev $X; publica $X; ev $X; curl -s -b $T/a -o /dev/null -w '%{http_code}\n' --data-urlencode "nome=Xf novo $S" -d "inicio=${DIA2}T20:30" -d local=Bar -d lotacao=7 -d preco=90,00 $WEB/organizador/eventos/$X; ev $X
```

```text
ausente
{"availableSeats":4,"id":"5","name":"Xf 1795966657","priceCents":150050,"startsAt":"2027-01-08T21:00:00-03:00"}
303
{"availableSeats":7,"id":"5","name":"Xf novo 1795966657","priceCents":9000,"startsAt":"2027-01-18T20:30:00-03:00"}
```

### IT-07

```bash
V=$(novo "Vagas $S" 10); for s in pending confirmed declined cancelled refunded; do SQL "$(INS $V $s)"; done; ev $V; W=$(novo "Zero $S" 1); SQL "$(INS $W confirmed)"; ev $W
```

```text
INSERT 0 1
INSERT 0 1
INSERT 0 1
INSERT 0 1
INSERT 0 1
{"availableSeats":8,"id":"6","name":"Vagas 1795966657","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
INSERT 0 1
{"availableSeats":0,"id":"7","name":"Zero 1795966657","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
```

### IT-08

```bash
C=$(novo "Compra $S" 3); curl -s -m 60 -H "X-Api-Key: $KEY" -H 'Content-Type: application/json' -d "$(corpo 0003)" -o $T/r -w '%{http_code} %{time_total} %{content_type}\n' $API/api/partner/events/$C/purchases; tipos; J status; J code | grep -cE '^[A-Z0-9]{8}$'; SQL "select id='$(J ticketId)', code='$(J code)', status, channel, user_id is null, price_cents from tickets where event_id=$C"
```

```text
202 0.007056 application/json; charset=utf-8
code:string status:string ticketId:string
pending
1
t|t|pending|partner|t|10000
```

### IT-09

```bash
Q=$(novo "Corpo $S" 5); M='"buyerEmail":"ana@example.com"'; D='"cardNumber":"4000000000000001"'; for c in '{}' "{$M}" "{$D}"; do post $Q "$c"; done; for e in '"ana"' '"ana@"' '"@example.com"' '"a b@example.com"' '""' '123' 'null' '["ana@example.com"]' '"a\u0000@example.com"'; do post $Q "{\"buyerEmail\":$e,$D}"; done; for n in '"123"' '"400000000000000"' '"40000000000000011"' '"4000 0000 0000 0001"' '"400000000000000a"' '""' '4000000000000001' '["4000000000000001"]'; do post $Q "{$M,\"cardNumber\":$n}"; done; N $Q
```

```text
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
0
```

### IT-10

```bash
U=$API/api/partner/events/$Q/purchases; for c in '{"buyerEmail":' x '[]' '"texto"' null ''; do post $Q "$c"; done; api -H 'Content-Type: text/plain' --data-binary "$OK" $U; api -d 'buyerEmail=ana@example.com&cardNumber=4000000000000001' $U; api -X POST $U; api -H 'Content-Type: application/json' --data-binary @$T/g $U; N $Q
```

```text
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
0
```

### IT-11

```bash
R=$(rascunho "Fora $S" 5); X=$(novo "Canc $S" 5); SQL "update events set status='cancelled' where id=$X"; for i in 999999999 abc 99999999999999999999 $R $X; do post $i "$OK"; done; N $R; N $X
```

```text
UPDATE 1
404 {"error":"event_not_available"}
404 {"error":"event_not_available"}
404 {"error":"event_not_available"}
404 {"error":"event_not_available"}
404 {"error":"event_not_available"}
0
0
```

### IT-12

```bash
for i in 999999999 abc $R $X $F; do for c in "$(corpo 1)" '{"buyerEmail":' '{"cardNumber":"4000000000000001"}' '{"buyerEmail":"ana","cardNumber":"4000000000000001"}'; do post $i "$c"; done; done; N $F
```

```text
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
422 {"error":"invalid_request"}
1
```

### IT-13

```bash
for s in draft cancelled; do Y=$(novo "Sem $s $S" 1); SQL "$(INS $Y)"; SQL "update events set status='$s' where id=$Y"; post $Y "$OK"; N $Y; done
```

```text
INSERT 0 1
UPDATE 1
404 {"error":"event_not_available"}
1
INSERT 0 1
UPDATE 1
404 {"error":"event_not_available"}
1
```

### IT-14

```bash
Z=$(novo "Esg $S" 1); api -H 'Content-Type: application/json; charset=utf-8' --data-binary "$OK" $API/api/partner/events/$Z/purchases; I=$(J ticketId); post $Z "$OK"; sleep 6; st $I; post $Z "$OK"; N $Z
```

```text
202 {"ticketId":"12","code":"PN3RQVNA","status":"pending"}
409 {"error":"sold_out"}
confirmed
409 {"error":"sold_out"}
1
```

### IT-15

Executado 3 vezes com o mesmo comando; as execuções 2 e 3 rodaram depois de IT-22, no mesmo shell.

```bash
for r in 1 2; do E4=$(novo "Rajada $S-$r" 5); seq 30 | xargs -P 30 -I{} curl -s -m 30 -o /dev/null -w "%{http_code}\n" -X POST "$API/api/partner/events/$E4/purchases" -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d '{"buyerEmail":"carga{}@example.com","cardNumber":"4000000000000001"}' | sort | uniq -c; OCUP $E4; ev $E4; done
```

```text
# execução 1 (código de saída 0, 1.90 s)
      5 202
     25 409
5
{"availableSeats":0,"id":"15","name":"Rajada 1795966657-1","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
      5 202
     25 409
5
{"availableSeats":0,"id":"16","name":"Rajada 1795966657-2","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
# execução 2 (código de saída 0, 1.78 s)
      5 202
     25 409
5
{"availableSeats":0,"id":"22","name":"Rajada 1795966657-1","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
      5 202
     25 409
5
{"availableSeats":0,"id":"23","name":"Rajada 1795966657-2","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
# execução 3 (código de saída 0, 1.82 s)
      5 202
     25 409
5
{"availableSeats":0,"id":"25","name":"Rajada 1795966657-1","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
      5 202
     25 409
5
{"availableSeats":0,"id":"26","name":"Rajada 1795966657-2","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
```

### IT-16

Executado 3 vezes com o mesmo comando; as execuções 2 e 3 rodaram depois de IT-22, no mesmo shell, alternadas com as de IT-15. O tempo de cada uma mostra que a resposta só veio depois da transação de 5 s, e `trava não obtida` não apareceu.

```bash
L=$(novo "Fila $S" 1); segura $L; post $L "$OK"; wait; OCUP $L
```

```text
# execução 1 (código de saída 0, 6.11 s)
409 {"error":"sold_out"}
1
# execução 2 (código de saída 0, 6.10 s)
409 {"error":"sold_out"}
1
# execução 3 (código de saída 0, 5.51 s)
409 {"error":"sold_out"}
1
```

### IT-17

```bash
G=$(novo "Consulta $S" 5); post $G "$(corpo 0003)"; A=$(J ticketId); compra p $G 4000000000000003; V=$(ID $G); for i in $A $V; do api $API/api/partner/tickets/$i; tipos; SQL "select code from tickets where id=$i"; done; ev $G
```

```text
202 {"ticketId":"24","code":"QT8A9TKW","status":"pending"}
303
200 {"ticketId":"24","code":"QT8A9TKW","eventId":"18","status":"pending","checkedIn":false}
checkedIn:boolean code:string eventId:string status:string ticketId:string
QT8A9TKW
200 {"ticketId":"25","code":"JCSV7PBM","eventId":"18","status":"pending","checkedIn":false}
checkedIn:boolean code:string eventId:string status:string ticketId:string
JCSV7PBM
{"availableSeats":3,"id":"18","name":"Consulta 1795966657","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
```

### IT-18

```bash
for s in confirmed declined cancelled refunded pending; do for k in null 'now()'; do SQL "update tickets set status='$s', checked_in_at=$k, resolve_at=now()+interval '1 hour' where id=$A" >/dev/null; api $API/api/partner/tickets/$A; done; done
```

```text
200 {"ticketId":"24","code":"QT8A9TKW","eventId":"18","status":"confirmed","checkedIn":false}
200 {"ticketId":"24","code":"QT8A9TKW","eventId":"18","status":"confirmed","checkedIn":true}
200 {"ticketId":"24","code":"QT8A9TKW","eventId":"18","status":"declined","checkedIn":false}
200 {"ticketId":"24","code":"QT8A9TKW","eventId":"18","status":"declined","checkedIn":true}
200 {"ticketId":"24","code":"QT8A9TKW","eventId":"18","status":"cancelled","checkedIn":false}
200 {"ticketId":"24","code":"QT8A9TKW","eventId":"18","status":"cancelled","checkedIn":true}
200 {"ticketId":"24","code":"QT8A9TKW","eventId":"18","status":"refunded","checkedIn":false}
200 {"ticketId":"24","code":"QT8A9TKW","eventId":"18","status":"refunded","checkedIn":true}
200 {"ticketId":"24","code":"QT8A9TKW","eventId":"18","status":"pending","checkedIn":false}
200 {"ticketId":"24","code":"QT8A9TKW","eventId":"18","status":"pending","checkedIn":true}
```

### IT-19

```bash
for i in 999999999 0 abc 99999999999999999999 $(SQL "select code from tickets where id=$A"); do api $API/api/partner/tickets/$i; done
```

```text
404 {"error":"ticket_not_found"}
404 {"error":"ticket_not_found"}
404 {"error":"ticket_not_found"}
404 {"error":"ticket_not_found"}
404 {"error":"ticket_not_found"}
```

### IT-20

```bash
U=$(novo "Conta $S" 5); api -b $T/p -H 'Content-Type: application/json' -d '{"buyerEmail":"participante@catraca.local","cardNumber":"4000000000000001"}' $API/api/partner/events/$U/purchases; PC=$(J code); compra p $U 4000000000000001; WC=$(COD $U); curl -s -b $T/p $WEB/meus-ingressos > $T/m; grep -cF "$PC" $T/m; grep -cF "$WC" $T/m; SQL "select channel, user_id is null from tickets where code='$PC'"
```

```text
202 {"ticketId":"26","code":"QFLQVBZM","status":"pending"}
303
0
1
partner|t
```

### IT-21

```bash
H=$(novo "Canais $S" 1); post $H "$(corpo 0002)"; I=$(J ticketId); compra p $H 4000000000000001; curl -s -b $T/p $WEB/eventos/$H | grep -c 'Ingressos esgotados'; ev $H; sleep 6; st $I; ev $H; curl -s -b $T/p $WEB/eventos/$H | grep -c "action=\"/eventos/$H/comprar\""; compra p $H 4000000000000001; ev $H; post $H "$OK"; N $H
```

```text
202 {"ticketId":"28","code":"DZPQH79J","status":"pending"}
409
1
{"availableSeats":0,"id":"20","name":"Canais 1795966657","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
declined
{"availableSeats":1,"id":"20","name":"Canais 1795966657","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
1
303
{"availableSeats":0,"id":"20","name":"Canais 1795966657","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
409 {"error":"sold_out"}
2
```

### IT-22

Duração do item: 42.13 s.

```bash
J5=$(novo "Gateway $S" 6); ids=(); for c in 0001 0002 0003 0004 1234; do post $J5 "$(corpo $c)" >/dev/null; ids+=($(J ticketId)); done; compra p $J5 4000000000000001; ids+=($(ID $J5)); ver() { for i in "${ids[@]}"; do st $i; done | xargs; }; ver; sleep 6; ver; sleep 35; ver; ev $J5
```

```text
303
pending pending pending pending pending pending
confirmed declined pending pending declined confirmed
confirmed declined confirmed declined declined confirmed
{"availableSeats":3,"id":"21","name":"Gateway 1795966657","priceCents":10000,"startsAt":"2027-01-08T21:00:00-03:00"}
```

## Resultado

- Veredito geral: APROVADO
- Itens aprovados: 22; reprovados: 0
