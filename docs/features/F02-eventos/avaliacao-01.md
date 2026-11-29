# Avaliação 01: F02 Eventos e vitrine

- Data: 2026-11-28T23:35:44-03:00
- Commit avaliado: 8fe984c8e2013736e4eeff36afcebb9c67ba7bc6
- Ferramenta: Claude Code
- Modelo: claude-sonnet-5-5
- Contexto: subagente novo, sem histórico do implementador; id da invocação: 23029896-7bd6-4ce5-993e-fdf7ee3ab278 (id da sessão; id do subagente não exposto)

## Gates

`npm run gates`: saída 0; `# tests 58`, `# pass 58`, `# fail 0`, `# skipped 0`, `# todo 0`

Checagem de artefatos no host: `artefatos ok: 6 features, 63 critérios, 11 arestas, 2 relatórios commitados`.

## Itens

| Item | Veredito | Evidência |
|---|---|---|
| IT-01 | APROVADO | `200` e 1 link para o formulário; `200` e `5` campos |
| IT-02 | APROVADO | `303` para `/organizador/eventos/44`; id `44`; `Jazz 1795919690\|Porão 1795919690\|2\|10000\|draft\|2027-01-07 21:00`; `organizador.a@catraca.local` |
| IT-03 | APROVADO | vitrine `0`; página pública `404` com `0` ocorrências do nome |
| IT-04 | APROVADO | seis vezes `422` com contagem `1`; eventos criados `0` |
| IT-05 | APROVADO | dez vezes `422` com contagem `1`; eventos criados `0` |
| IT-06 | APROVADO | quatro `422`: a primeira "precisa estar no futuro", três "data de início válida"; eventos criados `0` |
| IT-07 | APROVADO | `422` com contagem `1` nos dois casos; eventos criados `0` |
| IT-08 | APROVADO | `303`; `123450`; `1` e `1` |
| IT-09 | APROVADO | `200`; contagens `3`, `1`, `1`, `1` |
| IT-10 | APROVADO | `303`; `Jazz II 1795919690\|Sótão 1795919690\|3\|15000\|draft\|2027-01-17 21:00` |
| IT-11 | APROVADO | cinco `422`; contagens `1` (nome) e `1` (local); `igual` |
| IT-12 | APROVADO | `303`; `published`; `1`, `1`, linha da vitrine `1`; `200`; `1`, `1`, `1` |
| IT-13 | APROVADO | `303`; `Jazz III 1795919690\|Terraço 1795919690\|4\|17550\|published\|2027-01-07 21:00`; `2`, `1`, `1`, `1`; linha da vitrine `1` |
| IT-14 | APROVADO | cinco `422`; contagens `1` (nome) e `1` (local); `igual` |
| IT-15 | APROVADO | `303`; lista de A `1` e `0`; lista de B `1` e `0` |
| IT-16 | APROVADO | `404`; `0` |
| IT-17 | APROVADO | `404`; `0`; `404`; `404`; `0`; `igual` |
| IT-18 | APROVADO | três caminhos com `visitante 303` e `participante 403`, cada um seguido de `0`; `403`; `403`; `303` para `/entrar`; `0`; `igual` |
| IT-19 | APROVADO | `303`; `UPDATE 1`; `0`; `404` |
| IT-20 | APROVADO | seis `404` |
| IT-21 | APROVADO | `303`; `/`: `1`, `1`, `0`; `/eventos/48`: `2`, `1`, `0`; gestão: `3`, `2`, `0`; lista: `1`, `0`, `0` |
| IT-22 | APROVADO | `303`; `draft\|organizador.a@catraca.local`; `303`; o mesmo; `Forj II 1795919690`; `0`; `404` |

## Evidências

Ambiente: WSL em host Windows. Conferências iniciais: `git status --porcelain` vazio, `HEAD` igual ao commit avaliado, este relatório inexistente e porta 3000 livre (`curl` com saída 7). `npm run up`: saída 0, app e banco `Healthy`. O volume do banco já existia, com eventos de execuções anteriores (visíveis na vitrine antes dos itens); os nomes de evento do roteiro são novos a cada execução, e os testes dos gates usam banco vazio próprio. O preparo e os comandos dos itens foram extraídos do texto do contrato (com `\|` convertido em `|`) para um script fora do repositório, executado com `bash` em um único shell (saída 0); ao script foi acrescentado apenas um marcador antes de cada item e um no fim. `npm run down` ao final: saída 0 e porta 3000 livre.

Preparo executado:

```bash
export WEB=http://localhost:3000
T=$(mktemp -d)
S=$(date +%s)
# data a N dias de hoje (contados no deslocamento -03:00), às 21:00, no formato do formulário
dia() { node -e "console.log(new Date(Date.now()-3*36e5+($1)*864e5).toISOString().slice(0,10)+'T21:00')"; }
# data do formulário (AAAA-MM-DDTHH:MM) no formato de exibição (DD/MM/AAAA HH:MM)
BR() { sed -E 's#(....)-(..)-(..)T(.*)#\3/\2/\1 \4#' <<<"$1"; }
D=$(dia 40); D2=$(dia 50); ONTEM=$(dia -1)
SQL() { docker compose exec -T db psql -U postgres -tAc "$1"; }
# sessões: a (organizador A), b (organizador B), p (participante)
for u in a:organizador.a b:organizador.b p:participante; do curl -s -c $T/${u%:*} -o /dev/null -d "email=${u#*:}@catraca.local&senha=catraca123" $WEB/entrar; done
# envia o formulário: evento <sessão> <caminho> <nome> <inicio> <local> <lotacao> <preco>; corpo em $T/r
evento() { curl -s -b "$T/$1" -o $T/r -w '%{http_code} %{redirect_url}\n' --data-urlencode "nome=$3" --data-urlencode "inicio=$4" --data-urlencode "local=$5" --data-urlencode "lotacao=$6" --data-urlencode "preco=$7" "$WEB$2"; }
ID() { SQL "select id from events where name='$1'"; }
LINHA() { SQL "select name, location, capacity, price_cents, status, to_char(starts_at at time zone 'America/Sao_Paulo','YYYY-MM-DD HH24:MI') from events where id=$1"; }
DONO() { SQL "select e.status, u.email from events e join users u on u.id=e.owner_id where e.id=$1"; }
```

### IT-01

```bash
curl -s -b $T/a -o $T/l -w '%{http_code}\n' $WEB/organizador; grep -c 'href="/organizador/eventos/novo"' $T/l; curl -s -b $T/a -o $T/n -w '%{http_code}\n' $WEB/organizador/eventos/novo; grep -oE 'name="(nome|inicio|local|lotacao|preco)"' $T/n | sort -u | wc -l
```

```text
200
1
200
5
```

### IT-02

```bash
evento a /organizador/eventos "Jazz $S" "$D" "Porão $S" 2 100,00; E1=$(ID "Jazz $S"); echo $E1; LINHA $E1; SQL "select u.email from events e join users u on u.id=e.owner_id where e.id=$E1"
```

```text
303 http://localhost:3000/organizador/eventos/44
44
Jazz 1795919690|Porão 1795919690|2|10000|draft|2027-01-07 21:00
organizador.a@catraca.local
```

### IT-03

```bash
curl -s -o $T/v $WEB/; grep -cF "Jazz $S" $T/v; curl -s -o $T/r -w '%{http_code}\n' $WEB/eventos/$E1; grep -cF "Jazz $S" $T/r
```

```text
0
404
0
```

### IT-04

```bash
for v in 0 -1 1.5 abc '' 99999999999; do evento a /organizador/eventos "Inv $S" "$D" Bar "$v" 10,00; grep -cF 'A lotação deve ser um número inteiro de no mínimo 1' $T/r; done; SQL "select count(*) from events where name='Inv $S'"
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
1
0
```

### IT-05

```bash
for v in 0 0,00 -5 abc 150.00 0.500 0.001 10,999 '' 999999999,00; do evento a /organizador/eventos "Inv $S" "$D" Bar 2 "$v"; grep -cF 'Informe um preço em reais maior que zero' $T/r; done; SQL "select count(*) from events where name='Inv $S'"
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
1
422 
1
422 
1
422 
1
422 
1
0
```

### IT-06

```bash
for v in "$ONTEM" 2099-02-30T10:00 abc ''; do evento a /organizador/eventos "Inv $S" "$v" Bar 2 10,00; grep -oE 'A data de início precisa estar no futuro|Informe uma data de início válida' $T/r | sort -u; done; SQL "select count(*) from events where name='Inv $S'"
```

```text
422 
A data de início precisa estar no futuro
422 
Informe uma data de início válida
422 
Informe uma data de início válida
422 
Informe uma data de início válida
0
```

### IT-07

```bash
evento a /organizador/eventos '   ' "$D" "SemNome $S" 2 10,00; grep -cF 'Informe o nome do evento' $T/r; evento a /organizador/eventos "Inv $S" "$D" '' 2 10,00; grep -cF 'Informe o local do evento' $T/r; SQL "select count(*) from events where location='SemNome $S' or name='Inv $S'"
```

```text
422 
1
422 
1
0
```

### IT-08

```bash
evento a /organizador/eventos "Preco $S" "$D" Bar 3 1.234,5; E2=$(ID "Preco $S"); SQL "select price_cents from events where id=$E2"; curl -s -b $T/a -o $T/r $WEB/organizador/eventos/$E2; grep -cF 'R$ 1.234,50' $T/r; grep -c 'value="1.234,50"' $T/r
```

```text
303 http://localhost:3000/organizador/eventos/45
123450
1
1
```

### IT-09

```bash
curl -s -b $T/a -o $T/g -w '%{http_code}\n' $WEB/organizador/eventos/$E1; grep -cF "Jazz $S" $T/g; grep -c 'Rascunho' $T/g; grep -c "action=\"/organizador/eventos/$E1\"" $T/g; grep -c "action=\"/organizador/eventos/$E1/publicar\"" $T/g
```

```text
200
3
1
1
1
```

### IT-10

```bash
evento a /organizador/eventos/$E1 "Jazz II $S" "$D2" "Sótão $S" 3 150,00; LINHA $E1
```

```text
303 http://localhost:3000/organizador/eventos/44
Jazz II 1795919690|Sótão 1795919690|3|15000|draft|2027-01-17 21:00
```

### IT-11

```bash
A=$(LINHA $E1); for c in "$ONTEM;3;150,00" "$D2;0;150,00" "$D2;3;0"; do IFS=';' read -r i l p <<<"$c"; evento a /organizador/eventos/$E1 "Outro $S" "$i" Bar "$l" "$p"; done; evento a /organizador/eventos/$E1 '   ' "$D2" Bar 3 150,00; grep -cF 'Informe o nome do evento' $T/r; evento a /organizador/eventos/$E1 "Outro $S" "$D2" '' 3 150,00; grep -cF 'Informe o local do evento' $T/r; [ "$A" = "$(LINHA $E1)" ] && echo igual
```

```text
422 
422 
422 
422 
1
422 
1
igual
```

### IT-12

```bash
curl -s -b $T/a -X POST -o /dev/null -w '%{http_code} %{redirect_url}\n' $WEB/organizador/eventos/$E1/publicar; SQL "select status from events where id=$E1"; curl -s -o $T/v $WEB/; grep -cF "Jazz II $S" $T/v; grep -c "href=\"/eventos/$E1\"" $T/v; grep -F "Jazz II $S" $T/v | grep -F "$(BR $D2)" | grep -F "Sótão $S" | grep -cF 'R$ 150,00'; curl -s -o $T/r -w '%{http_code}\n' $WEB/eventos/$E1; grep -cF 'R$ 150,00' $T/r; grep -cF "Sótão $S" $T/r; grep -cF "$(BR $D2)" $T/r
```

```text
303 http://localhost:3000/organizador/eventos/44
published
1
1
1
200
1
1
1
```

### IT-13

```bash
evento a /organizador/eventos/$E1 "Jazz III $S" "$D" "Terraço $S" 4 175,50; LINHA $E1; curl -s -o $T/r $WEB/eventos/$E1; grep -cF "Jazz III $S" $T/r; grep -cF "Terraço $S" $T/r; grep -cF 'R$ 175,50' $T/r; grep -cF "$(BR $D)" $T/r; curl -s -o $T/v $WEB/; grep -F "Jazz III $S" $T/v | grep -F "$(BR $D)" | grep -F "Terraço $S" | grep -cF 'R$ 175,50'
```

```text
303 http://localhost:3000/organizador/eventos/44
Jazz III 1795919690|Terraço 1795919690|4|17550|published|2027-01-07 21:00
2
1
1
1
1
```

### IT-14

```bash
A=$(LINHA $E1); for c in "$ONTEM;4;175,50" "$D;1.5;175,50" "$D;4;-1"; do IFS=';' read -r i l p <<<"$c"; evento a /organizador/eventos/$E1 "Outro $S" "$i" Bar "$l" "$p"; done; evento a /organizador/eventos/$E1 '   ' "$D" Bar 4 175,50; grep -cF 'Informe o nome do evento' $T/r; evento a /organizador/eventos/$E1 "Outro $S" "$D" '' 4 175,50; grep -cF 'Informe o local do evento' $T/r; [ "$A" = "$(LINHA $E1)" ] && echo igual
```

```text
422 
422 
422 
422 
1
422 
1
igual
```

### IT-15

```bash
evento b /organizador/eventos "DoB $S" "$D" Bar 1 20,00; curl -s -b $T/a -o $T/la $WEB/organizador; curl -s -b $T/b -o $T/lb $WEB/organizador; grep -cF "Jazz III $S" $T/la; grep -cF "DoB $S" $T/la; grep -cF "DoB $S" $T/lb; grep -cE "Jazz III $S|Preco $S" $T/lb
```

```text
303 http://localhost:3000/organizador/eventos/46
1
0
1
0
```

### IT-16

```bash
curl -s -b $T/b -o $T/r -w '%{http_code}\n' $WEB/organizador/eventos/$E1; grep -cE "Jazz III $S|Terraço $S|175,50" $T/r
```

```text
404
0
```

### IT-17

```bash
A=$(LINHA $E1); B=$(LINHA $E2); evento b /organizador/eventos/$E1 "Invasor $S" "$D" Bar 9 1,00; grep -cE "Jazz III $S|Terraço $S" $T/r; evento b /organizador/eventos/$E1 '' abc '' 0 0; curl -s -b $T/b -X POST -o $T/r -w '%{http_code}\n' $WEB/organizador/eventos/$E2/publicar; grep -cF "Preco $S" $T/r; [ "$A" = "$(LINHA $E1)" ] && [ "$B" = "$(LINHA $E2)" ] && echo igual
```

```text
404 
0
404 
404
0
igual
```

### IT-18

```bash
A=$(LINHA $E2); for p in /organizador /organizador/eventos/novo /organizador/eventos/$E2; do curl -s -o $T/r -w 'visitante %{http_code}\n' $WEB$p; grep -cF "Preco $S" $T/r; curl -s -b $T/p -o $T/r -w 'participante %{http_code}\n' $WEB$p; grep -cF "Preco $S" $T/r; done; evento p /organizador/eventos "Part $S" "$D" Bar 1 1,00; evento p /organizador/eventos/$E2 "Part $S" "$D" Bar 1 1,00; curl -s -X POST -o /dev/null -w '%{http_code} %{redirect_url}\n' $WEB/organizador/eventos/$E2/publicar; SQL "select count(*) from events where name='Part $S'"; [ "$A" = "$(LINHA $E2)" ] && echo igual
```

```text
visitante 303
0
participante 403
0
visitante 303
0
participante 403
0
visitante 303
0
participante 403
0
403 
403 
303 http://localhost:3000/entrar
0
igual
```

### IT-19

```bash
evento a /organizador/eventos "Canc $S" "$D" Bar 1 5,00; E3=$(ID "Canc $S"); SQL "update events set status='cancelled' where id=$E3"; curl -s -o $T/v $WEB/; grep -cF "Canc $S" $T/v; curl -s -o /dev/null -w '%{http_code}\n' $WEB/eventos/$E3
```

```text
303 http://localhost:3000/organizador/eventos/47
UPDATE 1
0
404
```

### IT-20

```bash
for i in 999999999 abc 99999999999999999999; do curl -s -o /dev/null -w '%{http_code}\n' $WEB/eventos/$i; curl -s -b $T/a -o /dev/null -w '%{http_code}\n' $WEB/organizador/eventos/$i; done
```

```text
404
404
404
404
404
404
```

### IT-21

```bash
evento a /organizador/eventos "<b>$S</b>" "$D" "<i>$S</i>" 1 5,00; E4=$(ID "<b>$S</b>"); curl -s -b $T/a -X POST -o /dev/null $WEB/organizador/eventos/$E4/publicar; for p in / /eventos/$E4 /organizador/eventos/$E4 /organizador; do curl -s -b $T/a -o $T/v "$WEB$p"; echo "$p"; grep -cF "&lt;b&gt;$S&lt;/b&gt;" $T/v; grep -cF "&lt;i&gt;$S&lt;/i&gt;" $T/v; grep -cF -e "<b>$S</b>" -e "<i>$S</i>" $T/v; done
```

```text
303 http://localhost:3000/organizador/eventos/48
/
1
1
0
/eventos/48
2
1
0
/organizador/eventos/48
3
2
0
/organizador
1
0
0
```

### IT-22

```bash
UB=$(SQL "select id from users where email='organizador.b@catraca.local'"); X="status=published&owner_id=$UB"; curl -s -b $T/a -o /dev/null -w '%{http_code}\n' --data-urlencode "nome=Forj $S" --data-urlencode "inicio=$D" -d "local=Bar&lotacao=1&preco=5,00&$X" $WEB/organizador/eventos; E5=$(ID "Forj $S"); DONO $E5; curl -s -b $T/a -o /dev/null -w '%{http_code}\n' --data-urlencode "nome=Forj II $S" --data-urlencode "inicio=$D" -d "local=Bar&lotacao=1&preco=5,00&$X" $WEB/organizador/eventos/$E5; DONO $E5; SQL "select name from events where id=$E5"; curl -s -o $T/v $WEB/; grep -cF "Forj II $S" $T/v; curl -s -o /dev/null -w '%{http_code}\n' $WEB/eventos/$E5
```

```text
303
draft|organizador.a@catraca.local
303
draft|organizador.a@catraca.local
Forj II 1795919690
0
404
```

## Resultado

- Veredito geral: APROVADO
- Itens aprovados: 22; reprovados: 0
