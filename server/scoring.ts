import type { Answer, Prompt } from "./types.ts";

export type Counts = Record<string, number>;

export const TIERS = [
  { name: "Slow roll", points: 10, atLeast: 0.6 },
  { name: "Rolling", points: 25, atLeast: 0.3 },
  { name: "Picking up steam", points: 45, atLeast: 0.12 },
  { name: "Full steam", points: 65, atLeast: 0.05 },
  { name: "Express", points: 85, atLeast: 0.015 },
  { name: "Rang the bell", points: 100, atLeast: 0 },
] as const;

/** Starting popularity for each level, used until real answers outweigh it. */
const LEVEL_WEIGHT = [0, 100, 42, 19, 8, 3, 1] as const;

/** Before anyone plays, the most obvious answers count as if this many players had said them. */
export const PRIOR_PLAYERS = 40;

function popularity(answer: Answer, counts: Counts): number {
  return (LEVEL_WEIGHT[answer.level] / 100) * PRIOR_PLAYERS + (counts[answer.id] ?? 0);
}

/**
 * Compare an answer with the prompt's most popular one. Using a ratio rather than a raw
 * percentage keeps scoring fair between a prompt with 9 answers and one with 92.
 */
export function scoreAnswer(prompt: Prompt, answer: Answer, counts: Counts) {
  const top = Math.max(...prompt.answers.map((a) => popularity(a, counts)));
  const ratio = popularity(answer, counts) / top;
  const tier = TIERS.find((t) => ratio >= t.atLeast)!;
  return { tier: tier.name, points: tier.points };
}

export function rarestAnswers(prompt: Prompt, counts: Counts, howMany: number): string[] {
  return [...prompt.answers]
    .sort((a, b) => popularity(a, counts) - popularity(b, counts))
    .slice(0, howMany)
    .map((a) => a.name);
}
