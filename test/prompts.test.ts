import { describe, expect, it } from "vitest";
import { PROMPTS } from "../server/data/prompts.ts";
import { scoreAnswer } from "../server/scoring.ts";

describe.each(PROMPTS.map((p) => [p.id, p] as const))("prompt %s", (_id, prompt) => {
  it("has no duplicate answers", () => {
    const ids = prompt.answers.map((a) => a.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it("never lets one spelling mean two answers", () => {
    const owner = new Map<string, string>();
    const clashes: string[] = [];
    for (const a of prompt.answers)
      for (const alias of a.aliases) {
        if (owner.has(alias) && owner.get(alias) !== a.id) clashes.push(`${alias}: ${owner.get(alias)} / ${a.id}`);
        owner.set(alias, a.id);
      }
    expect(clashes).toEqual([]);
  });

  it("has an obvious answer to anchor the scoring", () => {
    expect(prompt.answers.some((a) => a.level === 1)).toBe(true);
  });

  it("rewards digging past the obvious answers", () => {
    expect(Math.max(...prompt.answers.map((a) => scoreAnswer(prompt, a, {}).points))).toBeGreaterThanOrEqual(45);
  });
});

it("lists all 92 Indiana counties", () => {
  expect(PROMPTS.find((p) => p.id === "indiana-counties")!.answers).toHaveLength(92);
});

it("lists the other 17 Big Ten schools and their nicknames", () => {
  expect(PROMPTS.find((p) => p.id === "big-ten")!.answers).toHaveLength(17);
  expect(PROMPTS.find((p) => p.id === "big-ten-nicknames")!.answers).toHaveLength(17);
});
