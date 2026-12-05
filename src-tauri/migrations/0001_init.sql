-- Foundation schema: association, accounts, RBAC, settings, audit.
-- Domain tables (rider, memberships, motorcycles, welfare, fines, ...) are added by their slices.

PRAGMA foreign_keys = ON;

CREATE TABLE association (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  county         TEXT,
  sub_county     TEXT,
  phone          TEXT,
  office_location TEXT,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);

-- No role column: authorization is scoped through user_role.
CREATE TABLE app_user (
  id            TEXT PRIMARY KEY,
  username      TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  display_name  TEXT NOT NULL,
  phone         TEXT,
  status        TEXT NOT NULL DEFAULT 'active'
                CHECK (status IN ('active','inactive')),
  last_login_at TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE UNIQUE INDEX ux_app_user_username ON app_user(username);

CREATE TABLE role (
  id          TEXT PRIMARY KEY,
  code        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  description TEXT,
  is_builtin  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE TABLE permission (
  id          TEXT PRIMARY KEY,
  code        TEXT NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE user_role (
  id             TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  role_id        TEXT NOT NULL REFERENCES role(id) ON DELETE CASCADE,
  association_id TEXT NOT NULL REFERENCES association(id) ON DELETE CASCADE,
  stage_id       TEXT,
  created_at     TEXT NOT NULL
);

CREATE UNIQUE INDEX ux_user_role_scope
  ON user_role(user_id, role_id, association_id, COALESCE(stage_id, ''));

CREATE INDEX ix_user_role_user ON user_role(user_id);
CREATE INDEX ix_user_role_association ON user_role(association_id);

CREATE TABLE role_permission (
  role_id       TEXT NOT NULL REFERENCES role(id) ON DELETE CASCADE,
  permission_id TEXT NOT NULL REFERENCES permission(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE settings (
  association_id   TEXT PRIMARY KEY REFERENCES association(id) ON DELETE CASCADE,
  rules_json       TEXT,
  backup_prefs_json TEXT,
  updated_at       TEXT NOT NULL
);

CREATE TABLE audit_log (
  id             TEXT PRIMARY KEY,
  association_id TEXT NOT NULL REFERENCES association(id) ON DELETE CASCADE,
  actor_user_id  TEXT REFERENCES app_user(id) ON DELETE SET NULL,
  action         TEXT NOT NULL,
  entity_type    TEXT NOT NULL,
  entity_id      TEXT,
  payload_json   TEXT,
  created_at     TEXT NOT NULL
);

CREATE INDEX ix_audit_log_association_created
  ON audit_log(association_id, created_at DESC);
