CREATE TABLE IF NOT EXISTS intel_graph.reading_progress (
  id TEXT PRIMARY KEY,
  work_id TEXT NOT NULL REFERENCES intel_graph.works(id) ON DELETE CASCADE,
  actor_id TEXT NOT NULL DEFAULT 'user:default',
  segment_id TEXT REFERENCES intel_graph.work_segments(id) ON DELETE SET NULL,
  position INTEGER NOT NULL DEFAULT 0,
  progress_state TEXT NOT NULL DEFAULT 'reading',
  percent_complete NUMERIC(6,5),
  locator JSONB NOT NULL DEFAULT '{}'::jsonb,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_hash TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (work_id, actor_id)
);

CREATE INDEX IF NOT EXISTS idx_intel_graph_reading_progress_actor
  ON intel_graph.reading_progress (actor_id, last_read_at DESC);

CREATE INDEX IF NOT EXISTS idx_intel_graph_reading_progress_work
  ON intel_graph.reading_progress (work_id);

CREATE INDEX IF NOT EXISTS idx_intel_graph_work_segments_work_position
  ON intel_graph.work_segments (work_id, position);
