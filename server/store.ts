import { Firestore, FieldValue } from "@google-cloud/firestore";
import type { Counts } from "./scoring.ts";
import type { Board, Game } from "./types.ts";

/** What a leaderboard entry looks like in storage. Player ids never leave the server. */
export interface Entry {
  name: string;
  score: number;
  /** Epoch ms of the first post, so earlier players are listed first in a tie. */
  at: number;
}

const BOARD_SIZE = 50;

function toBoard(top: [string, Entry][], playerId: string, mine: Entry | null, ahead: number): Board {
  const sorted = top.sort(([, a], [, b]) => b.score - a.score || a.at - b.at);
  const rows = sorted.map(([id, { name, score }]) => ({
    rank: sorted.findIndex(([, e]) => e.score === score) + 1,
    name,
    score,
    you: id === playerId,
  }));
  const you = rows.find((r) => r.you) ?? (mine && { rank: ahead + 1, name: mine.name, score: mine.score, you: true });
  return { rows, you };
}

export interface Store {
  createGame(game: Game): Promise<Game>;
  getGame(id: string): Promise<Game | null>;
  /** Read, change and save a game as one step, so two quick requests can't both score. */
  updateGame<T>(id: string, change: (game: Game) => T): Promise<T | null>;
  getCounts(promptId: string): Promise<Counts>;
  addAnswer(promptId: string, answerId: string): Promise<void>;
  getScores(date: string): Promise<Counts>;
  addScore(date: string, score: number): Promise<void>;
  /** Count a player's report that an answer was wrongly rejected or scored. */
  addReport(promptId: string, report: string): Promise<void>;
  getReports(): Promise<Record<string, Counts>>;
  /** Put a finished score on the day's board and the all-time one. Posting again only renames. */
  postScore(date: string, playerId: string, entry: Entry): Promise<void>;
  /** A board is a date, or "all" for total points. */
  getBoard(board: string, playerId: string): Promise<Board>;
  /** Take a name off a day's board and the all-time one. Returns how many entries went. */
  removeName(date: string, name: string): Promise<number>;
}

/** Keeps everything in memory. Used for local development and tests. */
export class MemoryStore implements Store {
  private games = new Map<string, Game>();
  private answers = new Map<string, Counts>();
  private scores = new Map<string, Counts>();
  private reports = new Map<string, Counts>();

  async createGame(game: Game) {
    const existing = this.games.get(game.id);
    if (existing) return structuredClone(existing);
    this.games.set(game.id, structuredClone(game));
    return game;
  }
  async getGame(id: string) {
    return structuredClone(this.games.get(id) ?? null);
  }
  async updateGame<T>(id: string, change: (game: Game) => T) {
    const game = this.games.get(id);
    return game ? change(game) : null;
  }
  async getCounts(promptId: string) {
    return { ...this.answers.get(promptId) };
  }
  async addAnswer(promptId: string, answerId: string) {
    this.bump(this.answers, promptId, answerId);
  }
  async getScores(date: string) {
    return { ...this.scores.get(date) };
  }
  async addScore(date: string, score: number) {
    this.bump(this.scores, date, String(score));
  }
  async addReport(promptId: string, report: string) {
    this.bump(this.reports, promptId, report);
  }
  async getReports() {
    return structuredClone(Object.fromEntries(this.reports));
  }
  async postScore(date: string, playerId: string, entry: Entry) {
    const day = this.board(date);
    const all = this.board("all");
    const posted = day.get(playerId);
    const total = all.get(playerId);
    day.set(playerId, { ...entry, ...posted, name: entry.name });
    all.set(playerId, {
      name: entry.name,
      score: (total?.score ?? 0) + (posted ? 0 : entry.score),
      at: total?.at ?? entry.at,
    });
  }
  async getBoard(board: string, playerId: string) {
    const entries = [...this.board(board)].sort(([, a], [, b]) => b.score - a.score);
    const mine = this.board(board).get(playerId) ?? null;
    const ahead = mine ? entries.filter(([, e]) => e.score > mine.score).length : 0;
    return toBoard(entries.slice(0, BOARD_SIZE), playerId, mine, ahead);
  }
  async removeName(date: string, name: string) {
    let removed = 0;
    for (const board of [this.board(date), this.board("all")])
      for (const [id, entry] of board) if (entry.name === name && board.delete(id)) removed++;
    return removed;
  }
  private boards = new Map<string, Map<string, Entry>>();
  private board(name: string) {
    if (!this.boards.has(name)) this.boards.set(name, new Map());
    return this.boards.get(name)!;
  }
  private bump(map: Map<string, Counts>, key: string, field: string) {
    const counts = map.get(key) ?? {};
    counts[field] = (counts[field] ?? 0) + 1;
    map.set(key, counts);
  }
}

/** Saves to Google Firestore. Used in production. */
export class FirestoreStore implements Store {
  constructor(private db = new Firestore()) {}

  private game(id: string) {
    return this.db.collection("games").doc(id);
  }
  createGame(game: Game) {
    const ref = this.game(game.id);
    return this.db.runTransaction(async (tx) => {
      const saved = await tx.get(ref);
      if (saved.exists) return saved.data() as Game;
      tx.set(ref, game);
      return game;
    });
  }
  async getGame(id: string) {
    const saved = await this.game(id).get();
    return saved.exists ? (saved.data() as Game) : null;
  }
  updateGame<T>(id: string, change: (game: Game) => T) {
    const ref = this.game(id);
    return this.db.runTransaction(async (tx) => {
      const saved = await tx.get(ref);
      if (!saved.exists) return null;
      const game = saved.data() as Game;
      const result = change(game);
      tx.set(ref, game);
      return result;
    });
  }
  getCounts(promptId: string) {
    return this.read("answerCounts", promptId);
  }
  addAnswer(promptId: string, answerId: string) {
    return this.bump("answerCounts", promptId, answerId);
  }
  getScores(date: string) {
    return this.read("dailyScores", date);
  }
  addScore(date: string, score: number) {
    return this.bump("dailyScores", date, String(score));
  }
  addReport(promptId: string, report: string) {
    return this.bump("reports", promptId, report);
  }
  async getReports() {
    const saved = await this.db.collection("reports").get();
    return Object.fromEntries(saved.docs.map((doc) => [doc.id, doc.data() as Counts]));
  }
  private board(name: string) {
    return this.db.collection("boards").doc(name).collection("entries");
  }
  async postScore(date: string, playerId: string, entry: Entry) {
    const day = this.board(date).doc(playerId);
    const all = this.board("all").doc(playerId);
    await this.db.runTransaction(async (tx) => {
      const [posted, total] = await tx.getAll(day, all);
      const saved = total!.data() as Entry | undefined;
      tx.set(day, { ...entry, ...(posted!.data() as Entry | undefined), name: entry.name });
      tx.set(all, {
        name: entry.name,
        score: (saved?.score ?? 0) + (posted!.exists ? 0 : entry.score),
        at: saved?.at ?? entry.at,
      });
    });
  }
  async getBoard(board: string, playerId: string) {
    const entries = this.board(board);
    const [top, own] = await Promise.all([
      entries.orderBy("score", "desc").limit(BOARD_SIZE).get(),
      entries.doc(playerId).get(),
    ]);
    const rows = top.docs.map((doc): [string, Entry] => [doc.id, doc.data() as Entry]);
    const mine = (own.data() as Entry | undefined) ?? null;
    const listed = !mine || rows.some(([id]) => id === playerId);
    const ahead = listed ? 0 : (await entries.where("score", ">", mine.score).count().get()).data().count;
    return toBoard(rows, playerId, mine, ahead);
  }
  async removeName(date: string, name: string) {
    const found = await Promise.all([date, "all"].map((b) => this.board(b).where("name", "==", name).get()));
    const docs = found.flatMap((f) => f.docs);
    await Promise.all(docs.map((doc) => doc.ref.delete()));
    return docs.length;
  }
  private async read(collection: string, id: string): Promise<Counts> {
    const saved = await this.db.collection(collection).doc(id).get();
    return (saved.data() as Counts | undefined) ?? {};
  }
  private async bump(collection: string, id: string, field: string) {
    await this.db
      .collection(collection)
      .doc(id)
      .set({ [field]: FieldValue.increment(1) }, { merge: true });
  }
}
