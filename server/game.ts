import { randomUUID } from "node:crypto";
import { campusDate, dailyPromptIds, dayNumber, nextGameAt, randomPromptIds } from "./daily.ts";
import { PROMPT_BY_ID } from "./data/index.ts";
import { findAnswer, normalize } from "./match.ts";
import { rarestAnswers, scoreAnswer } from "./scoring.ts";
import type { Store } from "./store.ts";
import type { Game, Mode, Result } from "./types.ts";

export const ANSWER_MS = 25_000;
/** Extra time so a slow connection doesn't cost someone their answer. */
const GRACE_MS = 1_500;

const total = (game: Game) => game.results.reduce((sum, r) => sum + r.points, 0);
const isDone = (game: Game) => game.results.length === game.promptIds.length;

/** What the browser is allowed to see. Upcoming prompts and answer lists never leave the server. */
function view(game: Game) {
  return {
    id: game.id,
    mode: game.mode,
    day: dayNumber(game.date),
    promptCount: game.promptIds.length,
    results: game.results.map((r) => ({ ...r, prompt: PROMPT_BY_ID.get(r.promptId)!.text })),
    score: total(game),
    done: isDone(game),
  };
}

export type GameView = ReturnType<typeof view>;

export class GameService {
  constructor(
    private store: Store,
    private now: () => number = Date.now,
  ) {}

  /** Daily games are keyed by player and date, so reloading resumes instead of restarting. */
  async start(mode: Mode, playerId: string) {
    const date = campusDate(this.now());
    const game = await this.store.createGame({
      id: mode === "daily" ? `${date}_${playerId}` : randomUUID(),
      mode,
      date,
      promptIds: mode === "daily" ? dailyPromptIds(date) : randomPromptIds(),
      results: [],
      startedAt: null,
    });
    return view(game);
  }

  /** Show the current prompt. The clock starts the first time it is shown, not on reloads. */
  async showPrompt(gameId: string) {
    return this.store.updateGame(gameId, (game) => {
      const prompt = PROMPT_BY_ID.get(game.promptIds[game.results.length] ?? "");
      if (!prompt) return { done: true as const };
      game.startedAt ??= this.now();
      return {
        done: false as const,
        number: game.results.length + 1,
        id: prompt.id,
        category: prompt.category,
        text: prompt.text,
        msLeft: Math.max(0, game.startedAt + ANSWER_MS - this.now()),
      };
    });
  }

  /** A wrong guess only costs time. Passing `null` gives up, which is also how time runs out. */
  async answer(gameId: string, guess: string | null) {
    const before = await this.store.getGame(gameId);
    const prompt = PROMPT_BY_ID.get(before?.promptIds[before.results.length] ?? "");
    if (!before || !prompt || before.startedAt === null) return null;

    const counts = await this.store.getCounts(prompt.id);
    const late = this.now() > before.startedAt + ANSWER_MS + GRACE_MS;
    const found = guess === null || late ? null : findAnswer(prompt, guess);
    if (!found && guess !== null && !late) return { accepted: false as const };

    const result: Result = {
      promptId: prompt.id,
      answer: found?.name ?? null,
      points: 0,
      tier: null,
      sameAnswer: found ? (counts[found.id] ?? 0) : 0,
      ...(found && scoreAnswer(prompt, found, counts)),
    };

    const game = await this.store.updateGame(gameId, (current) => {
      if (current.results.length !== before.results.length) return null;
      current.results.push(result);
      current.startedAt = null;
      return structuredClone(current);
    });
    if (!game) return null;

    // Practice games don't count, so replaying can't change what's rare.
    if (game.mode === "daily") {
      if (found) await this.store.addAnswer(prompt.id, found.id);
      if (isDone(game)) await this.store.addScore(game.date, total(game));
    }
    return {
      accepted: true as const,
      result,
      rarest: rarestAnswers(prompt, counts, 3),
      game: view(game),
    };
  }

  /**
   * Save a player's report. With a guess, it means "this should have counted". Without one, it
   * means the score for their answer seemed off. Only prompts they have already seen count.
   */
  async report(gameId: string, promptId: string, guess: string | null) {
    const game = await this.store.getGame(gameId);
    const index = game?.promptIds.indexOf(promptId) ?? -1;
    if (!game || index < 0 || index > game.results.length) return false;
    const result = game.results[index];
    const text = normalize(guess ?? result?.answer ?? "");
    if (!text) return false;
    await this.store.addReport(promptId, guess === null ? `score: ${text} (${result!.points})` : `rejected: ${text}`);
    return true;
  }

  /** How a finished daily game compares with everyone else's today. */
  async standing(gameId: string) {
    const game = await this.store.getGame(gameId);
    if (!game || game.mode !== "daily" || !isDone(game)) return null;
    const score = total(game);
    let others = -1; // leave out this player's own score
    let beaten = 0;
    for (const [points, players] of Object.entries(await this.store.getScores(game.date))) {
      others += players;
      if (Number(points) < score) beaten += players;
    }
    return { nextGameAt: nextGameAt(this.now()), others: Math.max(0, others), percentBeaten: others > 0 ? Math.round((beaten / others) * 100) : null };
  }

  /** Add a finished daily score to the leaderboard under a nickname. */
  async post(gameId: string, name: string) {
    const game = await this.store.getGame(gameId);
    if (!game || game.mode !== "daily" || !isDone(game)) return false;
    const playerId = game.id.slice(game.date.length + 1);
    await this.store.postScore(game.date, playerId, { name, score: total(game), at: this.now() });
    return true;
  }

  async leaderboard(playerId: string) {
    const [today, allTime] = await Promise.all([
      this.store.getBoard(campusDate(this.now()), playerId),
      this.store.getBoard("all", playerId),
    ]);
    return { today, allTime };
  }
}
