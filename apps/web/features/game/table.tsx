"use client";
import { useState, useRef, useEffect } from "react";
import { useStore } from "zustand";
import {
  ArrowDownUp,
  Flag,
  Handshake,
  ListOrdered,
  Plus,
  Upload,
  Download,
  UsersRound,
} from "lucide-react";
import { side, type Position, type Color } from "@chessmind/chess-core";
import { Board, Piece } from "./board";
import { createMatch } from "./store";
import { GameDialog, type Panel } from "./dialog";

function Player({ color, position }: { color: Color; position: Position }) {
  const active = color === position.turn && !position.outcome;
  return (
    <div className="player">
      <span className={"avatar " + color}>
        <Piece color={color} type="k" />
      </span>
      {side(color)}
      {active && (
        <span className="turn">{position.check ? "In check" : "To move"}</span>
      )}
    </div>
  );
}

function History({ position }: { position: Position }) {
  const ref = useRef<HTMLDivElement>(null);
  const moves = position.history;
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [moves]);
  const rows = new Map<number, { w?: string; b?: string }>();
  for (const move of moves)
    rows.set(move.number, { ...rows.get(move.number), [move.color]: move.san });
  return (
    <section className="history">
      <h2>
        <ListOrdered size={19} />
        Move history<span>{moves.length}</span>
      </h2>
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
          <p>Make a move to start the game.</p>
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
                  <td>{row.w ?? "…"}</td>
                  <td>{row.b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function Table() {
  const [store] = useState(createMatch);
  const match = useStore(store);
  const { position } = match;
  const [flipped, flip] = useState(false);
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
      <section className="arena" aria-label="Local chess">
        <div className="flex justify-between items-center">
          <Player color={flipped ? "w" : "b"} position={position} />
          <button className="flip" onClick={() => flip(!flipped)}>
            <ArrowDownUp size={16} />
            Flip board
          </button>
        </div>
        <Board
          key={match.gameId}
          position={position}
          flipped={flipped}
          onPlay={(move, promote) => (promote ? show(move) : match.play(move))}
        />
        <Player color={flipped ? "b" : "w"} position={position} />
      </section>
      <aside>
        <div className="game-title">
          <span>
            <UsersRound size={23} />
          </span>
          <div>
            <h1>Local game</h1>
            <p>Two players</p>
          </div>
        </div>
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
        <History position={position} />
        <div className="actions">
          <button disabled={!!result} onClick={() => show("draw")}>
            <Handshake size={18} />
            Draw
          </button>
          <button disabled={!!result} onClick={() => show("resign")}>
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
        </div>
      </aside>
      {panel && (
        <GameDialog panel={panel} close={() => show(null)} match={match} />
      )}
    </main>
  );
}
