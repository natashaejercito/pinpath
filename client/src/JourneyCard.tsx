import { useState } from "react";
import type { Journey, FeedbackAction } from "./types";

type Props = {
  journey: Journey;
  status?: FeedbackAction;
  onFeedback: (action: FeedbackAction, newName?: string) => void;
};

export default function JourneyCard({ journey, status, onFeedback }: Props) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(journey.name);

  return (
    <div className={`card ${status ?? ""}`}>
      <div className="card-header">
        <span className="rank">#{journey.rank}</span>
        <h3>{journey.name}</h3>
        <span className="confidence">
          {Math.round(journey.confidence * 100)}%
        </span>
      </div>

      <p className="evidence">Because you: {journey.evidence.join(", ")}</p>

      {renaming ? (
        <div className="actions">
          <input value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button
            onClick={() => {
              onFeedback("rename", draft);
              setRenaming(false);
            }}
          >
            Save
          </button>
          <button onClick={() => setRenaming(false)}>Cancel</button>
        </div>
      ) : (
        <div className="actions">
          <button onClick={() => onFeedback("confirm")}>✓ That's me</button>
          <button onClick={() => onFeedback("reject")}>✕ Not really</button>
          <button onClick={() => setRenaming(true)}>✎ Rename</button>
        </div>
      )}
    </div>
  );
}
