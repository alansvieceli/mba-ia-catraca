# Contrato: F02 Eventos e vitrine

O que o avaliador exercita para aprovar F02. Critérios no [PRD](../../prd.md); decisões na [spec](spec.md). Um item é aprovado quando a saída observada é a da coluna "Esperado".

## Pré-requisitos de ambiente

- Linux, macOS ou WSL com Docker, Git, Node.js LTS e `curl`; porta 3000 livre.
- Na raiz do clone, `npm run up` (termina com o produto pronto e a seed carregada). Ao final, `npm run down`.
- Contas da seed, senha `catraca123`: `organizador.a@catraca.local`, `organizador.b@catraca.local`, `participante@catraca.local`.
- Chave de parceiro padrão: `catraca-parceiro-dev` (nenhum item de F02 a usa).
- Executar os itens em ordem, no mesmo shell bash, depois deste preparo (nomes de evento novos a cada execução, para o roteiro poder ser repetido sobre o mesmo banco):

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

## Itens

| IT-NN | Descrição | Como verificar (comando `bash` ou efeito) | Esperado |
|---|---|---|---|
| IT-01 | Organizador chega à lista e ao formulário de criação | `curl -s -b $T/a -o $T/l -w '%{http_code}\n' $WEB/organizador; grep -c 'href="/organizador/eventos/novo"' $T/l; curl -s -b $T/a -o $T/n -w '%{http_code}\n' $WEB/organizador/eventos/novo; grep -oE 'name="(nome\|inicio\|local\|lotacao\|preco)"' $T/n \| sort -u \| wc -l` | `200`; ≥ 1; `200`; `5` |
| IT-02 | Evento criado nasce rascunho, vinculado a quem criou | `evento a /organizador/eventos "Jazz $S" "$D" "Porão $S" 2 100,00; E1=$(ID "Jazz $S"); echo $E1; LINHA $E1; SQL "select u.email from events e join users u on u.id=e.owner_id where e.id=$E1"` | `303 http://localhost:3000/organizador/eventos/<E1>`; o id; `Jazz <S>\|Porão <S>\|2\|10000\|draft\|<data de D> 21:00`; `organizador.a@catraca.local` |
| IT-03 | Rascunho fora da vitrine | `curl -s -o $T/v $WEB/; grep -cF "Jazz $S" $T/v; curl -s -o $T/r -w '%{http_code}\n' $WEB/eventos/$E1; grep -cF "Jazz $S" $T/r` | `0`; `404`; `0` |
| IT-04 | Lotação que não é inteiro ≥ 1 é rejeitada | `for v in 0 -1 1.5 abc '' 99999999999; do evento a /organizador/eventos "Inv $S" "$D" Bar "$v" 10,00; grep -cF 'A lotação deve ser um número inteiro de no mínimo 1' $T/r; done; SQL "select count(*) from events where name='Inv $S'"` | para cada valor: `422` e ≥ 1; no fim `0` |
| IT-05 | Preço que não é valor em reais maior que zero é rejeitado | `for v in 0 0,00 -5 abc 150.00 0.500 0.001 10,999 '' 999999999,00; do evento a /organizador/eventos "Inv $S" "$D" Bar 2 "$v"; grep -cF 'Informe um preço em reais maior que zero' $T/r; done; SQL "select count(*) from events where name='Inv $S'"` | para cada valor: `422` e ≥ 1; no fim `0` |
| IT-06 | Data no passado ou inválida é rejeitada ao criar | `for v in "$ONTEM" 2099-02-30T10:00 abc ''; do evento a /organizador/eventos "Inv $S" "$v" Bar 2 10,00; grep -oE 'A data de início precisa estar no futuro\|Informe uma data de início válida' $T/r \| sort -u; done; SQL "select count(*) from events where name='Inv $S'"` | quatro `422`; a primeira com "A data de início precisa estar no futuro", as outras três com "Informe uma data de início válida"; no fim `0` |
| IT-07 | Nome e local são obrigatórios | `evento a /organizador/eventos '   ' "$D" "SemNome $S" 2 10,00; grep -cF 'Informe o nome do evento' $T/r; evento a /organizador/eventos "Inv $S" "$D" '' 2 10,00; grep -cF 'Informe o local do evento' $T/r; SQL "select count(*) from events where location='SemNome $S' or name='Inv $S'"` | `422` e ≥ 1, duas vezes; no fim `0` |
| IT-08 | Preço no formato brasileiro é gravado em centavos e exibido com o mesmo valor | `evento a /organizador/eventos "Preco $S" "$D" Bar 3 1.234,5; E2=$(ID "Preco $S"); SQL "select price_cents from events where id=$E2"; curl -s -b $T/a -o $T/r $WEB/organizador/eventos/$E2; grep -cF 'R$ 1.234,50' $T/r; grep -c 'value="1.234,50"' $T/r` | `303 ...`; `123450`; ≥ 1; ≥ 1 |
| IT-09 | Página de gestão com URL própria oferece edição e publicação | `curl -s -b $T/a -o $T/g -w '%{http_code}\n' $WEB/organizador/eventos/$E1; grep -cF "Jazz $S" $T/g; grep -c 'Rascunho' $T/g; grep -c "action=\"/organizador/eventos/$E1\"" $T/g; grep -c "action=\"/organizador/eventos/$E1/publicar\"" $T/g` | `200`; as quatro contagens ≥ 1 |
| IT-10 | O dono edita todos os campos de um rascunho | `evento a /organizador/eventos/$E1 "Jazz II $S" "$D2" "Sótão $S" 3 150,00; LINHA $E1` | `303 http://localhost:3000/organizador/eventos/<E1>`; `Jazz II <S>\|Sótão <S>\|3\|15000\|draft\|<data de D2> 21:00` |
| IT-11 | Edição inválida de rascunho não altera nada | `A=$(LINHA $E1); for c in "$ONTEM;3;150,00" "$D2;0;150,00" "$D2;3;0"; do IFS=';' read -r i l p <<<"$c"; evento a /organizador/eventos/$E1 "Outro $S" "$i" Bar "$l" "$p"; done; evento a /organizador/eventos/$E1 '   ' "$D2" Bar 3 150,00; grep -cF 'Informe o nome do evento' $T/r; evento a /organizador/eventos/$E1 "Outro $S" "$D2" '' 3 150,00; grep -cF 'Informe o local do evento' $T/r; [ "$A" = "$(LINHA $E1)" ] && echo igual` | cinco `422`; as duas contagens (nome e local) ≥ 1; `igual` |
| IT-12 | Publicar leva o evento à vitrine para visitante | `curl -s -b $T/a -X POST -o /dev/null -w '%{http_code} %{redirect_url}\n' $WEB/organizador/eventos/$E1/publicar; SQL "select status from events where id=$E1"; curl -s -o $T/v $WEB/; grep -cF "Jazz II $S" $T/v; grep -c "href=\"/eventos/$E1\"" $T/v; grep -F "Jazz II $S" $T/v \| grep -F "$(BR $D2)" \| grep -F "Sótão $S" \| grep -cF 'R$ 150,00'; curl -s -o $T/r -w '%{http_code}\n' $WEB/eventos/$E1; grep -cF 'R$ 150,00' $T/r; grep -cF "Sótão $S" $T/r; grep -cF "$(BR $D2)" $T/r` | `303 http://localhost:3000/organizador/eventos/<E1>`; `published`; ≥ 1; ≥ 1; `1` (nome, data, local e preço na linha do evento na vitrine); `200`; ≥ 1; ≥ 1; ≥ 1 |
| IT-13 | O dono edita todos os campos de um publicado e a vitrine reflete | `evento a /organizador/eventos/$E1 "Jazz III $S" "$D" "Terraço $S" 4 175,50; LINHA $E1; curl -s -o $T/r $WEB/eventos/$E1; grep -cF "Jazz III $S" $T/r; grep -cF "Terraço $S" $T/r; grep -cF 'R$ 175,50' $T/r; grep -cF "$(BR $D)" $T/r; curl -s -o $T/v $WEB/; grep -F "Jazz III $S" $T/v \| grep -F "$(BR $D)" \| grep -F "Terraço $S" \| grep -cF 'R$ 175,50'` | `303 ...`; `Jazz III <S>\|Terraço <S>\|4\|17550\|published\|<data de D> 21:00`; as quatro contagens ≥ 1; `1` (linha do evento na vitrine) |
| IT-14 | Edição inválida de publicado não altera nada | `A=$(LINHA $E1); for c in "$ONTEM;4;175,50" "$D;1.5;175,50" "$D;4;-1"; do IFS=';' read -r i l p <<<"$c"; evento a /organizador/eventos/$E1 "Outro $S" "$i" Bar "$l" "$p"; done; evento a /organizador/eventos/$E1 '   ' "$D" Bar 4 175,50; grep -cF 'Informe o nome do evento' $T/r; evento a /organizador/eventos/$E1 "Outro $S" "$D" '' 4 175,50; grep -cF 'Informe o local do evento' $T/r; [ "$A" = "$(LINHA $E1)" ] && echo igual` | cinco `422`; as duas contagens (nome e local) ≥ 1; `igual` |
| IT-15 | Cada organizador lista só os próprios eventos | `evento b /organizador/eventos "DoB $S" "$D" Bar 1 20,00; curl -s -b $T/a -o $T/la $WEB/organizador; curl -s -b $T/b -o $T/lb $WEB/organizador; grep -cF "Jazz III $S" $T/la; grep -cF "DoB $S" $T/la; grep -cF "DoB $S" $T/lb; grep -cE "Jazz III $S\|Preco $S" $T/lb` | `303 ...`; ≥ 1; `0`; ≥ 1; `0` |
| IT-16 | Outro organizador não vê dado algum pela URL de gestão | `curl -s -b $T/b -o $T/r -w '%{http_code}\n' $WEB/organizador/eventos/$E1; grep -cE "Jazz III $S\|Terraço $S\|175,50" $T/r` | `404`; `0` (corpo inteiro, incluindo `<title>`) |
| IT-17 | Outro organizador não edita nem publica | `A=$(LINHA $E1); B=$(LINHA $E2); evento b /organizador/eventos/$E1 "Invasor $S" "$D" Bar 9 1,00; grep -cE "Jazz III $S\|Terraço $S" $T/r; evento b /organizador/eventos/$E1 '' abc '' 0 0; curl -s -b $T/b -X POST -o $T/r -w '%{http_code}\n' $WEB/organizador/eventos/$E2/publicar; grep -cF "Preco $S" $T/r; [ "$A" = "$(LINHA $E1)" ] && [ "$B" = "$(LINHA $E2)" ] && echo igual` | `404`; `0`; `404`; `404`; `0`; `igual` |
| IT-18 | Visitante e participante não veem nem alteram eventos na área de organizador | `A=$(LINHA $E2); for p in /organizador /organizador/eventos/novo /organizador/eventos/$E2; do curl -s -o $T/r -w 'visitante %{http_code}\n' $WEB$p; grep -cF "Preco $S" $T/r; curl -s -b $T/p -o $T/r -w 'participante %{http_code}\n' $WEB$p; grep -cF "Preco $S" $T/r; done; evento p /organizador/eventos "Part $S" "$D" Bar 1 1,00; evento p /organizador/eventos/$E2 "Part $S" "$D" Bar 1 1,00; curl -s -X POST -o /dev/null -w '%{http_code} %{redirect_url}\n' $WEB/organizador/eventos/$E2/publicar; SQL "select count(*) from events where name='Part $S'"; [ "$A" = "$(LINHA $E2)" ] && echo igual` | para cada caminho: `visitante 303` e `participante 403`, cada um seguido de `0`; depois `403`; `403`; `303 http://localhost:3000/entrar`; `0`; `igual` |
| IT-19 | Evento cancelado fica fora da vitrine | `evento a /organizador/eventos "Canc $S" "$D" Bar 1 5,00; E3=$(ID "Canc $S"); SQL "update events set status='cancelled' where id=$E3"; curl -s -o $T/v $WEB/; grep -cF "Canc $S" $T/v; curl -s -o /dev/null -w '%{http_code}\n' $WEB/eventos/$E3` | `303 ...`; `UPDATE 1`; `0`; `404` |
| IT-20 | Id inexistente ou mal formado responde 404 | `for i in 999999999 abc 99999999999999999999; do curl -s -o /dev/null -w '%{http_code}\n' $WEB/eventos/$i; curl -s -b $T/a -o /dev/null -w '%{http_code}\n' $WEB/organizador/eventos/$i; done` | seis `404` |
| IT-21 | Nome e local saem escapados na vitrine, na página pública, na gestão e na lista do organizador | `evento a /organizador/eventos "<b>$S</b>" "$D" "<i>$S</i>" 1 5,00; E4=$(ID "<b>$S</b>"); curl -s -b $T/a -X POST -o /dev/null $WEB/organizador/eventos/$E4/publicar; for p in / /eventos/$E4 /organizador/eventos/$E4 /organizador; do curl -s -b $T/a -o $T/v "$WEB$p"; echo "$p"; grep -cF "&lt;b&gt;$S&lt;/b&gt;" $T/v; grep -cF "&lt;i&gt;$S&lt;/i&gt;" $T/v; grep -cF -e "<b>$S</b>" -e "<i>$S</i>" $T/v; done` | `303 ...`; para `/`, `/eventos/<E4>` e `/organizador/eventos/<E4>`: nome escapado ≥ 1, local escapado ≥ 1, sem escape `0`; para `/organizador`: nome escapado ≥ 1, local escapado com qualquer contagem (a lista não precisa exibir o local), sem escape `0` |
| IT-22 | Campo de dono ou de situação enviado na criação ou na edição é ignorado | `UB=$(SQL "select id from users where email='organizador.b@catraca.local'"); X="status=published&owner_id=$UB"; curl -s -b $T/a -o /dev/null -w '%{http_code}\n' --data-urlencode "nome=Forj $S" --data-urlencode "inicio=$D" -d "local=Bar&lotacao=1&preco=5,00&$X" $WEB/organizador/eventos; E5=$(ID "Forj $S"); DONO $E5; curl -s -b $T/a -o /dev/null -w '%{http_code}\n' --data-urlencode "nome=Forj II $S" --data-urlencode "inicio=$D" -d "local=Bar&lotacao=1&preco=5,00&$X" $WEB/organizador/eventos/$E5; DONO $E5; SQL "select name from events where id=$E5"; curl -s -o $T/v $WEB/; grep -cF "Forj II $S" $T/v; curl -s -o /dev/null -w '%{http_code}\n' $WEB/eventos/$E5` | `303`; `draft\|organizador.a@catraca.local`; `303`; `draft\|organizador.a@catraca.local`; `Forj II <S>`; `0`; `404` |

Nas células da tabela, `\|` representa o caractere `|` (escape do Markdown): ao copiar do texto bruto, remover a barra invertida.

## Mapeamento

XF-01 é o critério cross-feature em que F02 consome F01; os demais que envolvem F02 ficam nos contratos das consumidoras.

| Critério | Itens |
|---|---|
| F02.1 | IT-02, IT-04, IT-05, IT-07 |
| F02.2 | IT-05, IT-08, IT-12 |
| F02.3 | IT-06, IT-11, IT-14 |
| F02.4 | IT-02, IT-03, IT-22 |
| F02.5 | IT-12, IT-13, IT-19, IT-21 |
| F02.6 | IT-09, IT-10, IT-12, IT-20 |
| F02.7 | IT-10, IT-11, IT-13, IT-14, IT-22 |
| F02.8 | IT-15 |
| F02.9 | IT-16, IT-17 |
| XF-01 | IT-01, IT-02, IT-15, IT-16, IT-18 |
