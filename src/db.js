import { readFile } from 'node:fs/promises';
import pg from 'pg';

// A conexão vem das variáveis PGHOST, PGUSER, PGPASSWORD e PGDATABASE.
export const pool = new pg.Pool();

// Sem este tratamento, uma conexão ociosa derrubada pelo banco encerra o processo.
pool.on('error', (err) => console.error('conexão com o banco perdida:', err.message));

export async function applySchema() {
  await pool.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
}
