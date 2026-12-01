-- The Grafana folder a project's health is read from, set by hand on its Settings (GH-2): a folder UID that wins over
-- the rules file and the repository name, and a switch that turns health off for the project. Every watched project
-- stays automatic (no folder, health on). The two are independent: turning health back on keeps the folder.
-- Rollback: ALTER TABLE projects.repositories DROP COLUMN health_folder_uid, DROP COLUMN is_health_off; then
--   DELETE FROM softure.migrations WHERE module = 'projects' AND version = 19;
ALTER TABLE repositories
  ADD COLUMN health_folder_uid text CONSTRAINT repositories_health_folder_uid_shape CHECK (health_folder_uid IS NULL OR health_folder_uid ~ '^[A-Za-z0-9_-]{1,40}$'),
  ADD COLUMN is_health_off boolean NOT NULL DEFAULT false;
