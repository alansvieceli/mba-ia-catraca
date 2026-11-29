# Avaliação 01: F06 Cancelamento

- Data: 2026-11-29T14:17:38-03:00
- Commit avaliado: af92e0ff18e04ab33691503344117edcdd01ff1c
- Ferramenta: Claude Code
- Modelo: claude-sonnet-5-5
- Contexto: subagente novo, sem histórico do implementador; id da invocação: 4d270c6b-3f43-4e62-aead-2948b51985ad (id da sessão; o do subagente não é exposto)
- Ambiente: gates, subida e itens rodaram no WSL (Ubuntu 24.04), em um clone próprio (`<clone>`) com HEAD no commit avaliado e volume de banco criado nesta execução (banco novo, só com a seed). Modo padrão, sem `GATEWAY_DELAY_FACTOR` nem `PARTNER_API_KEY` no shell. Preparo e comandos dos itens foram extraídos por script do contrato desse commit (única transformação: remoção da barra invertida antes de `|`) e executados em ordem, no mesmo shell bash, via `source`, com a saída de cada item redirecionada para um arquivo. IT-05 foi executado 3 vezes seguidas. Nas saídas, só os espaços no fim das linhas foram removidos. Depois do `npm run down`, o volume e as imagens criados por esta avaliação foram removidos.

## Gates

`npm run gates`: saída 0; `# tests 132`, `# pass 132`, `# fail 0`, `# skipped 0`, `# todo 0`

Trecho da saída:

```text
artefatos ok: 6 features, 63 critérios, 11 arestas, 6 relatórios commitados
test-1  | # Subtest: F06 passos 12 a 14
test-1  | ok 124 - F06 passos 12 a 14
test-1  | # tests 132
test-1  | # pass 132
test-1  | # fail 0
test-1  | # skipped 0
test-1  | # todo 0
```

Subida (`npm run up`): saída 0, com app e banco saudáveis. No container da aplicação não havia `GATEWAY_DELAY_FACTOR`, e `PARTNER_API_KEY` era `catraca-parceiro-dev`; antes dos itens o banco tinha 3 usuários, 0 eventos e 0 ingressos. Ao final, `npm run down`: saída 0, e `curl -s -m 3 http://localhost:3000` voltou a falhar (código 7).

## Itens

| Item | Veredito | Evidência |
|---|---|---|
| IT-01 | APROVADO | `200 1 1 0` e `0` no rascunho; `200 1 0 1` e `1` no publicado |
| IT-02 | APROVADO | `409` com a mensagem (`1`), evento segue `draft`; `404` para `999999999` e para `abc` |
| IT-03 | APROVADO | `303` para a gestão do evento 2 (o id de P), `cancelled`, `200 0 0 0`, `1`, `0`, `1`, `1` |
| IT-04 | APROVADO | `409` nas quatro tentativas, mensagens presentes (`1`), linha inalterada (`0`), `cancelled` |
| IT-05 | APROVADO | nas 3 execuções: `1 303`, `9 409`, `cancelled`, `refunded` |
| IT-06 | APROVADO | `409`; nome, lotação e preço inalterados (`0`); `cancelled`; item levou 6924 ms |
| IT-07 | APROVADO | `303` (item inteiro em 4679 ms); `refunded`, `refunded`, `cancelled`, `cancelled`, `declined` com canal e check-in esperados; vizinho `confirmed`, `pending`, `published` |
| IT-08 | APROVADO | `303`; `refunded`, `refunded`, `cancelled`, `declined`; evento `cancelled` |
| IT-09 | APROVADO | `303`, ingresso da compra em andamento `cancelled`; compra durante o cancelamento `404 event_not_available`, `0` ingressos |
| IT-10 | APROVADO | `500`, `published`, `confirmed`, `pending`; sem o gatilho, `303`, `cancelled`, `refunded`, `cancelled` |
| IT-11 | APROVADO | `1` e `200` antes; `303`; `0` e `404`; compra `404`; `0`; `event_not_available 0`; `0` |
| IT-12 | APROVADO | `presente`, três `202` com `pending`, `2`, `200 Entrada liberada`, `303`, `ausente`, `404`, `3`, `refunded false`, `refunded true`, `cancelled false` |
| IT-13 | APROVADO | três `200 Evento cancelado`; `Confirmados=0;Pendentes=0;Check-ins=0;Vagas disponíveis=0;Receita=R$ 0,00;Estornados=2` |
| IT-14 | APROVADO | cancelamento 3 s após `INI`; `estornado` e `cancelado` antes e depois da espera, nova compra `404`, `2` ingressos; item levou 46022 ms |
| IT-15 | APROVADO | `UPDATE 4`, `303`; `cancelled`, `cancelled`, `refunded` antes e depois do prazo; controle `confirmed` |
| IT-16 | APROVADO | cancelamento 4 s após `INI`; `refunded false` e `cancelled false` mantidos após a espera; painel com `Estornados=1`; item levou 45869 ms |
| IT-17 | APROVADO | `1`, `0`, gates com saída `0`, `2` ocorrências de `F06 passos 12 a 14` |
| IT-18 | APROVADO | `404`, `0`; `403`, `0`; `303` para `/entrar`, `0`; `published`, `confirmed`, `pending` |

## Evidências

O preparo do contrato rodou antes de IT-01, sem saída e com código 0.

### IT-01

```bash
R=$(rascunho "Botao ras $S" 5); P=$(novo "Botao pub $S" 5); pag $R; grep -c 'Cancelar evento' $T/g; pag $P; grep -c 'Cancelar evento' $T/g
```

```text
200 1 1 0
0
200 1 0 1
1
```

### IT-02

```bash
cancela $R; grep -c 'Só evento publicado pode ser cancelado' $T/r; EV $R; cancela 999999999; cancela abc
```

```text
409
1
draft
404
404
```

### IT-03

```bash
cancela $P; EV $P; pag $P; grep -c 'Cancelado' $T/g; grep -cE 'name="preco"|Cancelar evento' $T/g; grep -c 'name="codigo"' $T/g; grep -c 'id="painel"' $T/g
```

```text
303 http://localhost:3000/organizador/eventos/2
cancelled
200 0 0 0
1
0
1
1
```

Conferência complementar do id de P, depois de todos os itens (`select id,name,status from events order by id`):

```text
2|Botao pub 1795972324|cancelled
```

### IT-04

```bash
A=$(LINHA $P); edita $P "Outro $S" 9 1,00; grep -c 'Evento cancelado não pode ser alterado' $T/r; edita $P '' 0 abc; publica $P; grep -c 'Evento cancelado não pode ser alterado' $T/r; cancela $P; grep -c 'Só evento publicado pode ser cancelado' $T/r; [ -n "$A" ] && [ "$(LINHA $P)" = "$A" ]; echo $?; EV $P
```

```text
409
1
409
409
1
409
1
0
cancelled
```

### IT-05

```bash
C=$(novo "Dez $S" 5); K=$(ING $C confirmed); seq 10 | xargs -P 10 -I{} curl -s -m 30 -b $T/a -X POST -o /dev/null -w '%{http_code}\n' $WEB/organizador/eventos/$C/cancelar | sort | uniq -c; EV $C; ST $K
```

Execução 1 (inicio=14:12:07 fim=14:12:09 duracao_ms=1652):

```text
      1 303
      9 409
cancelled
refunded
```

Execução 2 (inicio=14:12:09 fim=14:12:11 duracao_ms=1572):

```text
      1 303
      9 409
cancelled
refunded
```

Execução 3 (inicio=14:12:11 fim=14:12:12 duracao_ms=1574):

```text
      1 303
      9 409
cancelled
refunded
```

### IT-06

```bash
W=$(novo "Edita $S" 5); A=$(SQL "select name, capacity, price_cents from events where id=$W"); segura "update events set status='cancelled' where id=$W"; edita $W "Depois $S" 9 1,00; wait; [ -n "$A" ] && [ "$(SQL "select name, capacity, price_cents from events where id=$W")" = "$A" ]; echo $?; EV $W
```

```text
409
0
cancelled
```

Tempo do item: inicio=14:12:12 fim=14:12:19 duracao_ms=6924.

### IT-07

```bash
X=$(novo "Todos $S" 9); Y=$(novo "Vizinho $S" 9); ING $X confirmed web >/dev/null; ING $X confirmed partner 'now()' >/dev/null; ING $X pending web >/dev/null; ING $X pending >/dev/null; ING $X declined >/dev/null; ING $Y confirmed >/dev/null; ING $Y pending >/dev/null; cancela $X; SQL "select status, channel, checked_in_at is not null from tickets where event_id=$X order by id"; SQL "select status from tickets where event_id=$Y order by id"; EV $Y
```

```text
303 http://localhost:3000/organizador/eventos/7
refunded|web|f
refunded|partner|t
cancelled|web|f
cancelled|partner|f
declined|partner|f
confirmed
pending
published
```

Tempo do item: inicio=14:12:19 fim=14:12:24 duracao_ms=4679.

### IT-08

```bash
Z=$(novo "Corrida $S" 9); K1=$(ING $Z pending); K2=$(ING $Z confirmed); K3=$(ING $Z pending); K4=$(ING $Z pending); segura "update tickets set status = case code when '$K1' then 'confirmed' else 'declined' end where code in ('$K1','$K4') and status = 'pending'"; cancela $Z; wait; for k in $K1 $K2 $K3 $K4; do ST $k; done; EV $Z
```

```text
303 http://localhost:3000/organizador/eventos/9
refunded
refunded
cancelled
declined
cancelled
```

Tempo do item: inicio=14:12:24 fim=14:12:33 duracao_ms=9165.

### IT-09

```bash
V=$(novo "Compra um $S" 5); segura "select 1 from events where id=$V for update; insert into tickets(event_id,channel,status,code,price_cents,gateway_result,resolve_at) values ($V,'partner','pending','V'||upper(substr(md5(random()::text),1,7)),100,'confirmed',now()+interval '1 hour')"; cancela $V; wait; SQL "select status from tickets where event_id=$V"; V2=$(novo "Compra dois $S" 5); segura "update events set status='cancelled' where id=$V2"; post $V2 0001; wait; N $V2
```

```text
303 http://localhost:3000/organizador/eventos/10
cancelled
404 {"error":"event_not_available"}
0
```

Tempo do item: inicio=14:12:33 fim=14:12:45 duracao_ms=12297.

### IT-10

```bash
Q=$(novo "Falha $S" 5); K1=$(ING $Q confirmed); K2=$(ING $Q pending); SQL "create function falha_f06() returns trigger language plpgsql as 'begin raise exception ''falha provocada''; end'; create trigger falha_f06 before update on tickets for each row when (new.event_id = $Q) execute function falha_f06()" >/dev/null; cancela $Q; EV $Q; ST $K1; ST $K2; SQL "drop trigger falha_f06 on tickets; drop function falha_f06()" >/dev/null; cancela $Q; EV $Q; ST $K1; ST $K2
```

```text
500
published
confirmed
pending
303 http://localhost:3000/organizador/eventos/12
cancelled
refunded
cancelled
```

Conferência complementar no log da aplicação (`docker compose logs app`), que mostra a origem do `500`:

```text
app-1  | error: falha provocada
```

### IT-11

```bash
E=$(novo "Vitrine $S" 5); V() { curl -s $WEB/ | grep -c "href=\"/eventos/$E\""; curl -s -o /dev/null -w '%{http_code}\n' $WEB/eventos/$E; }; V; cancela $E; V; compra p $E 4000000000000001; N $E; docker compose exec -T -e E=$E app node --input-type=module -e "const { purchase, availableSeats } = await import('./src/tickets.js'); const r = await purchase({ eventId: process.env.E, cardNumber: '4000000000000001', channel: 'partner', buyerEmail: 'ana@example.com' }); console.log(r.error, await availableSeats(process.env.E)); process.exit(0)" </dev/null; N $E
```

```text
1
200
303 http://localhost:3000/organizador/eventos/13
0
404
404
0
event_not_available 0
0
```

### IT-12

```bash
L=$(novo "Parceiro $S" 5); ev $L; post $L 0001; I1=$(ID $L); C1=$(COD $L); post $L 0001; I2=$(ID $L); C2=$(COD $L); post $L 0003; I3=$(ID $L); C3=$(COD $L); confirma $L 2; chk $L $C2; cancela $L; ev $L; post $L 0001; N $L; for i in $I1 $I2 $I3; do consulta $i; done
```

```text
presente
202 {"ticketId":"18","code":"YYSJYALK","status":"pending"}
202 {"ticketId":"19","code":"EMFKN9RB","status":"pending"}
202 {"ticketId":"20","code":"VCJY39EW","status":"pending"}
2
200 Entrada liberada
303 http://localhost:3000/organizador/eventos/14
ausente
404 {"error":"event_not_available"}
3
refunded false
refunded true
cancelled false
```

### IT-13

```bash
for k in $C1 $C2 $C3; do chk $L $k; done; painel $L
```

```text
200 Evento cancelado
200 Evento cancelado
200 Evento cancelado
Confirmados=0;Pendentes=0;Check-ins=0;Vagas disponíveis=0;Receita=R$ 0,00;Estornados=2
```

### IT-14

```bash
M=$(novo "Meus $S" 5); compra p $M 4000000000000001; A1=$(COD $M); INI=$(date +%s); compra p $M 4000000000000003; A3=$(COD $M); confirma $M 1; rotulo $A1; rotulo $A3; cancela $M; echo $(( $(date +%s) - INI )); rotulo $A1; rotulo $A3; compra p $M 4000000000000001; passa45 $INI; rotulo $A1; rotulo $A3; N $M
```

```text
303
303
1
confirmado
pendente
303 http://localhost:3000/organizador/eventos/15
3
estornado
cancelado
404
estornado
cancelado
2
```

Tempo decorrido, com espera real: inicio=14:12:56 fim=14:13:42 duracao_ms=46022; 46 s entre `INI` e o fim do item (contagem em segundos inteiros).

Conferência complementar no banco, depois de todos os itens (colunas: evento, ingresso, status, resposta do gateway, atraso sorteado em segundos, prazo vencido):

```bash
docker compose exec -T db psql -U postgres -tAc "select event_id, id, status, gateway_result, round(extract(epoch from resolve_at - created_at)::numeric,1) as atraso_s, resolve_at < now() as vencido from tickets where event_id in (15,18) order by event_id, id" </dev/null
```

```text
15|21|refunded|confirmed|2.7|t
15|22|cancelled|confirmed|33.5|t
```

### IT-15

```bash
G=$(novo "Tarde $S" 5); H=$(novo "Controle $S" 5); G1=$(ING $G pending); G2=$(ING $G pending); G3=$(ING $G confirmed); H1=$(ING $H pending); SQL "update tickets set resolve_at = now() + interval '4 seconds', gateway_result = case code when '$G2' then 'declined' else 'confirmed' end where code in ('$G1','$G2','$G3','$H1')"; cancela $G; for k in $G1 $G2 $G3; do ST $k; done; sleep 6; for k in $G1 $G2 $G3 $H1; do ST $k; done
```

```text
UPDATE 4
303 http://localhost:3000/organizador/eventos/16
cancelled
cancelled
refunded
cancelled
cancelled
refunded
confirmed
```

### IT-16

```bash
E3=$(novo "E3 $S" 5 50,00); INI=$(date +%s); post $E3 0003; T5=$(ID $E3); post $E3 0001; T6=$(ID $E3); C6=$(COD $E3); confirma $E3 1; cancela $E3; echo $(( $(date +%s) - INI )); consulta $T6; consulta $T5; curl -s $WEB/ | grep -c "href=\"/eventos/$E3\""; ev $E3; post $E3 0001; pag $E3; passa45 $INI; consulta $T5; consulta $T6; chk $E3 $C6; painel $E3
```

```text
202 {"ticketId":"27","code":"4585VEKL","status":"pending"}
202 {"ticketId":"28","code":"NUGXS6M7","status":"pending"}
1
303 http://localhost:3000/organizador/eventos/18
4
refunded false
cancelled false
0
ausente
404 {"error":"event_not_available"}
200 0 0 0
cancelled false
refunded false
200 Evento cancelado
Confirmados=0;Pendentes=0;Check-ins=0;Vagas disponíveis=0;Receita=R$ 0,00;Estornados=1
```

Tempo decorrido, com espera real: inicio=14:13:52 fim=14:14:38 duracao_ms=45869; 45 s entre `INI` e o fim do item (contagem em segundos inteiros).

Conferência complementar no banco, depois de todos os itens (colunas: evento, ingresso, status, resposta do gateway, atraso sorteado em segundos, prazo vencido):

```bash
docker compose exec -T db psql -U postgres -tAc "select event_id, id, status, gateway_result, round(extract(epoch from resolve_at - created_at)::numeric,1) as atraso_s, resolve_at < now() as vencido from tickets where event_id in (15,18) order by event_id, id" </dev/null
```

```text
18|27|cancelled|confirmed|34.6|t
18|28|refunded|confirmed|3.1|t
```

`passa45` mira 46 s no relógio de parede, e a contagem acima deu 45 s. Medição complementar no mesmo WSL, logo depois, mostrou o relógio de parede atrasando em relação ao monotônico (que rege o `sleep`):

```bash
node -e 'const w = Date.now(), m = process.hrtime.bigint(), u = () => Number(require("fs").readFileSync("/proc/uptime", "utf8").split(" ")[0]); const u0 = u(); setTimeout(() => console.log("relogio_ms", Date.now() - w, "monotonico_ms", Number((process.hrtime.bigint() - m) / 1000000n), "uptime_s", (u() - u0).toFixed(2)), 45000)'
```

```text
relogio_ms 44259 monotonico_ms 45018 uptime_s 45.02
```

O item rodou como está escrito, e a espera passou do atraso sorteado do ingresso pendente (34,6 s, acima).

### IT-17

```bash
grep -c GATEWAY_DELAY_FACTOR compose.test.yaml; grep -c GATEWAY compose.yaml; npm run gates > $T/gates.log 2>&1; echo $?; grep -c 'F06 passos 12 a 14' $T/gates.log
```

```text
1
0
0
2
```

Trecho de `$T/gates.log`, o log gravado pelo item:

```text
artefatos ok: 6 features, 63 critérios, 11 arestas, 6 relatórios commitados
test-1  | # Subtest: F06 passos 12 a 14
test-1  | ok 124 - F06 passos 12 a 14
test-1  | # tests 132
test-1  | # pass 132
test-1  | # fail 0
test-1  | # skipped 0
test-1  | # todo 0
```

### IT-18

```bash
O=$(novo "Alheio $S" 5); K1=$(ING $O confirmed); K2=$(ING $O pending); for u in b p anon; do cancela $O $u; grep -c "Alheio $S" $T/r; done; EV $O; ST $K1; ST $K2
```

```text
404
0
403
0
303 http://localhost:3000/entrar
0
published
confirmed
pending
```

## Resultado

- Veredito geral: APROVADO
- Itens aprovados: 18; reprovados: 0
