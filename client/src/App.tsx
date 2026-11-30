import { useEffect, useState } from "react";
import JourneyCard from "./JourneyCard";
import type { Journey, FeedbackAction, FeedbackEvent } from "./types";
import "./App.css";

export default function App() {
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [status, setStatus] = useState<Record<string, FeedbackAction>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/journeys")
      .then((r) => r.json())
      .then((data) => setJourneys(data.journeys))
      .finally(() => setLoading(false));
  }, []);

  function handleFeedback(
    j: Journey,
    action: FeedbackAction,
    newName?: string,
  ) {
    const event: FeedbackEvent = {
      journeyName: j.name,
      action,
      newName,
      rank: j.rank,
      time: new Date().toISOString(),
    };
    console.log("feedback", event); // next step: POST this to /feedback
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
