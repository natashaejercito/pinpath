const BASE = "http://localhost:3000";

type J = {
  id: string;
  name: string;
  rank: number;
  score: number;
  confirmed: boolean;
  evidence: string[];
};
type Step =
  | { target: "real" | "decoy"; kind: "feedback"; action: "confirm" | "reject" }
  | {
      target: "real" | "decoy";
      kind: "pin";
      action: "click" | "save" | "shop_the_look" | "add_to_cart";
      pin: number;
    };

const USERS: {
  user: string;
  style: string;
  real: RegExp;
  decoy: RegExp;
  steps: Step[];
}[] = [
  {
    user: "mika",
    style: "explicit",
    real: /snowboard|ski/i,
    decoy: /japan|tokyo|shibuya|travel/i,
    steps: [{ target: "real", kind: "feedback", action: "confirm" }],
  },
  {
    user: "jordan",
    style: "implicit only",
    real: /desk|study|workspace|room/i,
    decoy: /sneaker|shoe|jordan|new balance/i,
    steps: [
      { target: "real", kind: "pin", action: "add_to_cart", pin: 0 },
      { target: "real", kind: "pin", action: "add_to_cart", pin: 1 },
      { target: "decoy", kind: "pin", action: "click", pin: 0 },
    ],
  },
  {
    user: "ana",
    style: "conflict",
    real: /japan|kyoto|tokyo|trip/i,
    decoy: /snowboard|ski|hokkaido/i,
    steps: [
      { target: "real", kind: "feedback", action: "confirm" },
      { target: "decoy", kind: "pin", action: "add_to_cart", pin: 0 },
      { target: "decoy", kind: "pin", action: "add_to_cart", pin: 1 },
      { target: "decoy", kind: "pin", action: "add_to_cart", pin: 2 },
    ],
  },
  {
    user: "sam",
    style: "abandoner",
    real: /desk|study|chair|corner/i,
    decoy: /heel|shoe|pump/i,
    steps: [{ target: "real", kind: "pin", action: "click", pin: 0 }],
  },
];

const text = (j: J) => `${j.name} ${j.evidence.join(" ")}`;
// Prefer matching on the journey name; only fall back to evidence.
// Never let the decoy be the same journey as the real goal.
const findJ = (js: J[], re: RegExp, excludeId?: string) =>
  js.find((j) => j.id !== excludeId && re.test(j.name)) ??
  js.find((j) => j.id !== excludeId && re.test(text(j)));

async function getJourneys(user: string, refresh = false) {
  const r = await fetch(
    `${BASE}/journeys?user=${user}${refresh ? "&refresh=1" : ""}`,
  );
  return (await r.json()) as { journeys: J[]; logHash: string };
}

async function post(path: string, body: unknown) {
  const r = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) console.warn(path, r.status, await r.text());
}

async function run() {
  const rows = [];

    for (const u of USERS) {
      const before = await getJourneys(u.user, true); // fresh LLM call
      const realBefore = findJ(before.journeys, u.real);
      const decoyBefore = findJ(before.journeys, u.decoy, realBefore?.id);
      for (const step of u.steps) {
        const target = step.target === "real" ? realBefore : decoyBefore;
        if (!target) continue;

        if (step.kind === "feedback") {
          await post("/feedback", {
            logHash: before.logHash,
            journeyName: target.id,
            action: step.action,
            rank: target.rank,
            time: new Date().toISOString(),
          });
        } else {
          await post("/pin-events", {
            logHash: before.logHash,
            journeyId: target.id,
            pin: target.evidence[step.pin] ?? target.evidence[0],
            action: step.action,
          });
        }
      }

      const after = await getJourneys(u.user);
      const realAfter = after.journeys.find((j) => j.id === realBefore?.id);
      const decoyAfter = after.journeys.find(
          (j) => j.id === decoyBefore?.id,
        );

      rows.push({
        user: u.user,
        style: u.style,
        "real goal (LLM name)": realBefore?.name ?? "NOT FOUND",
        "rank before": realBefore?.rank ?? "-",
        "rank after": realAfter?.rank ?? "-",
        "score after": realAfter?.score ?? "-",
        "top journey after": after.journeys[0]?.name ?? "-",
        "decoy (LLM name)": decoyBefore?.name ?? "NOT FOUND",
        "decoy rank after": decoyAfter?.rank ?? "-",
        "decoy score after": decoyAfter?.score ?? "-",
      });
    }

  console.table(rows);
}

run().catch(console.error);
