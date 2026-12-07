-- Up Migration
CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT uuidv7(),
  email         text NOT NULL CONSTRAINT users_email_is_unique UNIQUE CONSTRAINT users_email_is_normalized CHECK (email = lower(email)),
  password_hash text NOT NULL,
  created_at    timestamptz(3) NOT NULL DEFAULT now(),
  updated_at    timestamptz(3) NOT NULL DEFAULT now()
);

-- Down Migration
DROP TABLE users;
