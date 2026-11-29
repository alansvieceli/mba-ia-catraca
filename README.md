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
- [`docs/features/`](docs/features): uma pasta por feature, com spec, plano, contrato e relatórios de avaliação.
- [`docs/estado.json`](docs/estado.json): status de cada feature e relatório mais recente.
- [`AGENTS.md`](AGENTS.md): comandos, regras do projeto e protocolo de avaliação.
- [`docs/fluxo-git.md`](docs/fluxo-git.md): branches, commits e Pull Requests.

## Decisões

### Stack

| Escolha | Por quê |
|---|---|
| Node.js 24 em container, JavaScript (ESM), sem TypeScript nem bundler | O host só precisa de Docker, Git e Node LTS; a versão que executa o produto é a da imagem, e não há etapa de compilação |
| Express e `pg` | Únicas dependências do `package.json`; o restante usa a biblioteca padrão |
| PostgreSQL 17 em container, sem porta publicada | Oferece trava de linha, necessária para controlar a lotação sob compras simultâneas, e não ocupa porta do host |
| HTML gerado no servidor, sem JavaScript no navegador | A qualidade visual não é avaliada, e formulários podem ser verificados por linha de comando |
| `node --test` em container, com banco próprio | Não adiciona dependência de teste nem depende da versão do Node do host para os testes |
