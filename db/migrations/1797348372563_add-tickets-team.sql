-- Up Migration
ALTER TABLE tickets
ADD COLUMN team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE;

DROP INDEX tickets_created_at_id_idx;

DROP INDEX tickets_status_created_at_id_idx;

DROP INDEX tickets_priority_created_at_id_idx;

CREATE INDEX tickets_team_id_priority_created_at_id_idx ON tickets(team_id, priority, created_at, id);

CREATE INDEX tickets_team_id_status_created_at_id_idx ON tickets(team_id, status, created_at, id);

CREATE INDEX tickets_team_id_created_at_id_idx ON tickets(team_id, created_at, id);

-- Down Migration
DROP INDEX tickets_team_id_created_at_id_idx;

DROP INDEX tickets_team_id_status_created_at_id_idx;

DROP INDEX tickets_team_id_priority_created_at_id_idx;

CREATE INDEX tickets_priority_created_at_id_idx ON tickets(priority, created_at, id);

CREATE INDEX tickets_status_created_at_id_idx ON tickets(status, created_at, id);

CREATE INDEX tickets_created_at_id_idx ON tickets(created_at, id);

ALTER TABLE tickets
DROP COLUMN team_id;
