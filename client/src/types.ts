export type Journey = {
  rank: number;
  name: string;
  confidence: number;
  evidence: string[];
};

export type FeedbackAction = "confirm" | "reject" | "rename";

export type FeedbackEvent = {
  journeyName: string; // name the model gave it
  action: FeedbackAction;
  newName?: string; // only for rename
  rank: number; // where it was in the list when tapped
  time: string; // ISO timestamp
};
