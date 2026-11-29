import { once } from 'node:events';
import express from 'express';
import { accounts, loadUser, requireRole } from './auth.js';
import { applySchema } from './db.js';
import { events } from './events.js';
import { startGateway } from './gateway.js';
import { partner } from './partner.js';
import { seed } from './seed.js';
import { tickets } from './tickets.js';

export const app = express();

app.get('/health', (req, res) => res.send('ok'));

// Antes dos leitores de corpo e da sessão: a API de parceiros confere a chave antes de tudo.
app.use('/api/partner', partner);

app.use(express.urlencoded(), loadUser);
app.use(accounts);

// A área de organizador é protegida aqui, pelo prefixo: as rotas dela são registradas depois.
app.use('/organizador', requireRole('organizer'));
app.use(events);
app.use(tickets);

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
  // Fora de start(): nos testes, cada um decide quando o gateway responde.
  startGateway();
  console.log('Catraca em http://localhost:3000');
}
