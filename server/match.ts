import type { Answer, Prompt } from "./types.ts";

export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/([a-z])#/g, "$1 sharp") // C, C# and C++ are three different languages
    .replace(/\+/g, " plus ")
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^(the|a|an) /, "");
}

/** Edit distance where a swap of two neighbouring letters counts as one mistake. */
export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, d[i - 2]![j - 2]! + 1);
      }
      d[i]![j] = best;
    }
  }
  return d[a.length]![b.length]!;
}

/** Short words get no slack, so a random string can't luck into an answer. */
function allowedTypos(length: number): number {
  if (length < 5) return 0;
  return length < 9 ? 1 : 2;
}

const digits = (text: string) => text.replace(/\D/g, "");
const letterCount = (text: string) => text.replace(/[^a-z]/g, "").length;
const withoutSpaces = (text: string) => text.replaceAll(" ", "");

/**
 * Find the answer a player meant. An exact match always wins, then a match that only differs
 * in spacing. Otherwise the closest spelling wins, but only if one answer is closer than every
 * other. Numbers are never treated as typos, so "CS 181" can't pass for "CS 180".
 */
export function findAnswer(prompt: Prompt, guess: string): Answer | null {
  const text = normalize(guess);
  if (!text) return null;

  for (const answer of prompt.answers) {
    if (answer.aliases.includes(text)) return answer;
  }

  const compact = withoutSpaces(text);
  for (const answer of prompt.answers) {
    if (answer.aliases.some((alias) => withoutSpaces(alias) === compact)) return answer;
  }

  let best: Answer | null = null;
  let bestDistance = Infinity;
  let tied = false;
  for (const answer of prompt.answers) {
    for (const alias of answer.aliases) {
      const limit = allowedTypos(Math.min(letterCount(alias), letterCount(text)));
      if (limit === 0 || digits(alias) !== digits(text)) continue;
      if (Math.abs(alias.length - text.length) > limit) continue;
      const distance = editDistance(text, alias);
      if (distance > limit) continue;
      if (distance < bestDistance) {
        best = answer;
        bestDistance = distance;
        tied = false;
      } else if (distance === bestDistance && answer !== best) {
        tied = true;
      }
    }
  }
  return tied ? null : best;
}
