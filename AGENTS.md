# AGENTS.md

Porta de entrada dos agentes na Catraca, um produto de venda de ingressos para eventos pequenos. O brief está em [`ENUNCIADO.md`](ENUNCIADO.md) e o que já foi concluído, em [`docs/estado.json`](docs/estado.json).

## Comandos

Rodar na raiz do clone (ou da worktree), em Linux, macOS ou WSL. No Windows, git, Docker e Node rodam dentro do WSL. A máquina precisa de Docker com Compose v2, Git e Node.js LTS; nada é instalado com `npm install` no host. Se o Node veio de um gerenciador de versões (ex.: nvm), carregue-o antes em shell não interativo.

| Comando | O que faz |
|---|---|
| `npm run up` | Constrói e sobe app e banco, aplica o schema, carrega a seed e termina quando o produto está saudável, em `http://localhost:3000` |
| `npm run down` | Derruba os containers que a subida iniciou; o volume do banco é mantido |
| `npm run gates` | Roda `scripts/check-artifacts.mjs` no host e depois os testes (`node --test`) em container, com banco próprio e descartável |

Os gates falham com artefato inconsistente (inclusive feature `concluida` apontando relatório não commitado, com reprovação ou sem algum item do contrato daquele commit), teste falhando, pulado (`skip`) ou `todo`, arquivo `*.test.js` de `test/` sem teste nem suíte, teste com mais de 60 s ou execução dos testes com mais de 600 s.

Contas da seed (senha `catraca123`): `organizador.a@catraca.local`, `organizador.b@catraca.local`, `participante@catraca.local`. Chave de parceiro padrão: `catraca-parceiro-dev` (a variável `PARTNER_API_KEY` sobrescreve).

Só a porta 3000 é publicada. Para encerrar o ambiente use `npm run down`; não remova nem pare containers, volumes ou imagens de outros projetos da máquina.

## Regras do projeto

### Produto (R01 a R13)

Resumo; o texto que vale é o do [brief](ENUNCIADO.md), e os critérios de aceite estão no [PRD](docs/prd.md).

- **R01** Evento tem nome, data e hora de início, local, lotação (inteiro, mínimo 1) e preço em reais maior que zero. O início precisa estar no futuro, ao criar e ao editar.
- **R02** Evento nasce rascunho. Só publicado e não cancelado aparece na vitrine e na API de parceiros e aceita compras.
- **R03** A lotação nunca fica menor que as vagas ocupadas. Preço novo vale só para compras posteriores.
- **R04** Cada evento tem página de gestão com URL própria: editar, publicar, cancelar, check-in e painel.
- **R05** Vagas ocupadas são pendentes mais confirmados; disponíveis são lotação menos ocupadas, e zero em evento cancelado.
- **R06** Cada compra é de um ingresso (vitrine ou API), nasce pendente, já ocupa vaga e responde sem esperar o gateway.
- **R07** Sem vaga, a vitrine exibe **Ingressos esgotados** e a API responde `sold_out`. As ocupadas nunca passam da lotação, nem com compras simultâneas.
- **R08** Gateway aprova: confirmado. Recusa: recusado, e a vaga é liberada.
- **R09** Cada ingresso tem código único. "Meus ingressos" mostra evento, status e código.
- **R10** No check-in vale a primeira situação verdadeira: código inexistente ou de outro evento (**Ingresso inválido para este evento**); evento cancelado (**Evento cancelado**); ingresso não confirmado (**Ingresso não confirmado**); já passou pelo check-in (**Ingresso já utilizado**); senão **Entrada liberada**. Em evento cancelado a mensagem pode ocupar o lugar do campo.
- **R11** Cancelar um evento publicado é irreversível: sai da vitrine e da API, não vende, não é editado nem republicado; em até 10 s confirmados viram estornados e pendentes, cancelados; resposta posterior do gateway não muda status.
- **R12** Painel com Confirmados (inclusive com check-in), Pendentes, Check-ins, Vagas disponíveis, Receita (valor pago pelos confirmados, com o preço de cada compra) e Estornados, somando vitrine e API.
- **R13** Cada organizador vê e opera só os próprios eventos, inclusive pela URL direta. Participante e visitante não acessam a área de organizador.

Status na interface e na API: pendente `pending`, confirmado `confirmed`, recusado `declined`, cancelado `cancelled`, estornado `refunded`. O gateway é simulado pelo final do cartão (16 dígitos): `0001` aprova e `0002` recusa em 2 a 5 s; `0003` aprova e `0004` recusa em 30 a 40 s; outros finais recusam em 2 a 5 s. A API de parceiros tem contrato fixo, descrito no brief.

### Restrições técnicas

- Além do Node, todo runtime roda em container.
- Nenhuma chave de pagamento real; a subida não depende de arquivo `.env`.
- `GATEWAY_DELAY_FACTOR` (encurta o atraso do gateway) é definida só em `compose.test.yaml`, nunca no modo padrão.
- Scripts com fim de linha LF, chamados por `sh` ou `node` (sem depender de bit de execução).

### Fluxo de trabalho

- Git conforme [`docs/fluxo-git.md`](docs/fluxo-git.md): uma branch por feature e merge commit, sem squash nem rebase. Antes da primeira wave paralela não há Pull Request: o merge na `main` é local, com `--no-ff`. Da wave paralela em diante, a integração é por Pull Request.
- Commits no padrão Conventional Commits, em português, sem emoji e sem linhas de coautoria. Push e merge de Pull Request só quando o usuário pedir.
- Contrato antes de código: spec, plano e contrato commitados antes da implementação. Ajuste de contrato vai em commit próprio (`docs(F0N): ajustar contrato`), com o motivo, antes da avaliação.
- Quem implementa não avalia (seção Avaliação).
- Relatório de avaliação commitado não é alterado, movido nem apagado.
- O projeto não usa formatter; não rode ferramenta que reescreva arquivos de `docs/`.

## Mapa dos artefatos

| Artefato | Caminho |
|---|---|
| Brief | [`ENUNCIADO.md`](ENUNCIADO.md) |
| PRD (features, dependências, waves, critérios) | [`docs/prd.md`](docs/prd.md) |
| Pasta de cada feature | `docs/features/F0N-nome/` dentro de [`docs/features`](docs/features): `spec.md`, `plano.md`, `contrato.md` e os relatórios `avaliacao-NN.md` |
| Estado das features | [`docs/estado.json`](docs/estado.json) |
| Fluxo git | [`docs/fluxo-git.md`](docs/fluxo-git.md) |
| Código, schema e testes | `src/`, `db/schema.sql`, `test/` |
| Gates | `scripts/gates.sh`, `scripts/check-artifacts.mjs`, `compose.test.yaml` |

## Avaliação

Cada feature é avaliada contra o seu contrato por um agente de contexto separado do implementador: subagente novo, de contexto vazio, ou sessão nova. Cada rodada usa um agente novo e gera um relatório novo.

### Quem orquestra

1. Com a árvore limpa, anota o commit a avaliar (`git rev-parse HEAD`).
2. Chama o avaliador passando quatro informações sobre a avaliação: feature, caminho do contrato, hash do commit e caminho do relatório. Pedido modelo: `Avalie F0N contra docs/features/F0N-nome/contrato.md no commit <hash>, seguindo a seção Avaliação do AGENTS.md; crie docs/features/F0N-nome/avaliacao-NN.md e commite só esse arquivo.` Podem acompanhar o pedido instruções de ambiente (onde e como rodar os comandos) e de segurança (o que não tocar). Nada de resumo, justificativa ou histórico da implementação.
3. Depois de cada relatório, atualiza `docs/estado.json` em commit próprio (`chore(estado): ...`): `status` `concluida` (veredito geral aprovado) ou `reprovada`, e `relatorio` com o caminho do mais recente. Antes do primeiro relatório: `pendente` e `null`.
4. Se reprovado: o implementador corrige na mesma branch (`fix(F0N): ...`) e outro avaliador novo gera o relatório de número seguinte, repetindo todos os itens. O ciclo acaba quando o relatório mais recente aprova tudo.

### Avaliador

Entradas: as quatro informações recebidas e os arquivos versionados no commit avaliado; instruções de ambiente e de segurança, se vierem, valem para a execução. Anotações locais fora do git, conversas e justificativas do implementador não são entrada. Relatórios anteriores não dispensam item algum. Não altere código, testes, spec, contrato nem estado: problema encontrado vira reprovação com evidência.

1. Confira: `git status --porcelain` vazio, `git rev-parse HEAD` igual ao hash recebido, caminho do relatório ainda inexistente e porta 3000 livre (`curl -s -m 3 http://localhost:3000` falha). Se algo divergir, pare e informe, sem escrever relatório.
2. `npm run gates`: registre o código de saída e o resumo. Gates falhando reprovam o veredito geral; siga com os itens.
3. `npm run up`. Se a subida falhar, os itens ficam `REPROVADO`, com a saída como evidência.
4. Leia os pré-requisitos do contrato, rode o preparo e execute **todos** os itens, em ordem, como estão escritos, no mesmo shell bash. Se a ferramenta não mantém variáveis e funções entre comandos, grave preparo e itens em um script fora do repositório e execute-o com `bash`. Nas tabelas, `\|` significa `|`. Dê tempo suficiente aos itens que esperam o gateway.
5. Compare cada saída com a coluna "Esperado". O veredito é `APROVADO` ou `REPROVADO`; item não executado, executável só com alteração do comando ou com resultado parcial é `REPROVADO`, com o motivo.
6. `npm run down`, também quando algo falhar.
7. Escreva o relatório no caminho recebido, conforme o modelo. A evidência é o que você observou, não uma paráfrase do esperado: cada item, aprovado ou não, tem em "Evidências" um bloco com o comando executado e o trecho da saída (status HTTP, valor, mensagem) que sustenta o veredito. Item não executado traz o motivo no lugar da saída. Troque caminhos da máquina por `<clone>` ou `<tmp>`.
8. Antes do commit: `grep -nE '(^|[^A-Za-z0-9\])[A-Za-z]:[\/]|[/](mnt|home|Users)/' <relatório>` sem resultado e `git status --porcelain` listando só o relatório.
9. `git add <relatório>` e `git commit -m "docs(F0N): avaliação NN"`, sem emoji nem coautoria. Sem `--amend` e sem push.
10. Confira: `git show --name-only --format= HEAD` lista só o relatório, `git rev-parse HEAD^` é o commit avaliado e `git status --porcelain` está vazio. Responda com o veredito geral e o caminho do relatório.

Depois do commit o relatório não muda. Erro percebido depois se resolve com nova avaliação, em arquivo novo.

### Modelo de relatório

Arquivo `docs/features/F0N-nome/avaliacao-NN.md` (`NN` com dois dígitos: `01`, `02`, ...). Mantenha os rótulos no começo das linhas; a tabela tem uma linha para cada `IT-NN` do contrato.

````markdown
# Avaliação NN: F0N Nome

- Data: <saída de `date -Iseconds`>
- Commit avaliado: <hash completo>
- Ferramenta: <um de: Claude Code, Codex, Gemini CLI, Cursor>
- Modelo: <identificador exato do modelo que avaliou>
- Contexto: <subagente novo | sessão nova>, sem histórico do implementador; id da invocação: <id exposto pela ferramenta, dizendo se é da sessão ou do subagente; ou "não exposto">

## Gates

`npm run gates`: saída <código>; <linhas `# tests`, `# pass`, `# fail`, `# skipped`, `# todo`>

## Itens

| Item | Veredito | Evidência |
|---|---|---|
| IT-01 | APROVADO | <valor observado que decide o veredito> |

## Evidências

Um bloco `### IT-NN` para cada item da tabela.

### IT-01

```bash
<comando executado>
```

```text
<trecho da saída observada>
```

## Resultado

- Veredito geral: <APROVADO | REPROVADO>
- Itens aprovados: <n>; reprovados: <n>
````

`Veredito geral: APROVADO` exige gates com saída 0 e todos os itens aprovados.
