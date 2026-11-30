-- The run a dispatch started (WD-3, #180): the scan reads it and keeps its state on the send. `dispatched_at` is the
-- time of the dispatch (until now `updated_at` carried it, which is also the takeover guard); the run's state is
-- `queued`, `running`, `completed` (with the forge's conclusion) or `missing` (no run was found 30 minutes after the
-- dispatch, so the scan stops looking). Every dispatched send stored before this migration takes `updated_at`.
-- Rollback: DROP INDEX projects.broadcast_sends_dispatches; ALTER TABLE projects.broadcast_sends
--   DROP CONSTRAINT broadcast_sends_dispatched_has_time, DROP COLUMN dispatched_at, DROP COLUMN run_status,
--   DROP COLUMN run_conclusion, DROP COLUMN run_checked_at; then
--   DELETE FROM softure.migrations WHERE module = 'projects' AND version = 18;
ALTER TABLE broadcast_sends
  ADD COLUMN dispatched_at timestamptz,
  ADD COLUMN run_status text CHECK (run_status IS NULL OR run_status IN ('queued', 'running', 'completed', 'missing')),
  ADD COLUMN run_conclusion text,
  ADD COLUMN run_checked_at timestamptz;

UPDATE broadcast_sends SET dispatched_at = updated_at WHERE status = 'dispatched';

ALTER TABLE broadcast_sends
  ADD CONSTRAINT broadcast_sends_dispatched_has_time CHECK (status <> 'dispatched' OR dispatched_at IS NOT NULL),
  ADD CONSTRAINT broadcast_sends_missing_has_no_run CHECK (run_status IS DISTINCT FROM 'missing' OR run_id IS NULL);

CREATE INDEX broadcast_sends_dispatches ON broadcast_sends (repository_key, dispatched_at) WHERE status = 'dispatched';
