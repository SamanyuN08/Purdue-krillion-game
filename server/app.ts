import path from "node:path";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { GameService } from "./game.ts";
import { cleanName } from "./names.ts";
import type { Store } from "./store.ts";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const GAME_ID = /^[0-9a-f_-]{36,50}$/i;
const MAX_GUESS = 80;

export function createApp(store: Store, now?: () => number) {
  const games = new GameService(store, now);
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1); // Cloud Run sits behind one Google proxy
  app.use(express.json({ limit: "2kb" }));
  app.use("/api", rateLimit({ windowMs: 60_000, limit: 240, standardHeaders: true, legacyHeaders: false }));

  app.param("id", (_req, res, next, id) => {
    if (GAME_ID.test(id)) next();
    else res.status(400).json({ error: "That game id isn't valid." });
  });

  app.post("/api/games", async (req, res) => {
    const { mode, playerId } = req.body ?? {};
    if ((mode !== "daily" && mode !== "practice") || typeof playerId !== "string" || !UUID.test(playerId)) {
      res.status(400).json({ error: "Send a mode of daily or practice, and a player id." });
      return;
    }
    res.json(await games.start(mode, playerId));
  });

  app.post("/api/games/:id/prompt", async (req, res) => {
    const prompt = await games.showPrompt(req.params.id);
    if (prompt) res.json(prompt);
    else res.status(404).json({ error: "That game doesn't exist." });
  });

  app.post("/api/games/:id/answer", async (req, res) => {
    const guess = req.body?.guess ?? null;
    if (guess !== null && (typeof guess !== "string" || guess.length > MAX_GUESS)) {
      res.status(400).json({ error: `A guess is text, up to ${MAX_GUESS} characters.` });
      return;
    }
    const outcome = await games.answer(req.params.id, guess);
    if (outcome) res.json(outcome);
    else res.status(409).json({ error: "There's no open prompt for that answer." });
  });

  app.post("/api/games/:id/report", async (req, res) => {
    const { promptId, guess = null } = req.body ?? {};
    const guessOk = guess === null || (typeof guess === "string" && guess.length <= MAX_GUESS);
    if (typeof promptId !== "string" || !guessOk) {
      res.status(400).json({ error: "Send a prompt id, and the guess if it was rejected." });
      return;
    }
    if (await games.report(req.params.id, promptId, guess)) res.json({ saved: true });
    else res.status(404).json({ error: "There's nothing to report for that prompt." });
  });

  app.get("/api/games/:id/standing", async (req, res) => {
    const standing = await games.standing(req.params.id);
    if (standing) res.json(standing);
    else res.status(404).json({ error: "Finish a daily game first." });
  });

  app.post("/api/games/:id/post", async (req, res) => {
    const name = cleanName(req.body?.name);
    if (!name) res.status(400).json({ error: "That name won't work. Use 2 to 16 letters or numbers, and keep it clean." });
    else if (await games.post(req.params.id, name)) res.json({ name });
    else res.status(404).json({ error: "Finish a daily game first." });
  });

  // A POST so the player's id stays out of web addresses and logs
  app.post("/api/leaderboard", async (req, res) => {
    const { playerId } = req.body ?? {};
    if (typeof playerId === "string" && UUID.test(playerId)) res.json(await games.leaderboard(playerId));
    else res.status(400).json({ error: "Send a player id." });
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found." });
  });
  app.use(express.static(path.resolve("dist")));
  return app;
}
