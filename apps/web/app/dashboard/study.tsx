import { useMemo, useState } from "react";
import {
  Game,
  side,
  toUci,
  type Play,
  type Position,
} from "@chessmind/chess-core";
import { Board, names } from "../../features/game/board";
import { replay, trainable, type SavedGame } from "./history";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

type Line = ReturnType<typeof replay>;
type Step = Line[number];

function Exercise({
  step,
  position,
  back,
}: {
  step: Step;
  position: Position;
  back: () => void;
}) {
  const [attempt, setAttempt] = useState<Play>();
  const [promotion, promote] = useState<Play>();
  const [shown, reveal] = useState(false);
  const best = step.alternative!;
  const correct = !shown && attempt && toUci(attempt) === best.uci;
  const board = new Game(step.before);
  if (attempt) board.play(attempt);
  const result = board.snapshot();
  function play(move: Play, choose: boolean) {
    if (choose) promote(move);
    else {
      setAttempt(move);
      promote(undefined);
    }
  }
  return (
    <div className="study">
      <Board
        position={attempt ? result : position}
        flipped={step.color === "b"}
        locked={!!attempt || !!promotion}
        onPlay={play}
      />
      <section className="notes">
        <h2>{side(step.color)} to move</h2>
        <p>
          Find the move Stockfish preferred in the saved analysis. Other moves
          may also work.
        </p>
        {promotion && (
          <div className="flex flex-wrap gap-2">
            {(["q", "r", "b", "n"] as const).map((piece) => (
              <button
                key={piece}
                onClick={() => play({ ...promotion, promotion: piece }, false)}
              >
                {names[piece]}
              </button>
            ))}
            <button onClick={() => promote(undefined)}>Cancel</button>
          </div>
        )}
        <p role="status">
          {attempt &&
            !shown &&
            (correct
              ? "Matched the saved line with " + best.san + "."
              : result.history[0]!.san +
                " is legal. The saved engine line starts differently.")}
        </p>
        {(shown || correct) && (
          <p>
            Previously played {step.san} · {step.saved.analysis.grade}.
            Stockfish preferred <strong>{best.san}</strong>.
          </p>
        )}
        {attempt ? (
          <button
            onClick={() => {
              setAttempt(undefined);
              reveal(false);
            }}
          >
            Try again
          </button>
        ) : (
          !promotion && (
            <button
              onClick={() => {
                reveal(true);
                setAttempt(
                  position.legal.find((move) => toUci(move) === best.uci),
                );
              }}
            >
              Show solution
            </button>
          )
        )}
        <button onClick={back}>Review original move</button>
      </section>
    </div>
  );
}

function Annotation({ step }: { step: Step }) {
  const { analysis: a, adjustment, reply, phase } = step.saved;
  return (
    <div aria-live="polite">
      <h2>
        {step.san} · {a.grade}
      </h2>
      <p>
        {side(step.color)} · {phase} · {a.confidence} confidence
      </p>
      <p>
        {a.cp === null ? "Mate evaluation" : a.cp + " cp loss"} ·{" "}
        {a.change.toFixed(1)} pp win chance change
      </p>
      {a.motifs.length > 0 && <p>{a.motifs.join(" · ")}</p>}
      {step.alternative && (
        <p>
          Stockfish preferred <strong>{step.alternative.san}</strong>.
        </p>
      )}
      {adjustment && (
        <p>
          Target {adjustment.previous.toFixed(2)} to{" "}
          {adjustment.target.toFixed(2)}. {adjustment.reason}
        </p>
      )}
      {reply && (
        <p>
          Depth {reply.searchedDepth} · Target {reply.target.toFixed(2)}.{" "}
          {reply.reason}
        </p>
      )}
    </div>
  );
}
function positionAt(game: SavedGame, line: Line, ply: number) {
  const previous = line[ply - 1];
  const position = new Game(previous?.after ?? game.starting_fen).snapshot();
  if (previous) position.history = [previous];
  return position;
}
export function Study({
  game,
  practice,
}: {
  game: SavedGame;
  practice?: number;
}) {
  const [ply, go] = useState(practice === undefined ? 0 : practice + 1);
  const [training, train] = useState(practice !== undefined);
  const line = useMemo(() => {
    try {
      return replay(game);
    } catch {
      return null;
    }
  }, [game]);
  if (!line)
    return (
      <p role="alert">
        Saved moves or alternatives failed legal replay. Choose another game.
      </p>
    );
  const step = line[ply - 1];
  const canTrain = step && trainable(game, ply - 1);
  if (training && canTrain)
    return (
      <Exercise
        step={step}
        position={positionAt(game, line, ply - 1)}
        back={() => train(false)}
      />
    );
  const nav = [
    ["First", 0, ChevronsLeft],
    ["Previous", ply - 1, ChevronLeft],
    ["Next", ply + 1, ChevronRight],
    ["Last", line.length, ChevronsRight],
  ] as const;
  return (
    <div className="study">
      <div>
        <Board
          locked
          position={positionAt(game, line, ply)}
          flipped={game.player === "b"}
          onPlay={() => {}}
        />
        <div className="steps">
          {nav.map(([label, index, Icon], i) => (
            <div key={label} className="contents">
              {i === 2 && (
                <span>
                  {ply} / {line.length}
                </span>
              )}
              <button
                aria-label={label + " position"}
                disabled={index < 0 || index > line.length || index === ply}
                onClick={() => go(index)}
              >
                <Icon size={19} />
              </button>
            </div>
          ))}
        </div>
      </div>
      <section className="notes">
        <p>
          {game.personality ?? game.mode} · {game.reason} · {game.result}
        </p>
        {step ? <Annotation step={step} /> : <h2>Starting position</h2>}
        {canTrain && (
          <button className="primary" onClick={() => train(true)}>
            Practice this move
          </button>
        )}
        <h3>Moves</h3>
        <div className="notation-list">
          {line.map((move, i) => (
            <button
              key={i}
              aria-pressed={i + 1 === ply}
              onClick={() => go(i + 1)}
            >
              {move.number}
              {move.color === "w" ? ". " : "… "}
              {move.san}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
