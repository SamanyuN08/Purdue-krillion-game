import { normalize } from "../match.ts";
import type { Answer, Level, Prompt } from "../types.ts";

/** One line per level, most obvious first. Entries split by ";", nicknames by "=". */
export type Levels = [string, string, string, string, string, string];

interface Source {
  id: string;
  category: Prompt["category"];
  text: string;
  /** People can be answered by last name when only one person on the list has it. */
  people?: boolean;
  levels: Levels;
}

export function definePrompt(source: Source): Prompt {
  const answers: Answer[] = source.levels.flatMap((line, i) =>
    line
      .split(";")
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => {
        const [name = "", ...nicknames] = entry.split("=").map((s) => s.trim());
        return {
          id: normalize(name).replace(/ /g, "-"),
          name,
          level: (i + 1) as Level,
          aliases: [...new Set([name, ...nicknames].map(normalize))],
        };
      }),
  );

  if (source.people) addLastNames(answers);

  return { id: source.id, category: source.category, text: source.text, answers };
}

/** "Stephen McKinley Henderson" can be answered as "McKinley Henderson" or "Henderson". */
function lastNames(answer: Answer): string[] {
  const words = normalize(answer.name.replace(/ (Jr\.|Sr\.)$/, "")).split(" ").slice(1);
  return words.length ? [...new Set([words.join(" "), words.at(-1)!])] : [];
}

function addLastNames(answers: Answer[]) {
  const tally = new Map<string, number>();
  for (const a of answers) for (const last of lastNames(a)) tally.set(last, (tally.get(last) ?? 0) + 1);
  const taken = new Set(answers.flatMap((a) => a.aliases));
  for (const a of answers) {
    for (const last of lastNames(a)) {
      if (last.length > 1 && tally.get(last) === 1 && !taken.has(last)) a.aliases.push(last);
    }
  }
}

/**
 * Combine lists for a broader prompt. The first list keeps its levels. Everyone else moves
 * one level rarer, since being well known in one sport doesn't make you the first name overall.
 */
export function mergeLevels(main: Levels, ...others: Levels[]): Levels {
  const out: string[][] = [[], [], [], [], [], []];
  const seen = new Set<string>();
  const add = (list: Levels, shift: number) =>
    list.forEach((line, i) => {
      for (const entry of line.split(";").map((e) => e.trim()).filter(Boolean)) {
        const key = normalize(entry.split("=")[0]!);
        if (seen.has(key)) continue;
        seen.add(key);
        out[Math.min(i + shift, 5)]!.push(entry);
      }
    });
  add(main, 0);
  for (const list of others) add(list, 1);
  return out.map((entries) => entries.join("; ")) as Levels;
}
