-- What exactly failed in a project's last read (RP-3): for a state that does not match the contract, its first
-- mismatches as `path: message` lines; for a forge failure, the HTTP status and the failure's kind. NULL when the read
-- succeeded or there is nothing more to say; every read overwrites it, so a good read clears it. Reads stored before
-- this migration have no detail.
-- Rollback: ALTER TABLE projects.reads DROP COLUMN failure_detail; then
--   DELETE FROM softure.migrations WHERE module = 'projects' AND version = 16;
ALTER TABLE reads ADD COLUMN failure_detail jsonb;
