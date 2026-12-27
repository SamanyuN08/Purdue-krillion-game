import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { getLeaderboard } from "./api.ts";
import type { Board, BoardRow } from "./api.ts";
import { Icon } from "./Icon.tsx";
import { getStats } from "./saved.ts";
import { lastStop } from "./scene/route.ts";

export type DialogName = "help" | "leaderboard" | "stats";

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const element = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = element.current!;
    if (!dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={element}
      aria-labelledby="dialog-title"
      onClose={onClose}
      onClick={(e) => e.target === element.current && element.current.close()}
    >
      <div className="ticket">
        <header>
          <h2 id="dialog-title">{title}</h2>
          <button className="square" aria-label="Close" onClick={() => element.current!.close()}>
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function HowToPlay({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="How to play" onClose={onClose}>
      <ol className="steps">
        <li><b>You get seven prompts a day,</b> and everyone gets the same ones. You have 25 seconds for each.</li>
        <li><b>Name something that fits.</b> Wrong guesses are free, so keep trying until the clock runs out. Small typos and nicknames are fine.</li>
        <li><b>Go for the answer nobody else thinks of.</b> The fewer people who say it, the more it's worth.</li>
        <li><b>Your points drive the Boiler Express.</b> It leaves Neon Cactus at 0 and pulls up to the CoRec at 700.</li>
      </ol>
      <h3>Say the prompt is "Name a fruit"</h3>
      <ul className="examples">
        <li><span>Apple</span><strong className="p10">10</strong></li>
        <li><span>Mango</span><strong className="p25">25</strong></li>
        <li><span>Papaya</span><strong className="p65">65</strong></li>
        <li><span>Rambutan, which rings the bell</span><strong className="p100">100</strong></li>
      </ul>
      <p>A new game starts at midnight in West Lafayette. Practice as much as you like. It doesn't change your daily score, the leaderboard or what counts as rare.</p>
      <p className="fine">
        Fan-made by a student. Not affiliated with or endorsed by Purdue University, the places on the route, or Krillion, which inspired it.
      </p>
    </Dialog>
  );
}

export function Leaderboard({ onClose }: { onClose: () => void }) {
  const [boards, setBoards] = useState<{ today: Board; allTime: Board } | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<"today" | "allTime">("today");
  useEffect(() => {
    getLeaderboard().then(setBoards, () => setFailed(true));
  }, []);

  const board = boards?.[tab];
  return (
    <Dialog title="Leaderboard" onClose={onClose}>
      <div className="tabs">
        <button aria-pressed={tab === "today"} onClick={() => setTab("today")}>Today</button>
        <button aria-pressed={tab === "allTime"} onClick={() => setTab("allTime")}>All time</button>
      </div>
      {failed && <p role="alert">The leaderboard didn't load. Close this and try again.</p>}
      {!failed && !board && <p>Loading scores.</p>}
      {board && board.rows.length === 0 && (
        <p>{tab === "today" ? "Nobody has posted a score today. Finish the daily game and you could be first." : "No scores yet. Finish a daily game to start the list."}</p>
      )}
      {board && board.rows.length > 0 && (
        <>
          <p className="fine">{tab === "today" ? "Best scores from today's game." : "Total points from every daily game a player has posted."}</p>
          <table>
            <thead>
              <tr><th>Rank</th><th>Name</th><th>Points</th></tr>
            </thead>
            <tbody>
              {board.rows.map((row, i) => <Row key={i} row={row} />)}
              {board.you && !board.rows.some((r) => r.you) && <Row row={board.you} />}
            </tbody>
          </table>
        </>
      )}
    </Dialog>
  );
}

function Row({ row }: { row: BoardRow }) {
  return (
    <tr className={row.you ? "you" : ""}>
      <td>{row.rank}</td>
      <td>{row.name}{row.you && " (you)"}</td>
      <td>{row.score.toLocaleString("en-US")}</td>
    </tr>
  );
}

export function Stats({ onClose }: { onClose: () => void }) {
  const stats = getStats();
  return (
    <Dialog title="Your stats" onClose={onClose}>
      {stats.games === 0 ? (
        <p>Finish a daily game and your streak, best score and average show up here.</p>
      ) : (
        <>
          <dl className="stats">
            <div><dt>Day streak</dt><dd>{stats.streak}</dd></div>
            <div><dt>Games</dt><dd>{stats.games}</dd></div>
            <div><dt>Best</dt><dd>{stats.best}</dd></div>
            <div><dt>Average</dt><dd>{stats.average}</dd></div>
          </dl>
          <p>{stats.best < 100 ? "You haven't left Neon Cactus yet." : `The farthest you've made it is ${lastStop(stats.best).name}.`}</p>
        </>
      )}
      <p className="fine">Stats are saved in this browser only.</p>
    </Dialog>
  );
}
