/** Stops along the line. The train's position is the player's score, so 700 reaches the CoRec. */
export const STOPS = [
  { name: "Neon Cactus", at: 0, x: 290 },
  { name: "Chauncey", at: 100, x: 500 },
  { name: "the Union", at: 200, x: 800 },
  { name: "the Bell Tower", at: 300, x: 1080 },
  { name: "the Engineering Fountain", at: 400, x: 1360 },
  { name: "Third Street", at: 550, x: 1680 },
  { name: "the CoRec", at: 700, x: 2030 },
] as const;

export type Stop = (typeof STOPS)[number];

/** World position of the front of the train for a score. */
export function trackX(score: number): number {
  const i = Math.max(1, STOPS.findIndex((s) => s.at >= score));
  const from = STOPS[i - 1]!;
  const to = STOPS[i]!;
  return from.x + ((score - from.at) / (to.at - from.at)) * (to.x - from.x);
}

export const lastStop = (score: number): Stop => STOPS.findLast((s) => s.at <= score)!;
export const nextStop = (score: number): Stop | undefined => STOPS.find((s) => s.at > score);
