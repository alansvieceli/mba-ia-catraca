# Contrato: F01 Contas e acesso

O que o avaliador exercita para aprovar F01. Critérios no [PRD](../../prd.md); decisões na [spec](spec.md). Um item é aprovado quando a saída observada é a da coluna "Esperado".

## Pré-requisitos de ambiente

- Linux, macOS ou WSL com Docker, Git, Node.js LTS e `curl`; porta 3000 livre.
- Na raiz do clone, `npm run up` (termina com o produto pronto e a seed carregada). Ao final, `npm run down`.
- Contas da seed, senha `catraca123`: `organizador.a@catraca.local`, `organizador.b@catraca.local`, `participante@catraca.local`.
- Chave de parceiro padrão: `catraca-parceiro-dev` (nenhum item de F01 a usa).
- Executar os itens em ordem, no mesmo shell bash, depois deste preparo (e-mails novos a cada execução, para o roteiro poder ser repetido sobre o mesmo banco):

```bash
export WEB=http://localhost:3000
T=$(mktemp -d)
E="nova-$(date +%s)@exemplo.test"
E2="papel-$(date +%s)@exemplo.test"
E3="html-$(date +%s)@exemplo.test"
SQL() { docker compose exec -T db psql -U postgres -tAc "$1"; }
```

## Itens

| IT-NN | Descrição | Como verificar (comando `bash` ou efeito) | Esperado |
|---|---|---|---|
| IT-01 | Telas de cadastro e entrada têm os formulários | `curl -s -o $T/cad -w '%{http_code}\n' $WEB/cadastro; curl -s -o $T/ent -w '%{http_code}\n' $WEB/entrar; grep -oE 'name="(nome\|email\|senha)"' $T/cad $T/ent` | `200` duas vezes; `cadastro` com `nome`, `email` e `senha`; `entrar` com `email` e `senha` |
| IT-02 | Visitante cria conta de participante | `curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' --data-urlencode 'nome=Pessoa Nova' --data-urlencode "email=$E" -d 'senha=segredo123' $WEB/cadastro; SQL "select role from users where email='$E'"` | `303 http://localhost:3000/entrar` e `participant` |
| IT-03 | A senha é gravada só como hash | `SQL "select left(password_hash,7), position('segredo123' in password_hash) from users where email='$E'"` | `scrypt$` seguido de `0` (saída `scrypt$\|0`) |
| IT-04 | A conta nova entra e o cabeçalho mostra a sessão | `curl -s -c $T/n -o /dev/null -w '%{http_code} %{redirect_url}\n' --data-urlencode "email=$E" -d 'senha=segredo123' $WEB/entrar; curl -s -b $T/n -o $T/p $WEB/; grep -c 'Pessoa Nova' $T/p; grep -c 'action="/sair"' $T/p` | `303 http://localhost:3000/`; as duas contagens ≥ 1 |
| IT-05 | E-mail já cadastrado é rejeitado, inclusive com outra caixa | `curl -s -o $T/dup -w '%{http_code}\n' -d 'nome=Outra' --data-urlencode "email=$(tr a-z A-Z <<<"$E")" -d 'senha=outra123' $WEB/cadastro; grep -c 'E-mail já cadastrado' $T/dup; SQL "select count(*) from users where lower(email)='$E'"` | `422`; contagem ≥ 1; `1` |
| IT-06 | Cadastro incompleto ou com e-mail mal formado não cria conta | `SQL 'select count(*) from users'; curl -s -o $T/inv -w '%{http_code}\n' -d 'nome=&email=vazio@exemplo.test&senha=x' $WEB/cadastro; curl -s -o /dev/null -w '%{http_code}\n' -d 'nome=Sem&email=sem-arroba&senha=x' $WEB/cadastro; curl -s -o /dev/null -w '%{http_code}\n' -d 'nome=Sem&email=semsenha@exemplo.test' $WEB/cadastro; SQL 'select count(*) from users'; grep -c 'Preencha nome, e-mail válido e senha' $T/inv` | três `422`; as duas contagens de contas iguais; por último, a contagem da mensagem ≥ 1 |
| IT-07 | Senha errada e e-mail desconhecido não abrem sessão | `for c in "email=$E&senha=errada" 'email=ninguem@exemplo.test&senha=catraca123'; do curl -s -D $T/h -o $T/b -w '%{http_code}\n' -d "$c" $WEB/entrar; grep -ci '^set-cookie' $T/h; grep -c 'E-mail ou senha inválidos' $T/b; done` | para cada caso: `401`, `0`, contagem ≥ 1 |
| IT-08 | Cookie de sessão é `HttpOnly` e `SameSite=Lax` | `curl -s -D $T/h -o /dev/null -d 'email=participante@catraca.local&senha=catraca123' $WEB/entrar; grep -i '^set-cookie: sid=' $T/h` | uma linha contendo `HttpOnly`, `SameSite=Lax` e `Path=/` |
| IT-09 | Depois de sair, o cookie antigo deixa de valer | `curl -s -c $T/a -o /dev/null -d 'email=organizador.a@catraca.local&senha=catraca123' $WEB/entrar; cp $T/a $T/velho; curl -s -b $T/velho -o /dev/null -w '%{http_code}\n' $WEB/organizador; curl -s -b $T/a -c $T/a -X POST -o /dev/null -w '%{http_code} %{redirect_url}\n' $WEB/sair; curl -s -b $T/velho -o /dev/null -w '%{http_code} %{redirect_url}\n' $WEB/organizador` | `200`; `303 http://localhost:3000/`; `303 http://localhost:3000/entrar` |
| IT-10 | As três contas da seed entram | `for u in organizador.a organizador.b participante; do curl -s -o /dev/null -w "$u %{http_code} %{redirect_url}\n" -d "email=$u@catraca.local&senha=catraca123" $WEB/entrar; done` | os três `303`; organizadores para `http://localhost:3000/organizador`, participante para `http://localhost:3000/` |
| IT-11 | Pedir papel de organizador no cadastro cria participante | `curl -s -o /dev/null -w '%{http_code}\n' -d 'nome=Papel&senha=segredo123&role=organizer&papel=organizer' --data-urlencode "email=$E2" $WEB/cadastro; SQL "select role from users where email='$E2'"; curl -s -c $T/x -o /dev/null --data-urlencode "email=$E2" -d 'senha=segredo123' $WEB/entrar; curl -s -b $T/x -o /dev/null -w '%{http_code}\n' $WEB/organizador` | `303`; `participant`; `403` |
| IT-12 | Os únicos organizadores são os da seed | `SQL "select email from users where role='organizer' order by email"` | só `organizador.a@catraca.local` e `organizador.b@catraca.local` |
| IT-13 | Visitante não acessa a área de organizador | `for p in /organizador /organizador/eventos/1; do for m in GET POST; do curl -s -X $m -o /dev/null -w "$m $p %{http_code} %{redirect_url}\n" $WEB$p; done; done` | quatro linhas com `303 http://localhost:3000/entrar` |
| IT-14 | Participante não acessa a área de organizador | `curl -s -c $T/s -o /dev/null -d 'email=participante@catraca.local&senha=catraca123' $WEB/entrar; for p in /organizador /organizador/eventos/1; do for m in GET POST; do curl -s -b $T/s -X $m -o /dev/null -w "$m $p %{http_code}\n" $WEB$p; done; done` | quatro linhas com `403` |
| IT-15 | Nome com HTML sai escapado | `curl -s -o /dev/null --data-urlencode 'nome=<b>x</b>' --data-urlencode "email=$E3" -d 'senha=segredo123' $WEB/cadastro; curl -s -c $T/h3 -o /dev/null --data-urlencode "email=$E3" -d 'senha=segredo123' $WEB/entrar; curl -s -b $T/h3 -o $T/p3 $WEB/; grep -c '&lt;b&gt;x&lt;/b&gt;' $T/p3; grep -c '<b>x</b>' $T/p3` | contagem ≥ 1 e depois `0` |
| IT-16 | Derrubar e subir mantém as contas da seed, sem duplicar | `npm run down && npm run up; SQL "select count(*) from users where email like '%@catraca.local'"; curl -s -o /dev/null -w '%{http_code}\n' -d 'email=organizador.a@catraca.local&senha=catraca123' $WEB/entrar` | subida sem erro; `3`; `303` |
| IT-17 | Nova entrada no mesmo navegador revoga a sessão anterior; entrada errada a mantém | `curl -s -c $T/r -o /dev/null -d 'email=organizador.a@catraca.local&senha=catraca123' $WEB/entrar; cp $T/r $T/r1; curl -s -b $T/r -c $T/r -o /dev/null -w '%{http_code}\n' -d 'email=participante@catraca.local&senha=errada' $WEB/entrar; curl -s -b $T/r1 -o /dev/null -w '%{http_code}\n' $WEB/organizador; curl -s -b $T/r -c $T/r -o /dev/null -w '%{http_code} %{redirect_url}\n' -d 'email=participante@catraca.local&senha=catraca123' $WEB/entrar; curl -s -b $T/r1 -o /dev/null -w '%{http_code} %{redirect_url}\n' $WEB/organizador; curl -s -b $T/r -o /dev/null -w '%{http_code}\n' $WEB/organizador` | `401`; `200`; `303 http://localhost:3000/`; `303 http://localhost:3000/entrar`; `403` |
| IT-18 | Sair sem cookie não envia cookie | `curl -s -D $T/h -X POST -o /dev/null -w '%{http_code} %{redirect_url}\n' $WEB/sair; grep -ci '^set-cookie' $T/h` | `303 http://localhost:3000/`; `0` |

Nas células da tabela, `\|` representa o caractere `|` (escape do Markdown): ao copiar do texto bruto, remover a barra invertida.

## Mapeamento

F01 não consome outra feature; os critérios cross-feature que a envolvem ficam nos contratos das consumidoras.

| Critério | Itens |
|---|---|
| F01.1 | IT-01, IT-02, IT-03, IT-04, IT-06, IT-15 |
| F01.2 | IT-05 |
| F01.3 | IT-07, IT-08, IT-09, IT-17, IT-18 |
| F01.4 | IT-10, IT-16 |
| F01.5 | IT-11, IT-12 |
| F01.6 | IT-13, IT-14 |
