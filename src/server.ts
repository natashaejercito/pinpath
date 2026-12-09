import "dotenv/config";
import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { ACTION_WEIGHT } from "./weights";
import { db } from "./db";

type Action = keyof typeof ACTION_WEIGHT;
type ActivityEvent = { time: string; action: Action; item: string };
type Journey = {
  rank: number;
  name: string;
  confidence: number;
  evidence: string[];
};
type FeedbackState = {
  confirmed: boolean;
  rejected: boolean;
  displayName?: string;
};


const app = express();
app.use(express.json());
const client = new Anthropic();
const CONFIRM_POINTS = 10;
const PIN_POINTS: Record<string, number> = {
  view: 0, // logged, not scored yet (see normalization note)
  click: 2,
  save: 3,
  shop_the_look: 4,
  add_to_cart: 5,
};

// For each journey: add up the best action taken on each pin
function implicitScores(hash: string) {
  const rows = db
    .prepare(
      "SELECT journey_id, pin, action FROM pin_events WHERE log_hash = ?",
    )
    .all(hash) as { journey_id: string; pin: string; action: string }[];

  const best = new Map<string, Map<string, number>>(); // journey -> pin -> best points
  for (const r of rows) {
    const pins = best.get(r.journey_id) ?? new Map<string, number>();
    pins.set(r.pin, Math.max(pins.get(r.pin) ?? 0, PIN_POINTS[r.action] ?? 0));
    best.set(r.journey_id, pins);
  }

  const scores = new Map<string, number>();
  for (const [journeyId, pins] of best) {
    scores.set(
      journeyId,
      [...pins.values()].reduce((a, b) => a + b, 0),
    );
  }
  return scores;
}

// Replay this log version's taps in order, so the latest tap wins
function feedbackFor(hash: string) {
  const rows = db
    .prepare("SELECT journey_name, action, new_name FROM feedback WHERE log_hash = ? ORDER BY id")
    .all(hash) as { journey_name: string; action: string; new_name: string | null }[];

  const state = new Map<string, FeedbackState>();
  for (const r of rows) {
    const s = state.get(r.journey_name) ?? { confirmed: false, rejected: false };
    if (r.action === "confirm") { s.confirmed = true; s.rejected = false; }
    if (r.action === "reject")  { s.rejected = true;  s.confirmed = false; }
    if (r.action === "rename" && r.new_name) s.displayName = r.new_name;
    state.set(r.journey_name, s);
  }
  return state;
}

function applyFeedback(journeys: Journey[], hash: string) {
  const state = feedbackFor(hash);
  const implicit = implicitScores(hash);

  return journeys
    .filter((j) => !state.get(j.name)?.rejected) // a reject always wins
    .map((j) => {
      const s = state.get(j.name);
      const confirmed = !!s?.confirmed;
      const implicitScore = implicit.get(j.name) ?? 0;
      return {
        ...j,
        id: j.name,
        name: s?.displayName ?? j.name,
        confirmed,
        implicitScore,
        score: (confirmed ? CONFIRM_POINTS : 0) + implicitScore,
      };
    })
    .sort(
      (a, b) =>
        Number(b.confirmed) - Number(a.confirmed) ||
        b.score - a.score ||
        a.rank - b.rank,
    )
    .map((j, i) => ({ ...j, rank: i + 1 }));
}

// Read the log and fingerprint it. If the log changes, the hash changes,
// and we know the cached journeys are out of date.
function loadLog(user?: string) {
  const path =
    user && /^[a-z0-9-]+$/.test(user)
      ? `data/users/${user}.json`
      : "data/activity-log.json";
  const raw = readFileSync(path, "utf-8");
  const log: ActivityEvent[] = JSON.parse(raw);
  const hash = createHash("sha256").update(raw).digest("hex").slice(0, 16);
  const weighted = log.map((e) => ({ ...e, weight: ACTION_WEIGHT[e.action] }));
  return { weighted, hash };
}

async function inferJourneys(weightedLog: unknown, rejected: string[]): Promise<{ journeys: Journey[] }> {
  const msg = await client.messages.create({
    model: "claude-haiku-5-5",
    max_tokens: 1000,
    messages: [
      {
        role: "user",
        content: `You infer user "journeys": goals a user is actively working toward,
not one-off interests. Read this chronological activity log. Each event has a
weight (higher = stronger signal of intent).

${JSON.stringify(weightedLog, null, 2)}

Return ONLY strict JSON, no other text, in this shape:
{ "journeys": [ { "rank": 1, "name": "short journey name", "confidence": 0.0-1.0, "evidence": ["item", "..."] } ] }

Return at most 3 journeys, ranked by how clearly the user is pursuing them.
Ignore isolated or low-weight interests. ${rejected.length ? `The user has rejected these journeys. Do not suggest them again: ${rejected.join(", ")}` : ""}`,
      },
    ],
  });

  const text = msg.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .replace(/```json|```/g, "")
    .trim();

  return JSON.parse(text);
}

// GET /journeys  → cached if the log hasn't changed
// GET /journeys?refresh=1 → force a new LLM call
app.get("/journeys", async (req, res) => {
  try {
    const { weighted, hash } = loadLog(req.query.user as string | undefined);
    const forceRefresh = req.query.refresh === "1";

    let result: { journeys: Journey[] } | undefined;
    let cached = false;

    if (!forceRefresh) {
      const row = db
        .prepare("SELECT journeys FROM journey_cache WHERE log_hash = ?")
        .get(hash) as { journeys: string } | undefined;
      if (row) { result = JSON.parse(row.journeys); cached = true; }
    }

    if (!result) {
      const rejected = (db
        .prepare("SELECT DISTINCT journey_name FROM feedback WHERE action = 'reject'")
        .all() as { journey_name: string }[]).map((r) => r.journey_name);

      console.log("calling LLM", hash, "avoiding:", rejected);
      result = await inferJourneys(weighted, rejected);
      db.prepare(
        "INSERT OR REPLACE INTO journey_cache (log_hash, journeys, created_at) VALUES (?, ?, ?)"
      ).run(hash, JSON.stringify(result), new Date().toISOString());
    }
    res.json({ journeys: applyFeedback(result.journeys, hash), logHash: hash, cached });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to infer journeys" });
  }
});

// POST /feedback → save one tap
app.post("/feedback", (req, res) => {
  const { logHash, journeyName, action, newName, rank, time } = req.body ?? {};

  if (
    !logHash ||
    !journeyName ||
    !["confirm", "reject", "rename"].includes(action)
  ) {
    return res.status(400).json({ error: "Invalid feedback event" });
  }
  if (action === "rename" && !newName) {
    return res.status(400).json({ error: "Rename needs newName" });
  }

  const info = db
    .prepare(
      `INSERT INTO feedback (log_hash, journey_name, action, new_name, rank, time)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      logHash,
      journeyName,
      action,
      newName ?? null,
      rank,
      time ?? new Date().toISOString(),
    );

  console.log("feedback saved", {
    id: info.lastInsertRowid,
    journeyName,
    action,
  });
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

// GET /feedback → see everything you've tapped
app.get("/feedback", (_req, res) => {
  const rows = db.prepare("SELECT * FROM feedback ORDER BY id DESC").all();
  res.json(rows);
});

app.listen(3000, () => console.log("PinPath running on http://localhost:3000"));

app.post("/pin-events", (req, res) => {
  const { logHash, journeyId, pin, action } = req.body ?? {};
  if (!logHash || !journeyId || !pin || !(action in PIN_POINTS)) {
    return res.status(400).json({ error: "Invalid pin event" });
  }
  db.prepare(
    "INSERT INTO pin_events (log_hash, journey_id, pin, action, time) VALUES (?, ?, ?, ?, ?)",
  ).run(logHash, journeyId, pin, action, new Date().toISOString());

  if (action !== "view") console.log("pin event", { journeyId, pin, action });
  res.status(201).json({ ok: true });
});
