import type { GameView } from "../../server/game.ts";
import type { Board, BoardRow, Mode, Result } from "../../server/types.ts";

export type { Board, BoardRow, GameView, Mode };

export type PromptView =
  | { done: true }
  | { done: false; id: string; number: number; category: string; text: string; msLeft: number };

export type Outcome =
  | { accepted: false }
  | { accepted: true; result: Result; rarest: string[]; game: GameView };

export interface Standing {
  nextGameAt: number;
  others: number;
  percentBeaten: number | null;
}

export class RequestError extends Error {
  constructor(public status: number) {
    super(`Request failed (${status})`);
  }
}

async function request<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: body ? "POST" : "GET",
    headers: body && { "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new RequestError(res.status);
  return res.json();
}

let sessionPlayer: string | undefined;

/** An anonymous id kept in this browser. It's what makes the daily game once per day. */
function playerId(): string {
  try {
    const saved = localStorage.getItem("player");
    if (saved) return saved;
    const id = crypto.randomUUID();
    localStorage.setItem("player", id);
    return id;
  } catch {
    return (sessionPlayer ??= crypto.randomUUID());
  }
}

export const startGame = (mode: Mode) => request<GameView>("/games", { mode, playerId: playerId() });
export const showPrompt = (id: string) => request<PromptView>(`/games/${id}/prompt`, {});
export const sendAnswer = (id: string, guess: string | null) => request<Outcome>(`/games/${id}/answer`, { guess });
export const sendReport = (id: string, promptId: string, guess: string | null) =>
  request<{ saved: true }>(`/games/${id}/report`, { promptId, guess });
export const getStanding = (id: string) => request<Standing>(`/games/${id}/standing`);
export const postScore = (id: string, name: string) => request<{ name: string }>(`/games/${id}/post`, { name });
export const getLeaderboard = () =>
  request<{ today: Board; allTime: Board }>("/leaderboard", { playerId: playerId() });
