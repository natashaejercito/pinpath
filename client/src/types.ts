export type Journey = {
  id: string; // original name, never changes
  rank: number;
  name: string; // display name (may be renamed)
  confidence: number;
  evidence: string[];
  confirmed: boolean;
};

export type FeedbackAction = "confirm" | "reject" | "rename";

export type FeedbackEvent = {
  logHash: string;
  journeyName: string;
  action: FeedbackAction;
  newName?: string;
  rank: number;
  time: string;
};
