import { Firestore, FieldValue } from "@google-cloud/firestore";
import type { Counts } from "./scoring.ts";
import type { Game } from "./types.ts";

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
