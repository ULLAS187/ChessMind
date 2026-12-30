import { useState } from "react";
import type { Color, PieceSymbol } from "@chessmind/chess-core";
import { gamePhase, values } from "./adaptive";
import type { Match } from "./store";

function snapshot(match: Match, player: Color) {
  const { position, session, opponent, analysis } = match;
  const prediction = session?.inference;
  const changes = new Map(session?.changes.map((e) => [e.ply, e]));
  const replies = new Map(session?.replies.map((e) => [e.ply, e]));
  return {
    game_id: match.recordId(),
    player,
    mode: session ? "adaptive" : opponent ? "fixed" : "local",
    result: position.outcome!.score,
    reason: position.outcome!.reason,
    starting_fen: position.startingFen,
    imported: match.imported,
    personality: session?.personality,
    prior: session?.prior,
    prediction:
      prediction?.status === "ready"
        ? {
            rating: prediction.rating,
            confidence: prediction.confidence,
            radius: prediction.radius,
            model_version: prediction.model_version,
          }
        : undefined,
    moves: position.history.map(
      ({ color, san, uci, piece, before, number }, i) => {
        const report = analysis.reports.get(i + 1)!;
        const adjustment = changes.get(i + 1);
        const reply = replies.get(i + 1);
        const material =
          before
            .split(" ")[0]!
            .toLowerCase()
            .match(/[nbrq]/g)
            ?.reduce((sum, p) => sum + values[p as PieceSymbol], 0) ?? 0;
        return {
          color,
          san,
          uci,
          piece,
          phase: gamePhase(material, number),
          analysis: {
            grade: report.grade,
            confidence: report.confidence,
            cp: report.cp,
            change: report.change,
            alternative: report.alternative?.uci ?? null,
            motifs: report.motifs,
            reply_motifs: report.after.best?.motifs ?? [],
          },
          adjustment: adjustment && {
            previous: adjustment.previous,
            target: adjustment.target,
            performance: adjustment.performance,
            confidence: adjustment.confidence,
            reason: adjustment.reason,
          },
          reply: reply && {
            target: reply.target,
            skill: reply.skill,
            depth: reply.depth,
            searchedDepth: reply.searchedDepth,
            multiPV: reply.multiPV,
            moveTimeMs: reply.moveTimeMs,
            reason: reply.reason,
          },
        };
      },
    ),
  };
}

export function Profile({ match }: { match: Match }) {
  const [side, setSide] = useState<Color>();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const { position, analysis, opponent } = match;
  const player = opponent?.human ?? side;
  const finished = position.outcome && position.history.length > 0;
  const ready = finished && analysis.reports.size === position.history.length;
  async function run(method: "POST" | "GET" | "DELETE") {
    setBusy(true);
    setMessage("");
    setConfirm(false);
    try {
      const result = await fetch("/api/profile", {
        method,
        headers: {
          "x-chessmind": "profile",
          "content-type": "application/json",
        },
        body:
          method === "POST"
            ? JSON.stringify(snapshot(match, player!))
            : undefined,
        signal: AbortSignal.timeout(8000),
      });
      if (result.status === 409) {
        setMessage("This game was already saved with different details.");
        return;
      }
      if (!result.ok) throw Error();
      if (method === "GET") {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(await result.blob());
        link.download = "chessmind-profile.json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }
      setMessage(
        method === "POST"
          ? "Game saved."
          : method === "DELETE"
            ? "Saved profile deleted."
            : "Export downloaded.",
      );
    } catch {
      setMessage(
        "Could not complete request. Check the local API and database migration, then retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p>
        One profile per local database. Saving includes moves, analysis,
        difficulty changes and any rating estimates. Imported moves stay out of
        statistics.
      </p>
      {finished && !opponent && (
        <div className="flex gap-2">
          {(["w", "b"] as const).map((color) => (
            <button
              key={color}
              aria-pressed={side === color}
              disabled={busy}
              onClick={() => {
                setSide(color);
                setMessage("");
              }}
            >
              I played {color === "w" ? "White" : "Black"}
            </button>
          ))}
        </div>
      )}
      <p>
        {!finished
          ? "Finish a game with moves to save it."
          : !ready
            ? analysis.failed
              ? "Retry analysis before saving."
              : "Waiting for move analysis…"
            : opponent
              ? "Saving your side against Stockfish."
              : "Select your side before saving."}
      </p>
      <div className="grid gap-2">
        <button
          className="primary"
          disabled={!ready || busy || !player}
          onClick={() => run("POST")}
        >
          Save game
        </button>
        <button disabled={busy} onClick={() => run("GET")}>
          Export profile JSON
        </button>
        {confirm ? (
          <>
            <p>
              Delete all saved games, ratings and analysis? This cannot be
              undone.
            </p>
            <button onClick={() => setConfirm(false)}>Cancel deletion</button>
            <button onClick={() => run("DELETE")}>Confirm deletion</button>
          </>
        ) : (
          <button disabled={busy} onClick={() => setConfirm(true)}>
            Delete profile
          </button>
        )}
      </div>
      <p role="status">{busy ? "Working…" : message}</p>
    </>
  );
}
