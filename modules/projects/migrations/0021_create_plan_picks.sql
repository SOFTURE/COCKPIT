-- The owner's picks on the Board (PL-2): roadmap items moved from Backlog to Next, in the owner's order. One row per
-- item (repository, roadmap, item); a project no longer watched loses its picks. Shared by every signed-in member.
-- Rollback:
--   DROP TABLE projects.plan_picks;
--   then DELETE FROM softure.migrations WHERE module = 'projects' AND version = 21;
CREATE TABLE plan_picks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  repository_key text NOT NULL REFERENCES repositories (repository_key) ON DELETE CASCADE,
  roadmap_slug text NOT NULL CONSTRAINT plan_picks_roadmap_slug_check CHECK (char_length(roadmap_slug) BETWEEN 1 AND 200),
  item_id text NOT NULL CONSTRAINT plan_picks_item_id_check CHECK (char_length(item_id) BETWEEN 1 AND 40),
  position integer NOT NULL CONSTRAINT plan_picks_position_check CHECK (position >= 0),
  picked_by text NOT NULL,
  picked_by_name text,
  picked_at timestamptz NOT NULL
);
CREATE UNIQUE INDEX plan_picks_item_unique ON plan_picks (repository_key, roadmap_slug, item_id);
CREATE INDEX plan_picks_position_index ON plan_picks (position, id);
