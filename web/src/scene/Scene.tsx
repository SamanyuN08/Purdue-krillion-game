import { useEffect, useRef } from "react";
import { drawCampus, drawSky, drawSkyline, LAWN, RAIL, WORLD_HEIGHT, WORLD_WIDTH } from "./campus.ts";
import { box, canvas, disc } from "./pixels.ts";
import { STOPS, trackX } from "./route.ts";
import { drawTrain, TRAIN_LENGTH } from "./train.ts";

interface SceneProps {
  score: number;
  night: boolean;
  /** Changes when the bell should ring. 0 means never. */
  ring: number;
  touring: boolean;
  /** Called as the tour passes each stop, then once with null at the end. */
  onTourStop: (name: string | null) => void;
}

interface Puff { x: number; y: number; age: number; size: number }

const TOUR_SPEED = 95;
const FOUNTAIN = STOPS[4].x;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** The campus behind the game. The train's place on the track is the player's score. */
export function Scene(props: SceneProps) {
  const element = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    const el = element.current!;
    const c = el.getContext("2d")!;
    const { night } = props;
    const campus = drawCampus(night);
    const skyline = drawSkyline(night);
    let sky = canvas(1, 1)[0];
    let width = 0;
    let height = 0;

    const fit = () => {
      const scale = Math.max(2, Math.min(Math.round(innerHeight / 270), Math.floor(innerWidth / 230)));
      width = Math.ceil(innerWidth / scale);
      height = Math.ceil(innerHeight / scale);
      el.width = width;
      el.height = height;
      el.style.width = `${width * scale}px`;
      el.style.height = `${height * scale}px`;
      c.imageSmoothingEnabled = false;
      sky = drawSky(width, height, night);
    };
    fit();

    let x = trackX(latest.current.score);
    let camera: number | null = null;
    let trip = { from: x, to: x, start: 0, length: 1 };
    let touring = false;
    let passed = -1;
    let rang = latest.current.ring;
    let rangAt = -Infinity;
    let puffAt = 0;
    let puffs: Puff[] = [];
    let last = performance.now();
    let frame = 0;

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = latest.current;
      const before = x;

      if (p.touring) {
        if (!touring) {
          touring = true;
          passed = -1;
          x = trackX(0);
        }
        x = Math.min(trackX(700), x + TOUR_SPEED * dt);
        const at = STOPS.findLastIndex((s) => x >= s.x - 40);
        if (at !== passed) {
          passed = at;
          p.onTourStop(STOPS[at]!.name);
        }
        if (x >= trackX(700) && before >= trackX(700)) p.onTourStop(null);
      } else {
        const target = trackX(p.score);
        if (touring) {
          touring = false;
          x = target;
          trip = { from: x, to: x, start: now, length: 1 };
        }
        if (target !== trip.to) {
          trip = { from: x, to: target, start: now + 250, length: 1400 + Math.min(1800, Math.abs(target - x) * 5) };
          if (calm.matches || target < x) trip.length = 1;
        }
        const t = Math.min(1, Math.max(0, (now - trip.start) / trip.length));
        const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
        x = trip.from + (trip.to - trip.from) * eased;
      }
      if (p.ring !== rang) {
        rang = p.ring;
        rangAt = now + 300;
      }

      // keep the train left of center, so there's track to see ahead
      const wanted = Math.max(0, Math.min(WORLD_WIDTH - width, x - TRAIN_LENGTH / 2 - width * (width < 260 ? 0.5 : 0.3)));
      camera = camera === null || calm.matches || Math.abs(wanted - camera) > width * 2 ? wanted : camera + (wanted - camera) * Math.min(1, dt * 5);
      const cam = Math.round(camera);
      const top = height - WORLD_HEIGHT;

      c.drawImage(sky, 0, 0);
      const far = Math.round(cam * 0.25);
      c.drawImage(skyline, -far, top + LAWN - 122);
      c.drawImage(campus, -cam, top);

      // fountain spray
      const fx = FOUNTAIN - cam;
      if (fx > -60 && fx < width + 60) {
        for (let i = 0; i < 70; i++) {
          const t = ((calm.matches ? 0.5 : now / 1100) + i * 0.381) % 1;
          const spread = ((i * 37) % 17) - 8;
          const y = 78 * (4 * t * (1 - t)) * (0.82 + ((i * 13) % 10) / 50);
          box(c, fx + spread * t * 1.5, top + LAWN + 4 - y, 1, 2, i % 3 ? "#d8f3fb" : "#9fd6ea");
        }
      }

      const speed = dt > 0 ? (x - before) / dt : 0;
      const rail = top + RAIL;
      if (!calm.matches && now > puffAt) {
        puffAt = now + (Math.abs(speed) > 8 ? 85 : 420);
        puffs.push({ x: x - 16, y: rail - 55, age: 0, size: 2 + Math.random() * 2 });
      }
      puffs = puffs.filter((s) => (s.age += dt) < 2.2);
      for (const s of puffs) {
        const px = s.x - s.age * 9 - cam;
        const py = s.y - s.age * 21;
        const r = s.size + s.age * 4;
        const fade = 0.75 * (1 - s.age / 2.2);
        disc(c, px, py, r, p.night ? `rgba(150,128,160,${fade})` : `rgba(235,235,232,${fade})`);
        disc(c, px - 1, py - 1, r * 0.6, p.night ? `rgba(205,180,196,${fade})` : `rgba(255,255,255,${fade})`);
      }

      const sinceBell = (now - rangAt) / 1000;
      const ringing = sinceBell > 0 && sinceBell < 2.6;
      drawTrain(c, {
        x: x - cam,
        rail,
        rolled: x,
        bell: ringing && !calm.matches ? Math.sin(sinceBell * 13) * (1 - sinceBell / 2.6) : 0,
        night: p.night,
      });
      if (ringing) {
        const bx = Math.round(x - cam) - 31;
        const by = rail - 40;
        const reach = 9 + ((sinceBell * 26) % 12);
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          box(c, bx + Math.cos(a) * reach, by + Math.sin(a) * reach, 2, 2, i % 2 ? "#fff3cf" : "#ffd76f");
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    addEventListener("resize", fit);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("resize", fit);
    };
    // Everything else is read from `latest`, so only a change of light redraws the campus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.night]);

  return <canvas ref={element} className="scene" aria-hidden="true" />;
}
