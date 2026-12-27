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

describe("the leaderboard", () => {
  const board = async (n: number) => (await post("/leaderboard", { playerId: player(n) })).body;

  it("ranks finished games, shares ranks in a tie and never shows player ids", async () => {
    for (const [n, name, level] of [[1, "Ann", "obvious"], [2, "Bo", "rare"], [3, "Cy", "obvious"]] as const) {
      const { id } = await start(n);
      await play(id, level);
      clock += 1000;
      expect((await post(`/games/${id}/post`, { name })).status).toBe(200);
    }
    const { today, allTime } = await board(3);
    expect(today.rows.map((r: any) => [r.rank, r.name, r.you])).toEqual([[1, "Bo", false], [2, "Ann", false], [2, "Cy", true]]);
    expect(allTime.rows).toEqual(today.rows);
    expect(JSON.stringify(today)).not.toContain(player(1));
    expect((await board(9)).today.you).toBeNull();
  });

  it("counts a day once however often it's posted, then adds the next day", async () => {
    const { id } = await start(1);
    await play(id, "obvious");
    await post(`/games/${id}/post`, { name: "Ann" });
    await post(`/games/${id}/post`, { name: "Annie" });
    expect((await board(1)).allTime.you).toMatchObject({ name: "Annie", score: 70 });
    clock += 86_400_000;
    const next = await start(1);
    for (let i = 0; i < 7; i++) {
      await post(`/games/${next.id}/prompt`);
      const list = PROMPT_BY_ID.get(dailyPromptIds("2026-12-27")[i]!)!.answers;
      await post(`/games/${next.id}/answer`, { guess: list[0]!.name });
    }
    await post(`/games/${next.id}/post`, { name: "Annie" });
    const { today, allTime } = await board(1);
    expect([today.you.score, allTime.you.score]).toEqual([70, 140]);
    expect(await store.removeName("2026-12-27", "Annie")).toBe(2);
  });

  it("gives a player outside the top 50 their real rank", async () => {
    for (let i = 0; i < 60; i++) await store.postScore("2026-12-26", player(i), { name: `P${i}`, score: 700 - i * 5, at: i });
    const { today } = await board(57);
    expect(today.rows).toHaveLength(50);
    expect(today.you).toEqual({ rank: 58, name: "P57", score: 415, you: true });
  });

  it("turns away unfinished games, practice games and bad names", async () => {
    const { id } = await start(1);
    expect((await post(`/games/${id}/post`, { name: "Ann" })).status).toBe(404);
    const practice = await start(1, "practice");
    expect((await post(`/games/${practice.id}/post`, { name: "Ann" })).status).toBe(404);
    for (const name of ["", "x", "a".repeat(17), "<b>hi</b>", "f u c k", "sh1t", 7, null])
      expect((await post(`/games/${id}/post`, { name })).status, String(name)).toBe(400);
    for (const name of ["Sam", "Scunthorpe", "Cassidy", "José 08"])
      expect((await post(`/games/${id}/post`, { name })).status, name).toBe(404);
  });
});
