import { useEffect, useState } from "react";
import JourneyCard from "./JourneyCard";
import type { Journey, FeedbackAction, FeedbackEvent } from "./types";
import "./App.css";

export default function App() {
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [status, setStatus] = useState<Record<string, FeedbackAction>>({});
  const [loading, setLoading] = useState(true);
  const [logHash, setLogHash] = useState("");

  useEffect(() => {
    fetch("/journeys")
      .then((r) => r.json())
      .then((data) => {
        setJourneys(data.journeys);
        setLogHash(data.logHash);
      })
      .finally(() => setLoading(false));
  }, []);

  function handleFeedback(
    j: Journey,
    action: FeedbackAction,
    newName?: string,
  ) {
    const event: FeedbackEvent = {
      logHash,
      journeyName: j.name,
      action,
      newName,
      rank: j.rank,
      time: new Date().toISOString(),
    };

    fetch("/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(event),
    }).catch((err) => console.error("feedback failed", err));

    // update the card on screen (green / faded / renamed)
    setStatus((s) => ({ ...s, [j.name]: action }));
    if (action === "rename" && newName) {
      setJourneys((js) =>
        js.map((x) => (x.name === j.name ? { ...x, name: newName } : x)),
      );
    }
  }

  return (
    <main>
      <h1>PinPath</h1>
      <p className="subtitle">Looks like you're working on…</p>
      {loading && <p>Reading your activity…</p>}
      {journeys.map((j) => (
        <JourneyCard
          key={j.rank}
          journey={j}
          status={status[j.name]}
          onFeedback={(action, newName) => handleFeedback(j, action, newName)}
        />
      ))}
    </main>
  );
}
