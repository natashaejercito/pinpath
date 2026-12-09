import { useCallback, useEffect, useState } from "react";
import JourneyCard from "./JourneyCard";
import type { Journey, FeedbackAction, FeedbackEvent, PinAction} from "./types";
import "./App.css";


export default function App() {
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [loading, setLoading] = useState(true);
  const [logHash, setLogHash] = useState("");

  const loadJourneys = useCallback(() => {
    return fetch(`/journeys${window.location.search}`)
      .then((r) => r.json())
      .then((data) => {
        setJourneys(data.journeys);
        setLogHash(data.logHash);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadJourneys();
  }, [loadJourneys]);

  async function handleFeedback(
    j: Journey,
    action: FeedbackAction,
    newName?: string,
  ) {
    const event: FeedbackEvent = {
      logHash,
      journeyName: j.id, // always the original name
      action,
      newName,
      rank: j.rank,
      time: new Date().toISOString(),
    };
    try {
      await fetch("/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(event),
      });
      await loadJourneys(); // server re-ranks, page updates
    } catch (err) {
      console.error("feedback failed", err);
    }
  }

  return (
    <main>
      <h1>PinPath</h1>
      <p className="subtitle">Looks like you're working on…</p>
      {loading && <p>Reading your activity…</p>}
      {!loading && journeys.length === 0 && (
        <p>No active journeys right now.</p>
      )}
      {journeys.map((j) => (
        <JourneyCard
          key={j.id}
          journey={j}
          status={j.confirmed ? "confirm" : undefined}
          onFeedback={(action, newName) => handleFeedback(j, action, newName)}
          onPinEvent={(pin, action) => handlePinEvent(j, pin, action)}
        />
      ))}
    </main>
  );
  async function handlePinEvent(j: Journey, pin: string, action: PinAction) {
    try {
      await fetch("/pin-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logHash, journeyId: j.id, pin, action }),
      });
      if (action !== "view") await loadJourneys(); // views don't change the score, so no reload
    } catch (err) {
      console.error("pin event failed", err);
    }
  }
}

