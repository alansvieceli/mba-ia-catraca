# Catraca

Venda de ingressos para eventos pequenos (shows em bar, workshops, meetups), construída por agentes a partir do [brief](ENUNCIADO.md). A situação de cada feature está em [`docs/estado.json`](docs/estado.json).

## Como rodar

Pré-requisitos: Linux, macOS ou WSL (no Windows, rode tudo dentro do WSL), com Docker e Compose v2, Git e Node.js LTS. A porta 3000 precisa estar livre. Não há `npm install` nem arquivo `.env` a preparar.

```bash
npm run up      # sobe app e banco, com schema e seed; termina com o produto pronto
npm run gates   # checagem dos artefatos e testes automatizados em container
npm run down    # derruba os containers; os dados do banco são mantidos
```

## Endereços

| O quê | Endereço |
|---|---|
| Produto (`$WEB`) | `http://localhost:3000` |
| API de parceiros (`$API`) | `http://localhost:3000`, com as rotas sob `/api/partner` |

## Credenciais

Contas criadas pela seed na subida, todas com a senha `catraca123`:

| Conta | E-mail |
|---|---|
| Organizador A | `organizador.a@catraca.local` |
| Organizador B | `organizador.b@catraca.local` |
| Participante | `participante@catraca.local` |

Chave de parceiro (cabeçalho `X-Api-Key`): `catraca-parceiro-dev`. Para usar outra, defina `PARTNER_API_KEY` ao subir (`PARTNER_API_KEY=outra npm run up`). São credenciais de desenvolvimento local.

## Mapa dos artefatos

- [`docs/prd.md`](docs/prd.md): features, dependências, waves e critérios de aceite.
- [`docs/estado.json`](docs/estado.json): status de cada feature e relatório mais recente.
- [`AGENTS.md`](AGENTS.md): comandos, regras do projeto e protocolo de avaliação.
- [`docs/fluxo-git.md`](docs/fluxo-git.md): branches, commits e Pull Requests.

### Pasta de cada feature

| Feature | Pasta | Spec | Plano | Contrato | Relatórios |
|---|---|---|---|---|---|
| F01 Contas e acesso | [`docs/features/F01-contas`](docs/features/F01-contas) | [spec](docs/features/F01-contas/spec.md) | [plano](docs/features/F01-contas/plano.md) | [contrato](docs/features/F01-contas/contrato.md) | [01](docs/features/F01-contas/avaliacao-01.md), [02](docs/features/F01-contas/avaliacao-02.md) |
| F02 Eventos e vitrine | [`docs/features/F02-eventos`](docs/features/F02-eventos) | [spec](docs/features/F02-eventos/spec.md) | [plano](docs/features/F02-eventos/plano.md) | [contrato](docs/features/F02-eventos/contrato.md) | [01](docs/features/F02-eventos/avaliacao-01.md) |
| F03 Compra e gateway | [`docs/features/F03-compra`](docs/features/F03-compra) | [spec](docs/features/F03-compra/spec.md) | [plano](docs/features/F03-compra/plano.md) | [contrato](docs/features/F03-compra/contrato.md) | [01](docs/features/F03-compra/avaliacao-01.md) |
| F04 API de parceiros | [`docs/features/F04-api-parceiros`](docs/features/F04-api-parceiros) | [spec](docs/features/F04-api-parceiros/spec.md) | [plano](docs/features/F04-api-parceiros/plano.md) | [contrato](docs/features/F04-api-parceiros/contrato.md) | [01](docs/features/F04-api-parceiros/avaliacao-01.md) |
| F05 Check-in e painel | [`docs/features/F05-checkin-painel`](docs/features/F05-checkin-painel) | [spec](docs/features/F05-checkin-painel/spec.md) | [plano](docs/features/F05-checkin-painel/plano.md) | [contrato](docs/features/F05-checkin-painel/contrato.md) | [01](docs/features/F05-checkin-painel/avaliacao-01.md) |
| F06 Cancelamento | [`docs/features/F06-cancelamento`](docs/features/F06-cancelamento) | [spec](docs/features/F06-cancelamento/spec.md) | [plano](docs/features/F06-cancelamento/plano.md) | [contrato](docs/features/F06-cancelamento/contrato.md) | [01](docs/features/F06-cancelamento/avaliacao-01.md) |

### Pull Requests da wave paralela

F04 e F05 formam a wave implementada em paralelo, cada uma na sua branch. Os horários são os dos commits de cada PR, em UTC, em 29/11/2026:

| Pull Request | Feature | Primeiro commit | Último commit |
|---|---|---|---|
| https://github.com/alansvieceli/mba-ia-catraca/pull/1 | F04 API de parceiros | 15:19:15 | 15:57:36 |
| https://github.com/alansvieceli/mba-ia-catraca/pull/2 | F05 Check-in e painel | 15:19:16 | 15:59:25 |

Para conferir: `gh pr view 1 --json commits --jq '[.commits[].committedDate] | min, max'` (e o mesmo com `2`).

## Decisões

### Stack

| Escolha | Por quê |
|---|---|
| Node.js 24 em container, JavaScript (ESM), sem TypeScript nem bundler | O host só precisa de Docker, Git e Node LTS; a versão que executa o produto é a da imagem, e não há etapa de compilação |
| Express e `pg` | Únicas dependências do `package.json`; o restante usa a biblioteca padrão |
| PostgreSQL 17 em container, sem porta publicada | Oferece trava de linha, usada para controlar a lotação sob compras simultâneas, e não ocupa porta do host |
| HTML gerado no servidor, sem JavaScript no navegador | A qualidade visual não é avaliada, e formulários podem ser verificados por linha de comando |
| `node --test` em container, com banco próprio | Não adiciona dependência de teste nem depende da versão do Node do host para os testes |

### R07: lotação sob compras simultâneas

Vitrine e API compram pela mesma função, `purchase` ([`src/tickets.js`](src/tickets.js)), que faz numa única transação, em uma única conexão:

1. `SELECT ... FROM events WHERE id = $1 FOR UPDATE`, que trava a linha do evento;
2. confere se o evento está publicado;
3. conta os ingressos pendentes e confirmados e compara com a lotação;
4. grava o ingresso pendente.

As compras do mesmo evento entram em fila na trava: cada uma conta as vagas depois que a anterior terminou a transação. Compras de eventos diferentes travam linhas diferentes. A redução de lotação (`updateEvent`, em [`src/events.js`](src/events.js)) usa a mesma trava antes de contar as vagas ocupadas.

A trava de linha dispensa um contador de vagas, que teria de ser corrigido a cada recusa e cancelamento, e a repetição de transações abortadas, que o isolamento `SERIALIZABLE` exigiria. O custo é que as compras de um mesmo evento são atendidas uma de cada vez; a vazão não foi medida.

Os testes rodam nos gates:

| Teste | O que exercita |
|---|---|
| [`test/f03-concorrencia.test.js`](test/f03-concorrencia.test.js) | 30 compras simultâneas em cada um de 5 eventos novos de lotação 5, direto no serviço; e uma compra que precisa esperar a transação que está ocupando a última vaga |
| [`test/f04-rajada.test.js`](test/f04-rajada.test.js) | A mesma rajada por HTTP, em 2 eventos: 5 respostas 202 e 25 respostas 409 em cada |
| [`test/fluxo.test.js`](test/fluxo.test.js) | A rajada do passo 15 do fluxo do avaliador, depois dos passos anteriores |

### Resposta assíncrona do gateway

- Na compra, o final do cartão define o resultado, e o atraso é sorteado entre 2,5 e 3,3 s ou, nos finais `0003` e `0004`, entre 32 e 36 s ([`src/gateway.js`](src/gateway.js)). Os dois são gravados no ingresso (`gateway_result` e `resolve_at`), e a compra responde sem esperar. O número do cartão não é gravado.
- Um laço no próprio app roda a cada 500 ms um único `UPDATE`, que aplica o resultado aos ingressos ainda pendentes e já vencidos.
- Como a pendência está no banco, ela sobrevive a um reinício: ao voltar, o app resolve as vencidas. Com o app parado, nada é resolvido. Não há fila nem serviço separado.
- O cancelamento ([`src/cancel.js`](src/cancel.js)) muda, na própria requisição e numa só transação, o evento e, com um único `UPDATE`, os ingressos confirmados para estornados e os pendentes para cancelados. Como o laço só altera pendentes, a resposta que vence depois não muda esses ingressos.
- `GATEWAY_DELAY_FACTOR` multiplica o atraso e serve aos testes: [`compose.test.yaml`](compose.test.yaml) a define, alguns testes ajustam o valor no próprio processo, e o `compose.yaml` do modo padrão não a repassa ao app.

Testes: [`test/f03-gateway.test.js`](test/f03-gateway.test.js) (faixas, reinício) e [`test/f06-cancelamento.test.js`](test/f06-cancelamento.test.js) (cancelamento e resposta tardia).

### Isolamento da avaliação

O protocolo está na seção Avaliação do [`AGENTS.md`](AGENTS.md). Os relatórios registram Claude Code como ferramenta e `claude-sonnet-5-5` como modelo.

**Como foi feito.** O que se diz aqui sobre o subagente e o pedido vem dos registros locais do Claude Code, que não estão no repositório. Para cada avaliação, a sessão que orquestrava o trabalho abriu um subagente novo, de contexto vazio. O pedido levava quatro informações sobre a avaliação (feature, caminho do contrato, hash do commit e caminho do relatório), acompanhadas de instruções de ambiente (onde e como rodar e conferir os itens) e de segurança, sem informação sobre a implementação. Nas avaliações de F01 e F02, o pedido indicava também a mensagem a usar no commit do relatório, a mesma que o protocolo fixa; nas de F03 a F06, pedia para conferir cada saída contra o "Esperado" e repetir itens de compras ou chamadas simultâneas pelo menos 3 vezes (em F03, declarar o estado do banco ou usar clone próprio; de F04 a F06, usar clone próprio; em F06, também esperar o prazo real do gateway). Pelo protocolo, o avaliador não altera código, spec, contrato nem estado; roda os gates e os itens do contrato e commita somente o relatório. F01 tem dois relatórios porque recebeu correções depois do primeiro; o estado aponta o segundo.

**O que o repositório permite conferir.** Cada relatório aparece em um único commit, que contém só esse arquivo e cujo pai é o commit declarado em "Commit avaliado":

```bash
for r in docs/features/*/avaliacao-*.md; do
  echo "== $r"
  git log --full-diff --format='commit %h, pai %P' --name-only -- "$r"
  grep 'Commit avaliado' "$r"
done
```

Os gates ([`scripts/check-artifacts.mjs`](scripts/check-artifacts.mjs)) falham se um relatório commitado aparecer em mais de um commit ou estiver alterado sem commit, e se uma feature concluída não apontar o relatório mais recente, com veredito geral e todos os itens do contrato aprovados. O pai do commit e a lista de arquivos dele não são checados pelos gates; o comando acima mostra os dois.

**O que o repositório não prova.** O identificador no campo "Contexto" dos relatórios é o da sessão do Claude Code que orquestrava o trabalho, não o do subagente, que não foi registrado. Há um valor nos relatórios de F01 e F02 e outro nos de F03 a F06. Sozinho, ele não demonstra que o avaliador era um agente separado. Os pedidos e as transcrições dos subagentes não estão versionados, e o autor git dos commits é o mesmo do restante do projeto: a separação entre implementador e avaliador se apoia no procedimento descrito aqui e no campo "Contexto" de cada relatório.

### Horários dos commits da wave paralela

Há commits dos Pull Requests de F04 e F05 separados por segundos porque, segundo o registro local do processo (que não está no repositório, onde esta explicação não pode ser conferida), o primeiro de cada branch (`3807dbf`, `33df998`) veio de uma mesma tarefa, que abriu as duas worktrees, e os dois foram gravados juntos. Pelo mesmo registro, em seguida dois subagentes implementaram F04 e F05 ao mesmo tempo, um em cada worktree; os commits seguintes de contrato e implementação de cada branch só foram gravados depois da revisão daquela branch, em sequência (F04: `0ca7588`, `d80af86`; F05: `7a55369`, `76144bb`, `dfffcd1`, `e9e60f2`), e as avaliações rodaram uma de cada vez, por causa da porta 3000.
