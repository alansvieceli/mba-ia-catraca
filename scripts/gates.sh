#!/bin/sh
# Gates do projeto: checagem de artefatos no host e testes em container, com banco próprio.
set -eu
cd "$(dirname "$0")/.."

node scripts/check-artifacts.mjs

# O nome do projeto separa os gates do produto no ar (e uma cópia de trabalho da outra).
dir=$(basename "$PWD" | tr 'A-Z' 'a-z' | tr -cd 'a-z0-9_-' | sed 's/^[_-]*//')
compose() { docker compose -p "${dir:-catraca}-gates" -f compose.test.yaml "$@"; }

# A limpeza roda com sucesso, falha ou interrupção; o código de saída dos testes é preservado.
trap 'compose down -v --remove-orphans' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

compose up --build --abort-on-container-exit --exit-code-from test
