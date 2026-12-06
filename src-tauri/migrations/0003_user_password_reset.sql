-- Track accounts created or reset with a temporary password.
ALTER TABLE app_user
  ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0;
