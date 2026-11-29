# Contrato: F06 Cancelamento

O que o avaliador exercita para aprovar F06. Critérios no [PRD](../../prd.md); decisões na [spec](spec.md). Um item é aprovado quando a saída observada é a da coluna "Esperado".

## Pré-requisitos de ambiente

- Linux, macOS ou WSL com Docker, Git, Node.js LTS e `curl`; porta 3000 livre.
- Na raiz do clone, `npm run up` (modo padrão, sem `GATEWAY_DELAY_FACTOR` e sem `PARTNER_API_KEY` no ambiente; termina com o produto pronto e a seed carregada). Ao final, `npm run down`.
- Contas da seed, senha `catraca123`: `organizador.a@catraca.local`, `organizador.b@catraca.local`, `participante@catraca.local`.
- Chave de parceiro padrão: `catraca-parceiro-dev`.
- Executar os itens em ordem, um de cada vez, no mesmo shell bash, depois deste preparo (nomes novos a cada execução, para o roteiro poder ser repetido sobre o mesmo banco). IT-14 e IT-16 usam os prazos do modo padrão (cerca de 50 s cada) e IT-17 roda os gates.

```bash
export WEB=http://localhost:3000
export API=$WEB
export KEY=catraca-parceiro-dev
T=$(mktemp -d)
S=$(date +%s)
D=$(node -e "console.log(new Date(Date.now()+40*864e5).toISOString().slice(0,10)+'T21:00')")
SQL() { docker compose exec -T db psql -U postgres -tAc "$1" </dev/null; }
# sessões: a (organizador A), b (organizador B), p (participante da seed); "anon" não tem sessão
for u in a:organizador.a b:organizador.b p:participante; do curl -s -c $T/${u%:*} -o /dev/null -d "email=${u#*:}@catraca.local&senha=catraca123" $WEB/entrar; done
# eventos do organizador A. rascunho|novo <nome> <lotacao> [preco] imprimem o id; novo também publica
rascunho() { curl -s -b $T/a -o /dev/null --data-urlencode "nome=$1" -d "inicio=$D" -d local=Bar -d "lotacao=$2" --data-urlencode "preco=${3:-100,00}" $WEB/organizador/eventos; SQL "select id from events where name='$1' order by id desc limit 1"; }
publica() { curl -s -b $T/a -o $T/r -w '%{http_code}\n' -X POST $WEB/organizador/eventos/$1/publicar; }
novo() { local i; i=$(rascunho "$@"); publica "$i" >/dev/null; echo "$i"; }
# edita <evento> <nome> <lotacao> <preco>: imprime o status; corpo em $T/r
edita() { : > $T/r; curl -s -m 30 -b $T/a -o $T/r -w '%{http_code}\n' --data-urlencode "nome=$2" -d "inicio=$D" -d local=Bar -d "lotacao=$3" --data-urlencode "preco=$4" $WEB/organizador/eventos/$1; }
# cancela <evento> [sessao]: a ação de cancelar; imprime status e destino; corpo em $T/r
cancela() { : > $T/r; curl -s -m 10 -b "$T/${2:-a}" -X POST -o $T/r -w '%{http_code} %{redirect_url}\n' $WEB/organizador/eventos/$1/cancelar; }
# pag <evento>: status da página de gestão e quantos formulários de edição, publicação e cancelamento ela tem; corpo em $T/g
pag() { : > $T/g; curl -s -b $T/a -o $T/g -w '%{http_code}' $WEB/organizador/eventos/$1; for a in '' /publicar /cancelar; do printf ' %s' $(grep -c "action=\"/organizador/eventos/$1$a\"" $T/g); done; echo; }
EV() { SQL "select status from events where id=$1"; }
LINHA() { SQL "select name, location, starts_at, capacity, price_cents, status from events where id=$1"; }
N() { SQL "select count(*) from tickets where event_id=$1"; }
COD() { SQL "select code from tickets where event_id=$1 order by id desc limit 1"; }
ID() { SQL "select id from tickets where event_id=$1 order by id desc limit 1"; }
ST() { SQL "select status from tickets where code='$1'"; }
# ingresso inserido direto no banco, sem resposta do gateway por 1 hora; imprime o código
# ING <evento> <status> [canal] [marca de check-in: expressão SQL]
ING() { local u=null; [ "${3:-partner}" = web ] && u="(select id from users where email='participante@catraca.local')"; SQL "insert into tickets(event_id,channel,user_id,status,code,price_cents,gateway_result,resolve_at,checked_in_at) values ($1,'${3:-partner}',$u,'$2','K'||upper(substr(md5(random()::text),1,7)),100,'confirmed',now()+interval '1 hour',${4:-null}) returning code" | head -1; }
# em segundo plano: abre uma transação, executa o SQL e só a confirma 5 s depois; retorna com as travas ativas
segura() { SQL "begin; $1; select pg_sleep(5); commit" >/dev/null & for _ in $(seq 50); do [ "$(SQL "select count(*) from pg_stat_activity where wait_event='PgSleep'")" = 1 ] && return; sleep 0.2; done; echo 'trava não obtida'; }
# espera (no máximo 40 consultas) o evento ter <n> ingressos confirmados; imprime quantos tem
confirma() { local c; for _ in $(seq 40); do c=$(SQL "select count(*) from tickets where event_id=$1 and status='confirmed'"); [ "$c" = "$2" ] && break; sleep 0.2; done; echo "$c"; }
# espera completar 46 s desde o instante <segundos desde 1970>
passa45() { local r=$(( $1 + 46 - $(date +%s) )); [ $r -le 0 ] || sleep $r; }
# compra pela vitrine: compra <sessao> <evento> <cartao>; imprime o status
compra() { curl -s -b "$T/$1" -o /dev/null -w '%{http_code}\n' -d "cartao=$3" $WEB/eventos/$2/comprar; }
# rótulo do ingresso <codigo> em "Meus ingressos" do participante
rotulo() { curl -s -b $T/p $WEB/meus-ingressos | grep -F "$1" | grep -owE 'pendente|confirmado|recusado|cancelado|estornado' | head -1; }
# API de parceiros. api <argumentos do curl>: imprime status e corpo; corpo em $T/r
api() { : > $T/r; curl -s -m 10 -H "X-Api-Key: $KEY" -o $T/r -w '%{http_code} ' "$@"; cat $T/r; echo; }
# post <evento> <4 últimos dígitos>: compra pela API
post() { api -H 'Content-Type: application/json' --data-binary "{\"buyerEmail\":\"ana@example.com\",\"cardNumber\":\"400000000000$2\"}" $API/api/partner/events/$1/purchases; }
# consulta <ingresso>: status e checkedIn pela API
consulta() { api $API/api/partner/tickets/$1 >/dev/null; node -p 'const b = JSON.parse(require("fs").readFileSync(process.argv[1])); `${b.status} ${b.checkedIn}`' $T/r; }
# ev <id>: "presente" ou "ausente" na listagem da API
ev() { curl -s -m 10 -H "X-Api-Key: $KEY" $API/api/partner/events | node -e 'console.log(JSON.parse(require("fs").readFileSync(0)).some(x => x.id === process.argv[1]) ? "presente" : "ausente")' "$1"; }
# check-in: chk <evento> <codigo> imprime status e mensagem. painel <evento>: os números da página de gestão
MSG() { sed -n 's/.*id="checkin-resultado"[^>]*>\([^<]*\)<.*/\1/p' "$1"; }
chk() { local s; : > $T/r; s=$(curl -s -m 30 -b $T/a -o $T/r -w '%{http_code}' --data-urlencode "codigo=$2" $WEB/organizador/eventos/$1/checkin); echo "$s $(MSG $T/r)"; }
painel() { : > $T/g; curl -s -m 30 -b $T/a -o $T/g $WEB/organizador/eventos/$1; sed -n '/<table id="painel">/,/<\/table>/s/.*<th[^>]*>\([^<]*\)<\/th><td>\([^<]*\)<\/td>.*/\1=\2/p' $T/g | paste -sd';' -; }
```

## Itens

| IT-NN | Descrição | Como verificar (comando `bash` ou efeito) | Esperado |
|---|---|---|---|
| IT-01 | A ação de cancelar só aparece no evento publicado | `R=$(rascunho "Botao ras $S" 5); P=$(novo "Botao pub $S" 5); pag $R; grep -c 'Cancelar evento' $T/g; pag $P; grep -c 'Cancelar evento' $T/g` | `200 1 1 0`; `0`; `200 1 0 1`; ≥ 1 |
| IT-02 | Rascunho e evento inexistente não podem ser cancelados (depois de IT-01) | `cancela $R; grep -c 'Só evento publicado pode ser cancelado' $T/r; EV $R; cancela 999999999; cancela abc` | `409`; ≥ 1; `draft`; `404` duas vezes |
| IT-03 | O dono cancela o evento publicado, e a página passa a não oferecer edição, publicação nem cancelamento; check-in e painel continuam (depois de IT-01) | `cancela $P; EV $P; pag $P; grep -c 'Cancelado' $T/g; grep -cE 'name="preco"\|Cancelar evento' $T/g; grep -c 'name="codigo"' $T/g; grep -c 'id="painel"' $T/g` | `303 http://localhost:3000/organizador/eventos/` seguido do id de P; `cancelled`; `200 0 0 0`; ≥ 1; `0`; `1`; `1` |
| IT-04 | O servidor rejeita editar (com corpo válido ou não), publicar e cancelar de novo (depois de IT-03) | `A=$(LINHA $P); edita $P "Outro $S" 9 1,00; grep -c 'Evento cancelado não pode ser alterado' $T/r; edita $P '' 0 abc; publica $P; grep -c 'Evento cancelado não pode ser alterado' $T/r; cancela $P; grep -c 'Só evento publicado pode ser cancelado' $T/r; [ -n "$A" ] && [ "$(LINHA $P)" = "$A" ]; echo $?; EV $P` | `409`; ≥ 1; `409`; `409`; ≥ 1; `409`; ≥ 1; `0`; `cancelled` |
| IT-05 | 10 cancelamentos simultâneos: um só age | `C=$(novo "Dez $S" 5); K=$(ING $C confirmed); seq 10 \| xargs -P 10 -I{} curl -s -m 30 -b $T/a -X POST -o /dev/null -w '%{http_code}\n' $WEB/organizador/eventos/$C/cancelar \| sort \| uniq -c; EV $C; ST $K` | `1 303`; `9 409`; `cancelled`; `refunded` |
| IT-06 | Uma edição que chega durante um cancelamento não grava | `W=$(novo "Edita $S" 5); A=$(SQL "select name, capacity, price_cents from events where id=$W"); segura "update events set status='cancelled' where id=$W"; edita $W "Depois $S" 9 1,00; wait; [ -n "$A" ] && [ "$(SQL "select name, capacity, price_cents from events where id=$W")" = "$A" ]; echo $?; EV $W` | `409`; `0`; `cancelled` |
| IT-07 | Logo na resposta do cancelamento: confirmados (com ou sem check-in) estornados, pendentes cancelados, recusado intacto, outro evento intacto | `X=$(novo "Todos $S" 9); Y=$(novo "Vizinho $S" 9); ING $X confirmed web >/dev/null; ING $X confirmed partner 'now()' >/dev/null; ING $X pending web >/dev/null; ING $X pending >/dev/null; ING $X declined >/dev/null; ING $Y confirmed >/dev/null; ING $Y pending >/dev/null; cancela $X; SQL "select status, channel, checked_in_at is not null from tickets where event_id=$X order by id"; SQL "select status from tickets where event_id=$Y order by id"; EV $Y` | `303 ...` (em menos de 10 s); `refunded\|web\|f`, `refunded\|partner\|t`, `cancelled\|web\|f`, `cancelled\|partner\|f`, `declined\|partner\|f`; `confirmed`, `pending`; `published` |
| IT-08 | Resposta do gateway gravada no meio do cancelamento: nenhum ingresso fica confirmado. A transação em segundo plano faz o papel do laço, aprovando um pendente e recusando outro enquanto o cancelamento já está em andamento | `Z=$(novo "Corrida $S" 9); K1=$(ING $Z pending); K2=$(ING $Z confirmed); K3=$(ING $Z pending); K4=$(ING $Z pending); segura "update tickets set status = case code when '$K1' then 'confirmed' else 'declined' end where code in ('$K1','$K4') and status = 'pending'"; cancela $Z; wait; for k in $K1 $K2 $K3 $K4; do ST $k; done; EV $Z` | `303 ...`; `refunded`, `refunded`, `cancelled`, `declined`; `cancelled` |
| IT-09 | Compra em andamento: a que já segura o evento é cancelada junto; a que chega durante o cancelamento é recusada | `V=$(novo "Compra um $S" 5); segura "select 1 from events where id=$V for update; insert into tickets(event_id,channel,status,code,price_cents,gateway_result,resolve_at) values ($V,'partner','pending','V'\|\|upper(substr(md5(random()::text),1,7)),100,'confirmed',now()+interval '1 hour')"; cancela $V; wait; SQL "select status from tickets where event_id=$V"; V2=$(novo "Compra dois $S" 5); segura "update events set status='cancelled' where id=$V2"; post $V2 0001; wait; N $V2` | `303 ...`; `cancelled`; `404 {"error":"event_not_available"}`; `0` |
| IT-10 | Falha na mudança dos ingressos desfaz o cancelamento inteiro (um gatilho temporário no banco provoca o erro) | `Q=$(novo "Falha $S" 5); K1=$(ING $Q confirmed); K2=$(ING $Q pending); SQL "create function falha_f06() returns trigger language plpgsql as 'begin raise exception ''falha provocada''; end'; create trigger falha_f06 before update on tickets for each row when (new.event_id = $Q) execute function falha_f06()" >/dev/null; cancela $Q; EV $Q; ST $K1; ST $K2; SQL "drop trigger falha_f06 on tickets; drop function falha_f06()" >/dev/null; cancela $Q; EV $Q; ST $K1; ST $K2` | `500`; `published`, `confirmed`, `pending`; `303 ...`; `cancelled`, `refunded`, `cancelled` |
| IT-11 | O cancelado sai da vitrine, não aceita compra e tem zero vagas, mesmo com lotação sobrando | `E=$(novo "Vitrine $S" 5); V() { curl -s $WEB/ \| grep -c "href=\"/eventos/$E\""; curl -s -o /dev/null -w '%{http_code}\n' $WEB/eventos/$E; }; V; cancela $E; V; compra p $E 4000000000000001; N $E; docker compose exec -T -e E=$E app node --input-type=module -e "const { purchase, availableSeats } = await import('./src/tickets.js'); const r = await purchase({ eventId: process.env.E, cardNumber: '4000000000000001', channel: 'partner', buyerEmail: 'ana@example.com' }); console.log(r.error, await availableSeats(process.env.E)); process.exit(0)" </dev/null; N $E` | ≥ 1 e `200`; `303 ...`; `0` e `404`; `404`; `0`; `event_not_available 0`; `0` |
| IT-12 | API: o cancelado sai da listagem, recusa compra e informa estornados e cancelados, com `checkedIn` preservado | `L=$(novo "Parceiro $S" 5); ev $L; post $L 0001; I1=$(ID $L); C1=$(COD $L); post $L 0001; I2=$(ID $L); C2=$(COD $L); post $L 0003; I3=$(ID $L); C3=$(COD $L); confirma $L 2; chk $L $C2; cancela $L; ev $L; post $L 0001; N $L; for i in $I1 $I2 $I3; do consulta $i; done` | `presente`; três linhas `202` com `"status":"pending"`; `2`; `200 Entrada liberada`; `303 ...`; `ausente`; `404 {"error":"event_not_available"}`; `3`; `refunded false`, `refunded true`, `cancelled false` |
| IT-13 | Check-in e painel do cancelado (depois de IT-12) | `for k in $C1 $C2 $C3; do chk $L $k; done; painel $L` | três linhas `200 Evento cancelado`; `Confirmados=0;Pendentes=0;Check-ins=0;Vagas disponíveis=0;Receita=R$ 0,00;Estornados=2` |
| IT-14 | Modo padrão, vitrine e "Meus ingressos": estornado e cancelado, nova compra recusada, status mantidos depois do prazo do gateway (cerca de 50 s) | `M=$(novo "Meus $S" 5); compra p $M 4000000000000001; A1=$(COD $M); INI=$(date +%s); compra p $M 4000000000000003; A3=$(COD $M); confirma $M 1; rotulo $A1; rotulo $A3; cancela $M; echo $(( $(date +%s) - INI )); rotulo $A1; rotulo $A3; compra p $M 4000000000000001; passa45 $INI; rotulo $A1; rotulo $A3; N $M` | `303` duas vezes; `1`; `confirmado`; `pendente`; `303 ...`; um número menor que `30` (se for 30 ou mais, repetir o item); `estornado`; `cancelado`; `404`; `estornado`; `cancelado`; `2` |
| IT-15 | Resposta vencida depois do cancelamento não muda status, aprovando ou recusando; um evento não cancelado mostra que o laço rodou | `G=$(novo "Tarde $S" 5); H=$(novo "Controle $S" 5); G1=$(ING $G pending); G2=$(ING $G pending); G3=$(ING $G confirmed); H1=$(ING $H pending); SQL "update tickets set resolve_at = now() + interval '4 seconds', gateway_result = case code when '$G2' then 'declined' else 'confirmed' end where code in ('$G1','$G2','$G3','$H1')"; cancela $G; for k in $G1 $G2 $G3; do ST $k; done; sleep 6; for k in $G1 $G2 $G3 $H1; do ST $k; done` | `UPDATE 4`; `303 ...`; `cancelled`, `cancelled`, `refunded`; `cancelled`, `cancelled`, `refunded`, `confirmed` |
| IT-16 | Passos 12 a 14 do fluxo do brief em modo padrão (cerca de 50 s) | `E3=$(novo "E3 $S" 5 50,00); INI=$(date +%s); post $E3 0003; T5=$(ID $E3); post $E3 0001; T6=$(ID $E3); C6=$(COD $E3); confirma $E3 1; cancela $E3; echo $(( $(date +%s) - INI )); consulta $T6; consulta $T5; curl -s $WEB/ \| grep -c "href=\"/eventos/$E3\""; ev $E3; post $E3 0001; pag $E3; passa45 $INI; consulta $T5; consulta $T6; chk $E3 $C6; painel $E3` | duas linhas `202`; `1`; `303 ...`; um número menor que `30` (se for 30 ou mais, repetir o item); `refunded false`; `cancelled false`; `0`; `ausente`; `404 {"error":"event_not_available"}`; `200 0 0 0`; `cancelled false`; `refunded false`; `200 Evento cancelado`; `Confirmados=0;Pendentes=0;Check-ins=0;Vagas disponíveis=0;Receita=R$ 0,00;Estornados=1` |
| IT-17 | Passos 12 a 14 com o atraso de teste, nos gates | `grep -c GATEWAY_DELAY_FACTOR compose.test.yaml; grep -c GATEWAY compose.yaml; npm run gates > $T/gates.log 2>&1; echo $?; grep -c 'F06 passos 12 a 14' $T/gates.log` | ≥ 1; `0`; `0`; ≥ 1 |
| IT-18 | Só o dono cancela: outro organizador, participante e visitante não cancelam nem veem dados | `O=$(novo "Alheio $S" 5); K1=$(ING $O confirmed); K2=$(ING $O pending); for u in b p anon; do cancela $O $u; grep -c "Alheio $S" $T/r; done; EV $O; ST $K1; ST $K2` | `404`, `0`; `403`, `0`; `303 http://localhost:3000/entrar`, `0`; `published`; `confirmed`; `pending` |

Nas células da tabela, `\|` representa o caractere `|` (escape do Markdown): ao copiar do texto bruto, remover a barra invertida.

## Mapeamento

XF-08 a XF-11 são os critérios cross-feature em que F06 consome F02, F03, F04 e F05.

| Critério | Itens |
|---|---|
| F06.1 | IT-01, IT-02, IT-03, IT-05 |
| F06.2 | IT-03, IT-04, IT-05, IT-06 |
| F06.3 | IT-09, IT-11, IT-12, IT-16 |
| F06.4 | IT-07, IT-08, IT-09, IT-10, IT-16 |
| F06.5 | IT-08, IT-14, IT-15, IT-16, IT-17 |
| F06.6 | IT-11, IT-13, IT-16 |
| F06.7 | IT-18 |
| XF-08 | IT-03, IT-04, IT-11, IT-16, IT-17 |
| XF-09 | IT-07, IT-09, IT-14, IT-15 |
| XF-10 | IT-12, IT-16 |
| XF-11 | IT-13, IT-16 |
