import { PROMPTS } from "./data/prompts.ts";

export const PROMPTS_PER_GAME = 7;
const FIRST_DAY = "2026-12-26";

/** Today's date in West Lafayette, as YYYY-MM-DD, so the game resets at midnight on campus. */
export function campusDate(now: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Indiana/Indianapolis" }).format(now);
}

/** Day 1 is launch day. */
export function dayNumber(date: string): number {
  return Math.round((Date.parse(date) - Date.parse(FIRST_DAY)) / 86_400_000) + 1;
}

/** Small seeded random generator (mulberry32), so everyone gets the same shuffle. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Seven prompts for a date. Each prompt appears once before the whole set reshuffles. */
export function dailyPromptIds(date: string): string[] {
  const ids = PROMPTS.map((p) => p.id);
  const daysPerCycle = Math.floor(ids.length / PROMPTS_PER_GAME);
  const day = dayNumber(date) - 1;
  const cycle = Math.floor(day / daysPerCycle);
  const start = (day - cycle * daysPerCycle) * PROMPTS_PER_GAME;
  return shuffle(ids, seededRandom(cycle + 1869)).slice(start, start + PROMPTS_PER_GAME);
}

export function randomPromptIds(random: () => number = Math.random): string[] {
  return shuffle(PROMPTS.map((p) => p.id), random).slice(0, PROMPTS_PER_GAME);
}
