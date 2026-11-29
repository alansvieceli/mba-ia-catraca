# Avaliação 01: F03 Compra e gateway

- Data: 2026-11-29T11:56:35-03:00
- Commit avaliado: b1c33cb69ac1e2d96170a938bbd54795fbbd000d
- Ferramenta: Claude Code
- Modelo: claude-sonnet-5-5
- Contexto: subagente novo, sem histórico do implementador; id da invocação: 4d270c6b-3f43-4e62-aead-2948b51985ad (id da sessão; id do subagente não exposto)

## Ambiente

- Gates, subida e itens executados em um clone próprio em `<tmp>/catraca-aval-f03-xifyqpau`, no commit avaliado e com `git status --porcelain` vazio.
- Banco: volume novo (`catraca-aval-f03-xifyqpau_pgdata`), criado pelo `npm run up` desta avaliação; antes do roteiro havia 0 eventos, 0 ingressos e as 3 contas da seed.
- WSL (Ubuntu 24.04), modo padrão. Porta 3000 livre antes da subida (`curl` saiu com 7); `npm run up` saiu com 0 e `/health` respondeu `200`.
- Preparo e comandos extraídos do contrato por script (retirando só a barra de `\|`) e carregados em ordem no mesmo shell bash, com `S=1795963950 D=2027-01-08T21:00`. IT-13 e IT-14 rodaram 3 vezes seguidas na sua posição. IT-09 e IT-23 não precisaram de repetição.
- Ao final, `npm run down` saiu com 0 e a porta 3000 ficou livre.

## Gates

`npm run gates`: saída 0; `# tests 83`, `# pass 83`, `# fail 0`, `# skipped 0`, `# todo 0`

Checagem de artefatos no host: `artefatos ok: 6 features, 63 critérios, 11 arestas, 3 relatórios commitados`.

## Itens

| Item | Veredito | Evidência |
|---|---|---|
| IT-01 | APROVADO | participante `200 1 0` e `1`; visitante e organizador `200 0 0` e `0`; aviso do organizador `1`; "Entrar para comprar" `1` |
| IT-02 | APROVADO | `303 http://localhost:3000/entrar`; `403`; `0` ingressos |
| IT-03 | APROVADO | três respostas `303` (duas para `/meus-ingressos` impressas com destino) e contagem `1`, `2`, `3` |
| IT-04 | APROVADO | `303` em `0.005516` s; `pending`; `1`; `200 0 1`; `0` linhas com o cartão; link `1` |
| IT-05 | APROVADO | cinco vezes `422` com `1`; depois `422`, `422`; `0` ingressos |
| IT-06 | APROVADO | `303 http://localhost:3000/meus-ingressos`; `1` |
| IT-07 | APROVADO | `0001 confirmado 3.1`; `0002 recusado 3.1`; `0003 confirmado 34.7`; `0004 recusado 35.7`; `1234 recusado 3.8`; `resolvidos 5` |
| IT-08 | APROVADO | rápidos 2500 a 3300 ms e lentos 32000 a 36000 ms, um resultado por final, conforme o esperado; `fim 1` sem valor antes; `0` |
| IT-09 | APROVADO | `UPDATE 1` e `cancelled`; `UPDATE 1` e `refunded` |
| IT-10 | APROVADO | cinco `INSERT 0 1`; `8`; `UPDATE 1`; `0` |
| IT-11 | APROVADO | `303`; `200 0 1`; `declined`; `200 1 0`; `303`; `1` |
| IT-12 | APROVADO | `303`; `200 0 1` duas vezes; `409` e `1`; `confirmed`; `200 0 1`; `409`; `1` ingresso |
| IT-13 | APROVADO | 3 execuções, cada uma com cinco vezes `5 25` e `5` |
| IT-14 | APROVADO | 3 execuções, cada uma com duas vezes `5 303`, `25 409` e `5` |
| IT-15 | APROVADO | `409`; `1` |
| IT-16 | APROVADO | `303` duas vezes; `confirmed` e `pending`; `422` e `1`; `Lot 1795963950\|3\|10000`; `303` e `2`; `303` e `5` |
| IT-17 | APROVADO | `303` duas vezes; `1`; `303`; `1` |
| IT-18 | APROVADO | `INSERT 0 1`; `422`; `2`; `2` |
| IT-19 | APROVADO | `t\|0\|0`; `duplicate key value violates unique constraint "tickets_code_key"` |
| IT-20 | APROVADO | `303` três vezes; códigos `UTB79JGX LMRN8KWV`; primeiro `LMRN8KWV`; `1`, `1`, `0`, `1`, `0`; `303` e `0`; `403` e `0` |
| IT-21 | APROVADO | os cinco pares status e rótulo esperados; `violates check constraint "tickets_status_check"` |
| IT-22 | APROVADO | `303` nas três requisições; `10000\|confirmed` e `15000\|confirmed` |
| IT-23 | APROVADO | `303` duas vezes; `pending`, `pending`; após voltar `confirmed`, `pending`; `13` s; `confirmed` |
| IT-24 | APROVADO | `1`; `303`; `1`; nas duas sessões `303 /entrar` duas vezes e `0`; `1` ingresso |
| IT-25 | APROVADO | `404 0 0`; `404`; `0`; `1`; `303`; `200 1 0`; `1`; `303`; `9050\|web\|t`; `UPDATE 1`; `404`; `1` |
| IT-26 | APROVADO | `invalid_request` 2x; `event_not_available` 4x; `0`; `pending,partner,` e `sold_out`; `UPDATE 1`; `event_not_available`; `1` |

## Evidências

### IT-01

```bash
E=$(novo "Show $S" 5); for u in p anon a; do pagina $u $E; grep -c 'name="cartao"' $T/e; done; grep -c 'Só participantes compram ingressos' $T/e; pagina anon $E >/dev/null; grep -c 'Entrar para comprar' $T/e
```

```text
200 1 0
1
200 0 0
0
200 0 0
0
1
1
```

### IT-02

```bash
compra anon $E 4000000000000001; compra a $E 4000000000000001; N $E
```

```text
303 http://localhost:3000/entrar
403
0
```

### IT-03

```bash
compra p $E 4000000000000001; N $E; curl -s -b $T/p -o /dev/null -w '%{http_code}\n' -d 'cartao=4000000000000001&quantidade=3' $WEB/eventos/$E/comprar; N $E; compra p $E 4000000000000001; N $E
```

```text
303 http://localhost:3000/meus-ingressos
1
303
2
303 http://localhost:3000/meus-ingressos
3
```

### IT-04

```bash
E1=$(novo "Pend $S" 1); curl -s -b $T/p -o /dev/null -w '%{http_code} %{time_total}\n' -d cartao=4000000000000003 $WEB/eventos/$E1/comprar; C=$(COD $E1); ST $C; meus p | grep -F "$C" | grep -cw pendente; pagina q $E1; SQL "select count(*) from tickets t where t::text like '%400000000000%'"; curl -s -b $T/p $WEB/ | grep -c 'href="/meus-ingressos"'
```

```text
303 0.005516
pending
1
200 0 1
0
1
```

### IT-05

```bash
E2=$(novo "Cartao $S" 5); for v in 400000000000000 40000000000000011 400000000000000a 4000-0000-0000-0001 ''; do compra p $E2 "$v"; grep -c 'Informe um cartão com 16 dígitos' $T/r; done; for b in x=1 'cartao=4000000000000001&cartao=4000000000000001'; do curl -s -b $T/p -o /dev/null -w '%{http_code}\n' -d "$b" $WEB/eventos/$E2/comprar; done; N $E2
```

```text
422
1
422
1
422
1
422
1
422
1
422
422
0
```

### IT-06

```bash
compra p $E2 ' 4000 0000 0000 0001 '; N $E2
```

```text
303 http://localhost:3000/meus-ingressos
1
```

### IT-07

```bash
prazos
```

```text
0001 confirmado 3.1
0002 recusado 3.1
1234 recusado 3.8
0003 confirmado 34.7
0004 recusado 35.7
resolvidos 5
```

### IT-08

```bash
docker compose exec -T app node --input-type=module -e "const { gatewayDecision } = await import('./src/gateway.js'); for (const f of ['0001','0002','0003','0004','1234']) { const r = Array.from({ length: 20000 }, () => gatewayDecision('400000000000' + f)); const d = r.map(x => x.delayMs); console.log(f, [...new Set(r.map(x => x.result))].join(), Math.min(...d), Math.max(...d)) } process.exit(0)" </dev/null; docker compose exec -T app printenv GATEWAY_DELAY_FACTOR </dev/null; echo "fim $?"; grep -c GATEWAY compose.yaml
```

```text
0001 confirmed 2500 3300
0002 declined 2500 3300
0003 confirmed 32000 36000
0004 declined 32000 36000
1234 declined 2500 3300
fim 1
0
```

### IT-09

```bash
E3=$(novo "Tarde $S" 5); for s in cancelled refunded; do compra p $E3 4000000000000001 >/dev/null; SQL "update tickets set status='$s' where event_id=$E3 and status='pending'"; sleep 6; ST $(COD $E3); done
```

```text
UPDATE 1
cancelled
UPDATE 1
refunded
```

### IT-10

```bash
E4=$(novo "Vagas $S" 10); for s in pending confirmed declined cancelled refunded; do SQL "$(INS $E4 $s)"; done; SVC $E4 'console.log(await availableSeats(E))'; SQL "update events set status='cancelled' where id=$E4"; SVC $E4 'console.log(await availableSeats(E))'
```

```text
INSERT 0 1
INSERT 0 1
INSERT 0 1
INSERT 0 1
INSERT 0 1
8
UPDATE 1
0
```

### IT-11

```bash
E5=$(novo "Libera $S" 1); compra p $E5 4000000000000002; pagina q $E5; sleep 6; ST $(COD $E5); pagina q $E5; compra q $E5 4000000000000001; OCUP $E5
```

```text
303 http://localhost:3000/meus-ingressos
200 0 1
declined
200 1 0
303 http://localhost:3000/meus-ingressos
1
```

### IT-12

```bash
E6=$(novo "Cheio $S" 1); compra p $E6 4000000000000001; pagina q $E6; pagina anon $E6; compra q $E6 4000000000000001; grep -c 'Ingressos esgotados' $T/r; sleep 6; ST $(COD $E6); pagina q $E6; compra q $E6 4000000000000001; N $E6
```

```text
303 http://localhost:3000/meus-ingressos
200 0 1
200 0 1
409
1
confirmed
200 0 1
409
1
```

### IT-13

```bash
for i in 1 2 3 4 5; do R=$(novo "Rajada $S-$i" 5); SVC $R 'const r = await Promise.all(Array.from({ length: 30 }, () => purchase({ eventId: E, cardNumber: "4000000000000001", channel: "partner", buyerEmail: "carga@example.com" }))); console.log(r.filter(x => x.ticket).length, r.filter(x => x.error === "sold_out").length)'; OCUP $R; done
```

```text
--- execução 1
5 25
5
5 25
5
5 25
5
5 25
5
5 25
5
--- execução 2
5 25
5
5 25
5
5 25
5
5 25
5
5 25
5
--- execução 3
5 25
5
5 25
5
5 25
5
5 25
5
5 25
5
```

### IT-14

```bash
for i in 1 2; do R=$(novo "Pico $S-$i" 5); seq 30 | xargs -P 30 -I{} curl -s -b $T/p -o /dev/null -w '%{http_code}\n' -d cartao=4000000000000001 $WEB/eventos/$R/comprar | sort | uniq -c; OCUP $R; done
```

```text
--- execução 1
      5 303
     25 409
5
      5 303
     25 409
5
--- execução 2
      5 303
     25 409
5
      5 303
     25 409
5
--- execução 3
      5 303
     25 409
5
      5 303
     25 409
5
```

### IT-15

```bash
E7=$(novo "Fila $S" 1); segura $E7; compra p $E7 4000000000000001; wait; OCUP $E7
```

```text
409
1
```

### IT-16

```bash
E8=$(novo "Lot $S" 3); compra p $E8 4000000000000001; sleep 6; compra p $E8 4000000000000003; SQL "select status from tickets where event_id=$E8 order by id"; edita $E8 "Outro $S" 1 200,00; grep -c 'A lotação não pode ser menor que as vagas ocupadas' $T/r; SQL "select name, capacity, price_cents from events where id=$E8"; for l in 2 5; do edita $E8 "Lot $S" $l 100,00; SQL "select capacity from events where id=$E8"; done
```

```text
303 http://localhost:3000/meus-ingressos
303 http://localhost:3000/meus-ingressos
confirmed
pending
422
1
Lot 1795963950|3|10000
303
2
303
5
```

### IT-17

```bash
E9=$(novo "Rec $S" 2); compra p $E9 4000000000000001; compra p $E9 4000000000000002; sleep 6; OCUP $E9; edita $E9 "Rec $S" 1 100,00; SQL "select capacity from events where id=$E9"
```

```text
303 http://localhost:3000/meus-ingressos
303 http://localhost:3000/meus-ingressos
1
303
1
```

### IT-18

```bash
F=$(novo "Corrida $S" 2); SQL "$(INS $F)"; segura $F; edita $F "Corrida $S" 1 100,00; wait; SQL "select capacity from events where id=$F"; OCUP $F
```

```text
INSERT 0 1
422
2
2
```

### IT-19

```bash
SQL "select count(*) >= 25, count(*) - count(distinct code), count(*) filter (where code !~ '^[A-Z0-9]{8}$') from tickets"; SQL "insert into tickets(event_id,user_id,channel,code,price_cents,gateway_result,resolve_at) select event_id,user_id,channel,code,price_cents,gateway_result,resolve_at from tickets order by id desc limit 1"
```

```text
t|0|0
ERROR:  duplicate key value violates unique constraint "tickets_code_key"
DETAIL:  Key (code)=(6DC189AE) already exists.
```

### IT-20

```bash
M=$(novo "Meus $S" 5); compra p $M 4000000000000001; A=$(COD $M); compra p $M 4000000000000002; B=$(COD $M); compra q $M 4000000000000001; Q=$(COD $M); sleep 6; meus p >$T/mp; meus q >$T/mq; echo $A $B; grep -oE "$A|$B" $T/mp | head -1; grep -F "$A" $T/mp | grep -F "Meus $S" | grep -cw confirmado; grep -F "$B" $T/mp | grep -F "Meus $S" | grep -cw recusado; grep -cF "$Q" $T/mp; grep -F "$Q" $T/mq | grep -F "Meus $S" | grep -cw confirmado; grep -cE "$A|$B" $T/mq; for u in anon a; do curl -s -b $T/$u -o $T/r -w '%{http_code}\n' $WEB/meus-ingressos; grep -cE "$A|$B|$Q" $T/r; done
```

```text
303 http://localhost:3000/meus-ingressos
303 http://localhost:3000/meus-ingressos
303 http://localhost:3000/meus-ingressos
UTB79JGX LMRN8KWV
LMRN8KWV
1
1
0
1
0
303
0
403
0
```

### IT-21

```bash
L=$(novo "Rot $S" 5); for s in pending confirmed declined cancelled refunded; do compra p $L 4000000000000003 >/dev/null; C=$(COD $L); SQL "update tickets set status='$s', resolve_at=now()+interval '1 hour' where code='$C'" >/dev/null; echo "$s $(meus p | grep -F "$C" | grep -owE 'pendente|confirmado|recusado|cancelado|estornado' | sort -u | xargs)"; done; SQL "$(INS $L paid)"
```

```text
pending pendente
confirmed confirmado
declined recusado
cancelled cancelado
refunded estornado
ERROR:  new row for relation "tickets" violates check constraint "tickets_status_check"
DETAIL:  Failing row contains (142, 35, null, null, partner, paid, D116E1F9, 100, confirmed, 2026-11-29 15:54:52.553845+00, null, 2026-11-29 14:54:52.553845+00).
```

### IT-22

```bash
P=$(novo "Preco $S" 3 100,00); compra p $P 4000000000000001; edita $P "Preco $S" 3 150,00; compra p $P 4000000000000001; sleep 6; SQL "select price_cents, status from tickets where event_id=$P order by id"
```

```text
303 http://localhost:3000/meus-ingressos
303
303 http://localhost:3000/meus-ingressos
10000|confirmed
15000|confirmed
```

### IT-23

```bash
Z=$(novo "Volta $S" 2); INI=$(date +%s); compra p $Z 4000000000000003; C3=$(COD $Z); compra p $Z 4000000000000001; docker compose kill app; C1=$(COD $Z); sleep 6; ST $C1; ST $C3; docker compose start app; for _ in $(seq 60); do curl -m 2 -fs -o /dev/null $WEB/health && break; sleep 0.5; done; sleep 2; ST $C1; ST $C3; echo $(( $(date +%s) - INI )); sleep $(( 43 - ($(date +%s) - INI) )); ST $C3
```

```text
303 http://localhost:3000/meus-ingressos
303 http://localhost:3000/meus-ingressos
 Container catraca-aval-f03-xifyqpau-app-1 Killing
 Container catraca-aval-f03-xifyqpau-app-1 Killed
pending
pending
 Container catraca-aval-f03-xifyqpau-db-1 Waiting
 Container catraca-aval-f03-xifyqpau-db-1 Healthy
 Container catraca-aval-f03-xifyqpau-app-1 Starting
 Container catraca-aval-f03-xifyqpau-app-1 Started
confirmed
pending
13
confirmed
```

### IT-24

```bash
X=$(novo "Conta $S" 5); curl -s -o /dev/null -d "nome=Nova&email=n$S@example.com&senha=segredo123" $WEB/cadastro; curl -s -c $T/n -o /dev/null -d "email=n$S@example.com&senha=segredo123" $WEB/entrar; meus n | grep -c 'Você ainda não tem ingressos'; compra n $X 4000000000000001; C=$(COD $X); meus n | grep -F "$C" | grep -cF "Conta $S"; cp $T/n $T/velha; curl -s -b $T/n -c $T/n -X POST -o /dev/null $WEB/sair; for u in n velha; do compra $u $X 4000000000000001; curl -s -b $T/$u -o $T/r -w '%{http_code} %{redirect_url}\n' $WEB/meus-ingressos; grep -cF "$C" $T/r; done; N $X
```

```text
1
303 http://localhost:3000/meus-ingressos
1
303 http://localhost:3000/entrar
303 http://localhost:3000/entrar
0
303 http://localhost:3000/entrar
303 http://localhost:3000/entrar
0
1
```

### IT-25

```bash
Y=$(rascunho "Ciclo $S" 5 80,00); pagina p $Y; compra p $Y 4000000000000001; N $Y; publica $Y; curl -s $WEB/ | grep -cF "Ciclo $S"; edita $Y "Ciclo $S" 5 90,50; pagina p $Y; grep -cF 'R$ 90,50' $T/e; compra p $Y 4000000000000001; SQL "select price_cents, channel, user_id is not null from tickets where event_id=$Y"; SQL "update events set status='cancelled' where id=$Y"; compra p $Y 4000000000000001; N $Y
```

```text
404 0 0
404
0
1
303
200 1 0
1
303 http://localhost:3000/meus-ingressos
9050|web|t
UPDATE 1
404
1
```

### IT-26

```bash
V=$(rascunho "Svc $S" 1); SVC $V 'const t = async (eventId, cardNumber = "4000000000000001") => { const r = await purchase({ eventId, cardNumber, channel: "partner", buyerEmail: "participante@catraca.local" }); console.log(r.error ?? [r.ticket.status, r.ticket.channel, r.ticket.user_id].join()) }; await t("999999999", "123"); await t(E, "4000 0000 0000 0001"); for (const id of [E, "999999999", "abc", "99999999999999999999"]) await t(id)'; N $V; publica $V; SVC $V 'for (const n of [1, 2]) { const r = await purchase({ eventId: E, cardNumber: "4000000000000001", channel: "partner", buyerEmail: "participante@catraca.local" }); console.log(r.error ?? [r.ticket.status, r.ticket.channel, r.ticket.user_id].join()) }'; SQL "update events set status='cancelled' where id=$V"; SVC $V 'console.log((await purchase({ eventId: E, cardNumber: "4000000000000001", channel: "partner" })).error)'; N $V
```

```text
invalid_request
invalid_request
event_not_available
event_not_available
event_not_available
event_not_available
0
pending,partner,
sold_out
UPDATE 1
event_not_available
1
```

## Resultado

- Veredito geral: APROVADO
- Itens aprovados: 26; reprovados: 0
