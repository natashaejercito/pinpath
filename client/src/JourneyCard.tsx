import { useEffect, useState } from "react";
import type { Journey, FeedbackAction, PinAction } from "./types";

type Props = {
  journey: Journey;
  status?: FeedbackAction;
  onFeedback: (action: FeedbackAction, newName?: string) => void;
  onPinEvent: (pin: string, action: PinAction) => void;
};

function Pin({
  label,
  onEvent,
}: {
  label: string;
  onEvent: (a: PinAction) => void;
}) {
  useEffect(() => {
    onEvent("view");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const act = (a: PinAction) => (e: React.MouseEvent) => {
    e.stopPropagation(); // so the button doesn't also count as a click on the pin
    onEvent(a);
  };

  return (
    <div className="pin" onClick={() => onEvent("click")}>
      <span className="pin-label">{label}</span>
      <div className="pin-actions">
        <button onClick={act("save")}>Save</button>
        <button onClick={act("shop_the_look")}>Shop</button>
        <button onClick={act("add_to_cart")}>Cart</button>
      </div>
    </div>
  );
}

export default function JourneyCard({
  journey,
  status,
  onFeedback,
  onPinEvent,
}: Props) {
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

      <p className="score">
        score {journey.score} = {journey.confirmed ? "confirm 10 + " : ""}pins{" "}
        {journey.implicitScore}
      </p>

      <div className="pins">
        {journey.evidence.map((item) => (
          <Pin key={item} label={item} onEvent={(a) => onPinEvent(item, a)} />
        ))}
      </div>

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
