"use client";
import { useState, useRef, useEffect } from "react";
import { useStore } from "zustand";
import {
  Cpu,
  ArrowDownUp,
  Flag,
  Handshake,
  ListOrdered,
  Plus,
  Upload,
  Download,
  UsersRound,
} from "lucide-react";
import {
  DEFAULT_POSITION,
  side,
  type Position,
  type Color,
} from "@chessmind/chess-core";
import { Board, Piece } from "./board";
import { connectInference } from "./inference";
import { connectComputer } from "./computer";
import { createMatch } from "./store";
import { connectAnalysis, type AnalysisState } from "./analysis";
import { EvalBar, Grade, Review } from "./review";
import { Coach } from "./coach";
import { Difficulty } from "./difficulty";
import { GameDialog, type Panel } from "./dialog";

function Player({
  color,
  position,
  human,
}: {
  color: Color;
  position: Position;
  human?: Color;
}) {
  const active = color === position.turn && !position.outcome;
  return (
    <div className="player">
      <span className={"avatar " + color}>
        <Piece color={color} type="k" />
      </span>
      {human
        ? (human === color ? "You" : "Stockfish") + " · " + side(color)
        : side(color)}
      {active && (
        <span className="turn">{position.check ? "In check" : "To move"}</span>
      )}
    </div>
  );
}

function History({
  challenge,
  toggle,
  gameId,
  position,
  waiting,
  analysis,
  human,
  inspect,
  retry,
}: {
  position: Position;
  challenge: boolean;
  toggle: (on: boolean) => void;
  gameId: number;
  waiting: boolean;
  analysis: AnalysisState;
  human?: Color;
  inspect: (ply: number) => void;
  retry: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const moves = position.history;
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [moves]);
  const rows = new Map<number, { w?: number; b?: number }>();
  let recent = 0;
  moves.forEach((move, i) => {
    rows.set(move.number, { ...rows.get(move.number), [move.color]: i + 1 });
    if (!human || move.color === human) recent = i + 1;
  });
  const latest = analysis.reports.get(recent);
  function notation(ply: number) {
    const move = moves[ply - 1]!;
    const report = analysis.reports.get(ply);
    return report ? (
      <button
        className="notation"
        title={report.grade}
        aria-label={move.san + " · " + report.grade}
        onClick={() => inspect(ply)}
      >
        {move.san}
        <Grade grade={report.grade} />
      </button>
    ) : (
      move.san
    );
  }
  return (
    <>
      <Coach
        key={gameId}
        report={latest}
        challenge={challenge}
        toggle={toggle}
        current={analysis.current}
        canHint={!waiting && !position.outcome}
        turnKey={gameId + ":" + moves.length}
      />
      <section className="history">
        <h2>
          <ListOrdered size={19} />
          Move history<span>{moves.length}</span>
        </h2>
        {analysis.failed ? (
          <button className="summary" onClick={retry}>
            Analysis unavailable · Retry analysis
          </button>
        ) : latest ? (
          <button className="summary" onClick={() => inspect(recent)}>
            <Grade grade={latest.grade} />
            <strong>
              {latest.move.san} · {latest.grade}
            </strong>
            <span>
              {!challenge && latest.alternative
                ? "Instead " + latest.alternative.san
                : "Details"}
            </span>
          </button>
        ) : recent > 0 ? (
          <div className="summary">Analyzing move…</div>
        ) : null}
        {!moves.length ? (
          <div className="empty">
            <svg
              viewBox="0 0 120 84"
              width="108"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <path
                d="M15 61H38V19H76"
                strokeDasharray="4 5"
                strokeLinecap="round"
              />
              <circle cx="14" cy="61" r="4" fill="currentColor" />
              <path d="M69 12l8 7-8 7" />
              <path
                d="M49 72h55m-50-6q0-7 7-9l6-15-9 4-6-6 12-16 1-8 8 5q25 2 25 45H54Z"
                fill="var(--panel)"
                strokeLinejoin="round"
                transform="translate(1 5)"
              />
              <circle cx="70" cy="35" r="2" fill="currentColor" />
            </svg>
            <strong>No moves yet</strong>
            <p>
              {waiting
                ? "Waiting for the first move."
                : "Make a move to start the game."}
            </p>
          </div>
        ) : (
          <div className="moves" ref={ref}>
            <table aria-label="Moves">
              <thead>
                <tr>
                  <th>#</th>
                  <th>White</th>
                  <th>Black</th>
                </tr>
              </thead>
              <tbody>
                {[...rows].map(([number, row]) => (
                  <tr key={number}>
                    <td>{number}.</td>
                    <td>{row.w ? notation(row.w) : "…"}</td>
                    <td>{row.b ? notation(row.b) : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

export function Table() {
  const [store] = useState(createMatch);
  const [challenge, toggle] = useState(false);
  const match = useStore(store);
  const { position, gameId, opponent, status } = match;
  const computerTurn = !!opponent && opponent.human !== position.turn;
  useEffect(() => connectInference(store), [store, gameId]);
  useEffect(() => connectComputer(store), [store, gameId]);
  const { analysis, analysisId } = match;
  useEffect(() => connectAnalysis(store), [store, gameId, analysisId]);
  const [inspection, inspect] = useState<{
    gameId: number;
    ply: number;
  } | null>(null);
  const report =
    inspection?.gameId === gameId ? analysis.reports.get(inspection.ply) : null;
  const unsaved =
    position.history.length > 0 ||
    !!position.outcome ||
    position.startingFen !== DEFAULT_POSITION;
  useEffect(() => {
    if (!unsaved) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  const [orientation, flip] = useState({ gameId: -1, flipped: false });
  const flipped =
    orientation.gameId === gameId
      ? orientation.flipped
      : opponent?.human === "b";
  const [panel, show] = useState<Panel | null>(null);
  const result = position.outcome;
  const winner =
    result?.score === "1-0"
      ? "White wins"
      : result?.score === "0-1"
        ? "Black wins"
        : "Draw";
  const last = position.history.at(-1);
  return (
    <main className="play">
      <section
        className="arena"
        aria-label={opponent ? "Computer chess" : "Local chess"}
      >
        <div className="flex justify-between items-center">
          <Player
            human={opponent?.human}
            color={flipped ? "w" : "b"}
            position={position}
          />
          <button
            className="flip"
            onClick={() => flip({ gameId, flipped: !flipped })}
          >
            <ArrowDownUp size={16} />
            Flip board
          </button>
        </div>
        <div className="board-area">
          <EvalBar
            score={challenge ? undefined : analysis.current?.score}
            flipped={flipped}
          />
          <Board
            locked={computerTurn}
            key={match.gameId}
            position={position}
            flipped={flipped}
            onPlay={(move, promote) =>
              promote ? show(move) : match.play(move)
            }
          />
        </div>
        <Player
          human={opponent?.human}
          color={flipped ? "b" : "w"}
          position={position}
        />
      </section>
      <aside>
        <div className="game-title">
          <span>{opponent ? <Cpu size={23} /> : <UsersRound size={23} />}</span>
          <div>
            <h1>{opponent ? "Stockfish 19" : "Local game"}</h1>
            {match.session ? (
              <Difficulty
                session={match.session}
                position={position}
                failed={analysis.failed}
              />
            ) : (
              <p>
                {opponent
                  ? opponent.level +
                    " · " +
                    opponent.moveTimeMs / 1000 +
                    " s per move"
                  : "Two players"}
              </p>
            )}
          </div>
        </div>
        {!opponent ? (
          <button className="computer" onClick={() => show("computer")}>
            <Cpu size={17} />
            Play computer
          </button>
        ) : (
          !result && (
            <div role="status" className="engine-status">
              {status === "error" ? (
                <>
                  <strong>Stockfish unavailable</strong>
                  <div className="flex gap-2 mt-2">
                    <button onClick={() => match.reconnect(opponent)}>
                      Retry
                    </button>
                    <button onClick={() => match.reconnect(null)}>
                      Play locally
                    </button>
                  </div>
                </>
              ) : status === "loading" ? (
                "Loading Stockfish…"
              ) : status === "thinking" ? (
                "Stockfish is thinking…"
              ) : (
                "Your turn"
              )}
            </div>
          )
        )}
        <div
          aria-live="polite"
          className={
            result || position.check || position.claim ? "notice" : "sr-only"
          }
        >
          {result
            ? winner + " · " + result.reason + " · " + result.score
            : position.claim
              ? position.claim + " · Draw claim available"
              : (last ? last.san + ". " : "") +
                side(position.turn) +
                (position.check ? " in check" : " to move")}
        </div>
        <History
          challenge={challenge}
          toggle={toggle}
          gameId={gameId}
          position={position}
          waiting={computerTurn}
          analysis={analysis}
          human={opponent?.human}
          inspect={(ply) => inspect({ ply, gameId })}
          retry={match.retryAnalysis}
        />
        <div className="actions">
          <button
            disabled={
              !!result || computerTurn || (!!opponent && !position.claim)
            }
            onClick={() => show("draw")}
          >
            <Handshake size={18} />
            Draw
          </button>
          <button
            disabled={!!result || computerTurn}
            onClick={() => show("resign")}
          >
            <Flag size={17} />
            Resign
          </button>
          <button className="primary" onClick={() => show("new")}>
            <Plus size={19} />
            New game
          </button>
        </div>
        <div className="transfer">
          <button onClick={() => show("import")}>
            <Upload size={16} />
            Import
          </button>
          <button onClick={() => show("export")}>
            <Download size={16} />
            Export PGN
          </button>
          <button onClick={() => show("profile")}>Profile</button>
        </div>
      </aside>
      {report && (
        <Review
          challenge={challenge}
          report={report}
          flipped={flipped}
          close={() => inspect(null)}
        />
      )}
      {panel && (
        <GameDialog panel={panel} close={() => show(null)} match={match} />
      )}
    </main>
  );
}
