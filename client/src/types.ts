export type Journey = {
  id: string; // original name, never changes
  rank: number;
  name: string; // display name (may be renamed)
  confidence: number;
  evidence: string[];
  confirmed: boolean;
  score: number;
  implicitScore: number;
};

export type FeedbackAction = "confirm" | "reject" | "rename";
export type PinAction =
  | "view"
  | "click"
  | "save"
  | "shop_the_look"
  | "add_to_cart";

export type FeedbackEvent = {
  logHash: string;
  journeyName: string;
  action: FeedbackAction;
  newName?: string;
  rank: number;
  time: string;
};
