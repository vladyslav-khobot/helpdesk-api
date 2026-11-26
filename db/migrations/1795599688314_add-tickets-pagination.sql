-- Up Migration
  ALTER TABLE tickets
    ALTER COLUMN created_at TYPE timestamptz(3),
    ALTER COLUMN updated_at TYPE timestamptz(3);

CREATE INDEX tickets_created_at_id_idx ON tickets(created_at, id);

CREATE INDEX tickets_status_created_at_id_idx ON tickets(status, created_at, id);

CREATE INDEX tickets_priority_created_at_id_idx ON tickets(priority, created_at, id);

-- Down Migration
DROP INDEX tickets_priority_created_at_id_idx;

DROP INDEX tickets_status_created_at_id_idx;

DROP INDEX tickets_created_at_id_idx;

-- microsecond values for these columns cannot be recovered
ALTER TABLE tickets
  ALTER COLUMN created_at TYPE timestamptz,
  ALTER COLUMN updated_at TYPE timestamptz;
