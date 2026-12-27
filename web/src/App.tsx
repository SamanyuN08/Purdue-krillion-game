import { useCallback, useEffect, useRef, useState } from "react";
import { getStanding, sendAnswer, sendReport, showPrompt, startGame } from "./api.ts";
import type { GameView, Mode, Outcome, PromptView, Standing } from "./api.ts";
import { NAME, TAGLINE } from "./brand.ts";
import { Tower } from "./Tower.tsx";

const ANSWER_MS = 25_000;
const SQUARES: Record<number, string> = { 0: "⬛", 10: "🟦", 25: "🟩", 45: "🟨", 65: "🟧", 85: "🟥", 100: "🔔" };

type OpenPrompt = Extract<PromptView, { done: false }>;
type Scored = Extract<Outcome, { accepted: true }>;
type Screen =
  | { name: "home" }
  | { name: "prompt"; prompt: OpenPrompt; endsAt: number }
  | { name: "scored"; prompt: OpenPrompt; outcome: Scored }
  | { name: "results" };

export function App() {
  const [game, setGame] = useState<GameView | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const attempt = useCallback(async (work: () => Promise<void>) => {
    setBusy(true);
    setError(false);
    try {
      await work();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }, []);

  async function openPrompt(id: string) {
    const prompt = await showPrompt(id);
    setScreen(prompt.done ? { name: "results" } : { name: "prompt", prompt, endsAt: Date.now() + prompt.msLeft });
  }

  const begin = (mode: Mode) =>
    attempt(async () => {
      const started = await startGame(mode);
      setGame(started);
      if (started.done) setScreen({ name: "results" });
      else await openPrompt(started.id);
    });

  // Between answers the puck sits at the bottom. The results page shows the best hit.
  const struck = screen.name === "scored" || screen.name === "results";
  const points =
    screen.name === "scored"
      ? screen.outcome.result.points
      : Math.max(0, ...(game?.results.map((r) => r.points) ?? []));

  return (
    <div className="page">
      <aside className="midway">
        <header>
          <h1>{NAME}</h1>
          <p>{TAGLINE}</p>
        </header>
        <Tower points={points} struck={struck} />
        <div className="scoreboard">
          <p className="total">
            <strong>{game?.score ?? 0}</strong> of 700
          </p>
          <Progress game={game} />
        </div>
      </aside>
      <main className="panel">
        {screen.name === "home" && <Home busy={busy} onStart={begin} />}
        {screen.name === "prompt" && game && (
          <Prompt
            key={screen.prompt.number}
            gameId={game.id}
            prompt={screen.prompt}
            endsAt={screen.endsAt}
            onScored={(outcome) => {
              setGame(outcome.game);
              setScreen({ name: "scored", prompt: screen.prompt, outcome });
            }}
          />
        )}
        {screen.name === "scored" && game && (
          <ScoredView
            prompt={screen.prompt}
            outcome={screen.outcome}
            busy={busy}
            onNext={() => attempt(() => openPrompt(game.id))}
          />
        )}
        {screen.name === "results" && game && <Results game={game} busy={busy} onPractice={() => begin("practice")} />}
        {error && (
          <p className="error" role="alert">
            That didn't reach the server. Check your connection and try again.
          </p>
        )}
      </main>
    </div>
  );
}

function Progress({ game }: { game: GameView | null }) {
  const results = game?.results ?? [];
  return (
    <ol className="progress" aria-label="Points for each prompt">
      {Array.from({ length: 7 }, (_, i) => (
        <li key={i} className={results[i] ? `p${results[i].points}` : ""}>
          {results[i]?.points ?? ""}
        </li>
      ))}
    </ol>
  );
}

function Home({ busy, onStart }: { busy: boolean; onStart: (mode: Mode) => void }) {
  return (
    <section>
      <h2>How well do you know Purdue?</h2>
      <p className="lead">
        Seven prompts, 25 seconds each. Any right answer scores, but the ones fewer people think of hit harder. Name something almost nobody else does and you ring the bell.
      </p>
      <dl className="example">
        <div>
          <dt>For example</dt>
          <dd>Name a fruit.</dd>
        </div>
        <div>
          <dt>Apple</dt>
          <dd>10 points</dd>
        </div>
        <div>
          <dt>Rambutan</dt>
          <dd>100, rings the bell</dd>
        </div>
      </dl>
      <div className="actions">
        <button disabled={busy} onClick={() => onStart("daily")}>Play today's game</button>
        <button className="secondary" disabled={busy} onClick={() => onStart("practice")}>Practice</button>
      </div>
      <p className="fine">
        Fan-made by a student. Not affiliated with or endorsed by Purdue University, or with Krillion, which inspired it.
      </p>
    </section>
  );
}

interface PromptProps {
  gameId: string;
  prompt: OpenPrompt;
  endsAt: number;
  onScored: (outcome: Scored) => void;
}

function Prompt({ gameId, prompt, endsAt, onScored }: PromptProps) {
  const [guess, setGuess] = useState("");
  const [rejected, setRejected] = useState("");
  const [msLeft, setMsLeft] = useState(() => Math.max(0, endsAt - Date.now()));
  const [failed, setFailed] = useState(false);
  const sending = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  const submit = useCallback(
    async (text: string | null) => {
      if (sending.current) return;
      sending.current = true;
      setFailed(false);
      try {
        const outcome = await sendAnswer(gameId, text);
        if (outcome.accepted) onScored(outcome);
        else {
          setRejected(text ?? "");
          setGuess("");
          input.current?.focus();
        }
      } catch {
        setFailed(true);
      } finally {
        sending.current = false;
      }
    },
    [gameId, onScored],
  );

  useEffect(() => {
    const timer = setInterval(() => setMsLeft(Math.max(0, endsAt - Date.now())), 100);
    return () => clearInterval(timer);
  }, [endsAt]);

  // When time runs out, send whatever is typed. If it's wrong, the next tick gives up.
  const timeUp = msLeft === 0;
  const lastGuess = useRef<string | null>(null);
  lastGuess.current = guess.trim() || null;
  useEffect(() => {
    if (!timeUp) return;
    let stopped = false;
    void (async () => {
      while (sending.current && !stopped) await new Promise((r) => setTimeout(r, 50));
      if (stopped) return;
      if (lastGuess.current) await submit(lastGuess.current);
      if (!stopped) await submit(null);
    })();
    return () => {
      stopped = true;
    };
    // `submit` changes every render through onScored; time running out should fire once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeUp]);

  const seconds = Math.ceil(msLeft / 1000);
  return (
    <section>
      <div className={`timer ${seconds <= 5 ? "low" : ""}`}>
        <span style={{ width: `${(msLeft / ANSWER_MS) * 100}%` }} />
      </div>
      <p className="meta">
        <span>Prompt {prompt.number} of 7, {prompt.category.toLowerCase()}</span>
        <span role="timer">{seconds}s</span>
      </p>
      <h2>{prompt.text}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (guess.trim() && !timeUp) void submit(guess.trim());
        }}
      >
        <label htmlFor="guess">Your answer</label>
        <div className="row">
          <input
            id="guess"
            ref={input}
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            maxLength={80}
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
          />
          <button disabled={!guess.trim() || timeUp}>Answer</button>
        </div>
      </form>
      <div className="message" role="status">
        {failed && "That didn't send. Try again."}
        {!failed && rejected && (
          <>
            "{rejected}" isn't on the list.{" "}
            <Report key={rejected} gameId={gameId} promptId={prompt.id} guess={rejected} label="It should count" />
          </>
        )}
      </div>
      <button className="link" onClick={() => void submit(null)}>
        {timeUp ? "Continue" : "Skip this one"}
      </button>
    </section>
  );
}

interface ReportProps {
  gameId: string;
  promptId: string;
  /** The rejected guess, or null to report the score of an accepted answer. */
  guess: string | null;
  label: string;
}

function Report({ gameId, promptId, guess, label }: ReportProps) {
  const [state, setState] = useState<"idle" | "sent" | "failed">("idle");
  if (state === "sent") return <span>Reported, thanks.</span>;
  return (
    <button
      type="button"
      className="link"
      onClick={() => {
        sendReport(gameId, promptId, guess).then(() => setState("sent"), () => setState("failed"));
      }}
    >
      {state === "failed" ? "Didn't send. Try again" : label}
    </button>
  );
}

function Countdown({ until }: { until: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((until - now) / 1000));
  if (seconds === 0) {
    return (
      <p className="countdown">
        A new game is ready. <button className="link" onClick={() => location.reload()}>Play it</button>
      </p>
    );
  }
  const two = (n: number) => String(n).padStart(2, "0");
  return (
    <p className="countdown">
      Next game in <strong>{Math.floor(seconds / 3600)}:{two(Math.floor(seconds / 60) % 60)}:{two(seconds % 60)}</strong>
    </p>
  );
}

interface ScoredProps {
  prompt: OpenPrompt;
  outcome: Scored;
  busy: boolean;
  onNext: () => void;
}

function ScoredView({ prompt, outcome, busy, onNext }: ScoredProps) {
  const { result, rarest, game } = outcome;
  return (
    <section>
      <p className="meta">{prompt.text}</p>
      <h2>{result.answer ?? "No answer this time"}</h2>
      <p className={`points p${result.points}`}>
        <strong>+{result.points}</strong>
        {result.tier && <span>{result.tier}</span>}
      </p>
      {result.answer && game.mode === "daily" && (
        <p>
          {result.sameAnswer === 0
            ? "You're the first player to say this one."
            : `${result.sameAnswer} ${result.sameAnswer === 1 ? "player has" : "players have"} said this before you.`}
        </p>
      )}
      <p>
        Rarest answers: <b>{rarest.join(", ")}</b>
      </p>
      <button autoFocus disabled={busy} onClick={onNext}>{game.done ? "See results" : "Next prompt"}</button>
      {result.answer && (
        <p className="after">
          <Report gameId={game.id} promptId={result.promptId} guess={null} label="This score seems wrong" />
        </p>
      )}
    </section>
  );
}

function Results({ game, busy, onPractice }: { game: GameView; busy: boolean; onPractice: () => void }) {
  const [standing, setStanding] = useState<Standing | null>(null);
  const [copied, setCopied] = useState("");
  const daily = game.mode === "daily";

  useEffect(() => {
    if (daily) getStanding(game.id).then(setStanding, () => {});
  }, [daily, game.id]);

  const share = [
    `${NAME} ${daily ? `#${game.day}` : "practice"}: ${game.score}/700`,
    game.results.map((r) => SQUARES[r.points]).join(""),
    location.origin,
  ].join("\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(share);
      setCopied("Copied. Paste it anywhere.");
    } catch {
      setCopied("Copying is blocked in this browser. Select the text above instead.");
    }
  }

  return (
    <section>
      <h2>{game.score} points</h2>
      <p className="lead">
        {!daily && "Practice games don't count toward what's rare."}
        {daily && standing?.percentBeaten != null &&
          `That beats ${standing.percentBeaten}% of today's ${standing.others} other ${standing.others === 1 ? "player" : "players"}.`}
        {daily && standing?.others === 0 && "You're the first to finish today."}
      </p>
      <ul className="results">
        {game.results.map((r) => (
          <li key={r.promptId}>
            <span>
              {r.prompt}
              <b>{r.answer ?? "No answer"}</b>
            </span>
            <strong className={`p${r.points}`}>{r.points}</strong>
          </li>
        ))}
      </ul>
      <pre className="share">{share}</pre>
      <div className="actions">
        <button onClick={copy}>Copy result</button>
        <button className="secondary" disabled={busy} onClick={onPractice}>Practice</button>
      </div>
      <p role="status">{copied}</p>
      {daily && standing && <Countdown until={standing.nextGameAt} />}
    </section>
  );
}
