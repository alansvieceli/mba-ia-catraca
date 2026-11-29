-- Aplicado a cada boot do app: todo comando precisa ser idempotente.
-- A trava serializa aplicações simultâneas (o arquivo roda como uma única transação).
SELECT pg_advisory_xact_lock(1);

CREATE TABLE IF NOT EXISTS users (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('participant', 'organizer')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS events (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id integer NOT NULL REFERENCES users(id),
  name text NOT NULL,
  starts_at timestamptz NOT NULL,
  location text NOT NULL,
  capacity integer NOT NULL CHECK (capacity >= 1),
  price_cents integer NOT NULL CHECK (price_cents > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- gateway_result e resolve_at guardam a resposta do gateway simulado: a pendência sobrevive a reinício.
CREATE TABLE IF NOT EXISTS tickets (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id integer NOT NULL REFERENCES events(id),
  user_id integer REFERENCES users(id),
  buyer_email text,
  channel text NOT NULL CHECK (channel IN ('web', 'partner')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'declined', 'cancelled', 'refunded')),
  code text NOT NULL UNIQUE,
  price_cents integer NOT NULL CHECK (price_cents > 0),
  gateway_result text NOT NULL CHECK (gateway_result IN ('confirmed', 'declined')),
  resolve_at timestamptz NOT NULL,
  checked_in_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Compra da vitrine é de uma conta; a de parceiro, de nenhuma.
  CHECK ((channel = 'web') = (user_id IS NOT NULL))
);
