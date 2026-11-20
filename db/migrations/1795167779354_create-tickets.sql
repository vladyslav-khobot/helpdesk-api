-- Up Migration
CREATE TABLE tickets (
  id          uuid        PRIMARY KEY DEFAULT uuidv7(),
  title       text        NOT NULL CHECK (length(trim(title)) > 0),
  description text        NOT NULL CHECK (length(trim(description)) > 0),
  status      text        NOT NULL DEFAULT 'open'
                          CHECK (status IN ('open', 'in_progress', 'closed')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Down Migration
DROP TABLE tickets;
