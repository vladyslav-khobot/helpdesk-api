-- Up Migration
CREATE TABLE ticket_comments (
  id          uuid        PRIMARY KEY DEFAULT uuidv7(),
  ticket_id   uuid        NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  body        text        NOT NULL CONSTRAINT ticket_comments_body_check CHECK (length(trim(body)) > 0),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ticket_comments_ticket_id_idx ON ticket_comments (ticket_id);

-- Down Migration
DROP TABLE ticket_comments;
