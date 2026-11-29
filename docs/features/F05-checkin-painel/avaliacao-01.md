# Avaliação 01: F05 Check-in e painel

- Data: 2026-11-29T12:50:57-03:00
- Commit avaliado: e9e60f2620b237ee5bdb46fcb17bd75ee7683a11
- Ferramenta: Claude Code
- Modelo: claude-sonnet-5-5
- Contexto: subagente novo, sem histórico do implementador; id da invocação: 4d270c6b-3f43-4e62-aead-2948b51985ad (id da sessão, `CLAUDE_CODE_SESSION_ID`; id do subagente não exposto)

## Execução

- Conferências iniciais na worktree da feature: `git status --porcelain` vazio, `HEAD` igual ao commit avaliado, relatório inexistente e porta 3000 livre (`curl` com saída 7).
- Gates, subida e itens rodaram no WSL, em um clone próprio (`<clone>`) com checkout do commit avaliado, em pasta temporária exclusiva (`<tmp>`). O projeto Compose tem o nome do clone, sem volume anterior: banco novo.
- `npm run up`: saída 0, `app` e `db` saudáveis; `/health` respondeu `ok 200`; `GATEWAY_DELAY_FACTOR` ausente no ambiente do app; antes do preparo, 3 usuários, 0 eventos e 0 ingressos.
- O preparo (bloco `bash` do contrato) e os itens foram extraídos do contrato por script, trocando apenas `\|` por `|` nas células, e executados em ordem, no mesmo shell bash. O preparo imprimiu `25`.
- `npm run down`: saída 0; depois dele a porta 3000 voltou a não responder (`curl` com saída 7).

## Gates

`npm run gates`: saída 0; `# tests 103`, `# pass 103`, `# fail 0`, `# skipped 0`, `# todo 0`

```text
artefatos ok: 6 features, 63 critérios, 11 arestas, 4 relatórios commitados
```

## Itens

| Item | Veredito | Evidência |
|---|---|---|
| IT-01 | APROVADO | `UPDATE 1`; três linhas `200 1 1 1 0` (rascunho, publicado, cancelado) |
| IT-02 | APROVADO | `200 Entrada liberada` com código em minúsculas e dois espaços em cada ponta; `confirmed\|t` |
| IT-03 | APROVADO | nove linhas `200 Ingresso inválido para este evento`; `UPDATE 1`; mais duas iguais; `0`, `0`, `0` |
| IT-04 | APROVADO | `UPDATE 1`; seis linhas `200 Evento cancelado`; `1` |
| IT-05 | APROVADO | oito linhas `200 Ingresso não confirmado`; `4` |
| IT-06 | APROVADO | `200 Ingresso já utilizado` duas vezes; `0` (instante preservado); `confirmed\|t` |
| IT-07 | APROVADO | nos dois canais: `confirmed\|f`, `200 Entrada liberada`, `confirmed\|t`, `200 Ingresso já utilizado`, `0` |
| IT-08 | APROVADO | 4 execuções, todas com `1 Entrada liberada`, `19 Ingresso já utilizado` e `confirmed\|t` |
| IT-09 | APROVADO | 4 execuções, todas com `200 Ingresso já utilizado`, `200 Evento cancelado` e `confirmed\|f` |
| IT-10 | APROVADO | Confirmados `5` |
| IT-11 | APROVADO | Pendentes `3` |
| IT-12 | APROVADO | Check-ins `2` |
| IT-13 | APROVADO | `32`; `5`; `UPDATE 1`; `0`; `4`; `UPDATE 1`; `0` |
| IT-14 | APROVADO | `R$ 1.500,50`; evento sem venda com todos os números zerados e 3 vagas |
| IT-15 | APROVADO | Estornados `4` |
| IT-16 | APROVADO | Check-ins passa de `2` para `3` na resposta e na recarga, demais números iguais; `confirmed\|t` |
| IT-17 | APROVADO | `UPDATE 1`; tudo zerado e `Estornados=1` |
| IT-18 | APROVADO | `303`, `422`, `303`; quatro ingressos como esperado; `Confirmados=3` e `Receita=R$ 350,00` |
| IT-19 | APROVADO | liberada, já utilizado, não confirmado, inválido duas vezes; `confirmed\|f`; Check-ins `1` e depois `2` |
| IT-20 | APROVADO | lista com `1` link; outro organizador recebe `404` na página e no envio, `0` dados; `confirmed\|f` |
| IT-21 | APROVADO | participante `403` e visitante `303` para `/entrar`, `0` dados; `confirmed\|f`; dono libera em seguida |

## Evidências

### IT-01

```bash
R=$(rascunho "Campo $S" 5); P=$(novo "Campo pub $S" 5); X=$(novo "Campo canc $S" 5); CANCELA $X; for e in $R $P $X; do curl -s -b $T/a -o $T/r -w '%{http_code} ' $WEB/organizador/eventos/$e; echo "$(grep -c "action=\"/organizador/eventos/$e/checkin\"" $T/r) $(grep -c 'name="codigo"' $T/r) $(grep -c 'id="painel"' $T/r) $(grep -c 'id="checkin-resultado"' $T/r)"; done
```

```text
UPDATE 1
200 1 1 1 0
200 1 1 1 0
200 1 1 1 0
```

### IT-02

```bash
N1=$(novo "Norma $S" 5); K=$(ING $N1 confirmed); chk $N1 "  $(echo $K | tr A-Z a-z)  "; MARC $K
```

```text
200 Entrada liberada
confirmed|t
```

### IT-03

```bash
A1=$(novo "Inv um $S" 5); A2=$(novo "Inv dois $S" 5); B1=$(O=b novo "Inv de B $S" 5); Y=$(ING $A1 confirmed); X1=$(ING $A2 confirmed); X2=$(ING $A2 pending); X3=$(ING $B1 confirmed web); for c in ZZZZZZZZ $X1 $X2 $X3 ''; do chk $A1 "$c"; done; envia $A1 a -d x=1; envia $A1 a -d "codigo=$Y&codigo=$Y"; envia $A1 a -X POST; envia $A1 a -d 'codigo=%00'; CANCELA $A1; chk $A1 $X1; chk $A1 ZZZZZZZZ; MARCADOS $A1; MARCADOS $A2; MARCADOS $B1
```

```text
200 Ingresso inválido para este evento
200 Ingresso inválido para este evento
200 Ingresso inválido para este evento
200 Ingresso inválido para este evento
200 Ingresso inválido para este evento
200 Ingresso inválido para este evento
200 Ingresso inválido para este evento
200 Ingresso inválido para este evento
200 Ingresso inválido para este evento
UPDATE 1
200 Ingresso inválido para este evento
200 Ingresso inválido para este evento
0
0
0
```

### IT-04

```bash
C=$(novo "Canc $S" 9); ks=(); for s in pending declined cancelled refunded confirmed; do ks+=($(ING $C $s)); done; ks+=($(ING $C confirmed partner 100 'now()')); CANCELA $C; for k in "${ks[@]}"; do chk $C $k; done; MARCADOS $C
```

```text
UPDATE 1
200 Evento cancelado
200 Evento cancelado
200 Evento cancelado
200 Evento cancelado
200 Evento cancelado
200 Evento cancelado
1
```

### IT-05

```bash
U=$(novo "Status $S" 20); for s in pending declined cancelled refunded; do for m in null 'now()'; do chk $U $(ING $U $s partner 100 $m); done; done; MARCADOS $U
```

```text
200 Ingresso não confirmado
200 Ingresso não confirmado
200 Ingresso não confirmado
200 Ingresso não confirmado
200 Ingresso não confirmado
200 Ingresso não confirmado
200 Ingresso não confirmado
200 Ingresso não confirmado
4
```

### IT-06

```bash
J=$(novo "Usado $S" 5); K=$(ING $J confirmed partner 100 "now()-interval '1 day'"); H=$(HORA $K); chk $J $K; chk $J $K; [ -n "$H" ] && [ "$(HORA $K)" = "$H" ]; echo $?; MARC $K
```

```text
200 Ingresso já utilizado
200 Ingresso já utilizado
0
confirmed|t
```

### IT-07

```bash
L=$(novo "Libera $S" 5); for c in web partner; do K=$(ING $L confirmed $c); MARC $K; chk $L $K; MARC $K; H=$(HORA $K); chk $L $K; [ -n "$H" ] && [ "$(HORA $K)" = "$H" ]; echo $?; done
```

```text
confirmed|f
200 Entrada liberada
confirmed|t
200 Ingresso já utilizado
0
confirmed|f
200 Entrada liberada
confirmed|t
200 Ingresso já utilizado
0
```

### IT-08

```bash
R=$(novo "Fila $S" 5); K=$(ING $R confirmed); seq 20 | xargs -P 20 -I{} curl -s -m 30 -b $T/a -o $T/c{} --data-urlencode "codigo=$K" $WEB/organizador/eventos/$R/checkin; for f in $T/c*; do MSG $f; done | sort | uniq -c; MARC $K
```

O mesmo comando foi executado 4 vezes no mesmo shell: a primeira na ordem do roteiro e as repetições depois de IT-21 (com `rm -f "$T"/c*` antes de cada repetição, para nenhuma resposta antiga ser contada).

Execução 1 (12:48:27 a 12:48:29):

```text
      1 Entrada liberada
     19 Ingresso já utilizado
confirmed|t
```

Execução 2 (12:49:15 a 12:49:16):

```text
      1 Entrada liberada
     19 Ingresso já utilizado
confirmed|t
```

Execução 3 (12:49:28 a 12:49:30):

```text
      1 Entrada liberada
     19 Ingresso já utilizado
confirmed|t
```

Execução 4 (12:49:42 a 12:49:43):

```text
      1 Entrada liberada
     19 Ingresso já utilizado
confirmed|t
```

### IT-09

```bash
W=$(novo "Espera $S" 5); K=$(ING $W confirmed); segura $W "update tickets set checked_in_at=now() where code='$K'"; chk $W $K; wait; K2=$(ING $W confirmed); segura $W "update events set status='cancelled' where id=$W"; chk $W $K2; wait; MARC $K2
```

O mesmo comando foi executado 4 vezes no mesmo shell: a primeira na ordem do roteiro e as repetições depois de IT-21 (com `rm -f "$T"/c*` antes de cada repetição, para nenhuma resposta antiga ser contada).

Execução 1 (12:48:29 a 12:48:41):

```text
200 Ingresso já utilizado
200 Evento cancelado
confirmed|f
```

Execução 2 (12:49:16 a 12:49:28):

```text
200 Ingresso já utilizado
200 Evento cancelado
confirmed|f
```

Execução 3 (12:49:30 a 12:49:42):

```text
200 Ingresso já utilizado
200 Evento cancelado
confirmed|f
```

Execução 4 (12:49:43 a 12:49:55):

```text
200 Ingresso já utilizado
200 Evento cancelado
confirmed|f
```

### IT-10

```bash
val $M Confirmados
```

```text
5
```

### IT-11

```bash
val $M Pendentes
```

```text
3
```

### IT-12

```bash
val $M Check-ins
```

```text
2
```

### IT-13

```bash
val $M 'Vagas disponíveis'; Z=$(novo "Vagas $S" 5); val $Z 'Vagas disponíveis'; CANCELA $Z; val $Z 'Vagas disponíveis'; Z2=$(novo "Vagas dois $S" 5); ING $Z2 confirmed >/dev/null; val $Z2 'Vagas disponíveis'; CANCELA $Z2; val $Z2 'Vagas disponíveis'
```

```text
32
5
UPDATE 1
0
4
UPDATE 1
0
```

### IT-14

```bash
val $M Receita; N0=$(novo "Sem venda $S" 3); painel $N0
```

```text
R$ 1.500,50
Confirmados=0;Pendentes=0;Check-ins=0;Vagas disponíveis=3;Receita=R$ 0,00;Estornados=0
```

### IT-15

```bash
val $M Estornados
```

```text
4
```

### IT-16

```bash
painel $M; K=$(SQL "select code from tickets where event_id=$M and status='confirmed' and checked_in_at is null limit 1"); chk $M $K; LINHAS $T/r; painel $M; MARC $K
```

```text
Confirmados=5;Pendentes=3;Check-ins=2;Vagas disponíveis=32;Receita=R$ 1.500,50;Estornados=4
200 Entrada liberada
Confirmados=5;Pendentes=3;Check-ins=3;Vagas disponíveis=32;Receita=R$ 1.500,50;Estornados=4
Confirmados=5;Pendentes=3;Check-ins=3;Vagas disponíveis=32;Receita=R$ 1.500,50;Estornados=4
confirmed|t
```

### IT-17

```bash
Q=$(novo "Estorno $S" 5 50,00); ING $Q refunded partner 5000 'now()' >/dev/null; ING $Q cancelled >/dev/null; ING $Q declined >/dev/null; CANCELA $Q; painel $Q
```

```text
UPDATE 1
Confirmados=0;Pendentes=0;Check-ins=0;Vagas disponíveis=0;Receita=R$ 0,00;Estornados=1
```

### IT-18

```bash
E1=$(novo "E1 $S" 2 100,00); compra p $E1 4000000000000001; C1=$(COD $E1); C2=$(buy $E1 0002); sleep 6; T3=$(buy $E1 0001); sleep 6; edita $E1 "E1 $S" 1 100,00; edita $E1 "E1 $S" 3 150,00; T4=$(buy $E1 0001); sleep 6; SQL "select channel, price_cents, status from tickets where event_id=$E1 order by id"; painel $E1
```

```text
303
422
303
web|10000|confirmed
partner|10000|declined
partner|10000|confirmed
partner|15000|confirmed
Confirmados=3;Pendentes=0;Check-ins=0;Vagas disponíveis=0;Receita=R$ 350,00;Estornados=0
```

### IT-19

```bash
for k in $C1 $C1 $C2 ZZZZZZZZ; do chk $E1 $k; done; E2=$(O=b novo "E2 $S" 1 20,00); C3=$(buy $E2 0001); sleep 6; chk $E1 $C3; MARC $C3; painel $E1; chk $E1 $T4; painel $E1
```

```text
200 Entrada liberada
200 Ingresso já utilizado
200 Ingresso não confirmado
200 Ingresso inválido para este evento
200 Ingresso inválido para este evento
confirmed|f
Confirmados=3;Pendentes=0;Check-ins=1;Vagas disponíveis=0;Receita=R$ 350,00;Estornados=0
200 Entrada liberada
Confirmados=3;Pendentes=0;Check-ins=2;Vagas disponíveis=0;Receita=R$ 350,00;Estornados=0
```

### IT-20

```bash
curl -s -b $T/a $WEB/organizador | grep -c "href=\"/organizador/eventos/$E1\""; V() { grep -cE "E1 $S|id=\"painel\"|Confirmados|Receita|350,00|$C1|$T3" $T/r; }; curl -s -b $T/b -o $T/r -w '%{http_code}\n' $WEB/organizador/eventos/$E1; V; chk $E1 $T3 b; V; MARC $T3
```

```text
1
404
0
404 
0
confirmed|f
```

### IT-21

```bash
for u in p anon; do curl -s -b $T/$u -o $T/r -w '%{http_code} %{redirect_url}\n' $WEB/organizador/eventos/$E1; V; chk $E1 $T3 $u; V; done; MARC $T3; chk $E1 $T3
```

```text
403 
0
403 
0
303 http://localhost:3000/entrar
0
303 
0
confirmed|f
200 Entrada liberada
```

## Resultado

- Veredito geral: APROVADO
- Itens aprovados: 21; reprovados: 0
