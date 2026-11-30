-- A broadcast's kind (WD-1, #180): `issue` (one cockpit issue per project, as before) or `workflow` (COCKPIT dispatches
-- one workflow the owner picked, with its inputs, in every chosen project; no issue). A workflow broadcast has no body;
-- it names the workflow file (`.github/workflows/<file>`) and its inputs (an object of strings). Every broadcast
-- stored before this migration is an issue broadcast; the default only serves that backfill and is dropped.
-- A dispatch send ends `dispatched` with the ref it ran on (the project's default branch) and, when the forge answered
-- with it, the run's id and URL; a failed dispatch keeps the forge's HTTP status.
-- Rollback: DELETE FROM projects.broadcasts WHERE kind = 'workflow'; ALTER TABLE projects.broadcast_sends DROP CONSTRAINT broadcast_sends_dispatched_has_ref, DROP COLUMN dispatch_ref, DROP COLUMN failure_status, DROP COLUMN run_id, DROP COLUMN run_url, DROP CONSTRAINT broadcast_sends_status_check, ADD CONSTRAINT broadcast_sends_status_check CHECK (status IN ('creating', 'sent', 'failed')); ALTER TABLE projects.broadcasts DROP CONSTRAINT broadcasts_kind_fields, DROP COLUMN kind, DROP COLUMN workflow_path, DROP COLUMN workflow_inputs, ALTER COLUMN body SET NOT NULL; then
--   DELETE FROM softure.migrations WHERE module = 'projects' AND version = 15;
ALTER TABLE broadcasts
  ADD COLUMN kind text NOT NULL DEFAULT 'issue' CHECK (kind IN ('issue', 'workflow')),
  ADD COLUMN workflow_path text CHECK (workflow_path IS NULL OR workflow_path ~ '^\.github/workflows/[A-Za-z0-9._-]+\.ya?ml$'),
  ADD COLUMN workflow_inputs jsonb CHECK (workflow_inputs IS NULL OR jsonb_typeof(workflow_inputs) = 'object'),
  ALTER COLUMN body DROP NOT NULL,
  ADD CONSTRAINT broadcasts_kind_fields CHECK (
    (kind = 'issue' AND body IS NOT NULL AND workflow_path IS NULL AND workflow_inputs IS NULL)
    OR (kind = 'workflow' AND body IS NULL AND workflow_path IS NOT NULL AND workflow_inputs IS NOT NULL)
  );
ALTER TABLE broadcasts ALTER COLUMN kind DROP DEFAULT;

ALTER TABLE broadcast_sends DROP CONSTRAINT broadcast_sends_status_check;
ALTER TABLE broadcast_sends
  ADD CONSTRAINT broadcast_sends_status_check CHECK (status IN ('creating', 'sent', 'dispatched', 'failed')),
  ADD COLUMN dispatch_ref text CHECK (dispatch_ref IS NULL OR dispatch_ref <> ''),
  ADD COLUMN failure_status integer CHECK (failure_status IS NULL OR failure_status BETWEEN 100 AND 599),
  ADD COLUMN run_id bigint,
  ADD COLUMN run_url text,
  ADD CONSTRAINT broadcast_sends_dispatched_has_ref CHECK (status <> 'dispatched' OR dispatch_ref IS NOT NULL);
