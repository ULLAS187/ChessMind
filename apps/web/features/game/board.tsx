import { useRef, useState, type PointerEvent } from "react";
import { defaultPieces } from "react-chessboard";
import {
  side,
  SQUARES,
  type Color,
  type PieceSymbol,
  type Square,
  type Position,
  type Play,
} from "@chessmind/chess-core";

export const names = {
  r: "rook",
  p: "pawn",
  b: "bishop",
  n: "knight",
  k: "king",
  q: "queen",
};
export function Piece({ color, type }: { color: Color; type: PieceSymbol }) {
  const render = defaultPieces[color + type.toUpperCase()];
  return (
    <span aria-hidden className="piece">
      {render?.()}
    </span>
  );
}

type Drag = { from: Square; x: number; y: number; pointer: number };
export function Board({
  position,
  flipped,
  locked,
  onPlay,
}: {
  position: Position;
  flipped: boolean;
  locked: boolean;
  onPlay: (move: Play, promote: boolean) => void;
}) {
  const [selected, select] = useState<Square | null>(null);
  const [focus, setFocus] = useState<Square>("e2");
  const dragged = useRef(false);
  const start = useRef<Drag | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const squares = flipped ? [...SQUARES].reverse() : SQUARES;
  const pieces = new Map(position.pieces.map((p) => [p.square, p]));
  const last = position.history.at(-1);
  const targets = position.legal.filter((m) => m.from === selected);
  const movable = (square: Square) =>
    position.legal.some((m) => m.from === square);

  function attempt(from: Square, to: Square) {
    const move = position.legal.find((m) => m.from === from && m.to === to);
    if (!move) return false;
    select(null);
    onPlay({ from, to }, !!move.promotion);
    return true;
  }
  function activate(square: Square) {
    if (selected && attempt(selected, square)) return;
    select(selected !== square && movable(square) ? square : null);
  }
  function movePointer(e: PointerEvent) {
    const down = start.current;
    if (!down || down.pointer !== e.pointerId) return;
    if (!drag && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) return;
    dragged.current = true;
    select(down.from);
    setDrag({ ...down, x: e.clientX, y: e.clientY });
  }
  function cancel() {
    start.current = null;
    setDrag(null);
  }
  function drop(e: PointerEvent) {
    if (start.current?.pointer !== e.pointerId) return;
    if (drag) {
      const target = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>("[data-square]")?.dataset.square;
      if (!target || !attempt(drag.from, target as Square)) select(null);
    }
    cancel();
  }
  const moving = drag && pieces.get(drag.from);
  return (
    <div
      className="board"
      role="group"
      aria-label="Chessboard"
      onPointerMove={movePointer}
      onPointerUp={drop}
      onPointerCancel={cancel}
    >
      {squares.map((square, i) => {
        const piece = pieces.get(square);
        const legal = targets.some((m) => m.to === square);
        const checked =
          position.check &&
          piece?.type === "k" &&
          piece.color === position.turn;
        const label = piece
          ? side(piece.color) + " " + names[piece.type]
          : "empty";
        return (
          <button
            key={square}
            data-square={square}
            aria-label={
              square +
              " " +
              label +
              (legal ? ", legal destination" : "") +
              (checked ? ", check" : "")
            }
            aria-pressed={!position.outcome && square === selected}
            className={[
              "cell",
              (Math.floor(i / 8) + i) % 2 ? "dark" : "light",
              last && (last.from === square || last.to === square)
                ? "previous"
                : "",
              checked ? "check" : "",
              legal ? (piece ? "capture" : "target") : "",
              drag?.from === square ? "lifted" : "",
            ].join(" ")}
            tabIndex={square === focus ? 0 : -1}
            onFocus={() => setFocus(square)}
            disabled={locked || !!position.outcome}
            onPointerDown={(e) => {
              dragged.current = false;
              if (e.button !== 0 || !e.isPrimary || !movable(square)) return;
              start.current = {
                from: square,
                x: e.clientX,
                y: e.clientY,
                pointer: e.pointerId,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onClick={(e) => {
              if (e.detail === 0 || !dragged.current) activate(square);
            }}
            onKeyDown={(e) => {
              const offset: Record<string, number> = {
                ArrowUp: -8,
                ArrowDown: 8,
                ArrowLeft: -1,
                ArrowRight: 1,
              };
              if (e.key === "Escape") select(null);
              const step = offset[e.key];
              if (step) {
                e.preventDefault();
                if ((step === -1 && i % 8 === 0) || (step === 1 && i % 8 === 7))
                  return;
                e.currentTarget.parentElement
                  ?.querySelectorAll("button")
                  [i + step]?.focus();
              }
            }}
          >
            {i % 8 === 0 && (
              <span className="rank" aria-hidden data-coordinate={square[1]} />
            )}
            {i >= 56 && (
              <span className="file" aria-hidden data-coordinate={square[0]} />
            )}
            {piece && <Piece {...piece} />}
          </button>
        );
      })}
      {moving && drag && (
        <div className="floating" style={{ left: drag.x, top: drag.y }}>
          <Piece {...moving} />
        </div>
      )}
    </div>
  );
}
