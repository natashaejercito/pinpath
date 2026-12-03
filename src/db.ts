import { DatabaseSync } from "node:sqlite";

export const db = new DatabaseSync("pinpath.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS journey_cache (
    log_hash   TEXT PRIMARY KEY,
    journeys   TEXT NOT NULL,      -- JSON from the LLM
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS feedback (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    log_hash     TEXT NOT NULL,    -- which version of the log this was about
    journey_name TEXT NOT NULL,
    action       TEXT NOT NULL CHECK (action IN ('confirm','reject','rename')),
    new_name     TEXT,
    rank         INTEGER NOT NULL,
    time         TEXT NOT NULL
  );
    CREATE TABLE IF NOT EXISTS pin_events (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    log_hash   TEXT NOT NULL,
    journey_id TEXT NOT NULL,
    pin        TEXT NOT NULL,
    action     TEXT NOT NULL CHECK (action IN ('view','click','save','shop_the_look','add_to_cart')),
    time       TEXT NOT NULL
  );
`);
