import { randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { pool } from './db.js';

const scryptAsync = promisify(scrypt);

// Formato gravado: scrypt$<sal em hex>$<chave em hex>
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

const USERS = [
  ['Organizador A', 'organizador.a@catraca.local', 'organizer'],
  ['Organizador B', 'organizador.b@catraca.local', 'organizer'],
  ['Participante', 'participante@catraca.local', 'participant'],
];

export async function seed() {
  for (const [name, email, role] of USERS) {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING`,
      [name, email, await hashPassword('catraca123'), role],
    );
  }
}
