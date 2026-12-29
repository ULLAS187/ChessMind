import { Profile } from "./profile";
import { useEffect, useRef, useState } from "react";
import { X, Download } from "lucide-react";
import { Game, side, type Play } from "@chessmind/chess-core";
import { names, Piece } from "./board";
import type { Match } from "./store";
import { Setup } from "./setup";

export type Panel =
  | "profile"
  | "computer"
  | "new"
  | "resign"
  | "draw"
  | "import"
  | "export"
  | Play;

function ImportGame({ load }: { load: (game: Game) => void }) {
  const [format, setFormat] = useState<"PGN" | "FEN">("PGN");
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const value = String(new FormData(e.currentTarget).get("text") ?? "");
        try {
          load(format === "PGN" ? Game.fromPgn(value) : new Game(value));
        } catch {
          setError(
            "Invalid " +
              format +
              ". Check the " +
              (format === "PGN"
                ? "moves and result."
                : "position and all six fields."),
          );
        }
      }}
    >
      <div className="flex gap-2">
        {(["PGN", "FEN"] as const).map((f) => (
          <button
            type="button"
            key={f}
            aria-pressed={f === format}
            onClick={() => {
              setFormat(f);
              setError("");
            }}
          >
            {f}
          </button>
        ))}
      </div>
      <label>
        Paste {format}
        <textarea
          key={format}
          name="text"
          required
          maxLength={100000}
          spellCheck={false}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <p>Loading replaces the current game.</p>
      <button className="primary">Load {format}</button>
    </form>
  );
}

export function GameDialog({
  panel,
  close,
  match,
}: {
  panel: Panel;
  close: () => void;
  match: Match;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  const { position, finish, replace, play } = match;
  const title =
    typeof panel === "object"
      ? "Promote pawn"
      : {
          profile: "Local profile",
          new: "New game",
          computer: "Play computer",
          resign: "Resign game",
          draw: "Draw game",
          import: "Import game",
          export: "Export PGN",
        }[panel];
  const pgn = panel === "export" ? match.exportPgn() : "";
  return (
    <dialog ref={ref} onCancel={close} aria-labelledby="dialog-title">
      <div className="flex justify-between items-center mb-4">
        <h2 id="dialog-title">{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X size={18} />
        </button>
      </div>
      {panel === "profile" && <Profile match={match} />}
      {panel === "import" && (
        <ImportGame
          load={(game) => {
            replace(game);
            close();
          }}
        />
      )}
      {panel === "export" && (
        <>
          <textarea
            aria-label="PGN"
            readOnly
            value={pgn}
            onFocus={(e) => e.target.select()}
          />
          <a
            className="primary"
            href={
              "data:application/x-chess-pgn;charset=utf-8," +
              encodeURIComponent(pgn)
            }
            download="chessmind.pgn"
          >
            <Download size={17} />
            Download PGN
          </a>
        </>
      )}
      {typeof panel === "object" && (
        <div className="promotions">
          {(["q", "r", "b", "n"] as const).map((promotion) => (
            <button
              key={promotion}
              aria-label={names[promotion]}
              onClick={() => {
                play({ ...panel, promotion });
                close();
              }}
            >
              <Piece color={position.turn} type={promotion} />
            </button>
          ))}
        </div>
      )}
      {(panel === "new" || panel === "computer") && (
        <Setup
          initial={match.opponent}
          computer={panel === "computer" || !!match.opponent}
          start={(opponent) => {
            replace(new Game(), opponent);
            close();
          }}
        />
      )}
      {panel === "resign" && (
        <>
          <p>
            {side(position.turn)} resigns.{" "}
            {position.turn === "w" ? "Black" : "White"} wins.
          </p>
          <button
            className="primary"
            onClick={() => {
              finish("resign");
              close();
            }}
          >
            Confirm resignation
          </button>
        </>
      )}
      {panel === "draw" && (
        <>
          {position.claim && (
            <button
              className="primary mb-4"
              onClick={() => {
                finish("claim");
                close();
              }}
            >
              Claim draw · {position.claim}
            </button>
          )}
          {!match.opponent && (
            <>
              <p>Both players must agree to end the game in a draw.</p>
              <button
                className="primary"
                onClick={() => {
                  finish("agree");
                  close();
                }}
              >
                Both agree to draw
              </button>
            </>
          )}
        </>
      )}
    </dialog>
  );
}
