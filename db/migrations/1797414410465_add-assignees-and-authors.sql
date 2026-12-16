-- Up Migration
ALTER TABLE tickets
  ADD COLUMN assignee_id uuid,
  ADD COLUMN author_id uuid REFERENCES users (id) ON DELETE SET NULL,
  ADD CONSTRAINT tickets_assignee_id_is_team_member_fkey
    FOREIGN KEY (team_id, assignee_id)
    REFERENCES team_members (team_id, user_id)
    ON DELETE SET NULL (assignee_id);

ALTER TABLE ticket_comments
  ADD COLUMN author_id uuid REFERENCES users (id) ON DELETE SET NULL;

CREATE INDEX tickets_team_id_assignee_id_created_at_id_idx ON tickets (team_id, assignee_id, created_at, id);

CREATE INDEX tickets_author_id_idx ON tickets (author_id);

CREATE INDEX ticket_comments_author_id_idx ON ticket_comments (author_id);

-- Down Migration
DROP INDEX ticket_comments_author_id_idx;

DROP INDEX tickets_author_id_idx;

DROP INDEX tickets_team_id_assignee_id_created_at_id_idx;

ALTER TABLE ticket_comments
  DROP COLUMN author_id;

ALTER TABLE tickets
  DROP CONSTRAINT tickets_assignee_id_is_team_member_fkey,
  DROP COLUMN author_id,
  DROP COLUMN assignee_id;
