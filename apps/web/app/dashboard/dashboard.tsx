"use client";
import Link from "next/link";
import { useState, useEffect, useMemo } from "react";
import { side } from "@chessmind/chess-core";
import { ArrowLeft, ChevronRight, RefreshCw } from "lucide-react";
import {
  exercises,
  parseArchive,
  weaknesses,
  type Archive,
  type SavedGame,
} from "./history";
import { Study } from "./study";
import { Trends } from "./trends";

function Summary({ data }: { data: Archive }) {
  const [selected, select] = useState<{ game: SavedGame; practice?: number }>();
  const drills = useMemo(() => exercises(data.games), [data]);
  const patterns = weaknesses(data.profile);
  useEffect(() => {
    if (selected) window.scrollTo(0, 0);
  }, [selected]);
  if (selected)
    return (
      <>
        <button className="back" onClick={() => select(undefined)}>
          <ArrowLeft size={16} /> Dashboard
        </button>
        <h1>
          {selected.practice === undefined
            ? "Game review"
            : "Replay a missed opportunity"}
        </h1>
        <Study {...selected} />
      </>
    );
  if (!data.games.length)
    return (
      <section className="empty-profile">
        <h2>Save your first game</h2>
        <p>
          Finish a game, wait for analysis, then choose Profile and Save game.
          Your moves will appear here after you refresh.
        </p>
        <Link className="primary" href="/">
          Play chess
        </Link>
      </section>
    );
  return (
    <>
      <Trends profile={data.profile} />
      <div className="ledger">
        <section>
          <h2>
            Game history <span>{data.games.length}</span>
          </h2>
          {[...data.games].reverse().map(({ game, saved_at }) => (
            <button
              key={game.game_id}
              className="entry"
              onClick={() => select({ game })}
            >
              <span>
                <strong>
                  {side(game.player)} ·{" "}
                  {game.mode === "local"
                    ? "Local"
                    : (game.personality ?? game.mode)}
                </strong>
                <small>
                  {new Date(saved_at).toLocaleString()} · {game.moves.length}{" "}
                  plies
                </small>
              </span>
              <span>{game.result}</span>
              <ChevronRight size={17} />
            </button>
          ))}
        </section>
        <section>
          <h2>Recurring weaknesses</h2>
          {patterns.length ? (
            patterns.map((item) => (
              <div key={item.name} className="pattern">
                <strong>{item.name}</strong> · {item.detail}
                <p>{item.tip}</p>
              </div>
            ))
          ) : (
            <p>
              No recurring pattern yet. Errors must recur in at least three
              games with enough eligible moves.
            </p>
          )}
          <h2>
            Practice <span>{drills.length}</span>
          </h2>
          {drills.length ? (
            <>
              <p>Retry your mistakes from the position before each move.</p>
              {drills.map(({ game, index, move, saved_at }) => (
                <button
                  key={game.game_id + index}
                  className="entry"
                  onClick={() => select({ game, practice: index })}
                >
                  <span>
                    <strong>
                      {side(game.player)} · {move.phase}
                    </strong>
                    <small>
                      {new Date(saved_at).toLocaleDateString()} ·{" "}
                      {move.analysis.grade} · Ply {index + 1}
                    </small>
                  </span>
                  Retry <ChevronRight size={17} />
                </button>
              ))}
            </>
          ) : (
            <p>
              Practice opens when a saved player error has a reliable
              alternative.
            </p>
          )}
        </section>
      </div>
    </>
  );
}

function Load() {
  const [data, setData] = useState<Archive>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    async function load() {
      try {
        const result = await fetch("/api/profile", {
          headers: { "x-chessmind": "profile" },
          cache: "no-store",
          signal: AbortSignal.any([abort.signal, AbortSignal.timeout(8000)]),
        });
        if (!result.ok) throw Error();
        const archive = parseArchive(await result.json());
        if (!abort.signal.aborted) setData(archive);
      } catch {
        if (!abort.signal.aborted) fail(true);
      }
    }
    void load();
    return () => abort.abort();
  }, []);
  if (failed)
    return (
      <p role="alert">
        Profile unavailable. Check the local API and database migration, then
        refresh.
      </p>
    );
  return data ? (
    <Summary data={data} />
  ) : (
    <p role="status">Loading your saved games…</p>
  );
}
export function Dashboard() {
  const [version, refresh] = useState(0);
  return (
    <main className="dashboard wrap">
      <div className="mast">
        <h1>Player dashboard</h1>
        <button onClick={() => refresh((v) => v + 1)}>
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>
      <Load key={version} />
    </main>
  );
}
