-- Up Migration
CREATE TABLE teams (
  id          uuid            PRIMARY KEY DEFAULT uuidv7(),
  name        text            NOT NULL CONSTRAINT teams_name_is_not_empty CHECK (length(trim(name)) > 0),
  created_at  timestamptz(3)  NOT NULL DEFAULT now(),
  updated_at  timestamptz(3)  NOT NULL DEFAULT now()
);

CREATE TABLE team_members (
  team_id       uuid            NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  user_id       uuid            NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role          text            NOT NULL CONSTRAINT team_members_role_is_valid CHECK(role IN ('owner', 'member')) DEFAULT 'member',
  joined_at     timestamptz(3)  NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, user_id)
);

CREATE INDEX team_members_user_id_idx ON team_members(user_id);

-- Down Migration
DROP TABLE team_members;

DROP TABLE teams;
