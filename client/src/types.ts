export type Journey = {
  rank: number;
  name: string;
  confidence: number;
  evidence: string[];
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
