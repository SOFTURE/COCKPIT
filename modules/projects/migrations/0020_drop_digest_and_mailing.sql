-- COCKPIT sends no mail (change remove-mail-sending): the digest module (FR-12, removed) and the mailing module left the
-- app, so their schemas and their ledger rows go. The digest log held snapshots of the projects, never a mail that was
-- sent; the mailing tables held no delivery (no provider key was ever set). Dropping the ledger rows lets either module
-- start clean if it is ever added again.
-- Rollback: nothing to restore; adding the modules back to the app runs their own migrations again, then
--   DELETE FROM softure.migrations WHERE module = 'projects' AND version = 20;
DROP SCHEMA IF EXISTS digest CASCADE;
DROP SCHEMA IF EXISTS mailing CASCADE;
DELETE FROM softure.migrations WHERE module IN ('digest', 'mailing');
