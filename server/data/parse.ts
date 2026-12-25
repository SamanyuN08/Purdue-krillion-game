import { normalize } from "../match.ts";
import type { Answer, Level, Prompt } from "../types.ts";

interface Source {
  id: string;
  category: Prompt["category"];
  text: string;
  /** People can be answered by last name when only one person on the list has it. */
  people?: boolean;
  /** One line per level, most obvious first. Entries split by ";", nicknames by "=". */
  levels: [string, string, string, string, string, string];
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

  if (source.people) {
    const lastName = (a: Answer) => normalize(a.name.replace(/ (Jr\.|Sr\.)$/, "")).split(" ").slice(1).join(" ");
    const tally = new Map<string, number>();
    for (const a of answers) tally.set(lastName(a), (tally.get(lastName(a)) ?? 0) + 1);
    const taken = new Set(answers.flatMap((a) => a.aliases));
    for (const a of answers) {
      const last = lastName(a);
      if (last && tally.get(last) === 1 && !taken.has(last)) a.aliases.push(last);
    }
  }

  return { id: source.id, category: source.category, text: source.text, answers };
}
