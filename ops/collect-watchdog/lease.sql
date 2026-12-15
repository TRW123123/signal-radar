CREATE TABLE IF NOT EXISTS collect_watchdog (
  id TEXT PRIMARY KEY CHECK(id = 'signal-radar'),
  checked_ms INTEGER NOT NULL,
  result_json TEXT
);
