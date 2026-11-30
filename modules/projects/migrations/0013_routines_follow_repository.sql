-- A routine belongs to its watched repository: removing the repository deletes its routines and their sealed tokens,
-- so adding the same repository again never brings old routines and tokens back. Routines of repositories removed
-- before this migration have no screen left that reaches them and are deleted first, so the foreign key applies.
-- Fire history (`routine_fires`, `fire_log`) keeps no foreign key on purpose and stays.
-- Rollback: ALTER TABLE projects.routines DROP CONSTRAINT routines_repository_key_fkey; then
--   DELETE FROM softure.migrations WHERE module = 'projects' AND version = 13; (deleted orphan routines stay deleted)
DELETE FROM routines WHERE repository_key NOT IN (SELECT repository_key FROM repositories);

ALTER TABLE routines
  ADD CONSTRAINT routines_repository_key_fkey
  FOREIGN KEY (repository_key) REFERENCES repositories (repository_key) ON DELETE CASCADE;
