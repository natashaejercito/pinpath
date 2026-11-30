import "dotenv/config";
import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { ACTION_WEIGHT } from "./weights";
import { db } from "./db";

type Action = keyof typeof ACTION_WEIGHT;
type ActivityEvent = { time: string; action: Action; item: string };

const app = express();
app.use(express.json());
const client = new Anthropic();

// Read the log and fingerprint it. If the log changes, the hash changes,
// and we know the cached journeys are out of date.
function loadLog() {
  const raw = readFileSync("data/activity-log.json", "utf-8");
  const log: ActivityEvent[] = JSON.parse(raw);
  const hash = createHash("sha256").update(raw).digest("hex").slice(0, 16);
  const weighted = log.map((e) => ({ ...e, weight: ACTION_WEIGHT[e.action] }));
  return { weighted, hash };
}

async function inferJourneys(weightedLog: unknown) {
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
Ignore isolated or low-weight interests.`,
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
    const { weighted, hash } = loadLog();
    const forceRefresh = req.query.refresh === "1";

    if (!forceRefresh) {
      const cached = db
        .prepare("SELECT journeys FROM journey_cache WHERE log_hash = ?")
        .get(hash) as { journeys: string } | undefined;
      if (cached) {
        console.log("cache hit", hash);
        return res.json({
          ...JSON.parse(cached.journeys),
          logHash: hash,
          cached: true,
        });
      }
    }

    console.log("cache miss, calling LLM", hash);
    const result = await inferJourneys(weighted);

    db.prepare(
      "INSERT OR REPLACE INTO journey_cache (log_hash, journeys, created_at) VALUES (?, ?, ?)",
    ).run(hash, JSON.stringify(result), new Date().toISOString());

    res.json({ ...result, logHash: hash, cached: false });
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
