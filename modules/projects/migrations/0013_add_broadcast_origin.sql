-- How a broadcast was ordered (CT-40): `panel` (the broadcast page, or a scheduled task set up there) or `mcp` (an
-- assistant over MCP), with the MCP client's name when it is known (its OAuth registration, or the label of a
-- hand-issued token). Every broadcast stored before this migration was sent from the panel. The default only serves
-- that backfill and is dropped, so every writer names its origin.
-- Rollback: ALTER TABLE projects.broadcasts DROP COLUMN origin_client; ALTER TABLE projects.broadcasts DROP COLUMN origin; then
--   DELETE FROM softure.migrations WHERE module = 'projects' AND version = 13;
ALTER TABLE broadcasts
  ADD COLUMN origin text NOT NULL DEFAULT 'panel' CHECK (origin IN ('panel', 'mcp')),
  ADD COLUMN origin_client text,
  ADD CONSTRAINT broadcasts_origin_client_only_for_mcp CHECK (origin_client IS NULL OR (origin = 'mcp' AND origin_client <> ''));
ALTER TABLE broadcasts ALTER COLUMN origin DROP DEFAULT;
