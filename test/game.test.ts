import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, expect, it, describe } from "vitest";
import { createApp } from "../server/app.ts";
import { campusDate, dailyPromptIds, nextGameAt } from "../server/daily.ts";
import { BATCHES, PROMPTS, PROMPT_BY_ID } from "../server/data/index.ts";
import { MemoryStore } from "../server/store.ts";

const START = Date.parse("2026-12-26T18:00:00Z");
const player = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

let clock = START;
let base = "";
let close: () => void;
let store: MemoryStore;

beforeEach(async () => {
  clock = START;
  store = new MemoryStore();
  const server = createApp(store, () => clock).listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  close = () => server.close();
});
afterEach(() => close());

async function post(path: string, body: object = {}) {
  const res = await fetch(base + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as any };
}
const start = async (n = 1, mode = "daily") => (await post("/games", { mode, playerId: player(n) })).body;
const answerFor = (i: number, level: "obvious" | "rare") => {
  const list = PROMPT_BY_ID.get(dailyPromptIds("2026-12-26")[i]!)!.answers;
  return level === "obvious" ? list[0]!.name : list.at(-1)!.name;
};
async function play(id: string, level: "obvious" | "rare") {
  let last: any;
  for (let i = 0; i < 7; i++) {
    await post(`/games/${id}/prompt`);
    last = (await post(`/games/${id}/answer`, { guess: answerFor(i, level) })).body;
  }
  return last.game;
}

describe("daily prompts", () => {
  it("resets at midnight in West Lafayette", () => {
    expect(campusDate(Date.parse("2026-12-26T04:59:00Z"))).toBe("2026-12-25");
    expect(campusDate(Date.parse("2026-12-26T05:00:00Z"))).toBe("2026-12-26");
  });
  it("gives seven different prompts, the same for everyone", () => {
    expect(new Set(dailyPromptIds("2027-01-15")).size).toBe(7);
    expect(dailyPromptIds("2027-01-15")).toEqual(dailyPromptIds("2027-01-15"));
  });
  it("doesn't repeat a prompt within a cycle", () => {
    const days = Math.floor(PROMPTS.length / 7);
    const ids = Array.from({ length: days }, (_, i) => dailyPromptIds(campusDate(START + i * 86_400_000))).flat();
    expect(new Set(ids).size).toBe(days * 7);
  });

  it("keeps the games already played and puts a Purdue prompt in every one", () => {
    expect(dailyPromptIds("2026-12-27")).toEqual([
      "nfl-modern", "sports-venues", "traditions", "astronauts", "apartments", "painter-players", "faculty",
    ]);
    const purdue = new Set(BATCHES[0].map((p) => p.id));
    for (let i = 0; i < 60; i++) {
      const day = dailyPromptIds(campusDate(START + i * 86_400_000));
      expect(new Set(day).size).toBe(7);
      expect(day.filter((id) => purdue.has(id)).length).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("the countdown", () => {
  it("ends at the next campus midnight, including when clocks change", () => {
    expect(nextGameAt(START)).toBe(Date.parse("2026-12-27T05:00:00Z"));
    expect(nextGameAt(Date.parse("2027-03-14T06:30:00Z"))).toBe(Date.parse("2027-03-15T04:00:00Z"));
  });
});

describe("playing a game", () => {
  it("scores rare answers above obvious ones and compares players", async () => {
    const low = await play((await start(1)).id, "obvious");
    const game = await start(2);
    const high = await play(game.id, "rare");
    expect(low.score).toBe(70);
    expect(high.score).toBeGreaterThan(low.score);
    const standing = await (await fetch(`${base}/games/${game.id}/standing`)).json();
    expect(standing).toMatchObject({ others: 1, percentBeaten: 100 });
  });

  it("lets a player retry after a wrong guess", async () => {
    const { id } = await start();
    await post(`/games/${id}/prompt`);
    expect((await post(`/games/${id}/answer`, { guess: "zzzzzz" })).body).toEqual({ accepted: false });
    expect((await post(`/games/${id}/answer`, { guess: answerFor(0, "obvious") })).body.accepted).toBe(true);
  });

  it("enforces the time limit on the server", async () => {
    const { id } = await start();
    await post(`/games/${id}/prompt`);
    clock += 30_000;
    const { body } = await post(`/games/${id}/answer`, { guess: answerFor(0, "rare") });
    expect(body.result).toMatchObject({ answer: null, points: 0 });
  });

  it("doesn't restart the clock or the game on reload", async () => {
    const { id } = await start();
    await post(`/games/${id}/prompt`);
    clock += 10_000;
    expect((await start()).id).toBe(id);
    expect((await post(`/games/${id}/prompt`)).body.msLeft).toBe(15_000);
  });

  it("scores a prompt once, even if the answer is sent twice at the same moment", async () => {
    const { id } = await start();
    await post(`/games/${id}/prompt`);
    const guess = answerFor(0, "obvious");
    const replies = await Promise.all([1, 2].map(() => post(`/games/${id}/answer`, { guess })));
    expect(replies.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it("never sends upcoming prompts or answers early", async () => {
    const game = await start();
    expect(JSON.stringify(game)).not.toContain(dailyPromptIds("2026-12-26")[1]);
  });

  it("saves reports, but only for prompts the player has seen", async () => {
    const ids = dailyPromptIds("2026-12-26");
    const { id } = await start();
    await post(`/games/${id}/prompt`);
    expect((await post(`/games/${id}/report`, { promptId: ids[0], guess: "Some Place!" })).status).toBe(200);
    expect((await post(`/games/${id}/report`, { promptId: ids[0] })).status).toBe(404);
    expect((await post(`/games/${id}/report`, { promptId: ids[3], guess: "x" })).status).toBe(404);
    await post(`/games/${id}/answer`, { guess: answerFor(0, "obvious") });
    expect((await post(`/games/${id}/report`, { promptId: ids[0] })).status).toBe(200);
    const reports = Object.keys((await store.getReports())[ids[0]!]!);
    expect(reports).toContain("rejected: some place");
    expect(reports.some((r) => r.startsWith("score: "))).toBe(true);
  });

  it("rejects bad input", async () => {
    expect((await post("/games", { mode: "daily", playerId: "nope" })).status).toBe(400);
    expect((await post(`/games/${player(9)}/prompt`)).status).toBe(404);
    const { id } = await start();
    await post(`/games/${id}/prompt`);
    expect((await post(`/games/${id}/answer`, { guess: "x".repeat(81) })).status).toBe(400);
  });
});
