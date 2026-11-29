# Contrato: F03 Compra e gateway

O que o avaliador exercita para aprovar F03. Critérios no [PRD](../../prd.md); decisões na [spec](spec.md). Um item é aprovado quando a saída observada é a da coluna "Esperado".

## Pré-requisitos de ambiente

- Linux, macOS ou WSL com Docker, Git, Node.js LTS e `curl`; porta 3000 livre.
- Na raiz do clone, `npm run up` (modo padrão, sem `GATEWAY_DELAY_FACTOR`; termina com o produto pronto e a seed carregada). Ao final, `npm run down`.
- Contas da seed, senha `catraca123`: `organizador.a@catraca.local`, `organizador.b@catraca.local`, `participante@catraca.local`.
- Chave de parceiro padrão: `catraca-parceiro-dev` (nenhum item de F03 a usa).
- Executar os itens em ordem, um de cada vez, no mesmo shell bash, depois deste preparo (nomes novos a cada execução, para o roteiro poder ser repetido sobre o mesmo banco). O roteiro leva alguns minutos por causa dos cartões lentos.

```bash
export WEB=http://localhost:3000
T=$(mktemp -d)
S=$(date +%s)
D=$(node -e "console.log(new Date(Date.now()+40*864e5).toISOString().slice(0,10)+'T21:00')")
SQL() { docker compose exec -T db psql -U postgres -tAc "$1" </dev/null; }
# sessões: a (organizador A), p (participante da seed), q (participante novo); "anon" não tem sessão
for u in a:organizador.a p:participante; do curl -s -c $T/${u%:*} -o /dev/null -d "email=${u#*:}@catraca.local&senha=catraca123" $WEB/entrar; done
curl -s -o /dev/null -d "nome=Outra&email=q$S@example.com&senha=segredo123" $WEB/cadastro
curl -s -c $T/q -o /dev/null -d "email=q$S@example.com&senha=segredo123" $WEB/entrar
# eventos do organizador A. rascunho|novo <nome> <lotacao> [preco] imprimem o id; novo também publica
rascunho() { curl -s -b $T/a -o /dev/null --data-urlencode "nome=$1" -d "inicio=$D" -d local=Bar -d "lotacao=$2" --data-urlencode "preco=${3:-100,00}" $WEB/organizador/eventos; SQL "select id from events where name='$1' order by id desc limit 1"; }
publica() { curl -s -b $T/a -X POST -o /dev/null $WEB/organizador/eventos/$1/publicar; }
novo() { local i; i=$(rascunho "$@"); publica "$i"; echo "$i"; }
# edita <evento> <nome> <lotacao> <preco>; corpo em $T/r
edita() { curl -s -b $T/a -o $T/r -w '%{http_code}\n' --data-urlencode "nome=$2" -d "inicio=$D" -d local=Bar -d "lotacao=$3" --data-urlencode "preco=$4" $WEB/organizador/eventos/$1; }
# compra <sessao> <evento> <cartao>; imprime status e destino; corpo em $T/r
compra() { curl -s -b "$T/$1" -o $T/r -w '%{http_code} %{redirect_url}\n' --data-urlencode "cartao=$3" $WEB/eventos/$2/comprar; }
# pagina <sessao> <evento>: status; quantos formulários de compra; quantos "Ingressos esgotados"
pagina() { curl -s -b "$T/$1" -o $T/e -w '%{http_code} ' $WEB/eventos/$2; echo "$(grep -c "action=\"/eventos/$2/comprar\"" $T/e) $(grep -c 'Ingressos esgotados' $T/e)"; }
meus() { curl -s -b "$T/$1" $WEB/meus-ingressos; }
N() { SQL "select count(*) from tickets where event_id=$1"; }
OCUP() { SQL "select count(*) from tickets where event_id=$1 and status in ('pending','confirmed')"; }
COD() { SQL "select code from tickets where event_id=$1 order by id desc limit 1"; }
ST() { SQL "select status from tickets where code='$1'"; }
# ingresso inserido direto no banco, sem resposta do gateway por 1 hora: INS <evento> [status]
INS() { echo "insert into tickets(event_id,channel,status,code,price_cents,gateway_result,resolve_at) values ($1,'partner','${2:-pending}',upper(substr(md5(random()::text),1,8)),100,'confirmed',now()+interval '1 hour')"; }
# em segundo plano: trava a linha do evento, insere um ingresso pendente e só confirma a transação 5 s depois; retorna com a trava ativa
segura() { SQL "begin; select 1 from events where id=$1 for update; $(INS $1); select pg_sleep(5); commit" >/dev/null & for _ in $(seq 50); do [ "$(SQL "select count(*) from pg_stat_activity where wait_event='PgSleep'")" = 1 ] && return; sleep 0.2; done; echo 'trava não obtida'; }
# JavaScript no container do app, com o serviço de compra importado: SVC <evento> <código>
SVC() { docker compose exec -T -e E="$1" app node --input-type=module -e "const { purchase, availableSeats } = await import('./src/tickets.js'); const E = process.env.E; $2; process.exit(0)" </dev/null; }
agora() { node -p 'Date.now()'; }
# compra os cinco finais de cartão e imprime, para cada um, o rótulo final e os segundos até ele aparecer em "Meus ingressos"
prazos() {
  local e c i s t ini=() cod=() fim=() finais=(0001 0002 0003 0004 1234) n=0
  e=$(novo "Prazos $S" 5)
  for c in "${finais[@]}"; do ini+=("$(agora)"); compra p "$e" "400000000000$c" >/dev/null; done
  cod=($(SQL "select code from tickets where event_id=$e order by id"))
  [ ${#cod[@]} = 5 ] || { echo "esperados 5 ingressos, há ${#cod[@]}"; return 1; }
  while [ $n -lt 5 ] && [ $(( $(agora) - ini[0] )) -lt 45000 ]; do
    meus p > $T/m; t=$(agora)
    for i in 0 1 2 3 4; do
      [ -n "${fim[i]}" ] && continue
      s=$(grep -F "${cod[i]}" $T/m | grep -owE 'confirmado|recusado' | head -1)
      [ -n "$s" ] && { fim[i]=1; n=$((n+1)); echo "${finais[i]} $s $(awk -v a=$t -v b=${ini[i]} 'BEGIN{printf "%.1f", (a-b)/1000}')"; }
    done
    sleep 0.2
  done
  echo "resolvidos $n"
}
```

## Itens

| IT-NN | Descrição | Como verificar (comando `bash` ou efeito) | Esperado |
|---|---|---|---|
| IT-01 | Só o participante recebe o formulário de compra | `E=$(novo "Show $S" 5); for u in p anon a; do pagina $u $E; grep -c 'name="cartao"' $T/e; done; grep -c 'Só participantes compram ingressos' $T/e; pagina anon $E >/dev/null; grep -c 'Entrar para comprar' $T/e` | `200 1 0` e ≥ 1 (participante); `200 0 0` e `0` duas vezes (visitante e organizador); ≥ 1; ≥ 1 |
| IT-02 | Visitante e organizador não compram pela vitrine | `compra anon $E 4000000000000001; compra a $E 4000000000000001; N $E` | `303 http://localhost:3000/entrar`; `403`; `0` |
| IT-03 | Um ingresso por compra, sem limite de compras | `compra p $E 4000000000000001; N $E; curl -s -b $T/p -o /dev/null -w '%{http_code}\n' -d 'cartao=4000000000000001&quantidade=3' $WEB/eventos/$E/comprar; N $E; compra p $E 4000000000000001; N $E` | `303 http://localhost:3000/meus-ingressos`; `1`; `303`; `2`; `303 ...`; `3` |
| IT-04 | Compra nasce pendente, ocupa vaga e não espera o gateway; o cartão não é gravado | `E1=$(novo "Pend $S" 1); curl -s -b $T/p -o /dev/null -w '%{http_code} %{time_total}\n' -d cartao=4000000000000003 $WEB/eventos/$E1/comprar; C=$(COD $E1); ST $C; meus p \| grep -F "$C" \| grep -cw pendente; pagina q $E1; SQL "select count(*) from tickets t where t::text like '%400000000000%'"; curl -s -b $T/p $WEB/ \| grep -c 'href="/meus-ingressos"'` | `303` com tempo menor que `1.5` s; `pending`; `1`; `200 0 1`; `0`; ≥ 1 |
| IT-05 | Cartão sem 16 dígitos é rejeitado, sem criar ingresso | `E2=$(novo "Cartao $S" 5); for v in 400000000000000 40000000000000011 400000000000000a 4000-0000-0000-0001 ''; do compra p $E2 "$v"; grep -c 'Informe um cartão com 16 dígitos' $T/r; done; for b in x=1 'cartao=4000000000000001&cartao=4000000000000001'; do curl -s -b $T/p -o /dev/null -w '%{http_code}\n' -d "$b" $WEB/eventos/$E2/comprar; done; N $E2` | para cada um dos cinco valores: `422` e ≥ 1; depois `422`; `422`; `0` |
| IT-06 | A vitrine ignora espaços no cartão | `compra p $E2 ' 4000 0000 0000 0001 '; N $E2` | `303 http://localhost:3000/meus-ingressos`; `1` |
| IT-07 | Modo padrão: resultado e prazo observado por final de cartão (cerca de 40 s) | `prazos` | uma linha por final: `0001 confirmado` com 2.0 a 5.0; `0002 recusado` com 2.0 a 5.0; `0003 confirmado` com 30.0 a 40.0; `0004 recusado` com 30.0 a 40.0; `1234 recusado` com 2.0 a 5.0; `resolvidos 5` |
| IT-08 | Os atrasos sorteados deixam folga para o laço, e o modo padrão não tem fator | `docker compose exec -T app node --input-type=module -e "const { gatewayDecision } = await import('./src/gateway.js'); for (const f of ['0001','0002','0003','0004','1234']) { const r = Array.from({ length: 20000 }, () => gatewayDecision('400000000000' + f)); const d = r.map(x => x.delayMs); console.log(f, [...new Set(r.map(x => x.result))].join(), Math.min(...d), Math.max(...d)) } process.exit(0)" </dev/null; docker compose exec -T app printenv GATEWAY_DELAY_FACTOR </dev/null; echo "fim $?"; grep -c GATEWAY compose.yaml` | `confirmed` para `0001` e `0003`, `declined` para `0002`, `0004` e `1234` (um só resultado por linha); mínimo ≥ 2000 e máximo ≤ 4500 em `0001`, `0002` e `1234`; mínimo ≥ 30000 e máximo ≤ 39500 em `0003` e `0004`; `fim 1` sem valor antes; `0` |
| IT-09 | Resposta do gateway só altera ingresso pendente | `E3=$(novo "Tarde $S" 5); for s in cancelled refunded; do compra p $E3 4000000000000001 >/dev/null; SQL "update tickets set status='$s' where event_id=$E3 and status='pending'"; sleep 6; ST $(COD $E3); done` | `UPDATE 1` e `cancelled`; `UPDATE 1` e `refunded` (se vier `UPDATE 0`, o gateway respondeu antes: repetir o item) |
| IT-10 | Vagas: lotação menos pendentes e confirmados; zero em evento cancelado | `E4=$(novo "Vagas $S" 10); for s in pending confirmed declined cancelled refunded; do SQL "$(INS $E4 $s)"; done; SVC $E4 'console.log(await availableSeats(E))'; SQL "update events set status='cancelled' where id=$E4"; SVC $E4 'console.log(await availableSeats(E))'` | cinco `INSERT 0 1`; `8`; `UPDATE 1`; `0` |
| IT-11 | A recusa libera a vaga | `E5=$(novo "Libera $S" 1); compra p $E5 4000000000000002; pagina q $E5; sleep 6; ST $(COD $E5); pagina q $E5; compra q $E5 4000000000000001; OCUP $E5` | `303 ...`; `200 0 1`; `declined`; `200 1 0`; `303 ...`; `1` |
| IT-12 | Sem vaga: "Ingressos esgotados" no lugar da compra e na tentativa, com pendente e com confirmado | `E6=$(novo "Cheio $S" 1); compra p $E6 4000000000000001; pagina q $E6; pagina anon $E6; compra q $E6 4000000000000001; grep -c 'Ingressos esgotados' $T/r; sleep 6; ST $(COD $E6); pagina q $E6; compra q $E6 4000000000000001; N $E6` | `303 ...`; `200 0 1` duas vezes; `409`; ≥ 1; `confirmed`; `200 0 1`; `409`; `1` |
| IT-13 | 30 compras simultâneas no serviço, em 5 eventos novos de lotação 5 | `for i in 1 2 3 4 5; do R=$(novo "Rajada $S-$i" 5); SVC $R 'const r = await Promise.all(Array.from({ length: 30 }, () => purchase({ eventId: E, cardNumber: "4000000000000001", channel: "partner", buyerEmail: "carga@example.com" }))); console.log(r.filter(x => x.ticket).length, r.filter(x => x.error === "sold_out").length)'; OCUP $R; done` | cinco vezes: `5 25` e `5` |
| IT-14 | 30 compras simultâneas pela vitrine, em 2 eventos novos de lotação 5 | `for i in 1 2; do R=$(novo "Pico $S-$i" 5); seq 30 \| xargs -P 30 -I{} curl -s -b $T/p -o /dev/null -w '%{http_code}\n' -d cartao=4000000000000001 $WEB/eventos/$R/comprar \| sort \| uniq -c; OCUP $R; done` | duas vezes: `5 303`, `25 409` e `5` |
| IT-15 | A compra espera a transação que está ocupando a última vaga | `E7=$(novo "Fila $S" 1); segura $E7; compra p $E7 4000000000000001; wait; OCUP $E7` | `409`; `1` |
| IT-16 | Lotação abaixo das ocupadas é rejeitada sem alterar nada; igual e maior são aceitas | `E8=$(novo "Lot $S" 3); compra p $E8 4000000000000001; sleep 6; compra p $E8 4000000000000003; SQL "select status from tickets where event_id=$E8 order by id"; edita $E8 "Outro $S" 1 200,00; grep -c 'A lotação não pode ser menor que as vagas ocupadas' $T/r; SQL "select name, capacity, price_cents from events where id=$E8"; for l in 2 5; do edita $E8 "Lot $S" $l 100,00; SQL "select capacity from events where id=$E8"; done` | `303 ...` duas vezes; `confirmed` e `pending`; `422`; ≥ 1; `Lot <S>\|3\|10000`; `303` e `2`; `303` e `5` |
| IT-17 | Ingresso recusado não conta como vaga ocupada na edição | `E9=$(novo "Rec $S" 2); compra p $E9 4000000000000001; compra p $E9 4000000000000002; sleep 6; OCUP $E9; edita $E9 "Rec $S" 1 100,00; SQL "select capacity from events where id=$E9"` | `303 ...` duas vezes; `1`; `303`; `1` |
| IT-18 | A redução simultânea a uma compra espera por ela e é rejeitada | `F=$(novo "Corrida $S" 2); SQL "$(INS $F)"; segura $F; edita $F "Corrida $S" 1 100,00; wait; SQL "select capacity from events where id=$F"; OCUP $F` | `INSERT 0 1`; `422`; `2`; `2` |
| IT-19 | Códigos de 8 caracteres, sem repetição, com unicidade no banco (depois de IT-13) | `SQL "select count(*) >= 25, count(*) - count(distinct code), count(*) filter (where code !~ '^[A-Z0-9]{8}$') from tickets"; SQL "insert into tickets(event_id,user_id,channel,code,price_cents,gateway_result,resolve_at) select event_id,user_id,channel,code,price_cents,gateway_result,resolve_at from tickets order by id desc limit 1"` | `t\|0\|0`; erro `duplicate key value violates unique constraint` |
| IT-20 | "Meus ingressos" mostra evento, status e código só do próprio participante, recusados inclusive | `M=$(novo "Meus $S" 5); compra p $M 4000000000000001; A=$(COD $M); compra p $M 4000000000000002; B=$(COD $M); compra q $M 4000000000000001; Q=$(COD $M); sleep 6; meus p >$T/mp; meus q >$T/mq; echo $A $B; grep -oE "$A\|$B" $T/mp \| head -1; grep -F "$A" $T/mp \| grep -F "Meus $S" \| grep -cw confirmado; grep -F "$B" $T/mp \| grep -F "Meus $S" \| grep -cw recusado; grep -cF "$Q" $T/mp; grep -F "$Q" $T/mq \| grep -F "Meus $S" \| grep -cw confirmado; grep -cE "$A\|$B" $T/mq; for u in anon a; do curl -s -b $T/$u -o $T/r -w '%{http_code}\n' $WEB/meus-ingressos; grep -cE "$A\|$B\|$Q" $T/r; done` | `303 ...` três vezes; os códigos A e B; o código B (mais novo primeiro); `1`; `1`; `0`; `1`; `0`; `303` e `0`; `403` e `0` |
| IT-21 | Os cinco status aparecem com os rótulos em português, e o banco só aceita os cinco valores | `L=$(novo "Rot $S" 5); for s in pending confirmed declined cancelled refunded; do compra p $L 4000000000000003 >/dev/null; C=$(COD $L); SQL "update tickets set status='$s', resolve_at=now()+interval '1 hour' where code='$C'" >/dev/null; echo "$s $(meus p \| grep -F "$C" \| grep -owE 'pendente\|confirmado\|recusado\|cancelado\|estornado' \| sort -u \| xargs)"; done; SQL "$(INS $L paid)"` | `pending pendente`; `confirmed confirmado`; `declined recusado`; `cancelled cancelado`; `refunded estornado`; erro `violates check constraint` |
| IT-22 | Cada ingresso guarda o preço da sua compra | `P=$(novo "Preco $S" 3 100,00); compra p $P 4000000000000001; edita $P "Preco $S" 3 150,00; compra p $P 4000000000000001; sleep 6; SQL "select price_cents, status from tickets where event_id=$P order by id"` | `303 ...`; `303`; `303 ...`; `10000\|confirmed` e `15000\|confirmed` |
| IT-23 | Pendência atravessa a parada do app e é resolvida quando ele volta, sem antecipar a do cartão lento | `Z=$(novo "Volta $S" 2); INI=$(date +%s); compra p $Z 4000000000000003; C3=$(COD $Z); compra p $Z 4000000000000001; docker compose kill app; C1=$(COD $Z); sleep 6; ST $C1; ST $C3; docker compose start app; for _ in $(seq 60); do curl -m 2 -fs -o /dev/null $WEB/health && break; sleep 0.5; done; sleep 2; ST $C1; ST $C3; echo $(( $(date +%s) - INI )); sleep $(( 43 - ($(date +%s) - INI) )); ST $C3` | `303 ...` duas vezes; `pending`; `pending`; `confirmed`; `pending`; um número menor que `30` (se for 30 ou mais, repetir o item); `confirmed` |
| IT-24 | Participante recém-cadastrado compra e vê o ingresso; depois de sair, nem compra nem vê | `X=$(novo "Conta $S" 5); curl -s -o /dev/null -d "nome=Nova&email=n$S@example.com&senha=segredo123" $WEB/cadastro; curl -s -c $T/n -o /dev/null -d "email=n$S@example.com&senha=segredo123" $WEB/entrar; meus n \| grep -c 'Você ainda não tem ingressos'; compra n $X 4000000000000001; C=$(COD $X); meus n \| grep -F "$C" \| grep -cF "Conta $S"; cp $T/n $T/velha; curl -s -b $T/n -c $T/n -X POST -o /dev/null $WEB/sair; for u in n velha; do compra $u $X 4000000000000001; curl -s -b $T/$u -o $T/r -w '%{http_code} %{redirect_url}\n' $WEB/meus-ingressos; grep -cF "$C" $T/r; done; N $X` | ≥ 1; `303 ...`; `1`; para cada sessão: `303 http://localhost:3000/entrar` duas vezes e `0`; `1` |
| IT-25 | Rascunho não é vendido; publicado aparece e é vendido pelo preço atual; cancelado não é vendido | `Y=$(rascunho "Ciclo $S" 5 80,00); pagina p $Y; compra p $Y 4000000000000001; N $Y; publica $Y; curl -s $WEB/ \| grep -cF "Ciclo $S"; edita $Y "Ciclo $S" 5 90,50; pagina p $Y; grep -cF 'R$ 90,50' $T/e; compra p $Y 4000000000000001; SQL "select price_cents, channel, user_id is not null from tickets where event_id=$Y"; SQL "update events set status='cancelled' where id=$Y"; compra p $Y 4000000000000001; N $Y` | `404 0 0`; `404`; `0`; ≥ 1; `303`; `200 1 0`; ≥ 1; `303 ...`; `9050\|web\|t`; `UPDATE 1`; `404`; `1` |
| IT-26 | Serviço de compra: ordem dos erros, nada criado neles e canal parceiro sem conta | `V=$(rascunho "Svc $S" 1); SVC $V 'const t = async (eventId, cardNumber = "4000000000000001") => { const r = await purchase({ eventId, cardNumber, channel: "partner", buyerEmail: "participante@catraca.local" }); console.log(r.error ?? [r.ticket.status, r.ticket.channel, r.ticket.user_id].join()) }; await t("999999999", "123"); await t(E, "4000 0000 0000 0001"); for (const id of [E, "999999999", "abc", "99999999999999999999"]) await t(id)'; N $V; publica $V; SVC $V 'for (const n of [1, 2]) { const r = await purchase({ eventId: E, cardNumber: "4000000000000001", channel: "partner", buyerEmail: "participante@catraca.local" }); console.log(r.error ?? [r.ticket.status, r.ticket.channel, r.ticket.user_id].join()) }'; SQL "update events set status='cancelled' where id=$V"; SVC $V 'console.log((await purchase({ eventId: E, cardNumber: "4000000000000001", channel: "partner" })).error)'; N $V` | `invalid_request` duas vezes; `event_not_available` quatro vezes; `0`; `pending,partner,` e `sold_out`; `UPDATE 1`; `event_not_available`; `1` |

Nas células da tabela, `\|` representa o caractere `|` (escape do Markdown): ao copiar do texto bruto, remover a barra invertida.

## Mapeamento

XF-02 e XF-03 são os critérios cross-feature em que F03 consome F01 e F02; os demais que envolvem F03 ficam nos contratos das consumidoras.

| Critério | Itens |
|---|---|
| F03.1 | IT-01, IT-02, IT-03 |
| F03.2 | IT-04 |
| F03.3 | IT-05, IT-06, IT-26 |
| F03.4 | IT-07, IT-08, IT-09 |
| F03.5 | IT-10, IT-11, IT-17 |
| F03.6 | IT-11, IT-12, IT-15, IT-26 |
| F03.7 | IT-13, IT-14, IT-15 |
| F03.8 | IT-19 |
| F03.9 | IT-20 |
| F03.10 | IT-21 |
| F03.11 | IT-16, IT-17, IT-18 |
| F03.12 | IT-22 |
| F03.13 | IT-23 |
| XF-02 | IT-24 |
| XF-03 | IT-22, IT-25, IT-26 |
