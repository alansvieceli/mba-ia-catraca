# Spec: F01 Contas e acesso

Critérios F01.1 a F01.6 do [PRD](../../prd.md). F01 não consome outra feature. Provê às demais as contas com papel, a sessão e a restrição por papel.

## Decisões técnicas

| Tema | Decisão | Motivo |
|---|---|---|
| Base | Node 24, JavaScript ESM, Express 5, `pg`, PostgreSQL 17. HTML renderizado no servidor, formulários, sem JavaScript no cliente. | Poucas peças; telas verificáveis por `curl`. |
| Senha | `scrypt` de `node:crypto`, parâmetros padrão, sal aleatório de 16 bytes por conta, chave de 64 bytes, gravada como `scrypt$<sal em hex>$<chave em hex>`. Comparação com `timingSafeEqual`. | Sem dependência nova. |
| Sessão | Token aleatório de 32 bytes (hex) gravado na tabela `sessions`. Cada entrada cria um token novo e, se a requisição trouxer o cookie de uma sessão anterior, apaga essa sessão; sair apaga a linha. | A sessão é revogada no servidor, inclusive a substituída por uma nova entrada no mesmo navegador, e sobrevive a reinício do app. |
| Cookie | `sid`, com `HttpOnly`, `SameSite=Lax` e `Path=/`. Sem `Secure`, porque o produto roda em HTTP local. | O script da página não lê o token; o navegador não envia o cookie em POST vindo de outro site. |
| Papéis | `participant` ou `organizer`, em `users.role`. O cadastro grava `participant` como valor fixo no servidor e ignora qualquer papel enviado na requisição. Contas `organizer` vêm da seed. | O brief proíbe cadastro de organizador pelo produto. |
| E-mail | Espaços nas pontas removidos e letras em minúsculas, no cadastro e na entrada. Unicidade pela restrição `UNIQUE` do banco (violação vira a mensagem de e-mail já cadastrado). | Evita conta duplicada, inclusive em cadastros simultâneos. |
| Validação | Cadastro exige `nome`, `email` e `senha` como texto não vazio (o nome é gravado sem espaços nas pontas); o e-mail precisa casar com `^[^@\s]+@[^@\s]+$` e ter no máximo 254 caracteres. Campo com byte nulo vale como ausente, no cadastro e na entrada. | Entrada externa é conferida no servidor; o banco recusa byte nulo e valor grande demais para o índice de e-mail. |
| Saída HTML | Todo dado de usuário passa por uma função de escape antes de entrar na página. | Evita injeção de HTML. |
| Limitações | A sessão não expira por tempo; não há tamanho mínimo de senha nem limite de tentativas de entrada. | O brief não pede; o produto só roda localmente. |

### Interface para as outras features

`src/auth.js` expõe:

- um middleware que lê o cookie `sid` e define `req.user` como `{ id, name, email, role }`, ou `null` sem sessão válida;
- `requireRole(role)`: sem sessão, responde `303` para `/entrar`; com sessão de outro papel, responde `403` com página sem dados; com o papel pedido, segue.

A área de organizador é protegida em um único ponto, pelo prefixo: `requireRole('organizer')` montado em `/organizador`. Rotas criadas depois sob esse prefixo (F02, F05, F06) herdam a restrição. A compra e "Meus ingressos" (F03) usam `requireRole('participant')`.

## Modelo de dados

Em `db/schema.sql`, aplicado no boot do app de forma idempotente. O banco usa o usuário e a base padrão `postgres` da imagem.

| Tabela | Coluna | Tipo e restrição |
|---|---|---|
| `users` | `id` | `integer generated always as identity`, chave primária |
| `users` | `name` | `text not null` |
| `users` | `email` | `text not null unique` |
| `users` | `password_hash` | `text not null` |
| `users` | `role` | `text not null check (role in ('participant','organizer'))` |
| `users` | `created_at` | `timestamptz not null default now()` |
| `sessions` | `token` | `text`, chave primária |
| `sessions` | `user_id` | `integer not null references users(id) on delete cascade` |
| `sessions` | `created_at` | `timestamptz not null default now()` |

Seed, aplicada no boot depois do schema com `ON CONFLICT (email) DO NOTHING`, todas com a senha `catraca123`:

| Nome | E-mail | Papel |
|---|---|---|
| Organizador A | `organizador.a@catraca.local` | `organizer` |
| Organizador B | `organizador.b@catraca.local` | `organizer` |
| Participante | `participante@catraca.local` | `participant` |

As tabelas e a seed fazem parte da base do produto (comando de subida) e já nascem neste formato; `src/seed.js` exporta a função que gera o hash da senha, usada também pelo cadastro.

## Rotas e telas

| Método e caminho | Quem | Comportamento |
|---|---|---|
| `GET /cadastro` | todos | Formulário com os campos `nome`, `email` e `senha`. |
| `POST /cadastro` | todos | Válido: cria participante e responde `303` para `/entrar`. E-mail existente: `422` com "E-mail já cadastrado". Campo faltando ou e-mail mal formado: `422` com "Preencha nome, e-mail válido e senha". Nos dois erros nada é criado. |
| `GET /entrar` | todos | Formulário com os campos `email` e `senha`. |
| `POST /entrar` | todos | Credencial certa: apaga a sessão do cookie recebido, se houver, cria a nova, envia o cookie e responde `303` para `/organizador` (organizador) ou `/` (participante). Errada (e-mail desconhecido ou senha errada) ou com campo ausente ou que não chegue como texto (ex.: repetido): `401` com "E-mail ou senha inválidos", sem cookie. |
| `POST /sair` | todos | Com o cookie de sessão: apaga a sessão e expira o cookie. Sem ele: não envia cookie algum (um POST vindo de outro site chega sem o cookie e não pode apagá-lo). Nos dois casos responde `303` para `/`. |
| `GET /organizador` | organizador | `200` com a página inicial da área de organizador (a F02 acrescenta a lista de eventos). |
| qualquer `/organizador/*` | organizador | Visitante: `303` para `/entrar`. Participante: `403`. Exceção: requisição ilegível (corpo grande demais, charset ou compressão não aceitos) é recusada na leitura, antes da restrição, com o `4xx` genérico, sem dado e sem alteração. |

O cabeçalho comum das páginas mostra, para visitante, os links "Entrar" e "Criar conta"; com sessão, o nome do usuário e o botão "Sair" (formulário com `action="/sair"`); com sessão de organizador, também o link "Meus eventos" para `/organizador`.

## Regras cobertas

| Regra | Parte coberta por F01 | Critério |
|---|---|---|
| R13 | Participante e visitante não acessam a área de organizador. A separação entre os eventos de organizadores diferentes é da F02, F05 e F06. | F01.6 |
| Brief, "Quem usa" | Participante cria a própria conta, entra e sai; organizador não se cadastra pelo produto. | F01.1 a F01.5 |
