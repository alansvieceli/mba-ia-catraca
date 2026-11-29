# Fluxo git (GitHub Flow)

## Regras

- `main` é a única branch permanente e precisa passar nos gates.
- Cada feature tem a sua branch, criada a partir da `main`: `feat/F01-nome-curto`. Correções usam `fix/F01-nome-curto`.
- Integração na `main` por Pull Request (ver a exceção abaixo), com **merge commit** (`--no-ff`). Sem squash e sem rebase depois do push: os commits do PR são a prova da ordem do trabalho.
- Commits no padrão Conventional Commits, descrição curta em português: `feat(compra): criar ingresso pendente`.
- Relatório de avaliação commitado não é alterado; nova avaliação gera arquivo novo.

Correção pequena de uma feature já integrada pode viajar na branch da feature seguinte, antes da avaliação desta, sem branch `fix/` própria. Ela vai em commits da feature corrigida, separados dos demais: `docs(F0N): ajustar contrato`, se spec ou contrato mudarem, e depois `fix(F0N): ...`.

Exceção: antes da primeira wave paralela não há Pull Request. Os documentos e o harness iniciais foram direto na `main`, e cada feature das waves 1 a 3 tem branch própria, integrada por merge local com `--no-ff`. Da wave paralela em diante, a integração é por Pull Request.

## Wave em paralelo

Uma worktree por feature, em `.worktrees/` (ignorada pelo git):

```bash
git worktree add .worktrees/F04 -b feat/F04-nome main
git worktree add .worktrees/F05 -b feat/F05-nome main
```

Para o primeiro commit de cada PR ser anterior ao último commit dos outros:

1. Faça o primeiro commit em **todas** as branches da wave antes de finalizar qualquer uma.
2. Só então siga cada implementação até o fim.

Depois, para cada branch:

```bash
git push -u origin feat/F04-nome
gh pr create --base main --head feat/F04-nome --fill
gh pr merge --merge
```

Conflito no segundo PR: traga a `main` para a branch (`git merge main`), resolva, rode os gates e envie.

Após o merge:

```bash
git worktree remove .worktrees/F04
git branch -d feat/F04-nome
```
