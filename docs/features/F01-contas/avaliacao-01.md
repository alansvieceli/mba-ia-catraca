# Avaliação 01: F01 Contas e acesso

- Data: 2026-11-28T22:43:36-03:00
- Commit avaliado: d4d3f78068ae5dabf350432ff588b149d95b92d0
- Ferramenta: Claude Code
- Modelo: claude-sonnet-5-5
- Contexto: subagente novo, sem histórico do implementador; id da invocação: da sessão, 23029896-7bd6-4ce5-993e-fdf7ee3ab278 (`CLAUDE_CODE_SESSION_ID`); id do subagente não exposto

## Gates

`npm run gates`: saída 0; `# tests 22`, `# pass 22`, `# fail 0`, `# skipped 0`, `# todo 0`

## Itens

| Item | Veredito | Evidência |
|---|---|---|
| IT-01 | APROVADO | `200` e `200`; `cad` com `name="nome"`, `name="email"`, `name="senha"`; `ent` com `name="email"`, `name="senha"` |
| IT-02 | APROVADO | `303 http://localhost:3000/entrar`; `participant` |
| IT-03 | APROVADO | consulta de `password_hash` devolveu `scrypt$\|0` |
| IT-04 | APROVADO | `303 http://localhost:3000/`; contagem de `Pessoa Nova` = `1`; contagem de `action="/sair"` = `1` |
| IT-05 | APROVADO | e-mail em maiúsculas: `422`; contagem de `E-mail já cadastrado` = `1`; contas com o e-mail = `1` |
| IT-06 | APROVADO | contas antes `12`; `422`, `422`, `422`; contas depois `12`; contagem da mensagem = `1` |
| IT-07 | APROVADO | senha errada: `401`, `0`, `1`; e-mail desconhecido: `401`, `0`, `1` |
| IT-08 | APROVADO | uma linha: `Set-Cookie: sid=<token>; Path=/; HttpOnly; SameSite=Lax` |
| IT-09 | APROVADO | `200`; `303 http://localhost:3000/`; `303 http://localhost:3000/entrar` |
| IT-10 | APROVADO | `organizador.a 303 .../organizador`; `organizador.b 303 .../organizador`; `participante 303 http://localhost:3000/` |
| IT-11 | APROVADO | `303`; `participant`; `403` |
| IT-12 | APROVADO | só `organizador.a@catraca.local` e `organizador.b@catraca.local` |
| IT-13 | APROVADO | GET e POST em `/organizador` e `/organizador/eventos/1`: quatro linhas `303 http://localhost:3000/entrar` |
| IT-14 | APROVADO | GET e POST em `/organizador` e `/organizador/eventos/1`, com sessão de participante: quatro linhas `403` |
| IT-15 | APROVADO | contagem de `&lt;b&gt;x&lt;/b&gt;` = `1`; contagem de `<b>x</b>` = `0` |
| IT-16 | APROVADO | `npm run down && npm run up` terminou com app e banco `Healthy`; contas `@catraca.local` = `3`; entrada do organizador A: `303` |

## Evidências

### Ambiente

- Antes dos gates: `git status --porcelain` vazio, `git rev-parse HEAD` igual ao commit avaliado, relatório inexistente e `curl -s -m 3 http://localhost:3000` com saída 7.
- Primeira linha dos gates: `artefatos ok: 6 features, 63 critérios, 11 arestas, 0 relatórios commitados`.
- `npm run up`: saída 0; `app` e `db` em estado `healthy`; só a porta 3000 publicada; `/health` respondeu `ok` com status `200`.
- O volume do banco do produto (`mba-ia-catraca_pgdata`) já existia antes desta avaliação e não foi removido: as 12 contas contadas em IT-06 incluem registros anteriores. A seed sobre banco vazio foi exercitada só pelos gates (banco em memória), não pela subida do produto.
- Preparo e itens foram copiados do contrato por um script (com `\|` convertido em `|`) e executados em ordem, em um único `bash`. E-mails da execução: `nova-1795916592@exemplo.test`, `papel-1795916592@exemplo.test`, `html-1795916592@exemplo.test`.
- Ao final, `npm run down`: saída 0; porta 3000 sem resposta (`curl` com saída 7).

### IT-01

```text
200
200
<tmp>/cad:name="nome"
<tmp>/cad:name="email"
<tmp>/cad:name="senha"
<tmp>/ent:name="email"
<tmp>/ent:name="senha"
```

### IT-08

Token de sessão omitido.

```text
Set-Cookie: sid=<token>; Path=/; HttpOnly; SameSite=Lax
```

### IT-10

```text
organizador.a 303 http://localhost:3000/organizador
organizador.b 303 http://localhost:3000/organizador
participante 303 http://localhost:3000/
```

### IT-13

```text
GET /organizador 303 http://localhost:3000/entrar
POST /organizador 303 http://localhost:3000/entrar
GET /organizador/eventos/1 303 http://localhost:3000/entrar
POST /organizador/eventos/1 303 http://localhost:3000/entrar
```

### IT-14

```text
GET /organizador 403
POST /organizador 403
GET /organizador/eventos/1 403
POST /organizador/eventos/1 403
```

### IT-16

Trechos decisivos (a saída de construção da imagem foi omitida).

```text
> docker compose down --remove-orphans
 Container mba-ia-catraca-app-1 Removed
 Container mba-ia-catraca-db-1 Removed
 Network mba-ia-catraca_default Removed
> docker compose up -d --build --wait
 Container mba-ia-catraca-db-1 Healthy
 Container mba-ia-catraca-app-1 Healthy
3
303
```

## Resultado

- Veredito geral: APROVADO
- Itens aprovados: 16; reprovados: 0
