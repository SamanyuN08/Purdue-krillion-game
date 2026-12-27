import { useCallback, useEffect, useRef, useState } from "react";
import { getLeaderboard, getStanding, postScore, RequestError, sendAnswer, sendReport, showPrompt, startGame } from "./api.ts";
import type { BoardRow, GameView, Mode, Outcome, PromptView, Standing } from "./api.ts";
import { NAME, TAGLINE } from "./brand.ts";
import { HowToPlay, Leaderboard, Stats } from "./Dialogs.tsx";
import type { DialogName } from "./Dialogs.tsx";
import { Icon } from "./Icon.tsx";
import { read, recordDaily, useSaved, write } from "./saved.ts";
import { lastStop, nextStop } from "./scene/route.ts";
import { Scene } from "./scene/Scene.tsx";
import { play, setSound } from "./sound.ts";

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
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [night, setNight] = useSaved("night", true);
  const [sound, saveSound] = useSaved("sound", false);
  const [ring, setRing] = useState(0);
  const [touring, setTouring] = useState(false);
  const [tourStop, setTourStop] = useState("");

  setSound(sound);
  useEffect(() => {
    document.documentElement.dataset.light = night ? "night" : "day";
  }, [night]);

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

  const begin = (mode: Mode) => {
    play("whistle");
    return attempt(async () => {
      const started = await startGame(mode);
      setGame(started);
      if (started.done) setScreen({ name: "results" });
      else await openPrompt(started.id);
    });
  };

  function onScored(prompt: OpenPrompt, outcome: Scored) {
    const { points } = outcome.result;
    if (points) play("chug", points);
    if (points === 100) {
      setRing((n) => n + 1);
      play("bell");
    }
    setGame(outcome.game);
    setScreen({ name: "scored", prompt, outcome });
  }

  function goHome() {
    setGame(null);
    setError(false);
    setScreen({ name: "home" });
  }

  // The clock keeps running during a prompt, so nothing that covers it can open
  const onPrompt = screen.name === "prompt";
  const inGame = screen.name !== "home";

  return (
    <>
      <Scene
        score={game?.score ?? 0}
        night={night}
        ring={ring}
        touring={touring}
        onTourStop={(name) => (name ? setTourStop(name) : setTouring(false))}
      />
      <div className="page">
        <header className="bar">
          {inGame ? (
            <button className="brand" disabled={onPrompt} onClick={goHome} aria-label={`${NAME} home`}>{NAME}</button>
          ) : (
            <span />
          )}
          <nav aria-label="Game options">
            <Tool icon={night ? "sun" : "moon"} label={night ? "Switch to day" : "Switch to night"} onClick={() => setNight(!night)} />
            {!inGame && !touring && (
              <button className="tool wide" aria-label="Tour campus" onClick={() => { setTouring(true); play("whistle"); }}>
                <Icon name="train" /> Tour <span>campus</span>
              </button>
            )}
            <Tool icon={sound ? "sound" : "mute"} label={sound ? "Turn sound off" : "Turn sound on"} onClick={() => saveSound(!sound)} />
            {!onPrompt && !touring && (
              <>
                {inGame && <Tool icon="trophy" label="Leaderboard" onClick={() => setDialog("leaderboard")} />}
                <Tool icon="chart" label="Your stats" onClick={() => setDialog("stats")} />
                <Tool icon="help" label="How to play" onClick={() => setDialog("help")} />
              </>
            )}
          </nav>
        </header>
        <main key={screen.name === "home" ? "home" : "game"}>
          {touring && (
            <div className="tour">
              <p role="status">{tourStop ? `Now passing ${tourStop}` : "All aboard"}</p>
              <button className="secondary" onClick={() => setTouring(false)}>End tour</button>
            </div>
          )}
          {screen.name === "home" && !touring && <Home busy={busy} onStart={begin} onOpen={setDialog} />}
          {inGame && game && <Progress game={game} />}
          {inGame && (
            <div className="ticket">
              {screen.name === "prompt" && game && (
                <Prompt
                  key={screen.prompt.number}
                  gameId={game.id}
                  prompt={screen.prompt}
                  endsAt={screen.endsAt}
                  onScored={(outcome) => onScored(screen.prompt, outcome)}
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
              {screen.name === "results" && game && (
                <Results
                  key={game.id}
                  game={game}
                  busy={busy}
                  onPractice={() => begin("practice")}
                  onLeaderboard={() => setDialog("leaderboard")}
                />
              )}
            </div>
          )}
          {error && (
            <p className="error" role="alert">
              That didn't reach the server. Check your connection and try again.
            </p>
          )}
        </main>
      </div>
      {dialog === "help" && <HowToPlay onClose={() => setDialog(null)} />}
      {dialog === "leaderboard" && <Leaderboard onClose={() => setDialog(null)} />}
      {dialog === "stats" && <Stats onClose={() => setDialog(null)} />}
    </>
  );
}

function Tool({ icon, label, onClick }: { icon: Parameters<typeof Icon>[0]["name"]; label: string; onClick: () => void }) {
  return (
    <button className="tool" aria-label={label} title={label} onClick={onClick}>
      <Icon name={icon} />
    </button>
  );
}

function Progress({ game }: { game: GameView }) {
  const next = nextStop(game.score);
  return (
    <section className="board" aria-label="Your trip so far">
      <p>
        <strong>{game.score}</strong>
        <span>{next ? `${next.at - game.score} to ${next.name}` : "You made it to the CoRec"}</span>
      </p>
      <ol aria-label="Points for each prompt">
        {Array.from({ length: 7 }, (_, i) => (
          <li key={i} className={game.results[i] ? `p${game.results[i].points}` : ""}>
            {game.results[i]?.points ?? ""}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Home({ busy, onStart, onOpen }: { busy: boolean; onStart: (mode: Mode) => void; onOpen: (dialog: DialogName) => void }) {
  return (
    <section className="home">
      <p className="kicker">Daily Purdue trivia</p>
      <h1>{NAME}</h1>
      <p className="lead">
        Drive the Boiler Express from Neon Cactus to the CoRec. The answers nobody else thinks of take you farthest. {TAGLINE}
      </p>
      <div className="actions">
        <button className="big" disabled={busy} onClick={() => onStart("daily")}>Play today's game</button>
        <button className="big secondary" disabled={busy} onClick={() => onStart("practice")}>Practice</button>
      </div>
      <div className="actions">
        <button className="secondary" onClick={() => onOpen("leaderboard")}>Leaderboard</button>
        <button className="secondary" onClick={() => onOpen("help")}>How to play</button>
      </div>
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
          play("wrong");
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

interface ResultsProps {
  game: GameView;
  busy: boolean;
  onPractice: () => void;
  onLeaderboard: () => void;
}

function Results({ game, busy, onPractice, onLeaderboard }: ResultsProps) {
  const [standing, setStanding] = useState<Standing | null>(null);
  const [copied, setCopied] = useState("");
  const daily = game.mode === "daily";

  useEffect(() => {
    if (!daily) return;
    recordDaily(game);
    getStanding(game.id).then(setStanding, () => {});
  }, [daily, game]);

  const trip =
    game.score < 100 ? "Never left Neon Cactus" : game.score >= 700 ? "Made it to the CoRec" : `Got as far as ${lastStop(game.score).name}`;

  const share = [
    `${NAME} ${daily ? `#${game.day}` : "practice"}: ${game.score}/700`,
    game.results.map((r) => SQUARES[r.points]).join(""),
    `🚂 ${trip}`,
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
      <h2>{trip}</h2>
      <p className="lead">
        {!daily && "Practice games don't count toward what's rare."}
        {daily && standing?.percentBeaten != null &&
          `That beats ${standing.percentBeaten}% of today's ${standing.others} other ${standing.others === 1 ? "player" : "players"}.`}
        {daily && standing?.others === 0 && "You're the first to finish today."}
      </p>
      {daily && <PostScore gameId={game.id} onLeaderboard={onLeaderboard} />}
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

function PostScore({ gameId, onLeaderboard }: { gameId: string; onLeaderboard: () => void }) {
  const [name, setName] = useState(() => read("name", ""));
  const [you, setYou] = useState<BoardRow | null>(null);
  const [state, setState] = useState<"checking" | "ready" | "sending">("checking");
  const [problem, setProblem] = useState("");

  // Coming back to a finished game should show the rank, not ask for a name again
  const check = useCallback(
    () => getLeaderboard().then(({ today }) => setYou(today.you), () => {}).then(() => setState("ready")),
    [],
  );
  useEffect(() => void check(), [check]);

  async function submit() {
    setState("sending");
    setProblem("");
    try {
      const posted = await postScore(gameId, name.trim());
      write("name", posted.name);
      await check();
    } catch (error) {
      const badName = error instanceof RequestError && error.status === 400;
      setProblem(badName ? "That name won't work. Use 2 to 16 letters or numbers, and keep it clean." : "That didn't send. Try again.");
      setState("ready");
    }
  }

  if (state === "checking") return <div className="post" />;
  if (you) {
    return (
      <div className="post">
        <p>
          <b>{you.name}</b>, you're number {you.rank} on today's leaderboard.
        </p>
        <button className="secondary" onClick={onLeaderboard}>See the leaderboard</button>
      </div>
    );
  }
  return (
    <form
      className="post"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <label htmlFor="name">Nickname for the leaderboard</label>
      <div className="row">
        <input id="name" autoComplete="nickname" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} />
        <button disabled={name.trim().length < 2 || state === "sending"}>Post score</button>
      </div>
      <p className="fine" role="status">{problem || "Everyone who plays can see it."}</p>
    </form>
  );
}
