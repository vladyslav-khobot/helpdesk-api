-- Up Migration
ALTER TABLE tickets
ADD COLUMN priority text NOT NULL DEFAULT 'medium'
CONSTRAINT tickets_priority_check CHECK (priority IN ('low', 'medium', 'high'));

-- Down Migration
ALTER TABLE tickets DROP COLUMN priority;
