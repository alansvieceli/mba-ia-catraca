import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { MAX_INT } from './money.js';

// A conexão vem das variáveis PGHOST, PGUSER, PGPASSWORD e PGDATABASE.
export const pool = new pg.Pool();

const logLost = (err) => console.error('conexão com o banco perdida:', err.message);

// Sem este tratamento, uma conexão ociosa derrubada pelo banco encerra o processo.
pool.on('error', logLost);

// Id de linha vindo de fora: só dígitos, dentro do inteiro do banco.
export const isId = (id) => /^\d+$/.test(id) && Number(id) <= MAX_INT;

// Executa work(client) numa transação, em uma única conexão.
export async function transaction(work) {
  const client = await pool.connect();
  // A conexão emprestada não tem o ouvinte do pool: sem este, a queda dela encerra o processo.
  client.on('error', logLost);
  let broken;
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    // Conexão que não atende nem o ROLLBACK é descartada em vez de voltar ao pool.
    await client.query('ROLLBACK').catch((err) => { broken = err; });
    throw error;
  } finally {
    client.off('error', logLost);
    client.release(broken);
  }
}

export async function applySchema() {
  await pool.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
}
