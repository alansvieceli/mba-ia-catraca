# Contrato: F05 Check-in e painel

O que o avaliador exercita para aprovar F05. Critérios no [PRD](../../prd.md); decisões na [spec](spec.md). Um item é aprovado quando a saída observada é a da coluna "Esperado".

## Pré-requisitos de ambiente

- Linux, macOS ou WSL com Docker, Git, Node.js LTS e `curl`; porta 3000 livre.
- Na raiz do clone, `npm run up` (modo padrão, sem `GATEWAY_DELAY_FACTOR`; termina com o produto pronto e a seed carregada). Ao final, `npm run down`.
- Contas da seed, senha `catraca123`: `organizador.a@catraca.local`, `organizador.b@catraca.local`, `participante@catraca.local`.
- Chave de parceiro padrão: `catraca-parceiro-dev` (nenhum item de F05 a usa).
- O roteiro não depende da API de parceiros nem da ação de cancelar: a venda do canal `partner` é feita pelo serviço de compra, e evento cancelado e ingresso estornado são montados direto no banco.
- Executar os itens em ordem, um de cada vez, no mesmo shell bash, depois deste preparo (nomes novos a cada execução, para o roteiro poder ser repetido sobre o mesmo banco).
```bash
export WEB=http://localhost:3000
T=$(mktemp -d)
S=$(date +%s)
D=$(node -e "console.log(new Date(Date.now()+40*864e5).toISOString().slice(0,10)+'T21:00')")
SQL() { docker compose exec -T db psql -U postgres -tAc "$1" </dev/null; }
# sessões: a (organizador A), b (organizador B), p (participante da seed); "anon" não tem sessão
for u in a:organizador.a b:organizador.b p:participante; do curl -s -c $T/${u%:*} -o /dev/null -d "email=${u#*:}@catraca.local&senha=catraca123" $WEB/entrar; done
# eventos do organizador A (com O=b na frente, do B). rascunho|novo <nome> <lotacao> [preco] imprimem o id; novo também publica
rascunho() { curl -s -b $T/${O:-a} -o /dev/null --data-urlencode "nome=$1" -d "inicio=$D" -d local=Bar -d "lotacao=$2" --data-urlencode "preco=${3:-100,00}" $WEB/organizador/eventos; SQL "select id from events where name='$1' order by id desc limit 1"; }
novo() { local i; i=$(rascunho "$@"); curl -s -b $T/${O:-a} -X POST -o /dev/null $WEB/organizador/eventos/$i/publicar; echo "$i"; }
# edita <evento> <nome> <lotacao> <preco>
edita() { curl -s -b $T/a -o /dev/null -w '%{http_code}\n' --data-urlencode "nome=$2" -d "inicio=$D" -d local=Bar -d "lotacao=$3" --data-urlencode "preco=$4" $WEB/organizador/eventos/$1; }
CANCELA() { SQL "update events set status='cancelled' where id=$1"; }
# compra pela vitrine (canal web): compra <sessao> <evento> <cartao>; imprime o status
compra() { curl -s -b "$T/$1" -o /dev/null -w '%{http_code}\n' -d "cartao=$3" $WEB/eventos/$2/comprar; }
# compra no canal parceiro pelo serviço de compra: buy <evento> <4 últimos dígitos>; imprime o código
buy() { docker compose exec -T -e E="$1" -e F="$2" app node --input-type=module -e "const { purchase } = await import('./src/tickets.js'); const r = await purchase({ eventId: process.env.E, cardNumber: '400000000000' + process.env.F, channel: 'partner', buyerEmail: 'carga@example.com' }); console.log(r.ticket?.code ?? r.error); process.exit(0)" </dev/null; }
COD() { SQL "select code from tickets where event_id=$1 order by id desc limit 1"; }
# ingresso inserido direto no banco, sem resposta do gateway por 1 hora; imprime o código
# ING <evento> <status> [canal] [centavos] [marca de check-in: expressão SQL]
ING() { local u=null; [ "${3:-partner}" = web ] && u="(select id from users where email='participante@catraca.local')"; SQL "insert into tickets(event_id,channel,user_id,status,code,price_cents,gateway_result,resolve_at,checked_in_at) values ($1,'${3:-partner}',$u,'$2','K'||upper(substr(md5(random()::text),1,7)),${4:-100},'confirmed',now()+interval '1 hour',${5:-null}) returning code" | head -1; }
# status e se há marca de check-in; instante da marca; ingressos marcados no evento
MARC() { SQL "select status, checked_in_at is not null from tickets where code='$1'"; }
HORA() { SQL "select checked_in_at from tickets where code='$1'"; }
MARCADOS() { SQL "select count(*) from tickets where event_id=$1 and checked_in_at is not null"; }
# mensagem do check-in e linhas do painel contidas em um arquivo HTML
MSG() { sed -n 's/.*id="checkin-resultado"[^>]*>\([^<]*\)<.*/\1/p' "$1"; }
LINHAS() { sed -n '/<table id="painel">/,/<\/table>/s/.*<th[^>]*>\([^<]*\)<\/th><td>\([^<]*\)<\/td>.*/\1=\2/p' "$1" | paste -sd';' -; }
# envia <evento> <sessao> <argumentos do curl>: POST no check-in; imprime status e mensagem; corpo em $T/r
envia() { local e=$1 u=$2 s; shift 2; : > $T/r; s=$(curl -s -m 30 -b "$T/$u" -o $T/r -w '%{http_code}' "$@" $WEB/organizador/eventos/$e/checkin); echo "$s $(MSG $T/r)"; }
# chk <evento> <codigo> [sessao]
chk() { envia $1 ${3:-a} --data-urlencode "codigo=$2"; }
# painel <evento>: os números da página de gestão vista pelo organizador A; val <evento> <nome>: um deles
painel() { : > $T/g; curl -s -m 30 -b $T/a -o $T/g $WEB/organizador/eventos/$1; LINHAS $T/g; }
val() { painel $1 | tr ';' '\n' | sed -n "s/^$2=//p"; }
# em segundo plano: trava a linha do evento, executa o SQL e só confirma a transação 5 s depois; retorna com a trava ativa
segura() { SQL "begin; select 1 from events where id=$1 for update; $2; select pg_sleep(5); commit" >/dev/null & for _ in $(seq 50); do [ "$(SQL "select count(*) from pg_stat_activity where wait_event='PgSleep'")" = 1 ] && return; sleep 0.2; done; echo 'trava não obtida'; }
# evento M dos itens do painel, lotação 40: 5 confirmados (2 com check-in), 3 pendentes, 6 recusados, 7 cancelados, 4 estornados (1 com check-in)
M=$(novo "Painel $S" 40)
{ ING $M confirmed web 10000 'now()'; ING $M confirmed partner 15000 'now()'; ING $M confirmed web 100050; ING $M confirmed partner 20000; ING $M confirmed partner 5000
  for c in web partner partner; do ING $M pending $c 77700; done
  for _ in 1 2 3 4 5 6; do ING $M declined partner 77700; done
  for _ in 1 2 3 4 5 6 7; do ING $M cancelled partner 77700; done
  ING $M refunded web 77700 'now()'; for c in web partner partner; do ING $M refunded $c 77700; done; } >/dev/null
SQL "select count(*) from tickets where event_id=$M"   # 25
```

## Itens

| IT-NN | Descrição | Como verificar (comando `bash` ou efeito) | Esperado |
|---|---|---|---|
| IT-01 | A página de gestão tem o campo de check-in e o painel em rascunho, publicado e cancelado, sem mensagem antes do envio | `R=$(rascunho "Campo $S" 5); P=$(novo "Campo pub $S" 5); X=$(novo "Campo canc $S" 5); CANCELA $X; for e in $R $P $X; do curl -s -b $T/a -o $T/r -w '%{http_code} ' $WEB/organizador/eventos/$e; echo "$(grep -c "action=\"/organizador/eventos/$e/checkin\"" $T/r) $(grep -c 'name="codigo"' $T/r) $(grep -c 'id="painel"' $T/r) $(grep -c 'id="checkin-resultado"' $T/r)"; done` | `UPDATE 1`; três linhas `200 1 1 1 0` |
| IT-02 | Espaços nas pontas são ignorados e minúsculas valem como maiúsculas | `N1=$(novo "Norma $S" 5); K=$(ING $N1 confirmed); chk $N1 "  $(echo $K \| tr A-Z a-z)  "; MARC $K` | `200 Entrada liberada`; `confirmed\|t` |
| IT-03 | "Ingresso inválido para este evento": código inexistente, de outro evento (do mesmo dono ou de outro), vazio, ausente, repetido ou com caractere nulo, inclusive em evento cancelado | `A1=$(novo "Inv um $S" 5); A2=$(novo "Inv dois $S" 5); B1=$(O=b novo "Inv de B $S" 5); Y=$(ING $A1 confirmed); X1=$(ING $A2 confirmed); X2=$(ING $A2 pending); X3=$(ING $B1 confirmed web); for c in ZZZZZZZZ $X1 $X2 $X3 ''; do chk $A1 "$c"; done; envia $A1 a -d x=1; envia $A1 a -d "codigo=$Y&codigo=$Y"; envia $A1 a -X POST; envia $A1 a -d 'codigo=%00'; CANCELA $A1; chk $A1 $X1; chk $A1 ZZZZZZZZ; MARCADOS $A1; MARCADOS $A2; MARCADOS $B1` | nove linhas `200 Ingresso inválido para este evento`; `UPDATE 1`; mais duas linhas iguais; `0` três vezes |
| IT-04 | "Evento cancelado" vem antes de não confirmado, já utilizado e liberação, sem gravar marca | `C=$(novo "Canc $S" 9); ks=(); for s in pending declined cancelled refunded confirmed; do ks+=($(ING $C $s)); done; ks+=($(ING $C confirmed partner 100 'now()')); CANCELA $C; for k in "${ks[@]}"; do chk $C $k; done; MARCADOS $C` | `UPDATE 1`; seis linhas `200 Evento cancelado`; `1` |
| IT-05 | "Ingresso não confirmado" para cada status não confirmado, antes de já utilizado | `U=$(novo "Status $S" 20); for s in pending declined cancelled refunded; do for m in null 'now()'; do chk $U $(ING $U $s partner 100 $m); done; done; MARCADOS $U` | oito linhas `200 Ingresso não confirmado`; `4` |
| IT-06 | "Ingresso já utilizado" para confirmado com marca, sem sobrescrever o instante | `J=$(novo "Usado $S" 5); K=$(ING $J confirmed partner 100 "now()-interval '1 day'"); H=$(HORA $K); chk $J $K; chk $J $K; [ -n "$H" ] && [ "$(HORA $K)" = "$H" ]; echo $?; MARC $K` | `200 Ingresso já utilizado` duas vezes; `0`; `confirmed\|t` |
| IT-07 | "Entrada liberada" nos dois canais: grava a marca, mantém o status e vale uma vez | `L=$(novo "Libera $S" 5); for c in web partner; do K=$(ING $L confirmed $c); MARC $K; chk $L $K; MARC $K; H=$(HORA $K); chk $L $K; [ -n "$H" ] && [ "$(HORA $K)" = "$H" ]; echo $?; done` | para cada canal: `confirmed\|f`; `200 Entrada liberada`; `confirmed\|t`; `200 Ingresso já utilizado`; `0` |
| IT-08 | 20 envios simultâneos do mesmo código liberam uma entrada só | `R=$(novo "Fila $S" 5); K=$(ING $R confirmed); seq 20 \| xargs -P 20 -I{} curl -s -m 30 -b $T/a -o $T/c{} --data-urlencode "codigo=$K" $WEB/organizador/eventos/$R/checkin; for f in $T/c*; do MSG $f; done \| sort \| uniq -c; MARC $K` | `1 Entrada liberada`; `19 Ingresso já utilizado`; `confirmed\|t` |
| IT-09 | O check-in espera a transação em andamento no evento: outro check-in do mesmo ingresso ou um cancelamento | `W=$(novo "Espera $S" 5); K=$(ING $W confirmed); segura $W "update tickets set checked_in_at=now() where code='$K'"; chk $W $K; wait; K2=$(ING $W confirmed); segura $W "update events set status='cancelled' where id=$W"; chk $W $K2; wait; MARC $K2` | `200 Ingresso já utilizado`; `200 Evento cancelado`; `confirmed\|f` |
| IT-10 | Confirmados inclui os que já passaram pelo check-in, dos dois canais | `val $M Confirmados` | `5` |
| IT-11 | Pendentes | `val $M Pendentes` | `3` |
| IT-12 | Check-ins conta só confirmados com marca (estornado com marca fica fora) | `val $M Check-ins` | `2` |
| IT-13 | Vagas disponíveis: lotação menos pendentes e confirmados; `0` em evento cancelado, com ou sem ingresso ocupando vaga | `val $M 'Vagas disponíveis'; Z=$(novo "Vagas $S" 5); val $Z 'Vagas disponíveis'; CANCELA $Z; val $Z 'Vagas disponíveis'; Z2=$(novo "Vagas dois $S" 5); ING $Z2 confirmed >/dev/null; val $Z2 'Vagas disponíveis'; CANCELA $Z2; val $Z2 'Vagas disponíveis'` | `32`; `5`; `UPDATE 1`; `0`; `4`; `UPDATE 1`; `0` |
| IT-14 | Receita soma o valor pago só pelos confirmados, em reais; evento sem venda mostra o painel zerado | `val $M Receita; N0=$(novo "Sem venda $S" 3); painel $N0` | `R$ 1.500,50`; `Confirmados=0;Pendentes=0;Check-ins=0;Vagas disponíveis=3;Receita=R$ 0,00;Estornados=0` |
| IT-15 | Estornados | `val $M Estornados` | `4` |
| IT-16 | O check-in conta em Check-ins na própria resposta e na recarga, sem mudar os outros números (depois de IT-10 a IT-15) | `painel $M; K=$(SQL "select code from tickets where event_id=$M and status='confirmed' and checked_in_at is null limit 1"); chk $M $K; LINHAS $T/r; painel $M; MARC $K` | `Confirmados=5;Pendentes=3;Check-ins=2;Vagas disponíveis=32;Receita=R$ 1.500,50;Estornados=4`; `200 Entrada liberada`; duas vezes a mesma linha com `Check-ins=3`; `confirmed\|t` |
| IT-17 | Painel de evento cancelado depois do estorno: tudo zerado e Estornados com o que estava confirmado | `Q=$(novo "Estorno $S" 5 50,00); ING $Q refunded partner 5000 'now()' >/dev/null; ING $Q cancelled >/dev/null; ING $Q declined >/dev/null; CANCELA $Q; painel $Q` | `UPDATE 1`; `Confirmados=0;Pendentes=0;Check-ins=0;Vagas disponíveis=0;Receita=R$ 0,00;Estornados=1` |
| IT-18 | Vendas dos canais `web` e `partner` pelo serviço de compra, com mudança de preço: Receita R$ 350,00 (cerca de 20 s) | `E1=$(novo "E1 $S" 2 100,00); compra p $E1 4000000000000001; C1=$(COD $E1); C2=$(buy $E1 0002); sleep 6; T3=$(buy $E1 0001); sleep 6; edita $E1 "E1 $S" 1 100,00; edita $E1 "E1 $S" 3 150,00; T4=$(buy $E1 0001); sleep 6; SQL "select channel, price_cents, status from tickets where event_id=$E1 order by id"; painel $E1` | `303`; `422`; `303`; `web\|10000\|confirmed`, `partner\|10000\|declined`, `partner\|10000\|confirmed` e `partner\|15000\|confirmed`; `Confirmados=3;Pendentes=0;Check-ins=0;Vagas disponíveis=0;Receita=R$ 350,00;Estornados=0` |
| IT-19 | Check-in dos ingressos vendidos pelo serviço, e código vendido para outro evento é inválido (depois de IT-18) | `for k in $C1 $C1 $C2 ZZZZZZZZ; do chk $E1 $k; done; E2=$(O=b novo "E2 $S" 1 20,00); C3=$(buy $E2 0001); sleep 6; chk $E1 $C3; MARC $C3; painel $E1; chk $E1 $T4; painel $E1` | `200 Entrada liberada`; `200 Ingresso já utilizado`; `200 Ingresso não confirmado`; `200 Ingresso inválido para este evento` duas vezes; `confirmed\|f`; `Confirmados=3;Pendentes=0;Check-ins=1;Vagas disponíveis=0;Receita=R$ 350,00;Estornados=0`; `200 Entrada liberada`; a mesma linha com `Check-ins=2` |
| IT-20 | O dono chega ao check-in e ao painel pela lista; outro organizador recebe 404 sem dados e não registra check-in (depois de IT-19) | `curl -s -b $T/a $WEB/organizador \| grep -c "href=\"/organizador/eventos/$E1\""; V() { grep -cE "E1 $S\|id=\"painel\"\|Confirmados\|Receita\|350,00\|$C1\|$T3" $T/r; }; curl -s -b $T/b -o $T/r -w '%{http_code}\n' $WEB/organizador/eventos/$E1; V; chk $E1 $T3 b; V; MARC $T3` | ≥ 1; `404`; `0`; `404` sem mensagem; `0`; `confirmed\|f` |
| IT-21 | Participante e visitante não veem dados nem registram check-in (depois de IT-20) | `for u in p anon; do curl -s -b $T/$u -o $T/r -w '%{http_code} %{redirect_url}\n' $WEB/organizador/eventos/$E1; V; chk $E1 $T3 $u; V; done; MARC $T3; chk $E1 $T3` | participante: `403`, `0`, `403` sem mensagem, `0`; visitante: `303 http://localhost:3000/entrar`, `0`, `303` sem mensagem, `0`; `confirmed\|f`; `200 Entrada liberada` |

Nas células da tabela, `\|` representa o caractere `|` (escape do Markdown): ao copiar do texto bruto, remover a barra invertida.

## Mapeamento

XF-06 e XF-07 são os critérios cross-feature em que F05 consome F02 e F03; os demais que envolvem F05 ficam nos contratos das consumidoras.

| Critério | Itens |
|---|---|
| F05.1 | IT-01, IT-02, IT-03 |
| F05.2 | IT-03, IT-04, IT-05, IT-06, IT-07, IT-08, IT-09 |
| F05.3 | IT-06, IT-07, IT-08, IT-16 |
| F05.4 | IT-10, IT-11, IT-12, IT-15, IT-16, IT-17 |
| F05.5 | IT-13, IT-17 |
| F05.6 | IT-14, IT-17, IT-18 |
| F05.7 | IT-20, IT-21 |
| XF-06 | IT-01, IT-16, IT-20 |
| XF-07 | IT-18, IT-19 |
