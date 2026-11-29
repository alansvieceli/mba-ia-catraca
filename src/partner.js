// API de parceiros, de contrato fixo definido no brief.
import { createHash, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';

const DEFAULT_KEY = 'catraca-parceiro-dev';
// Resumos têm o mesmo tamanho, como o timingSafeEqual exige, qualquer que seja o valor recebido.
const digest = (value) => createHash('sha256').update(value).digest();

export const partner = Router();

// Primeiro passo de toda a API: sem a chave, nada mais é lido nem consultado.
partner.use((req, res, next) => {
  const expected = process.env.PARTNER_API_KEY || DEFAULT_KEY;
  if (!timingSafeEqual(digest(req.get('x-api-key') ?? ''), digest(expected))) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  next();
});
