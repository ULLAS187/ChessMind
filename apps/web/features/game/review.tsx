import { useEffect, useRef, useState, type CSSProperties } from "react";
import { X } from "lucide-react";
import { SQUARES, side, Game, type Square } from "@chessmind/chess-core";
import {
  chance,
  thresholds,
  type Score,
  type Analysis,
} from "@chessmind/evaluation";
import { Piece } from "./board";

function format(score: Score) {
  if (score.unit === "mate")
    return (
      (score.winner === "w" ? "+" : "−") +
      (score.distance ? "M" + score.distance : "Mate")
    );
  return (score.value > 0 ? "+" : "") + (score.value / 100).toFixed(2);
}

export function EvalBar({
  score,
  flipped,
}: {
  score?: Score;
  flipped: boolean;
}) {
  const white = score ? chance(score, "w") * 100 : 50;
  const text = score ? format(score) : "—";
  const label = score
    ? "White evaluation " + text
    : "No position evaluation yet";
  return (
    <div
      className="eval"
      title={label}
      aria-label={label}
      role="img"
      data-flipped={flipped}
    >
      <div className="track">
        <div style={{ "--white": white + "%" } as CSSProperties} />
      </div>
      <span>{text}</span>
    </div>
  );
}

const marks = {
  Best: "★",
  Forced: "□",
  Good: "✓",
  Winning: "✓",
  Inaccuracy: "?!",
  Mistake: "?",
  Blunder: "??",
  "Missed mate": "??",
  "Facing mate": "M",
  "Escaped mate": "✓",
};
export function Grade({ grade }: { grade: Analysis["grade"] }) {
  return (
    <span aria-hidden className="grade" data-grade={grade}>
      {marks[grade]}
    </span>
  );
}

function Diagram({ report, flipped }: { report: Analysis; flipped: boolean }) {
  const [arrow, setArrow] = useState(true);
  const { alternative, move } = report;
  const squares = flipped ? [...SQUARES].reverse() : SQUARES;
  const pieces = new Map(
    new Game(move.before).snapshot().pieces.map((p) => [p.square, p]),
  );
  function center(square: Square) {
    const index = squares.indexOf(square);
    return { x: (index % 8) + 0.5, y: Math.floor(index / 8) + 0.5 };
  }
  if (!alternative) return null;
  const start = center(alternative.from),
    end = center(alternative.to);
  return (
    <>
      <div
        className="diagram"
        role="img"
        aria-label={
          "Position before " +
          move.san +
          (arrow ? ", " + alternative.from + " to " + alternative.to : "")
        }
      >
        {squares.map((square, i) => {
          const piece = pieces.get(square);
          return (
            <span
              key={square}
              className={(Math.floor(i / 8) + i) % 2 ? "dark" : "light"}
            >
              {piece && <Piece {...piece} />}
            </span>
          );
        })}
        {arrow && (
          <svg viewBox="0 0 8 8" aria-hidden data-testid="alternative-arrow">
            <defs>
              <marker
                id="tip"
                markerWidth="3.5"
                markerHeight="3.5"
                refX="3"
                refY="1.75"
                orient="auto"
              >
                <path d="M0 0L3.5 1.75L0 3.5Z" fill="#0960ba" />
              </marker>
            </defs>
            <line
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              stroke="#0960ba"
              strokeWidth=".18"
              strokeLinecap="round"
              markerEnd="url(#tip)"
            />
          </svg>
        )}
      </div>
      <label className="arrow-toggle">
        <input
          type="checkbox"
          checked={arrow}
          onChange={(e) => setArrow(e.target.checked)}
        />
        Show alternative arrow
      </label>
    </>
  );
}

export function Review({
  challenge,
  report,
  flipped,
  close,
}: {
  report: Analysis;
  flipped: boolean;
  challenge: boolean;
  close: () => void;
}) {
  const [revealed, reveal] = useState(!challenge);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const {
    move,
    grade,
    cp,
    change,
    before,
    after,
    alternative,
    motifs,
    confidence,
  } = report;
  const color = side(move.color);
  return (
    <dialog
      className="review"
      ref={ref}
      onCancel={close}
      aria-labelledby="analysis-title"
    >
      <div className="flex justify-between items-center">
        <h2 id="analysis-title">
          {move.number}
          {move.color === "w" ? ". " : "… "}
          {move.san} · {grade}
        </h2>
        <button onClick={close} aria-label="Close">
          <X size={18} />
        </button>
      </div>
      {motifs.length > 0 && <p>{motifs.join(" · ")}</p>}
      <dl>
        <dt>White evaluation</dt>
        <dd>
          {format(before.score)} to {format(after.score)}
        </dd>
        <dt>Centipawn loss</dt>
        <dd>{cp ?? "Mate score"}</dd>
        <dt>{color} win chance</dt>
        <dd>
          {change > 0 ? "+" : ""}
          {change.toFixed(1)} pp
        </dd>
        <dt>Confidence</dt>
        <dd>{confidence}</dd>
      </dl>
      <p>
        Depth {before.depth} / {after.depth ?? "terminal"} · Estimated change in
        percentage points
      </p>
      {alternative && !revealed && (
        <button onClick={() => reveal(true)}>Reveal alternative</button>
      )}
      {alternative && revealed && (
        <>
          <h3>
            Instead of {move.san}, {alternative.san}
          </h3>
          <Diagram report={report} flipped={flipped} />
        </>
      )}
      <details>
        <summary>How grades work</summary>
        <p>
          A forced move has one legal choice. Best matches Stockfish’s first
          choice or delivers mate. Separate searches can disagree, so even a
          best move may show a score change.
        </p>
        <p>
          For other moves, centipawn loss up to {thresholds.good} is good, up to{" "}
          {thresholds.inaccuracy} is an inaccuracy and up to{" "}
          {thresholds.mistake} is a mistake. Larger losses are blunders.
        </p>
        <p>
          Mate scores use separate grades. A new forced mate against the mover
          is a blunder. M indicates moves to mate. Positive scores favor White.
        </p>
        <p>
          Win chances are rough estimates. Confidence reflects search depth and
          agreement between searches.
        </p>
      </details>
    </dialog>
  );
}
