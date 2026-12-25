import type { Answer, Prompt } from "./types.ts";

export type Counts = Record<string, number>;

export const TIERS = [
  { name: "Tap water", points: 10, atLeast: 0.6 },
  { name: "Lukewarm", points: 25, atLeast: 0.3 },
  { name: "Simmering", points: 45, atLeast: 0.12 },
  { name: "Boiling", points: 65, atLeast: 0.05 },
  { name: "Full steam", points: 85, atLeast: 0.015 },
  { name: "Blew the whistle", points: 100, atLeast: 0 },
] as const;

/** Starting popularity for each level, used until real answers outweigh it. */
const LEVEL_WEIGHT = [0, 100, 42, 19, 8, 3, 1] as const;

/** The starting estimate counts as much as this many real players. */
export const PRIOR_PLAYERS = 50;

function popularity(prompt: Prompt, answer: Answer, counts: Counts): number {
  const totalWeight = prompt.answers.reduce((sum, a) => sum + LEVEL_WEIGHT[a.level], 0);
  const estimated = (LEVEL_WEIGHT[answer.level] / totalWeight) * PRIOR_PLAYERS;
  return estimated + (counts[answer.id] ?? 0);
}

/**
 * Compare an answer with the prompt's most popular one. Using a ratio rather than a raw
 * percentage keeps scoring fair between a prompt with 9 answers and one with 92.
 */
export function scoreAnswer(prompt: Prompt, answer: Answer, counts: Counts) {
  const top = Math.max(...prompt.answers.map((a) => popularity(prompt, a, counts)));
  const ratio = popularity(prompt, answer, counts) / top;
  const tier = TIERS.find((t) => ratio >= t.atLeast)!;
  return { tier: tier.name, points: tier.points };
}

export function rarestAnswers(prompt: Prompt, counts: Counts, howMany: number): string[] {
  return [...prompt.answers]
    .sort((a, b) => popularity(prompt, a, counts) - popularity(prompt, b, counts))
    .slice(0, howMany)
    .map((a) => a.name);
}
