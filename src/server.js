import { once } from 'node:events';
import express from 'express';
import { applySchema } from './db.js';
import { seed } from './seed.js';

export const app = express();

app.get('/health', (req, res) => res.send('ok'));

app.get('/', (req, res) => {
  res.send(`<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Catraca</title></head>
<body>
<h1>Catraca</h1>
<p>Nenhum evento publicado</p>
</body>
</html>`);
});

// A porta só abre depois do schema e da seed: /health respondendo significa produto pronto.
export async function start(port = 3000) {
  await applySchema();
  await seed();
  const server = app.listen(port);
  await once(server, 'listening');
  return server;
}

if (import.meta.main) {
  await start();
  console.log('Catraca em http://localhost:3000');
}
