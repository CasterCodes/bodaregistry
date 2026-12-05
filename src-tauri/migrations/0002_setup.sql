-- Phase 3 setup: association type and minimal stage records.
-- Stage management grows in Phase 4; this table only needs to hold the stages created during setup.

ALTER TABLE association ADD COLUMN org_type TEXT NOT NULL DEFAULT 'new';

CREATE TABLE stage (
  id             TEXT PRIMARY KEY,
  association_id TEXT NOT NULL REFERENCES association(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  code           TEXT,
  archived_at    TEXT,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);

CREATE UNIQUE INDEX ux_stage_association_name
  ON stage(association_id, name COLLATE NOCASE);
CREATE INDEX ix_stage_association ON stage(association_id);
