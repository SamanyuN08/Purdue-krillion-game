import { BATCHES, PROMPTS } from "./data/index.ts";
import type { Prompt } from "./types.ts";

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

/** Shuffle within each theme, then space every theme out evenly so no day is all one thing. */
function deal(prompts: readonly Prompt[], random: () => number): string[] {
  const themes = new Map<string, Prompt[]>();
  for (const p of prompts) {
    const theme = LAUNCH.includes(p) ? "Purdue" : p.category;
    themes.set(theme, [...(themes.get(theme) ?? []), p]);
  }
  return [...themes.values()]
    .flatMap((group) => {
      const offset = random();
      return shuffle(group, random).map((p, i) => ({ id: p.id, at: (i + offset) / group.length }));
    })
    .sort((a, b) => a.at - b.at)
    .map((p) => p.id);
}

const [LAUNCH, SECOND, ...LATER] = BATCHES;

/**
 * The order prompts run in. The first three days (through 28 December 2026) ran on the launch
 * set alone. The rest of that set is mixed with the second batch. Later batches follow on the
 * end, so adding one never changes or repeats a day that was already scheduled.
 */
const LAUNCH_DAYS = shuffle(LAUNCH, seededRandom(1869)).slice(0, 3 * PROMPTS_PER_GAME);
const FIRST_RUN = [
  ...LAUNCH_DAYS.map((p) => p.id),
  ...deal([...LAUNCH.filter((p) => !LAUNCH_DAYS.includes(p)), ...SECOND], seededRandom(1870)),
  ...LATER.flatMap((batch, i) => deal(batch, seededRandom(1871 + i))),
];

/** Seven prompts for a date. Nothing repeats until every prompt has been used. */
export function dailyPromptIds(date: string): string[] {
  const daysPerCycle = Math.floor(FIRST_RUN.length / PROMPTS_PER_GAME);
  const day = Math.max(0, dayNumber(date) - 1);
  const cycle = Math.floor(day / daysPerCycle);
  const start = (day - cycle * daysPerCycle) * PROMPTS_PER_GAME;
  const order = cycle === 0 ? FIRST_RUN : deal(PROMPTS, seededRandom(5000 + cycle));
  return order.slice(start, start + PROMPTS_PER_GAME);
}

/** When the next daily game starts, in epoch ms. Campus midnight always falls on the hour. */
export function nextGameAt(now: number): number {
  const hour = 3_600_000;
  const today = campusDate(now);
  let at = Math.floor(now / hour) * hour + hour;
  while (campusDate(at) === today) at += hour;
  return at;
}

export function randomPromptIds(random: () => number = Math.random): string[] {
  return shuffle(PROMPTS.map((p) => p.id), random).slice(0, PROMPTS_PER_GAME);
}
