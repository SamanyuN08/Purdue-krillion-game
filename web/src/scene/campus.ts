import { STOPS } from "./route.ts";
import { box, canvas, disc, glow, random, sign } from "./pixels.ts";
import type { Ctx } from "./pixels.ts";

export const WORLD_WIDTH = 2320;
export const WORLD_HEIGHT = 250;
/** Where buildings meet the lawn, and where the train's wheels touch the rail. */
export const LAWN = 188;
export const RAIL = 217;

const WARM = "255,190,90";
const BRICK = { base: "#b0583f", dark: "#8c412f", light: "#c87457", shade: "#7a3529" };
const DARK_BRICK = { base: "#96483a", dark: "#77362b", light: "#ae604c", shade: "#642b24" };
const STONE = "#e9d6ae";
const STONE_SHADE = "#bfa57a";
const FALL = [
  ["#7a3b1c", "#b55a22", "#dd8630", "#f4b04c"],
  ["#7d5a17", "#b98620", "#e3b035", "#f9d468"],
  ["#5a2420", "#8e352a", "#bd4c33", "#dd7446"],
  ["#2e4a2c", "#466b36", "#648a42", "#8bab56"],
] as const;

/** Draws the whole route once. Lights sit on their own layer so they stay bright at night. */
export function drawCampus(night: boolean): HTMLCanvasElement {
  const [base, c] = canvas(WORLD_WIDTH, WORLD_HEIGHT);
  const [lights, l] = canvas(WORLD_WIDTH, WORLD_HEIGHT);
  const rnd = random(1869);

  const wall = (x: number, y: number, w: number, h: number, k = BRICK) => {
    box(c, x, y, w, h, k.base);
    for (let row = y; row < y + h; row += 3) {
      for (let col = x + ((row / 3) % 2 ? 0 : 3); col < x + w - 3; col += 6) {
        const roll = rnd();
        if (roll < 0.3) box(c, col, row, 3, 1, k.dark);
        else if (roll < 0.45) box(c, col, row, 3, 1, k.light);
      }
    }
    box(c, x, y, 1, h, k.light);
    box(c, x + w - 4, y, 4, h, k.dark);
    box(c, x + w - 1, y, 1, h, k.shade);
  };
  const windowAt = (x: number, y: number, w: number, h: number, chance = 0.6, trim = STONE) => {
    box(c, x - 1, y - 1, w + 2, h + 2, trim);
    box(c, x - 1, y + h + 1, w + 2, 1, STONE_SHADE);
    box(c, x, y, w, h, "#4d6f86");
    box(c, x, y, w, Math.ceil(h / 3), "#7fa5b5");
    if (rnd() < chance) {
      box(l, x, y, w, h, rnd() < 0.5 ? "#ffcf6b" : "#f6b04a");
      box(l, x, y, w, 1, "#ffe9a8");
      if (w > 4 && rnd() < 0.3) box(l, x + 1, y + h - 3, 2, 3, "#8d5a2e");
    }
    if (w > 4) for (const layer of [c, l]) if (layer === c || w > 6) box(layer, x + Math.floor(w / 2), y, 1, h, layer === c ? trim : "rgba(60,35,30,.7)");
  };
  const windows = (x: number, y: number, cols: number, rows: number, dx: number, dy: number, w: number, h: number, chance?: number) => {
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) windowAt(x + k * dx, y + r * dy, w, h, chance);
  };
  const hip = (x: number, y: number, w: number, h: number, slope: number, color: string, dark: string, light: string) => {
    for (let i = 0; i < h; i++) {
      const inset = Math.round((h - i) * slope);
      box(c, x + inset, y + i, w - inset * 2, 1, i % 4 === 3 ? dark : color);
      box(c, x + inset, y + i, 2, 1, light);
      for (let k = x + inset + (i % 2) * 3; k < x + w - inset; k += 7) if (rnd() < 0.4) box(c, k, y + i, 2, 1, dark);
    }
    box(c, x - 2, y + h, w + 4, 2, STONE);
    box(c, x - 2, y + h + 2, w + 4, 1, STONE_SHADE);
  };
  const gable = (x: number, base: number, w: number, k = BRICK) => {
    const h = Math.round(w * 0.55);
    for (let i = 0; i < h; i++) {
      const half = Math.round(((i + 1) / h) * (w / 2));
      box(c, x + w / 2 - half, base - h + i, half * 2, 1, i % 3 === 0 && i > 3 ? k.dark : k.base);
      box(c, x + w / 2 - half - 1, base - h + i, 2, 1, STONE);
      box(c, x + w / 2 + half - 1, base - h + i, 2, 1, STONE_SHADE);
    }
  };
  const door = (x: number, w: number, h: number) => {
    disc(c, x + w / 2, LAWN - h, w / 2 + 1, STONE);
    box(c, x - 1, LAWN - h, w + 3, h, STONE);
    disc(c, x + w / 2, LAWN - h, w / 2 - 1, "#3b2620");
    box(c, x + 1, LAWN - h, w - 1, h, "#3b2620");
    box(l, x + 2, LAWN - h, w - 3, h, "#f6b04a");
    box(l, x + w / 2, LAWN - h, 1, h, "#7a4726");
  };
  const tree = (x: number, size: number, kind: number, foot = LAWN + 2) => {
    const tones = FALL[kind % FALL.length]!;
    const h = size * 1.5;
    box(c, x - 1 - size / 14, foot - h, 3 + size / 9, h, "#4a2f22");
    box(c, x - 1 - size / 14, foot - h, 1, h, "#6d4a33");
    box(c, x - 4, foot - 1, 9, 1, "#3a261d");
    const blobs = Array.from({ length: 9 }, () => {
      const a = rnd() * Math.PI * 2;
      return [x + Math.cos(a) * size * 0.55, foot - h - size * 0.12 + Math.sin(a) * size * 0.42, size * (0.32 + rnd() * 0.16)] as const;
    });
    blobs.push([x, foot - h - size * 0.1, size * 0.6]);
    for (const [bx, by, r] of blobs) disc(c, bx, by + 2, r + 1, tones[0]);
    for (const [bx, by, r] of blobs) disc(c, bx, by, r, tones[1]);
    for (const [bx, by, r] of blobs) disc(c, bx - r * 0.25, by - r * 0.3, r * 0.62, tones[2]);
    for (let i = 0; i < size * 7; i++) {
      const [bx, by, r] = blobs[Math.floor(rnd() * blobs.length)]!;
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * r;
      const up = Math.sin(a) * d;
      const tone = up < -r * 0.15 ? (rnd() < 0.55 ? 3 : 2) : up > r * 0.4 ? 0 : 1;
      box(c, bx + Math.cos(a) * d, by + up, rnd() < 0.5 ? 2 : 1, 1, tones[tone]);
    }
    for (let i = 0; i < size / 3; i++) box(c, x + (rnd() - 0.5) * size * 1.9, foot + rnd() * 7, 2, 1, tones[2]);
  };
  const lamp = (x: number, foot = LAWN + 9) => {
    box(c, x - 2, foot - 2, 5, 2, "#1d1b22");
    box(c, x, foot - 34, 1, 33, "#2d2a33");
    box(c, x + 1, foot - 34, 1, 33, "#17151b");
    box(c, x - 2, foot - 42, 6, 8, "#efe1b5");
    box(c, x - 3, foot - 43, 8, 1, "#1d1b22");
    box(c, x - 1, foot - 45, 4, 2, "#1d1b22");
    box(c, x - 3, foot - 34, 8, 1, "#1d1b22");
    glow(l, x + 1, foot - 38, 22, WARM, 0.07);
    disc(l, x + 1, foot, 20, `rgba(${WARM},.13)`, 4);
    box(l, x - 2, foot - 42, 6, 8, "#ffe7a0");
    box(l, x - 1, foot - 41, 4, 5, "#fffbe0");
  };
  const hedge = (x: number, w: number, foot = LAWN + 3) => {
    box(c, x, foot - 7, w, 7, "#35522d");
    for (let i = 0; i < w * 2; i++) box(c, x + rnd() * w, foot - 8 + rnd() * 7, 2, 1, rnd() < 0.5 ? "#4d7238" : "#294123");
  };
  const bench = (x: number) => {
    const y = LAWN + 11;
    box(c, x, y - 9, 22, 2, "#8a5a35");
    box(c, x, y - 6, 22, 1, "#a87246");
    box(c, x - 1, y - 4, 24, 2, "#a87246");
    for (const leg of [x + 1, x + 19]) box(c, leg, y - 9, 2, 10, "#26232b");
  };
  /** Students are about 15 pixels tall, enough for hair, a jacket and a backpack. */
  const student = (x: number, jacket: string, hair: string, skin: string, foot = LAWN + 12, left = false) => {
    const f = (dx: number, w: number) => (left ? x - dx - w : x + dx);
    box(c, f(0, 5), foot - 16, 5, 5, hair);
    box(c, f(2, 3), foot - 14, 3, 3, skin);
    box(c, f(-1, 6), foot - 11, 6, 6, jacket);
    box(c, f(-3, 3), foot - 11, 3, 5, "#3b3140");
    box(c, f(3, 2), foot - 9, 2, 3, skin);
    box(c, f(0, 2), foot - 5, 2, 4, "#2f3a55");
    box(c, f(3, 2), foot - 5, 2, 4, "#26304a");
    box(c, f(0, 3), foot - 1, 3, 1, "#efe7d8");
    box(c, f(3, 3), foot - 1, 3, 1, "#efe7d8");
  };
  const platform = (stop: (typeof STOPS)[number], label: string, ahead = 14) => {
    const w = label.length * 4 + 9;
    const x = stop.x + ahead;
    const y = LAWN - 16;
    for (const leg of [x + 3, x + w - 5]) box(c, leg, y, 2, 30, "#2a2430");
    for (const layer of [c, l]) {
      box(layer, x, y, w, 12, "#1a1510");
      box(layer, x + 1, y + 1, w - 2, 10, "#e9b23a");
      box(layer, x + 2, y + 2, w - 4, 8, "#1a1510");
      sign(layer, label, x + 5, y + 3, "#ffe9a8");
    }
  };

  // Lawn, path, ballast and rails
  box(c, 0, LAWN, WORLD_WIDTH, 28, "#6d8a42");
  box(c, 0, LAWN, WORLD_WIDTH, 2, "#8ea650");
  for (let i = 0; i < 4200; i++) box(c, rnd() * WORLD_WIDTH, LAWN + 2 + rnd() * 25, 1 + rnd() * 3, 1, rnd() < 0.5 ? "#5a7638" : "#829b4b");
  box(c, 0, LAWN + 12, WORLD_WIDTH, 5, "#c79f79");
  for (let i = 0; i < 700; i++) box(c, rnd() * WORLD_WIDTH, LAWN + 12 + rnd() * 5, 3, 1, rnd() < 0.5 ? "#b38763" : "#d9b58e");
  box(c, 0, LAWN + 17, WORLD_WIDTH, 1, "#8d6a4c");
  box(c, 0, RAIL - 2, WORLD_WIDTH, 9, "#7b6d68");
  for (let i = 0; i < 5200; i++) box(c, rnd() * WORLD_WIDTH, RAIL - 2 + rnd() * 9, 2, 1, rnd() < 0.5 ? "#948580" : "#5e524f");
  for (let x = 0; x < WORLD_WIDTH; x += 9) box(c, x, RAIL + 1, 5, 4, "#4d3426");
  box(c, 0, RAIL, WORLD_WIDTH, 1, "#e2dcd6");
  box(c, 0, RAIL + 1, WORLD_WIDTH, 1, "#8b8481");
  box(c, 0, RAIL + 5, WORLD_WIDTH, 1, "#b0a9a5");

  // Trees behind the buildings
  for (let x = 20, i = 0; x < WORLD_WIDTH; x += 32 + rnd() * 26, i++) tree(x, 17 + rnd() * 9, Math.floor(rnd() * 5), LAWN);

  neonCactus();
  chauncey();
  union();
  bellTower();
  fountain();
  thirdStreet();
  corec();

  function neonCactus() {
    const x = 74;
    box(c, x, LAWN - 50, 150, 50, "#4d3a55");
    for (let i = 0; i < 12; i++) box(c, x, LAWN - 46 + i * 4, 150, 1, "#433049");
    box(c, x - 3, LAWN - 54, 156, 5, "#2d2035");
    box(c, x - 3, LAWN - 55, 156, 1, "#775a80");
    box(c, x + 146, LAWN - 49, 4, 49, "#33253a");
    // front windows and doors
    for (const wx of [x + 10, x + 34, x + 102, x + 126]) {
      box(c, wx, LAWN - 28, 17, 16, "#241a2c");
      box(l, wx + 1, LAWN - 27, 15, 14, "#7d2a6e");
      box(l, wx + 1, LAWN - 19, 15, 6, "#c23c86");
      box(l, wx + 3, LAWN - 21, 3, 8, "#2b1230");
      box(l, wx + 9, LAWN - 20, 3, 7, "#2b1230");
    }
    box(c, x + 60, LAWN - 30, 32, 30, "#1c1422");
    box(l, x + 62, LAWN - 28, 13, 28, "#ff9a4d");
    box(l, x + 77, LAWN - 28, 13, 28, "#ffb765");
    box(l, x + 64, LAWN - 24, 9, 12, "#ffe09a");
    box(l, x + 79, LAWN - 24, 9, 12, "#ffe09a");
    // lettering
    box(c, x + 48, LAWN - 45, 56, 12, "#17101d");
    for (const layer of [c, l]) {
      sign(layer, "NEON CACTUS", x + 54, LAWN - 42, "#ff7ac2");
      box(layer, x + 49, LAWN - 44, 54, 1, "#3fe0c5");
      box(layer, x + 49, LAWN - 35, 54, 1, "#3fe0c5");
    }
    // the cactus on the roof
    const cx = x + 76;
    const top = LAWN - 124;
    for (const pole of [cx - 12, cx + 10]) box(c, pole, LAWN - 70, 2, 16, "#241c29");
    box(c, cx - 26, LAWN - 57, 52, 3, "#241c29");
    glow(l, cx, top + 34, 60, "70,255,150", 0.055);
    const cactus = (layer: Ctx, grow: number, color: string) => {
      const bar = (bx: number, by: number, w: number, h: number) => box(layer, bx - grow, by - grow, w + grow * 2, h + grow * 2, color);
      const cap = (bx: number, by: number, w: number) => box(layer, bx + 2 - grow, by - 2 - grow, w - 4 + grow * 2, 3 + grow, color);
      bar(cx - 7, top + 2, 14, 64); cap(cx - 7, top + 2, 14);
      bar(cx - 25, top + 20, 9, 22); cap(cx - 25, top + 20, 9); bar(cx - 25, top + 35, 20, 8);
      bar(cx + 16, top + 13, 9, 20); cap(cx + 16, top + 13, 9); bar(cx + 5, top + 26, 20, 8);
    };
    for (const layer of [c, l]) {
      cactus(layer, 2, "#1fae63");
      cactus(layer, 1, "#8dffb4");
      cactus(layer, -1, "#0e3a2a");
      for (const [px, py] of [[-4, 8], [3, 14], [-4, 22], [3, 34], [-4, 46], [3, 54], [-22, 26], [19, 18], [-18, 32]] as const) box(layer, cx + px, top + py, 2, 3, "#3fe88d");
      for (const [fx, fy] of [[0, -4], [-21, 14], [20, 7]] as const) {
        box(layer, cx + fx - 3, top + fy, 7, 2, "#ff6bb5");
        box(layer, cx + fx - 1, top + fy - 2, 3, 6, "#ff6bb5");
        box(layer, cx + fx, top + fy, 1, 2, "#fff0a0");
      }
    }
    disc(l, cx, LAWN + 8, 78, "rgba(255,90,180,.12)", 7);
    lamp(x - 18);
    student(x + 98, "#d9a02c", "#2d1c16", "#a96f4d", LAWN + 9, true);
    student(x + 109, "#54708e", "#6b3a22", "#e6b48f", LAWN + 9, true);
    student(x + 120, "#b04a3a", "#17131a", "#80503a", LAWN + 9, true);
    tree(28, 25, 0, LAWN + 5);
    tree(246, 23, 1, LAWN + 5);
    lamp(268);
  }

  function chauncey() {
    const x = 392;
    const shops = [
      { w: 58, h: 62, k: BRICK, awning: "#2f6d62" },
      { w: 50, h: 74, k: { base: "#d6b98a", dark: "#b99a6c", light: "#ead3a8", shade: "#9a7d55" }, awning: "#b5402f" },
      { w: 64, h: 58, k: DARK_BRICK, awning: "#d79a26" },
      { w: 48, h: 68, k: { base: "#77808f", dark: "#626a78", light: "#939cab", shade: "#4f5663" }, awning: "#3d5b8c" },
    ];
    let sx = x;
    for (const { w, h, k, awning } of shops) {
      wall(sx, LAWN - h, w, h, k);
      box(c, sx - 1, LAWN - h - 4, w + 2, 4, STONE);
      box(c, sx - 1, LAWN - h - 1, w + 2, 1, STONE_SHADE);
      windows(sx + 7, LAWN - h + 7, Math.floor((w - 8) / 14), h > 66 ? 2 : 1, 14, 17, 7, 11, 0.7);
      box(c, sx + 4, LAWN - 21, w - 8, 21, "#2b2228");
      box(l, sx + 6, LAWN - 18, w - 26, 14, "#ffc766");
      box(l, sx + w - 17, LAWN - 18, 9, 18, "#f6a94a");
      for (let i = 0; i < 4; i++) box(l, sx + 9 + i * 7, LAWN - 9, 3, 5, "#8a4a2a");
      for (let i = 0; i < w - 4; i++) {
        const color = Math.floor(i / 5) % 2 ? "#f3e3bd" : awning;
        box(c, sx + 2 + i, LAWN - 28, 1, 8 + (i % 5 === 2 ? 1 : 0), color);
      }
      box(c, sx + 2, LAWN - 28, w - 4, 1, "#fff3d3");
      sx += w + 1;
    }
    platform(STOPS[1], "CHAUNCEY");
    lamp(x + 60); lamp(x + 176);
    student(x + 128, "#e6b53a", "#1c1417", "#c48a63");
    tree(362, 24, 2, LAWN + 5); tree(636, 25, 1, LAWN + 5);
    bench(x + 194);
  }

  function union() {
    const x = 684;
    hip(x + 10, LAWN - 96, 196, 24, 0.6, "#6d4438", "#573228", "#8a5a48");
    wall(x + 12, LAWN - 70, 192, 70);
    windows(x + 58, LAWN - 62, 9, 3, 11, 19, 5, 11, 0.75);
    for (const gx of [x, x + 164]) {
      wall(gx, LAWN - 76, 52, 76);
      gable(gx, LAWN - 76, 52);
      disc(c, gx + 26, LAWN - 84, 5, STONE);
      disc(c, gx + 26, LAWN - 84, 3, "#4d6f86");
      disc(l, gx + 26, LAWN - 84, 3, "#ffcf6b");
      windows(gx + 9, LAWN - 68, 3, 2, 14, 21, 7, 14, 0.8);
      box(c, gx - 1, LAWN - 28, 54, 2, STONE);
      windows(gx + 9, LAWN - 21, 3, 1, 14, 20, 7, 12, 0.8);
    }
    for (const chimney of [x + 74, x + 134]) { wall(chimney, LAWN - 108, 9, 18, DARK_BRICK); box(c, chimney - 1, LAWN - 109, 11, 2, STONE); }
    // porch
    box(c, x + 80, LAWN - 29, 56, 29, STONE);
    box(c, x + 78, LAWN - 32, 60, 4, "#f7e8c6");
    box(c, x + 78, LAWN - 28, 60, 1, STONE_SHADE);
    for (const dx of [83, 102, 121]) door(x + dx, 12, 14);
    box(c, x + 74, LAWN, 68, 3, "#dcc79d");
    box(c, x + 70, LAWN + 3, 76, 3, "#c4ab7d");
    platform(STOPS[2], "UNION");
    hedge(x + 2, 60); hedge(x + 156, 58);
    lamp(x + 66); lamp(x + 150);
    student(x + 176, "#3f7a6a", "#7a4a23", "#e8bd98", LAWN + 12, true);
    student(x + 190, "#1f1b22", "#d9a441", "#f0c9a5", LAWN + 12);
    tree(660, 28, 1, LAWN + 5); tree(924, 27, 0, LAWN + 5);
  }

  function bellTower() {
    const x = 1056;
    // a low hall behind
    hip(x - 92, LAWN - 60, 84, 16, 0.7, "#6d4438", "#573228", "#8a5a48");
    wall(x - 90, LAWN - 42, 80, 42, DARK_BRICK); windows(x - 82, LAWN - 34, 6, 2, 13, 17, 6, 10);
    hip(x + 50, LAWN - 58, 92, 16, 0.7, "#6d4438", "#573228", "#8a5a48");
    wall(x + 52, LAWN - 40, 88, 40, DARK_BRICK); windows(x + 60, LAWN - 33, 6, 2, 13, 16, 6, 10);
    const top = LAWN - 160;
    glow(l, x + 18, top + 40, 40, WARM, 0.05);
    wall(x, top + 56, 36, 104);
    for (const px of [x, x + 29]) { wall(px, top + 22, 7, 138); box(c, px, top + 22, 1, 138, BRICK.light); }
    wall(x + 15, top + 56, 6, 104, DARK_BRICK);
    // open belfry
    box(c, x + 7, top + 26, 22, 28, "#33202a");
    box(l, x + 7, top + 26, 22, 28, "#f0a13f");
    box(l, x + 9, top + 30, 18, 24, "#ffd27a");
    for (const layer of [c, l]) {
      box(layer, x + 14, top + 32, 8, 9, "#8a5a1d"); box(layer, x + 12, top + 41, 12, 3, "#6d4414"); box(layer, x + 17, top + 44, 2, 2, "#3b240c");
      box(layer, x + 17, top + 26, 2, 6, "#3b240c");
    }
    box(c, x - 2, top + 18, 40, 5, STONE); box(c, x - 2, top + 22, 40, 1, STONE_SHADE);
    box(c, x - 2, top + 53, 40, 4, STONE); box(c, x - 2, top + 57, 40, 1, STONE_SHADE);
    for (let i = 0; i < 18; i++) {
      const half = Math.round(((i + 1) / 18) * 20);
      box(c, x + 18 - half, top + i, half * 2, 1, i % 4 === 3 ? "#2f5b50" : "#3f7567");
      box(c, x + 18 + half / 3, top + i, (half * 2) / 3, 1, "#2b5349");
    }
    box(c, x + 17, top - 7, 2, 8, "#d9b04a");
    // clock
    disc(c, x + 18, top + 72, 9, STONE); disc(c, x + 18, top + 72, 7, "#fff6dc"); disc(l, x + 18, top + 72, 7, "#fff0b8");
    for (const layer of [c, l]) { box(layer, x + 18, top + 67, 1, 6, "#2a1c16"); box(layer, x + 18, top + 72, 5, 1, "#2a1c16"); }
    for (const by of [92, 112, 132]) box(c, x, top + by, 36, 2, STONE);
    door(x + 12, 12, 16);
    box(c, x - 8, LAWN, 52, 3, "#dcc79d"); box(c, x - 13, LAWN + 3, 62, 3, "#c4ab7d");
    platform(STOPS[3], "BELL TOWER", 30);
    hedge(x - 40, 30); hedge(x + 48, 30);
    lamp(x - 14); lamp(x + 50);
    bench(x + 84);
    student(x + 72, "#c26a2e", "#221817", "#8f5b40");
    tree(1030 - 66, 26, 1, LAWN + 5); tree(x + 150, 28, 2, LAWN + 5);
  }

  function fountain() {
    const x = 1360;
    hip(x - 124, LAWN - 88, 248, 20, 0.7, "#6d4438", "#573228", "#8a5a48");
    wall(x - 122, LAWN - 66, 244, 66);
    windows(x - 114, LAWN - 58, 18, 3, 13, 19, 7, 11, 0.55);
    wall(x - 40, LAWN - 66, 80, 66, DARK_BRICK);
    hedge(x - 62, 124);
    // four curved concrete arms leaning into the water
    disc(c, x, LAWN + 9, 42, "#b9b2a4", 5); disc(c, x, LAWN + 8, 38, "#6fb3c9", 3);
    for (const side of [-1, 1]) for (const [reach, tone, edge] of [[30, "#cfc8b8", "#a79f90"], [15, "#e8e2d3", "#bdb5a4"]] as const) {
      for (let i = 0; i < 66; i++) {
        const t = i / 66;
        const px = x + side * (4 + reach * (1 - Math.sin(t * Math.PI * 0.5)) + 3 * t * t * 3);
        const w = 10 - t * 3;
        box(c, px - w / 2, LAWN + 7 - i, w, 1, tone);
        box(c, side > 0 ? px + w / 2 - 2 : px - w / 2, LAWN + 7 - i, 2, 1, edge);
        box(l, px - w / 2, LAWN + 7 - i, w, 1, `rgba(226,238,240,${0.62 - t * 0.3})`);
      }
    }
    glow(l, x, LAWN - 6, 40, "140,220,255", 0.06);
    platform(STOPS[4], "FOUNTAIN", 66);
    lamp(x - 56); lamp(x + 122); bench(x - 96);
    student(x + 104, "#d9a02c", "#4c2c1d", "#d9a27c", LAWN + 12, true);
    hedge(x - 120, 50); hedge(x + 66, 50);
    tree(x - 142, 25, 0, LAWN + 5); tree(x + 142, 27, 1, LAWN + 5);
  }

  function thirdStreet() {
    const x = 1560;
    for (const [dx, w, h, k] of [[0, 84, 92, BRICK], [92, 70, 78, DARK_BRICK], [170, 76, 98, BRICK]] as const) {
      wall(x + dx, LAWN - h, w, h, k);
      box(c, x + dx - 1, LAWN - h - 3, w + 2, 4, STONE);
      windows(x + dx + 7, LAWN - h + 8, Math.floor((w - 6) / 12), Math.floor((h - 26) / 14), 12, 14, 6, 8, 0.55);
      door(x + dx + w / 2 - 6, 12, 11);
    }
    platform(STOPS[5], "THIRD STREET");
    // bikes
    for (const bx of [x + 100, x + 116, x + 132]) {
      for (const wheel of [bx, bx + 8]) { disc(c, wheel, LAWN + 8, 3, "#26232b"); disc(c, wheel, LAWN + 8, 1, "#8c9a68"); }
      box(c, bx, LAWN + 4, 9, 1, "#d9a02c"); box(c, bx + 7, LAWN + 2, 3, 1, "#26232b");
    }
    lamp(x + 88); lamp(x + 164);
    student(x + 186, "#8b4aa0", "#1c1417", "#a56c4b"); student(x + 200, "#e8dcc0", "#9a5a2a", "#efc6a2", LAWN + 12, true);
    tree(x - 22, 27, 3, LAWN + 5); tree(x + 266, 27, 0, LAWN + 5);
  }

  function corec() {
    const x = 1880;
    // brick wing, glass hall and a sweeping roof
    wall(x, LAWN - 58, 70, 58); box(c, x - 1, LAWN - 61, 72, 4, STONE);
    windows(x + 8, LAWN - 48, 4, 2, 15, 21, 9, 13, 0.8);
    wall(x + 222, LAWN - 66, 74, 66); box(c, x + 221, LAWN - 69, 76, 4, STONE);
    windows(x + 231, LAWN - 56, 4, 2, 15, 23, 9, 14, 0.8);
    for (let i = 0; i < 160; i++) {
      const y = LAWN - 84 - Math.round(Math.sin((i / 160) * Math.PI) * 11);
      box(c, x + 66 + i, y, 1, 5, "#ded6c6"); box(c, x + 66 + i, y + 5, 1, 2, "#8f8879");
      box(c, x + 66 + i, y + 7, 1, LAWN - y - 7, "#6d99ab");
      if (i > 3 && i < 156) box(l, x + 66 + i, y + 9, 1, LAWN - y - 9, i % 40 < 20 ? "#ffd987" : "#ffcf72");
    }
    for (const layer of [c, l]) {
      const frame = layer === c ? "#e9e2d2" : "#6a4c32";
      for (let i = 0; i <= 10; i++) box(layer, x + 70 + i * 15, LAWN - 80, 1, 80, frame);
      for (const fy of [26, 52]) box(layer, x + 70, LAWN - fy, 152, 2, frame);
      // people on treadmills
      for (let i = 0; i < 9; i++) {
        const px = x + 78 + i * 15;
        const y = LAWN - 28;
        box(layer, px - 2, y, 10, 2, "#3a2a30"); box(layer, px + 7, y - 9, 1, 9, "#3a2a30");
        if (i % 3 !== 1) { box(layer, px + 1, y - 13, 3, 3, "#4a2c26"); box(layer, px + 1, y - 10, 3, 5, i % 2 ? "#b0442f" : "#2f4f6b"); box(layer, px, y - 5, 2, 5, "#2a2230"); box(layer, px + 4, y - 5, 2, 3, "#2a2230"); }
      }
    }
    // name over the doors
    for (const layer of [c, l]) {
      box(layer, x + 124, LAWN - 76, 44, 20, "#17120f");
      box(layer, x + 125, LAWN - 75, 42, 18, "#e9b23a");
      box(layer, x + 127, LAWN - 73, 38, 14, "#17120f");
    }
    const [tiny, t] = canvas(20, 6);
    sign(t, "COREC", 0, 0, "#ffd76a");
    for (const layer of [c, l]) { layer.imageSmoothingEnabled = false; layer.drawImage(tiny, x + 127, LAWN - 72, 40, 12); }
    box(c, x + 122, LAWN - 22, 48, 22, "#2a2128");
    for (const dx of [124, 136, 148, 160]) { box(c, x + dx, LAWN - 20, 9, 20, "#7fa9b8"); box(l, x + dx, LAWN - 20, 9, 20, "#fff0bd"); }
    box(c, x + 116, LAWN, 60, 3, "#dcc79d");
    // finish arch over the platform
    platform(STOPS[6], "THE COREC");
    lamp(x + 72); lamp(x + 214); lamp(x + 306);
    student(x + 192, "#d9a02c", "#1c1417", "#8f5b40"); student(x + 238, "#4a8ab0", "#6b3a22", "#e6b48f", LAWN + 12, true);
    hedge(x + 4, 60); hedge(x + 226, 66);
    tree(x - 20, 25, 1, LAWN + 5); tree(x + 330, 29, 0, LAWN + 5); tree(x + 385, 27, 2, LAWN + 5); tree(x + 430, 25, 1, LAWN + 5);
  }

  // Foreground grass
  box(c, 0, RAIL + 7, WORLD_WIDTH, WORLD_HEIGHT, "#5b7a3a");
  for (let i = 0; i < 6200; i++) box(c, rnd() * WORLD_WIDTH, RAIL + 7 + rnd() * 30, 1 + rnd() * 2, 1, ["#4a6630", "#6f8e45", "#466030"][Math.floor(rnd() * 3)]!);
  for (let i = 0; i < 900; i++) { const gx = rnd() * WORLD_WIDTH; const gy = RAIL + 8 + rnd() * 8; box(c, gx, gy - 2, 1, 3, "#7d9b4c"); }
  for (let i = 0; i < 420; i++) box(c, rnd() * WORLD_WIDTH, RAIL + 10 + rnd() * 22, 2, 1, ["#dd8630", "#e3b035", "#bd4c33"][Math.floor(rnd() * 3)]!);

  if (!night) return base;

  // Night: cool the whole scene, keep its outline, then add the lights on top
  const [out, o] = canvas(WORLD_WIDTH, WORLD_HEIGHT);
  o.drawImage(base, 0, 0);
  o.globalCompositeOperation = "multiply";
  box(o, 0, 0, WORLD_WIDTH, WORLD_HEIGHT, "#6a5c92");
  o.globalCompositeOperation = "destination-in";
  o.drawImage(base, 0, 0);
  o.globalCompositeOperation = "source-over";
  o.drawImage(lights, 0, 0);
  return out;
}

/** Distant rooftops and trees that slide past more slowly than the campus. */
export function drawSkyline(night: boolean): HTMLCanvasElement {
  const width = 1500;
  const [el, c] = canvas(width, 130);
  const rnd = random(77);
  const layers = night ? ["#4a2c52", "#33203f"] : ["#a9c0c4", "#86a58f"];
  layers.forEach((color, i) => {
    for (let x = 0; x < width; x += 9) disc(c, x, 100 - i * -14 + rnd() * 8, 14 + rnd() * 10, color);
    for (let x = 30; x < width; x += 60 + rnd() * 90) {
      const w = 24 + rnd() * 34;
      const h = 34 + rnd() * 26 - i * 8;
      box(c, x, 112 - h, w, h, color);
      if (rnd() < 0.5) for (let k = 0; k < w / 2; k++) box(c, x + k, 112 - h - k / 2, w - k * 2, 1, color);
      if (night) for (let k = 0; k < 7; k++) if (rnd() < 0.6) box(c, x + 3 + rnd() * (w - 6), 116 - h + rnd() * 20, 1, 2, "#e6a14c");
    }
    box(c, 0, 118, width, 12, color);
  });
  return el;
}

/** Sky with banded color, a dithered edge between bands, stars or clouds. */
export function drawSky(width: number, height: number, night: boolean): HTMLCanvasElement {
  const [el, c] = canvas(width, height);
  const rnd = random(52);
  const bands = night
    ? ["#0f0c1c", "#141024", "#1b142e", "#251938", "#321f43", "#45274d", "#5f3152", "#7f3f50", "#a5544a", "#c97545", "#e39a4c"]
    : ["#5ea6d6", "#6db0da", "#7dbade", "#8ec5e2", "#a0cfe5", "#b4d9e7", "#c9e2e6", "#dde9e0", "#eeecd4", "#f8e9c0"];
  const horizon = height - 90;
  // Sun and moon sit where the title and cards never cover them
  const [mx, my] = width < 260 ? [Math.round(width * 0.84), height < 380 ? -60 : height - 196] : [Math.round(width * 0.07), 54];
  const step = horizon / bands.length;
  bands.forEach((color, i) => {
    const y = Math.round(i * step);
    box(c, 0, y, width, i === bands.length - 1 ? height : step + 1, color);
    if (i) for (let x = 0; x < width; x++) {
      if (x % 2 === 0) box(c, x, y - 1, 1, 1, color);
      if (x % 4 === 1) box(c, x, y - 3, 1, 1, color);
      if (x % 2 === 1) box(c, x, y, 1, 1, bands[i - 1]!);
    }
  });
  if (night) {
    for (let i = 0; i < (width * horizon) / 520; i++) {
      const y = rnd() ** 1.6 * horizon * 0.75;
      box(c, rnd() * width, y, 1, 1, ["#fff6da", "#c9b8dd", "#8d7bab"][Math.floor(rnd() * 3)]!);
    }
    for (let i = 0; i < width / 70; i++) {
      const x = Math.floor(rnd() * width); const y = Math.floor(rnd() * horizon * 0.5);
      box(c, x - 2, y, 5, 1, "#e9d9b4"); box(c, x, y - 2, 1, 5, "#e9d9b4"); box(c, x, y, 1, 1, "#ffffff");
    }
    glow(c, mx, my, 34, "255,225,160", 0.035);
    disc(c, mx, my, 13, "#f3dca2"); disc(c, mx - 2, my - 2, 10, "#fff0c4");
    for (const [dx, dy, r] of [[4, -4, 2], [-5, 3, 3], [5, 6, 1]] as const) disc(c, mx + dx, my + dy, r, "#e2c689");
  } else {
    glow(c, mx, my, 38, "255,246,200", 0.1); disc(c, mx, my, 14, "#ffe9a0"); disc(c, mx - 1, my - 1, 12, "#fff6cf");
  }
  // clouds
  const tones = night ? ["#3d2549", "#5a3354", "#7d4557"] : ["#c5dbe2", "#e6eee9", "#ffffff"];
  for (let i = 0; i < width / 75; i++) {
    const x = rnd() * width; const y = horizon * (0.5 + rnd() * 0.36); const w = 26 + rnd() * 40;
    const puffs = Array.from({ length: 9 }, () => [x + (rnd() - 0.5) * w * 1.6, y - rnd() * 7, 4 + rnd() * 8] as const);
    tones.forEach((tone, t) => puffs.forEach(([px, py, r]) => disc(c, px - t * 2, py - t * 3, Math.max(1, r - t * 2), tone, Math.max(1, r * 0.6 - t))));
  }
  return el;
}
