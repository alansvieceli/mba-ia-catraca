# Contrato: F04 API de parceiros

O que o avaliador exercita para aprovar F04. Critérios no [PRD](../../prd.md); decisões na [spec](spec.md). Um item é aprovado quando a saída observada é a da coluna "Esperado".

## Pré-requisitos de ambiente

- Linux, macOS ou WSL com Docker, Git, Node.js LTS e `curl`; porta 3000 livre.
- Na raiz do clone, `npm run up` (modo padrão, sem `GATEWAY_DELAY_FACTOR` e sem `PARTNER_API_KEY` no ambiente; termina com o produto pronto e a seed carregada). Ao final, `npm run down`.
- Contas da seed, senha `catraca123`: `organizador.a@catraca.local`, `participante@catraca.local`.
- Chave de parceiro padrão: `catraca-parceiro-dev`.
- Executar os itens em ordem, um de cada vez, no mesmo shell bash, depois deste preparo (nomes novos a cada execução, para o roteiro poder ser repetido sobre o mesmo banco). O roteiro leva cerca de 2 minutos.

```bash
export WEB=http://localhost:3000
export API=$WEB
export KEY=catraca-parceiro-dev
T=$(mktemp -d)
S=$(date +%s)
dia() { node -e "console.log(new Date(Date.now()+$1*864e5).toISOString().slice(0,10))"; }
DIA=$(dia 40); DIA2=$(dia 50)
SQL() { docker compose exec -T db psql -U postgres -tAc "$1" </dev/null; }
# sessões: a (organizador A), p (participante da seed)
for u in a:organizador.a p:participante; do curl -s -c $T/${u%:*} -o /dev/null -d "email=${u#*:}@catraca.local&senha=catraca123" $WEB/entrar; done
# eventos do organizador A. rascunho|novo <nome> <lotacao> [preco] imprimem o id; novo também publica
rascunho() { curl -s -b $T/a -o /dev/null --data-urlencode "nome=$1" -d "inicio=${DIA}T21:00" -d local=Bar -d "lotacao=$2" --data-urlencode "preco=${3:-100,00}" $WEB/organizador/eventos; SQL "select id from events where name='$1' order by id desc limit 1"; }
publica() { curl -s -b $T/a -X POST -o /dev/null $WEB/organizador/eventos/$1/publicar; }
novo() { local i; i=$(rascunho "$@"); publica "$i"; echo "$i"; }
# compra pela vitrine: compra <sessao> <evento> <cartao>; imprime o status
compra() { curl -s -b "$T/$1" -o /dev/null -w '%{http_code}\n' -d "cartao=$3" $WEB/eventos/$2/comprar; }
# req <argumentos do curl>: imprime status e corpo; corpo em $T/r. api: o mesmo, com a chave
req() { : > $T/r; curl -s -m 10 -o $T/r -w '%{http_code} ' "$@"; cat $T/r; echo; }
api() { req -H "X-Api-Key: $KEY" "$@"; }
OK='{"buyerEmail":"ana@example.com","cardNumber":"4000000000000001"}'
# post <evento> <corpo>: compra pela API com a chave
post() { api -H 'Content-Type: application/json' --data-binary "$2" $API/api/partner/events/$1/purchases; }
# corpo para o cartão final informado: o argumento tem 4 dígitos; com menos, o cartão fica inválido (uso em IT-12)
corpo() { echo "{\"buyerEmail\":\"ana@example.com\",\"cardNumber\":\"400000000000$1\"}"; }
# J <chave>: valor da chave no último corpo
J() { node -p 'JSON.parse(require("fs").readFileSync(process.argv[1]))[process.argv[2]]' $T/r $1; }
# chaves e tipos do último corpo (em uma lista, as combinações distintas entre os itens)
tipos() { node -e 'const b = JSON.parse(require("fs").readFileSync(process.argv[1])); const f = o => Object.keys(o).sort().map(k => k + ":" + typeof o[k]).join(" "); console.log([...new Set([b].flat().map(f))].join(" / "))' $T/r; }
# da última listagem: é lista; não está vazia; todos com preço e vagas inteiros e startsAt ISO 8601 com fuso
formatos() { node -e 'const l = JSON.parse(require("fs").readFileSync(process.argv[1])); const iso = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/; console.log(Array.isArray(l), l.length > 0, l.every(e => Number.isInteger(e.priceCents) && Number.isInteger(e.availableSeats) && iso.test(e.startsAt)))' $T/r; }
# ev <id>: o item do evento na listagem, com as chaves em ordem alfabética, ou "ausente"
ev() { curl -s -m 10 -H "X-Api-Key: $KEY" $API/api/partner/events | node -e 'const e = JSON.parse(require("fs").readFileSync(0)).find(x => x.id === process.argv[1]); console.log(e ? JSON.stringify(e, Object.keys(e).sort()) : "ausente")' "$1"; }
# st <ingresso>: status pela API
st() { api $API/api/partner/tickets/$1 >/dev/null; J status; }
N() { SQL "select count(*) from tickets where event_id=$1"; }
OCUP() { SQL "select count(*) from tickets where event_id=$1 and status in ('pending','confirmed')"; }
ID() { SQL "select id from tickets where event_id=$1 order by id desc limit 1"; }
COD() { SQL "select code from tickets where event_id=$1 order by id desc limit 1"; }
# ingresso inserido direto no banco, sem resposta do gateway por 1 hora: INS <evento> [status]
INS() { echo "insert into tickets(event_id,channel,status,code,price_cents,gateway_result,resolve_at) values ($1,'partner','${2:-pending}',upper(substr(md5(random()::text),1,8)),100,'confirmed',now()+interval '1 hour')"; }
# em segundo plano: trava a linha do evento, insere um ingresso pendente e só confirma a transação 5 s depois; retorna com a trava ativa
segura() { SQL "begin; select 1 from events where id=$1 for update; $(INS $1); select pg_sleep(5); commit" >/dev/null & for _ in $(seq 50); do [ "$(SQL "select count(*) from pg_stat_activity where wait_event='PgSleep'")" = 1 ] && return; sleep 0.2; done; echo 'trava não obtida'; }
# evento B com um ingresso K, usados nos itens de chave
B=$(novo "Chave $S" 5); SQL "$(INS $B)" >/dev/null; K=$(ID $B)
# rotas <argumentos do curl>: chama as três rotas, sem acrescentar a chave
rotas() { req "$@" $API/api/partner/events; req "$@" -H 'Content-Type: application/json' -d "$OK" $API/api/partner/events/$B/purchases; req "$@" $API/api/partner/tickets/$K; }
```

## Itens

| IT-NN | Descrição | Como verificar (comando `bash` ou efeito) | Esperado |
|---|---|---|---|
| IT-01 | Sem `X-Api-Key`, as três rotas respondem 401 e nada é criado | `rotas; N $B` | três linhas `401 {"error":"unauthorized"}`; `1` |
| IT-02 | Chave inválida, vazia ou em outro lugar, e sessão sem chave, respondem 401 nas três rotas | `for c in errada "${KEY}x" "${KEY%?}" CATRACA-PARCEIRO-DEV; do rotas -H "X-Api-Key: $c"; done; rotas -H 'X-Api-Key;'; rotas -b $T/a; rotas -H "Authorization: Bearer $KEY"; N $B` | 21 linhas `401 {"error":"unauthorized"}`; `1` |
| IT-03 | A chave é verificada antes de corpo, evento, vaga e ingresso | `P=$API/api/partner/events; for c in '{"buyerEmail":' '{}'; do req -H 'Content-Type: application/json' -d "$c" $P/999999999/purchases; done; F=$(novo "Lotado $S" 1); SQL "$(INS $F)"; req -H 'Content-Type: application/json' -d "$OK" $P/$F/purchases; req $API/api/partner/tickets/999999999; head -c 200000 /dev/zero \| tr '\0' a > $T/g; for t in application/json application/x-www-form-urlencoded; do req -H "Content-Type: $t" --data-binary @$T/g $P/$B/purchases; done` | `INSERT 0 1` e seis linhas `401 {"error":"unauthorized"}` |
| IT-04 | Listagem: 200 em JSON, com exatamente `id`, `name`, `startsAt`, `priceCents` e `availableSeats` | `E=$(novo "Lista $S" 2); curl -s -m 10 -H "X-Api-Key: $KEY" -o $T/r -w '%{http_code} %{content_type}\n' $API/api/partner/events; tipos; formatos; ev $E; echo $E` | `200 application/json...`; uma única combinação: `availableSeats:number id:string name:string priceCents:number startsAt:string`; `true true true`; `{"availableSeats":2,"id":"<E>","name":"Lista <S>","priceCents":10000,"startsAt":"<DIA>T21:00:00-03:00"}`; `<E>` |
| IT-05 | Só publicado e não cancelado é listado; data passada não retira | `R=$(rascunho "Rasc $S" 5); ev $R; publica $R; ev $R; SQL "update events set starts_at=now()-interval '1 day' where id=$R"; ev $R; SQL "update events set status='cancelled' where id=$R"; ev $R` | `ausente`; o item com `"id":"<R>"`; `UPDATE 1`; o item de novo, com a data de ontem; `UPDATE 1`; `ausente` |
| IT-06 | Evento criado e publicado pelo organizador consta com seus dados e reflete a edição; rascunho não consta | `X=$(rascunho "Xf $S" 4 1.500,50); ev $X; publica $X; ev $X; curl -s -b $T/a -o /dev/null -w '%{http_code}\n' --data-urlencode "nome=Xf novo $S" -d "inicio=${DIA2}T20:30" -d local=Bar -d lotacao=7 -d preco=90,00 $WEB/organizador/eventos/$X; ev $X` | `ausente`; `{"availableSeats":4,"id":"<X>","name":"Xf <S>","priceCents":150050,"startsAt":"<DIA>T21:00:00-03:00"}`; `303`; `{"availableSeats":7,"id":"<X>","name":"Xf novo <S>","priceCents":9000,"startsAt":"<DIA2>T20:30:00-03:00"}` |
| IT-07 | `availableSeats` desconta pendentes e confirmados; esgotado continua listado com 0 | `V=$(novo "Vagas $S" 10); for s in pending confirmed declined cancelled refunded; do SQL "$(INS $V $s)"; done; ev $V; W=$(novo "Zero $S" 1); SQL "$(INS $W confirmed)"; ev $W` | cinco `INSERT 0 1`; item com `"availableSeats":8`; `INSERT 0 1`; item com `"availableSeats":0` |
| IT-08 | Compra: 202 com exatamente `ticketId`, `code` e `status` pendente, sem esperar o gateway | `C=$(novo "Compra $S" 3); curl -s -m 60 -H "X-Api-Key: $KEY" -H 'Content-Type: application/json' -d "$(corpo 0003)" -o $T/r -w '%{http_code} %{time_total} %{content_type}\n' $API/api/partner/events/$C/purchases; tipos; J status; J code \| grep -cE '^[A-Z0-9]{8}$'; SQL "select id='$(J ticketId)', code='$(J code)', status, channel, user_id is null, price_cents from tickets where event_id=$C"` | `202` com tempo menor que `1.5` s e `application/json...`; `code:string status:string ticketId:string`; `pending`; `1`; `t\|t\|pending\|partner\|t\|10000` |
| IT-09 | Campo faltando, `buyerEmail` mal formado ou `cardNumber` sem 16 dígitos: 422, sem criar ingresso | `Q=$(novo "Corpo $S" 5); M='"buyerEmail":"ana@example.com"'; D='"cardNumber":"4000000000000001"'; for c in '{}' "{$M}" "{$D}"; do post $Q "$c"; done; for e in '"ana"' '"ana@"' '"@example.com"' '"a b@example.com"' '""' '123' 'null' '["ana@example.com"]' '"a\u0000@example.com"'; do post $Q "{\"buyerEmail\":$e,$D}"; done; for n in '"123"' '"400000000000000"' '"40000000000000011"' '"4000 0000 0000 0001"' '"400000000000000a"' '""' '4000000000000001' '["4000000000000001"]'; do post $Q "{$M,\"cardNumber\":$n}"; done; N $Q` | 20 linhas `422 {"error":"invalid_request"}`; `0` |
| IT-10 | JSON malformado, corpo ausente ou que não é um objeto JSON: 422, sem criar ingresso (depois de IT-03 e IT-09) | `U=$API/api/partner/events/$Q/purchases; for c in '{"buyerEmail":' x '[]' '"texto"' null ''; do post $Q "$c"; done; api -H 'Content-Type: text/plain' --data-binary "$OK" $U; api -d 'buyerEmail=ana@example.com&cardNumber=4000000000000001' $U; api -X POST $U; api -H 'Content-Type: application/json' --data-binary @$T/g $U; N $Q` | dez linhas `422 {"error":"invalid_request"}`; `0` |
| IT-11 | Evento inexistente, `id` inválido, rascunho ou cancelado: 404, sem criar ingresso | `R=$(rascunho "Fora $S" 5); X=$(novo "Canc $S" 5); SQL "update events set status='cancelled' where id=$X"; for i in 999999999 abc 99999999999999999999 $R $X; do post $i "$OK"; done; N $R; N $X` | `UPDATE 1`; cinco linhas `404 {"error":"event_not_available"}`; `0`; `0` |
| IT-12 | O corpo é verificado antes do evento e da vaga (depois de IT-03 e IT-11) | `for i in 999999999 abc $R $X $F; do for c in "$(corpo 1)" '{"buyerEmail":' '{"cardNumber":"4000000000000001"}' '{"buyerEmail":"ana","cardNumber":"4000000000000001"}'; do post $i "$c"; done; done; N $F` | 20 linhas `422 {"error":"invalid_request"}`; `1` |
| IT-13 | Rascunho ou cancelado sem vaga responde 404, não 409 | `for s in draft cancelled; do Y=$(novo "Sem $s $S" 1); SQL "$(INS $Y)"; SQL "update events set status='$s' where id=$Y"; post $Y "$OK"; N $Y; done` | para cada situação: `INSERT 0 1`; `UPDATE 1`; `404 {"error":"event_not_available"}`; `1` |
| IT-14 | Sem vaga: 409, com a vaga ocupada por ingresso pendente e depois confirmado; a primeira compra, com `charset` no `Content-Type`, é aceita | `Z=$(novo "Esg $S" 1); api -H 'Content-Type: application/json; charset=utf-8' --data-binary "$OK" $API/api/partner/events/$Z/purchases; I=$(J ticketId); post $Z "$OK"; sleep 6; st $I; post $Z "$OK"; N $Z` | `202 ...`; `409 {"error":"sold_out"}`; `confirmed`; `409 {"error":"sold_out"}`; `1` |
| IT-15 | Duas rodadas, cada uma em um evento novo de lotação 5: 30 compras simultâneas pela API | `for r in 1 2; do E4=$(novo "Rajada $S-$r" 5); seq 30 \| xargs -P 30 -I{} curl -s -m 30 -o /dev/null -w "%{http_code}\n" -X POST "$API/api/partner/events/$E4/purchases" -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d '{"buyerEmail":"carga{}@example.com","cardNumber":"4000000000000001"}' \| sort \| uniq -c; OCUP $E4; ev $E4; done` | em cada rodada: `5 202`, `25 409`, `5` e item com `"availableSeats":0` |
| IT-16 | A compra pela API espera a transação que está ocupando a última vaga | `L=$(novo "Fila $S" 1); segura $L; post $L "$OK"; wait; OCUP $L` | `409 {"error":"sold_out"}`; `1` |
| IT-17 | Consulta de ingresso dos dois canais: exatamente `ticketId`, `code`, `eventId`, `status` e `checkedIn` | `G=$(novo "Consulta $S" 5); post $G "$(corpo 0003)"; A=$(J ticketId); compra p $G 4000000000000003; V=$(ID $G); for i in $A $V; do api $API/api/partner/tickets/$i; tipos; SQL "select code from tickets where id=$i"; done; ev $G` | `202 ...`; `303`; para A e depois V: `200` com `"ticketId":"<id>"`, `"eventId":"<G>"`, `"status":"pending"` e `"checkedIn":false`; `checkedIn:boolean code:string eventId:string status:string ticketId:string`; o mesmo `code` da resposta. Por fim, item da listagem com `"id":"<G>"` |
| IT-18 | A consulta devolve o status gravado e `checkedIn` conforme a marca de check-in (depois de IT-17) | `for s in confirmed declined cancelled refunded pending; do for k in null 'now()'; do SQL "update tickets set status='$s', checked_in_at=$k, resolve_at=now()+interval '1 hour' where id=$A" >/dev/null; api $API/api/partner/tickets/$A; done; done` | dez linhas `200`, duas por status na ordem do laço, com esse `status`: a primeira com `"checkedIn":false`, a segunda com `"checkedIn":true` |
| IT-19 | Ingresso inexistente, `id` inválido ou o código no lugar do `id`: 404 (depois de IT-17) | `for i in 999999999 0 abc 99999999999999999999 $(SQL "select code from tickets where id=$A"); do api $API/api/partner/tickets/$i; done` | cinco linhas `404 {"error":"ticket_not_found"}` |
| IT-20 | Compra pela API com o e-mail e até o cookie do participante não se vincula à conta | `U=$(novo "Conta $S" 5); api -b $T/p -H 'Content-Type: application/json' -d '{"buyerEmail":"participante@catraca.local","cardNumber":"4000000000000001"}' $API/api/partner/events/$U/purchases; PC=$(J code); compra p $U 4000000000000001; WC=$(COD $U); curl -s -b $T/p $WEB/meus-ingressos > $T/m; grep -cF "$PC" $T/m; grep -cF "$WC" $T/m; SQL "select channel, user_id is null from tickets where code='$PC'"` | `202 ...`; `303`; `0`; `1`; `partner\|t` |
| IT-21 | Compra pela API ocupa vaga para a vitrine, a recusa libera e a compra da vitrine ocupa vaga para a API | `H=$(novo "Canais $S" 1); post $H "$(corpo 0002)"; I=$(J ticketId); compra p $H 4000000000000001; curl -s -b $T/p $WEB/eventos/$H \| grep -c 'Ingressos esgotados'; ev $H; sleep 6; st $I; ev $H; curl -s -b $T/p $WEB/eventos/$H \| grep -c "action=\"/eventos/$H/comprar\""; compra p $H 4000000000000001; ev $H; post $H "$OK"; N $H` | `202 ...`; `409`; ≥ 1; `"availableSeats":0`; `declined`; `"availableSeats":1`; `1`; `303`; `"availableSeats":0`; `409 {"error":"sold_out"}`; `2` |
| IT-22 | Compra pela API segue o gateway pelo final do cartão, e a consulta devolve o status atual dos dois canais (cerca de 45 s) | `J5=$(novo "Gateway $S" 6); ids=(); for c in 0001 0002 0003 0004 1234; do post $J5 "$(corpo $c)" >/dev/null; ids+=($(J ticketId)); done; compra p $J5 4000000000000001; ids+=($(ID $J5)); ver() { for i in "${ids[@]}"; do st $i; done \| xargs; }; ver; sleep 6; ver; sleep 35; ver; ev $J5` | `303`; `pending pending pending pending pending pending`; `confirmed declined pending pending declined confirmed`; `confirmed declined confirmed declined declined confirmed`; item com `"availableSeats":3` |

Nas células da tabela, `\|` representa o caractere `|` (escape do Markdown): ao copiar do texto bruto, remover a barra invertida.

## Mapeamento

XF-04 e XF-05 são os critérios cross-feature em que F04 consome F02 e F03; os demais que envolvem F04 ficam nos contratos das consumidoras.

| Critério | Itens |
|---|---|
| F04.1 | IT-01, IT-02, IT-03 |
| F04.2 | IT-04, IT-05, IT-07 |
| F04.3 | IT-08 |
| F04.4 | IT-09, IT-10, IT-12 |
| F04.5 | IT-11, IT-13 |
| F04.6 | IT-14, IT-16 |
| F04.7 | IT-15, IT-16 |
| F04.8 | IT-17, IT-18 |
| F04.9 | IT-19 |
| F04.10 | IT-20 |
| XF-04 | IT-06 |
| XF-05 | IT-21, IT-22 |
