/** How obvious an answer is before real players weigh in: 1 = everyone says it, 6 = almost nobody. */
export type Level = 1 | 2 | 3 | 4 | 5 | 6;

export interface Answer {
  id: string;
  name: string;
  level: Level;
  aliases: string[];
}

export interface Prompt {
  id: string;
  category: "Campus" | "Sports" | "History" | "Academics" | "Indiana" | "Space" | "Science" | "Business" | "Arts";
  text: string;
  answers: Answer[];
}

export interface Result {
  promptId: string;
  answer: string | null;
  points: number;
  tier: string | null;
  /** How many earlier players gave the same answer. */
  sameAnswer: number;
}

export type Mode = "daily" | "practice";

export interface Game {
  id: string;
  mode: Mode;
  date: string;
  promptIds: string[];
  results: Result[];
  /** Epoch ms when the current prompt was shown, or null between prompts. */
  startedAt: number | null;
}
