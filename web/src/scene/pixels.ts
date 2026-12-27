/** Small drawing helpers. Everything is drawn on whole pixels, then scaled up without smoothing. */
export type Ctx = CanvasRenderingContext2D;

export function canvas(width: number, height: number): [HTMLCanvasElement, Ctx] {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  return [el, el.getContext("2d")!];
}

/** Repeatable randomness, so the campus looks the same on every visit. */
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function box(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function disc(c: Ctx, cx: number, cy: number, rx: number, color: string, ry = rx) {
  c.fillStyle = color;
  for (let y = -Math.floor(ry); y <= ry; y++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.3)) ** 2)));
    c.fillRect(Math.round(cx) - half, Math.round(cy) + y, half * 2 + 1, 1);
  }
}

/** Soft light made of a few flat rings, which suits pixel art better than a smooth gradient. */
export function glow(c: Ctx, x: number, y: number, radius: number, rgb: string, strength = 0.1) {
  for (let i = 4; i > 0; i--) disc(c, x, y, (radius * i) / 4, `rgba(${rgb},${strength})`);
}

const FONT: Record<string, string> = {
  A: "757755", B: "756557", C: "744447", D: "655556", E: "746447", F: "746444", G: "745557", H: "557555",
  I: "722227", K: "556655", L: "444447", M: "577555", N: "655555", O: "755557", P: "757444", R: "756655",
  S: "743117", T: "722222", U: "555557", W: "555775", X: "552255", Y: "557222",
};

/** Tiny sign lettering, three pixels wide and six tall. */
export function sign(c: Ctx, text: string, x: number, y: number, color: string) {
  c.fillStyle = color;
  for (const letter of text) {
    [...(FONT[letter] ?? "")].forEach((row, dy) => {
      for (let dx = 0; dx < 3; dx++) if (Number(row) & (4 >> dx)) c.fillRect(x + dx, y + dy, 1, 1);
    });
    x += 4;
  }
}
