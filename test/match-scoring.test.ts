import { describe, expect, it } from "vitest";
import { PROMPT_BY_ID } from "../server/data/index.ts";
import { editDistance, findAnswer, normalize } from "../server/match.ts";
import { rarestAnswers, scoreAnswer } from "../server/scoring.ts";

const prompt = (id: string) => PROMPT_BY_ID.get(id)!;
const match = (id: string, text: string) => findAnswer(prompt(id), text)?.name ?? null;

describe("matching", () => {
  it("ignores case, accents, punctuation and a leading 'the'", () => {
    expect(normalize("  The Córdova Rec-Center! ")).toBe("cordova rec center");
  });
  it("counts swapped letters as one mistake", () => {
    expect(editDistance("purdue", "prudue")).toBe(1);
  });
  it("accepts nicknames and last names", () => {
    expect(match("buildings", "corec")).toBe("Córdova Recreational Sports Center");
    expect(match("astronauts", "cernan")).toBe("Eugene Cernan");
    expect(match("nba", "etwaun moore")).toBe("E'Twaun Moore");
  });
  it("forgives small typos", () => {
    expect(match("nfl-modern", "Geroge Karlaftis")).toBe("George Karlaftis");
    expect(match("residence-halls", "McCutchen")).toBe("McCutcheon Hall");
  });
  it("rejects made-up words and typos in short codes", () => {
    expect(match("building-codes", "WALK")).toBeNull();
    expect(match("astronauts", "bonos")).toBeNull();
    expect(match("buildings", "")).toBeNull();
  });
  it("reads course codes strictly but ignores spacing", () => {
    expect(match("courses", "cs180")).toBe("CS 180");
    expect(match("courses", "MA16100")).toBe("MA 161");
    expect(match("courses", "CS 181")).toBeNull();
    expect(match("courses", "PHYS 173")).toBeNull();
  });
  it("won't guess between people who share a last name", () => {
    expect(match("nba", "Edwards")).toBeNull();
    expect(match("nba", "Vince Edwards")).toBe("Vince Edwards");
  });
});

describe("answers players reported as wrongly rejected", () => {
  it.each(["bgr run", "railroad jump", "jump over the train tracks", "fountain run", "key shaking"])("accepts %s", (guess) => {
    expect(match("traditions", guess)).not.toBeNull();
  });
  it("counts every way of saying the track jump as one tradition", () => {
    expect(match("traditions", "railroad jump")).toBe("Crossing the Tracks");
    expect(match("traditions", "jump the tracks")).toBe("Crossing the Tracks");
  });
});

it.each(["taco express", "latea", "rice cafe", "dt kirbys", "dos amigos"])("knows the local spot %s", (guess) => {
  expect(match("local-food", guess)).not.toBeNull();
});

describe("scoring", () => {
  const p = prompt("astronauts");
  const armstrong = findAnswer(p, "armstrong")!;
  const bridges = findAnswer(p, "roy bridges")!;

  it("starts from the estimates", () => {
    expect(scoreAnswer(p, armstrong, {}).points).toBe(10);
    expect(scoreAnswer(p, bridges, {}).points).toBe(100);
  });
  it("lowers an answer's value once players catch on", () => {
    expect(scoreAnswer(p, bridges, { [bridges.id]: 200 }).points).toBe(10);
  });
  it("keeps a rare answer valuable after one player finds it", () => {
    expect(scoreAnswer(p, bridges, { [bridges.id]: 1 }).points).toBe(85);
  });
  it.each([
    ["local-food", "hotbox pizza"],
    ["local-food", "olive garden"],
    ["big-ten", "rutgers"],
    ["dining", "qdoba"],
  ])("doesn't treat a well-known answer as rare: %s, %s", (id, guess) => {
    const known = prompt(id);
    expect(scoreAnswer(known, findAnswer(known, guess)!, {}).points).toBeLessThanOrEqual(45);
  });
  it("names the rarest answers", () => {
    expect(rarestAnswers(p, {}, 3)).toHaveLength(3);
    expect(rarestAnswers(p, {}, 3)).not.toContain("Neil Armstrong");
  });
});

it("keeps C, C++ and C# apart", () => {
  const languages = PROMPT_BY_ID.get("programming-languages")!;
  expect(["c", "C++", "c#", "c sharp"].map((g) => findAnswer(languages, g)?.name)).toEqual(["C", "C++", "C#", "C#"]);
});

it("lists every member of the short, fixed lists", () => {
  const sizes = {
    moonwalkers: 12, "greek-letters": 24, "amino-acids": 20, "metric-prefixes": 24, "si-units": 29,
    "one-letter-elements": 14, constellations: 88, "sec-schools": 16, "big-12-schools": 16, "acc-schools": 18,
    "midwest-states": 12, "big-ten-states": 14,
  };
  for (const [id, size] of Object.entries(sizes)) expect(PROMPT_BY_ID.get(id)!.answers, id).toHaveLength(size);
});
