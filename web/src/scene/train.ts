import { box, canvas, disc, glow, sign } from "./pixels.ts";
import type { Ctx } from "./pixels.ts";

export const TRAIN_LENGTH = 176;
const HEIGHT = 60;
const FLOOR = 58;

const BLACK = "#1c181d";
const EDGE = "#3a333c";
const GOLD = "#e7ae35";
const GOLD_LIGHT = "#ffd76f";
const GOLD_DARK = "#a8741c";

const DRIVERS = [118, 134, 150];
const SMALL = [6, 14, 40, 48, 70, 78, 90, 164];

/** The parts that don't move: a passenger car, a tender and a steam engine facing right. */
function drawBody(): HTMLCanvasElement {
  const [el, c] = canvas(TRAIN_LENGTH, HEIGHT);
  // passenger car
  box(c, 0, 20, 58, 30, GOLD); box(c, 0, 20, 58, 2, GOLD_LIGHT); box(c, 0, 46, 58, 4, GOLD_DARK);
  box(c, -2, 15, 62, 5, BLACK); box(c, 3, 12, 52, 3, EDGE); box(c, 3, 12, 52, 1, "#6a5f6c");
  for (let i = 0; i < 5; i++) {
    box(c, 4 + i * 11, 24, 8, 11, BLACK); box(c, 5 + i * 11, 25, 6, 9, "#ffe8a6");
    if (i !== 2) { box(c, 6 + i * 11, 28, 3, 3, ["#5a3524", "#2a1a18", "", "#8a5530", "#1c1417"][i]!); box(c, 6 + i * 11, 31, 4, 3, ["#b0442f", "#2f4f6b", "", "#3f7a6a", "#c26a2e"][i]!); }
  }
  box(c, 0, 37, 58, 8, BLACK); sign(c, "EXPRESS", 16, 38, GOLD_LIGHT);
  box(c, 58, 46, 6, 2, EDGE);
  // tender
  box(c, 64, 28, 32, 22, BLACK); box(c, 64, 28, 32, 1, EDGE); box(c, 66, 31, 28, 1, GOLD); box(c, 66, 45, 28, 1, GOLD);
  for (let i = 0; i < 14; i++) box(c, 66 + i * 2, 25 + ((i * 7) % 3), 3, 4, i % 3 ? "#2a262c" : "#4a444d");
  sign(c, "BOILER", 69, 35, GOLD_LIGHT);
  box(c, 96, 46, 5, 2, EDGE);
  // cab
  box(c, 100, 17, 24, 32, BLACK); box(c, 97, 13, 30, 4, GOLD); box(c, 97, 13, 30, 1, GOLD_LIGHT); box(c, 97, 16, 30, 1, GOLD_DARK);
  box(c, 104, 21, 14, 12, "#ffe8a6"); box(c, 107, 25, 5, 4, "#c48a63"); box(c, 106, 23, 7, 2, "#2f4f6b"); box(c, 106, 29, 7, 4, "#2f4f6b");
  box(c, 102, 36, 20, 10, GOLD); box(c, 103, 37, 18, 8, BLACK);
  // boiler
  box(c, 122, 24, 46, 21, BLACK); box(c, 122, 26, 46, 3, EDGE); box(c, 122, 27, 46, 1, "#6a5f6c");
  for (const x of [128, 142, 156]) { box(c, x, 24, 3, 21, GOLD); box(c, x, 26, 3, 3, GOLD_LIGHT); box(c, x, 41, 3, 4, GOLD_DARK); }
  box(c, 166, 23, 4, 23, GOLD); box(c, 170, 26, 2, 17, GOLD_DARK); box(c, 166, 23, 4, 3, GOLD_LIGHT);
  // stack, dome and headlight
  box(c, 156, 12, 8, 12, BLACK); box(c, 153, 7, 14, 6, GOLD); box(c, 153, 7, 14, 2, GOLD_LIGHT); box(c, 155, 5, 10, 2, BLACK);
  disc(c, 131, 22, 5, GOLD, 5); disc(c, 130, 20, 2, GOLD_LIGHT); box(c, 126, 23, 11, 2, GOLD_DARK);
  box(c, 167, 16, 7, 7, BLACK); box(c, 172, 17, 3, 5, "#fff6c9");
  // running board and pilot
  box(c, 100, 47, 72, 3, GOLD); box(c, 100, 49, 72, 1, GOLD_DARK);
  for (let i = 0; i < 9; i++) box(c, 164 + Math.min(i, 8), 49 + i, 4 + (i > 4 ? 0 : 1), 1, i % 2 ? "#8e2f22" : "#c8452f");
  for (let i = 0; i < 8; i++) box(c, 166, 50 + i, 2 + i, 1, i % 2 ? "#a33726" : "#d9583c");
  box(c, 122, 45, 44, 2, "#0e0c10");
  return el;
}

let body: HTMLCanvasElement | undefined;

export interface TrainPose {
  /** World x of the front of the engine, already moved into screen space. */
  x: number;
  rail: number;
  /** Total distance rolled, which turns the wheels. */
  rolled: number;
  /** How far the bell has swung, from -1 to 1. */
  bell: number;
  night: boolean;
}

export function drawTrain(c: Ctx, { x, rail, rolled, bell, night }: TrainPose) {
  body ??= drawBody();
  const left = Math.round(x - TRAIN_LENGTH);
  const top = Math.round(rail - FLOOR);
  box(c, left + 2, rail, TRAIN_LENGTH - 6, 2, "rgba(15,10,20,.45)");
  if (night) {
    // headlight beam
    for (let i = 0; i < 74; i++) box(c, left + 175 + i, top + 18 - i * 0.1, 1, 3 + i * 0.42, `rgba(255,232,160,${0.26 * (1 - i / 74)})`);
    glow(c, left + 174, top + 19, 11, "255,235,170", 0.12);
    disc(c, left + 29, rail + 2, 34, "rgba(255,200,90,.12)", 3);
  }
  for (const wx of SMALL) wheel(c, left + wx, rail - 4, 3, rolled / 3);
  for (const wx of DRIVERS) wheel(c, left + wx, rail - 8, 7, rolled / 7);
  c.drawImage(body, left, top);
  // coupling rod turns with the big wheels
  const turn = rolled / 7;
  const rx = Math.round(Math.cos(turn) * 4);
  const ry = Math.round(Math.sin(turn) * 4);
  box(c, left + DRIVERS[0]! + rx, rail - 9 + ry, DRIVERS[2]! - DRIVERS[0]! + 2, 2, "#d8d0c8");
  for (const wx of DRIVERS) box(c, left + wx + rx - 1, rail - 10 + ry, 3, 3, GOLD_LIGHT);
  // bell on its frame
  const bx = left + 145;
  const by = top + 13;
  box(c, bx - 4, by, 1, 11, EDGE); box(c, bx + 4, by, 1, 11, EDGE); box(c, bx - 4, by, 9, 1, EDGE);
  const swing = Math.round(bell * 3);
  box(c, bx - 1 + swing / 3, by + 1, 3, 2, GOLD_LIGHT); box(c, bx - 2 + swing * 0.6, by + 3, 5, 3, GOLD); box(c, bx - 3 + swing, by + 6, 7, 2, GOLD_LIGHT);
  box(c, bx + swing * 1.4, by + 8, 1, 1, GOLD_DARK);
}

function wheel(c: Ctx, x: number, y: number, r: number, turn: number) {
  disc(c, x, y, r, "#0e0c10");
  disc(c, x, y, r - 1, r > 4 ? GOLD_DARK : EDGE);
  if (r > 4) disc(c, x, y, r - 2, "#2a2028");
  for (let i = 0; i < 3; i++) {
    const a = turn + (i * Math.PI) / 3;
    for (let d = -(r - 2); d <= r - 2; d++) box(c, x + Math.cos(a) * d, y + Math.sin(a) * d, 1, 1, r > 4 ? GOLD : "#6a5f6c");
  }
  box(c, x - 1, y - 1, 2, 2, GOLD_LIGHT);
}
