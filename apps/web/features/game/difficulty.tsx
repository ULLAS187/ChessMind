import { useMemo, useRef, useState } from "react";
import { Activity, ChevronRight, X } from "lucide-react";
import { scale } from "@chessmind/adaptive-engine";
import type { Position } from "@chessmind/chess-core";
import type { Session } from "./adaptive";

const percent = (value: number | null) =>
  value === null ? "—" : Math.round(value * 100) + "%";
export function Difficulty({
  session,
  position,
  failed,
}: {
  session: Session;
  position: Position;
  failed: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { state, changes, replies, inference } = session;
  const [open, setOpen] = useState(false);
  const events = useMemo(
    () => (open ? [...changes, ...replies].sort((a, b) => b.ply - a.ply) : []),
    [open, changes, replies],
  );
  return (
    <>
      <button
        className="difficulty"
        onClick={() => {
          ref.current?.showModal();
          setOpen(true);
        }}
        aria-haspopup="dialog"
      >
        <Activity size={15} aria-hidden /> Adaptive · {state.target.toFixed(2)}{" "}
        / {scale}
        <ChevronRight size={16} aria-hidden />
      </button>
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        className="difficulty-log"
        aria-labelledby="difficulty-title"
      >
        <div className="flex items-center justify-between">
          <h2 id="difficulty-title">Adaptive difficulty</h2>
          <button aria-label="Close" onClick={() => ref.current?.close()}>
            <X size={18} />
          </button>
        </div>
        <div className="difficulty-stat">
          <span>Target</span>
          <strong>
            {state.target.toFixed(2)} / {scale}
          </strong>
        </div>
        <meter
          aria-label="Target difficulty"
          value={state.target}
          min={0}
          max={scale}
        />
        <div className="difficulty-stat">
          <span>Recent move quality</span>
          <strong>{percent(state.performance)}</strong>
        </div>
        <div className="difficulty-stat">
          <span>Estimate confidence</span>
          <strong>{percent(state.confidence)}</strong>
        </div>
        <p>
          Started at {session.start} / {scale}. These estimates apply only to
          this game. They are not Elo ratings.
        </p>
        {failed ? (
          <p>
            Analysis unavailable. The target stays steady until analysis
            resumes.
          </p>
        ) : session.pending.length > 0 ? (
          <p>Waiting for move analysis.</p>
        ) : (
          !changes.length && (
            <p>Play a move to start estimating your performance.</p>
          )
        )}
        {inference && (
          <section aria-label="ML assistance">
            <h3>ML assistance</h3>
            {inference.status === "ready" ? (
              <p>
                Opening estimate {Math.round(inference.rating)} ±{" "}
                {Math.ceil(inference.radius)} · Model confidence{" "}
                {percent(inference.confidence)}.{" "}
                {session.prior &&
                  "Long-term rating " + session.prior + " included."}{" "}
                <br />
                {inference.model_version} · API{" "}
                {inference.latency_ms.toFixed(2)} ms · Total{" "}
                {Math.round(inference.elapsed)} ms
              </p>
            ) : (
              <p>
                {inference.status === "ended" ||
                (inference.status === "waiting" && position.outcome)
                  ? "Game ended before estimation."
                  : inference.status === "waiting"
                    ? "Heuristic until 10 full moves."
                    : inference.status === "pending"
                      ? "Estimating. Heuristic active."
                      : inference.status === "fallback"
                        ? "Estimate unavailable. Heuristic active. " +
                          Math.round(inference.elapsed) +
                          " ms"
                        : "Imported game. Heuristic active."}
              </p>
            )}
          </section>
        )}
        <h3>Difficulty history</h3>
        <ol>
          {events.map((event) => {
            const move = position.history[event.ply - 1]!;
            return (
              <li key={event.ply}>
                <div className="flex justify-between gap-2">
                  <strong>
                    {move.number}
                    {move.color === "w" ? ". " : "… "}
                    {move.san}
                  </strong>
                  <span>
                    {"previous" in event
                      ? event.previous.toFixed(2) +
                        " to " +
                        event.target.toFixed(2)
                      : "Played at " + event.target.toFixed(2)}
                  </span>
                </div>
                <p>{event.reason}</p>
                {"previous" in event ? (
                  <small>
                    Quality {percent(event.performance)} · Confidence{" "}
                    {percent(event.confidence)}
                  </small>
                ) : (
                  <>
                    <small>
                      Depth {event.searchedDepth} of {event.depth} ·{" "}
                      {event.moveTimeMs} ms limit · {event.lines.length} lines
                    </small>
                    {event.waiting && (
                      <p>
                        Used the previous estimate while analysis was pending.
                      </p>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ol>
      </dialog>
    </>
  );
}
