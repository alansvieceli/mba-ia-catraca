# Avaliação 02: F01 Contas e acesso

- Data: 2026-11-28T23:30:33-03:00
- Commit avaliado: 868e732144187fd849f4aad10cb1dc739c3bb3a8
- Ferramenta: Claude Code
- Modelo: claude-sonnet-5-5
- Contexto: subagente novo, sem histórico do implementador; id da invocação: 23029896-7bd6-4ce5-993e-fdf7ee3ab278 (id da sessão; id do subagente não exposto)

## Gates

`npm run gates`: saída 0; `# tests 58`, `# pass 58`, `# fail 0`, `# skipped 0`, `# todo 0`

Checagem de artefatos no host: `artefatos ok: 6 features, 63 critérios, 11 arestas, 1 relatórios commitados`.

## Itens

| Item | Veredito | Evidência |
|---|---|---|
| IT-01 | APROVADO | `200` e `200`; `cad` com `nome`, `email` e `senha`; `ent` com `email` e `senha` |
| IT-02 | APROVADO | `303 http://localhost:3000/entrar`; papel `participant` |
| IT-03 | APROVADO | saída `scrypt$\|0` |
| IT-04 | APROVADO | `303 http://localhost:3000/`; contagens `1` e `1` |
| IT-05 | APROVADO | `422`; mensagem `1`; contas com o e-mail `1` |
| IT-06 | APROVADO | `422` três vezes; contas `48` antes e `48` depois; mensagem `1` |
| IT-07 | APROVADO | nos dois casos `401`, `0` linhas `Set-Cookie`, mensagem `1` |
| IT-08 | APROVADO | uma linha `Set-Cookie: sid=...; Path=/; HttpOnly; SameSite=Lax` |
| IT-09 | APROVADO | `200`; `303 http://localhost:3000/`; `303 http://localhost:3000/entrar` |
| IT-10 | APROVADO | três `303`: organizadores para `/organizador`, participante para `/`, em `http://localhost:3000` |
| IT-11 | APROVADO | `303`; `participant`; `403` |
| IT-12 | APROVADO | só `organizador.a@catraca.local` e `organizador.b@catraca.local` |
| IT-13 | APROVADO | quatro linhas `303 http://localhost:3000/entrar` |
| IT-14 | APROVADO | quatro linhas `403` |
| IT-15 | APROVADO | nome escapado `1`; `<b>x</b>` cru `0` |
| IT-16 | APROVADO | `down` e `up` sem erro, app `Healthy`; `3`; `303` |
| IT-17 | APROVADO | `401`; `200`; `303 http://localhost:3000/`; `303 http://localhost:3000/entrar`; `403` |
| IT-18 | APROVADO | `303 http://localhost:3000/`; `0` linhas `Set-Cookie` |

## Evidências

Ambiente: WSL em host Windows. Conferências iniciais: `git status --porcelain` vazio, `HEAD` igual ao commit avaliado, este relatório inexistente e porta 3000 livre (`curl` com saída 7). `npm run up`: saída 0, app e banco `Healthy`. O preparo e os comandos dos itens foram extraídos do texto do contrato (com `\|` convertido em `|`) para um script fora do repositório, executado com `bash` em um único shell; ao script foi acrescentado apenas um marcador de início e fim por item. `npm run down` ao final: saída 0 e porta 3000 livre.

Preparo executado:

```bash
export WEB=http://localhost:3000
T=$(mktemp -d)
E="nova-$(date +%s)@exemplo.test"
E2="papel-$(date +%s)@exemplo.test"
E3="html-$(date +%s)@exemplo.test"
SQL() { docker compose exec -T db psql -U postgres -tAc "$1"; }
```

### IT-01

```bash
curl -s -o $T/cad -w '%{http_code}\n' $WEB/cadastro; curl -s -o $T/ent -w '%{http_code}\n' $WEB/entrar; grep -oE 'name="(nome|email|senha)"' $T/cad $T/ent
```

```text
200
200
<tmp>/cad:name="nome"
<tmp>/cad:name="email"
<tmp>/cad:name="senha"
<tmp>/ent:name="email"
<tmp>/ent:name="senha"
```

### IT-02

```bash
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' --data-urlencode 'nome=Pessoa Nova' --data-urlencode "email=$E" -d 'senha=segredo123' $WEB/cadastro; SQL "select role from users where email='$E'"
```

```text
303 http://localhost:3000/entrar
participant
```

### IT-03

```bash
SQL "select left(password_hash,7), position('segredo123' in password_hash) from users where email='$E'"
```

```text
scrypt$|0
```

### IT-04

```bash
curl -s -c $T/n -o /dev/null -w '%{http_code} %{redirect_url}\n' --data-urlencode "email=$E" -d 'senha=segredo123' $WEB/entrar; curl -s -b $T/n -o $T/p $WEB/; grep -c 'Pessoa Nova' $T/p; grep -c 'action="/sair"' $T/p
```

```text
303 http://localhost:3000/
1
1
```

### IT-05

```bash
curl -s -o $T/dup -w '%{http_code}\n' -d 'nome=Outra' --data-urlencode "email=$(tr a-z A-Z <<<"$E")" -d 'senha=outra123' $WEB/cadastro; grep -c 'E-mail já cadastrado' $T/dup; SQL "select count(*) from users where lower(email)='$E'"
```

```text
422
1
1
```

### IT-06

```bash
SQL 'select count(*) from users'; curl -s -o $T/inv -w '%{http_code}\n' -d 'nome=&email=vazio@exemplo.test&senha=x' $WEB/cadastro; curl -s -o /dev/null -w '%{http_code}\n' -d 'nome=Sem&email=sem-arroba&senha=x' $WEB/cadastro; curl -s -o /dev/null -w '%{http_code}\n' -d 'nome=Sem&email=semsenha@exemplo.test' $WEB/cadastro; SQL 'select count(*) from users'; grep -c 'Preencha nome, e-mail válido e senha' $T/inv
```

```text
48
422
422
422
48
1
```

### IT-07

```bash
for c in "email=$E&senha=errada" 'email=ninguem@exemplo.test&senha=catraca123'; do curl -s -D $T/h -o $T/b -w '%{http_code}\n' -d "$c" $WEB/entrar; grep -ci '^set-cookie' $T/h; grep -c 'E-mail ou senha inválidos' $T/b; done
```

```text
401
0
1
401
0
1
```

### IT-08

```bash
curl -s -D $T/h -o /dev/null -d 'email=participante@catraca.local&senha=catraca123' $WEB/entrar; grep -i '^set-cookie: sid=' $T/h
```

```text
Set-Cookie: sid=f4855042...(token truncado no relatório); Path=/; HttpOnly; SameSite=Lax
```

### IT-09

```bash
curl -s -c $T/a -o /dev/null -d 'email=organizador.a@catraca.local&senha=catraca123' $WEB/entrar; cp $T/a $T/velho; curl -s -b $T/velho -o /dev/null -w '%{http_code}\n' $WEB/organizador; curl -s -b $T/a -c $T/a -X POST -o /dev/null -w '%{http_code} %{redirect_url}\n' $WEB/sair; curl -s -b $T/velho -o /dev/null -w '%{http_code} %{redirect_url}\n' $WEB/organizador
```

```text
200
303 http://localhost:3000/
303 http://localhost:3000/entrar
```

### IT-10

```bash
for u in organizador.a organizador.b participante; do curl -s -o /dev/null -w "$u %{http_code} %{redirect_url}\n" -d "email=$u@catraca.local&senha=catraca123" $WEB/entrar; done
```

```text
organizador.a 303 http://localhost:3000/organizador
organizador.b 303 http://localhost:3000/organizador
participante 303 http://localhost:3000/
```

### IT-11

```bash
curl -s -o /dev/null -w '%{http_code}\n' -d 'nome=Papel&senha=segredo123&role=organizer&papel=organizer' --data-urlencode "email=$E2" $WEB/cadastro; SQL "select role from users where email='$E2'"; curl -s -c $T/x -o /dev/null --data-urlencode "email=$E2" -d 'senha=segredo123' $WEB/entrar; curl -s -b $T/x -o /dev/null -w '%{http_code}\n' $WEB/organizador
```

```text
303
participant
403
```

### IT-12

```bash
SQL "select email from users where role='organizer' order by email"
```

```text
organizador.a@catraca.local
organizador.b@catraca.local
```

### IT-13

```bash
for p in /organizador /organizador/eventos/1; do for m in GET POST; do curl -s -X $m -o /dev/null -w "$m $p %{http_code} %{redirect_url}\n" $WEB$p; done; done
```

```text
GET /organizador 303 http://localhost:3000/entrar
POST /organizador 303 http://localhost:3000/entrar
GET /organizador/eventos/1 303 http://localhost:3000/entrar
POST /organizador/eventos/1 303 http://localhost:3000/entrar
```

### IT-14

```bash
curl -s -c $T/s -o /dev/null -d 'email=participante@catraca.local&senha=catraca123' $WEB/entrar; for p in /organizador /organizador/eventos/1; do for m in GET POST; do curl -s -b $T/s -X $m -o /dev/null -w "$m $p %{http_code}\n" $WEB$p; done; done
```

```text
GET /organizador 403
POST /organizador 403
GET /organizador/eventos/1 403
POST /organizador/eventos/1 403
```

### IT-15

```bash
curl -s -o /dev/null --data-urlencode 'nome=<b>x</b>' --data-urlencode "email=$E3" -d 'senha=segredo123' $WEB/cadastro; curl -s -c $T/h3 -o /dev/null --data-urlencode "email=$E3" -d 'senha=segredo123' $WEB/entrar; curl -s -b $T/h3 -o $T/p3 $WEB/; grep -c '&lt;b&gt;x&lt;/b&gt;' $T/p3; grep -c '<b>x</b>' $T/p3
```

```text
1
0
```

### IT-16

```bash
npm run down && npm run up; SQL "select count(*) from users where email like '%@catraca.local'"; curl -s -o /dev/null -w '%{http_code}\n' -d 'email=organizador.a@catraca.local&senha=catraca123' $WEB/entrar
```

```text
> down
> docker compose down --remove-orphans

 Container mba-ia-catraca-app-1 Stopping
 Container mba-ia-catraca-app-1 Stopped
 Container mba-ia-catraca-app-1 Removing
 Container mba-ia-catraca-app-1 Removed
 Container mba-ia-catraca-db-1 Stopping
 Container mba-ia-catraca-db-1 Stopped
 Container mba-ia-catraca-db-1 Removing
 Container mba-ia-catraca-db-1 Removed
 Network mba-ia-catraca_default Removing
 Network mba-ia-catraca_default Removed

> up
> docker compose up -d --build --wait

 Image mba-ia-catraca-app Building
(... log de build omitido ...)
 Image mba-ia-catraca-app Built
 Network mba-ia-catraca_default Creating
 Network mba-ia-catraca_default Created
 Container mba-ia-catraca-db-1 Creating
 Container mba-ia-catraca-db-1 Created
 Container mba-ia-catraca-app-1 Creating
 Container mba-ia-catraca-app-1 Created
 Container mba-ia-catraca-db-1 Starting
 Container mba-ia-catraca-db-1 Started
 Container mba-ia-catraca-db-1 Waiting
 Container mba-ia-catraca-db-1 Healthy
 Container mba-ia-catraca-app-1 Starting
 Container mba-ia-catraca-app-1 Started
 Container mba-ia-catraca-db-1 Waiting
 Container mba-ia-catraca-app-1 Waiting
 Container mba-ia-catraca-db-1 Healthy
 Container mba-ia-catraca-app-1 Healthy
3
303
```

### IT-17

```bash
curl -s -c $T/r -o /dev/null -d 'email=organizador.a@catraca.local&senha=catraca123' $WEB/entrar; cp $T/r $T/r1; curl -s -b $T/r -c $T/r -o /dev/null -w '%{http_code}\n' -d 'email=participante@catraca.local&senha=errada' $WEB/entrar; curl -s -b $T/r1 -o /dev/null -w '%{http_code}\n' $WEB/organizador; curl -s -b $T/r -c $T/r -o /dev/null -w '%{http_code} %{redirect_url}\n' -d 'email=participante@catraca.local&senha=catraca123' $WEB/entrar; curl -s -b $T/r1 -o /dev/null -w '%{http_code} %{redirect_url}\n' $WEB/organizador; curl -s -b $T/r -o /dev/null -w '%{http_code}\n' $WEB/organizador
```

```text
401
200
303 http://localhost:3000/
303 http://localhost:3000/entrar
403
```

### IT-18

```bash
curl -s -D $T/h -X POST -o /dev/null -w '%{http_code} %{redirect_url}\n' $WEB/sair; grep -ci '^set-cookie' $T/h
```

```text
303 http://localhost:3000/
0
```

## Resultado

- Veredito geral: APROVADO
- Itens aprovados: 18; reprovados: 0
