import "dotenv/config";
import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";
import { ACTION_WEIGHT } from "./weights";

type Action = keyof typeof ACTION_WEIGHT;
type ActivityEvent = { time: string; action: Action; item: string };

const app = express();
const client = new Anthropic(); // reads ANTHROPIC_API_KEY from .env

// Load the fake activity log and tag each event with its strength
const log: ActivityEvent[] = JSON.parse(
  readFileSync("data/activity-log.json", "utf-8"),
);
const weightedLog = log.map((e) => ({ ...e, weight: ACTION_WEIGHT[e.action] }));

app.get("/journeys", async (_req, res) => {
  try {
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

    const result = JSON.parse(text);
    console.log(JSON.stringify(result, null, 2));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to infer journeys" });
  }
});

app.listen(3000, () => console.log("PinPath running on http://localhost:3000"));
