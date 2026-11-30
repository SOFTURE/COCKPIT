-- The session a routine fire started, as the routines API's answer names it (its https address), so a fire that went
-- through can be opened from COCKPIT. Fires stored before this migration name none.
-- Rollback: ALTER TABLE projects.routine_fires DROP COLUMN session_url; then
--   DELETE FROM softure.migrations WHERE module = 'projects' AND version = 15;
ALTER TABLE routine_fires
  ADD COLUMN session_url text,
  ADD CONSTRAINT routine_fires_session_url_https CHECK (session_url IS NULL OR (session_url LIKE 'https://%' AND length(session_url) <= 500));
