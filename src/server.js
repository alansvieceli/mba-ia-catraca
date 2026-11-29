import { once } from 'node:events';
import express from 'express';
import { accounts, loadUser, page, requireRole } from './auth.js';
import { applySchema } from './db.js';
import { seed } from './seed.js';

export const app = express();

app.get('/health', (req, res) => res.send('ok'));

app.use(express.urlencoded(), loadUser);
app.use(accounts);

app.get('/', (req, res) => res.send(page(req, 'Catraca', '<p>Nenhum evento publicado</p>')));

// A área de organizador é protegida aqui, pelo prefixo: as rotas dela são registradas depois.
app.use('/organizador', requireRole('organizer'));
app.get('/organizador', (req, res) => res.send(page(req, 'Área do organizador', '')));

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
