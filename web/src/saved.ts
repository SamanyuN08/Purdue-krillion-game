import { useState } from "react";
import type { GameView } from "./api.ts";

/** Small things kept in this browser. Everything still works if storage is blocked. */
export function read<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? fallback : (JSON.parse(saved) as T);
  } catch {
    return fallback;
  }
}
export function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private windows can block storage
  }
}

export function useSaved<T>(key: string, fallback: T) {
  const [value, setValue] = useState(() => read(key, fallback));
  const save = (next: T) => {
    setValue(next);
    write(key, next);
  };
  return [value, save] as const;
}

type History = Record<string, number>;

export function recordDaily(game: GameView) {
  write("history", { ...read<History>("history", {}), [game.day]: game.score });
}

/** Today's game number. Game 1 was 26 December 2026, campus time. */
function today(): number {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Indiana/Indianapolis" }).format(Date.now());
  return Math.round((Date.parse(date) - Date.parse("2026-12-26")) / 86_400_000) + 1;
}

export function getStats() {
  const history = read<History>("history", {});
  const scores = Object.values(history);
  const played = (day: number) => history[day] !== undefined;
  // A streak survives until a whole day is missed, so today still counts as open
  let day = played(today()) ? today() : today() - 1;
  let streak = 0;
  while (played(day--)) streak++;
  return {
    games: scores.length,
    streak,
    best: Math.max(0, ...scores),
    average: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
  };
}
