# PinPath

> Turning user activity and feedback into better-ranked journeys.


https://github.com/user-attachments/assets/c88aa78f-1790-496c-8a9a-c14424f62a66

PinPath is a small demo inspired by Pinterest's work on **user journeys**: inferring the goals people are actively working toward (like *setting up a study desk*), not just their interests (like *desks*). It reads a user's activity log, asks an LLM to name and rank their journeys, then collects feedback on each one so the ranking can improve.

**Result:** in a small simulation with four fake users, feedback corrected a wrong journey ranking in 24 of 24 runs, but an abandoned journey only lost by 2 points, because nothing detects when a journey is over. Details in the [case study](docs/case-study.md).

Based on Pinterest Engineering's posts:
- [From Activity to Intent: Generating User Journeys with LLMs](https://medium.com/pinterest-engineering/from-activity-to-intent-generating-user-journeys-with-llms-9652b9417626)
- [Identify User Journeys at Pinterest](https://medium.com/pinterest-engineering/identify-user-journeys-at-pinterest-b517f6275b42)


## How it works

```
Activity log (views, searches, saves, add to cart)
        ↓  weighted by action strength
LLM → ranked journeys (strict JSON), cached per log version
        ↓
Journey cards → confirm / reject / rename
        ↓
Feedback saved to SQLite → (next) re-ranking
```

## Tech stack

- **Back end:** Node, Express, TypeScript
- **Front end:** React, Vite, TypeScript
- **LLM:** Anthropic API
- **Storage:** SQLite (`node:sqlite`)

## Run it locally

Requires Node 22.13+.

```bash
# 1. Install
npm install
cd client && npm install && cd ..

# 2. Add your API key
echo "ANTHROPIC_API_KEY=your-key-here" > .env

# 3. Start the server (port 3000)
npm run dev

# 4. In a second terminal, start the client (port 5173)
cd client && npm run dev
```

Open http://localhost:5173.

## API

| Method | Route | What it does |
|---|---|---|
| GET | `/journeys` | Ranked journeys for the current log (cached) |
| GET | `/journeys?refresh=1` | Force a fresh LLM call |
| POST | `/feedback` | Save a confirm / reject / rename tap |
| GET | `/feedback` | List all saved feedback |

## Roadmap

- [x] Infer ranked journeys from an activity log
- [x] Journey cards with confirm / reject / rename
- [x] Cache journeys and save feedback
- [ ] Re-rank journeys from explicit + implicit feedback
- [ ] Detect when a journey is done or abandoned
- [ ] Measure whether rankings improve

---

Personal project, not affiliated with Pinterest. MIT licensed.
