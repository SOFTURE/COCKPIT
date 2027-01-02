-- What CI used this month in every watched project, and what it cost (FR-18). `runs` remembers each finished workflow run
-- already read, so its jobs are read once; `jobs` holds the jobs a runner took, each once however often its run was rerun;
-- `coverage` says how far each project was read; `invoices` is the last answer of the runner provider's billing per month;
-- `thresholds` keeps each budget threshold passed, once per month, until a member confirms its notice.
-- Runs of earlier months are deleted by the pass that reads the new one. Rows leave with their repository.
-- Rollback: DROP SCHEMA ci_usage CASCADE; then
--   DELETE FROM softure.migrations WHERE module = 'ci-usage' AND version = 1;
CREATE TABLE runs (
  repository_key text NOT NULL REFERENCES projects.repositories (repository_key) ON DELETE CASCADE,
  run_id bigint NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (repository_key, run_id)
);

CREATE TABLE jobs (
  repository_key text NOT NULL,
  run_id bigint NOT NULL,
  job_id bigint NOT NULL,
  workflow_path text NOT NULL,
  workflow_name text NOT NULL,
  provider text NOT NULL CHECK (provider IN ('github-hosted', 'ubicloud', 'self-hosted')),
  minutes integer NOT NULL CHECK (minutes > 0),
  usd_per_minute numeric CHECK (usd_per_minute >= 0),
  started_at timestamptz NOT NULL,
  PRIMARY KEY (repository_key, job_id),
  FOREIGN KEY (repository_key, run_id) REFERENCES runs (repository_key, run_id) ON DELETE CASCADE
);
CREATE INDEX jobs_run_idx ON jobs (repository_key, run_id);
CREATE INDEX jobs_started_at_idx ON jobs (started_at);

CREATE TABLE coverage (
  repository_key text PRIMARY KEY REFERENCES projects.repositories (repository_key) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('ok', 'partial', 'not_readable', 'unavailable')),
  is_private boolean,
  swept_at timestamptz,
  read_at timestamptz NOT NULL
);

CREATE TABLE invoices (
  month text PRIMARY KEY CHECK (month ~ '^\d{4}-\d{2}$'),
  gross_usd numeric CHECK (gross_usd >= 0),
  net_usd numeric CHECK (net_usd >= 0),
  failure text,
  read_at timestamptz NOT NULL,
  CHECK ((failure IS NULL) = (gross_usd IS NOT NULL AND net_usd IS NOT NULL))
);

CREATE TABLE thresholds (
  month text NOT NULL CHECK (month ~ '^\d{4}-\d{2}$'),
  threshold_usd numeric NOT NULL CHECK (threshold_usd > 0),
  budget_usd numeric NOT NULL CHECK (budget_usd > 0),
  crossed_at timestamptz NOT NULL,
  confirmed_at timestamptz,
  PRIMARY KEY (month, threshold_usd)
);
