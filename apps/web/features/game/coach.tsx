import { useEffect, useMemo, useState } from "react";
import type { Analysis, Evaluation } from "@chessmind/evaluation";
import { explain, facts, validate, type Level, type Plan } from "./coaching";

function Feedback({ report, level }: { report: Analysis; level: Level }) {
  const [plan, setPlan] = useState<Plan>();
  const feedback = useMemo(
    () => explain(report, level, plan),
    [report, level, plan],
  );
  useEffect(() => {
    const cancel = new AbortController();
    const signal = AbortSignal.any([cancel.signal, AbortSignal.timeout(6000)]);
    const payload = facts(report, level);
    async function request() {
      try {
        const response = await fetch("/api/coaching", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal,
        });
        if (!response.ok) return;
        const result = validate(await response.json(), payload);
        if (result && !signal.aborted) setPlan(result);
      } catch {
        // The local explanation is already visible.
      }
    }
    void request();
    return () => cancel.abort();
  }, [report, level]);
  return (
    <p aria-live="polite">
      <strong>
        {plan?.source === "gemini"
          ? "Gemini"
          : plan?.source === "ollama"
            ? "Ollama"
            : "Local"}{" "}
        ·{" "}
      </strong>
      {feedback}
    </p>
  );
}

function Hint({ current }: { current?: Evaluation }) {
  const [shown, show] = useState(false);
  return (
    <>
      <button onClick={() => show(!shown)} aria-expanded={shown}>
        {shown ? "Hide hint" : "Hint"}
      </button>
      {shown && (
        <p>
          {current?.best
            ? "Look at the piece on " + current.best.from + ". What can it do?"
            : "Check both kings, then look for captures and loose pieces."}
        </p>
      )}
    </>
  );
}

export function Coach({
  report,
  current,
  level,
  setLevel,
  canHint,
  turnKey,
}: {
  report?: Analysis;
  current?: Evaluation;
  level: Level;
  setLevel: (value: Level) => void;
  canHint: boolean;
  turnKey: string;
}) {
  return (
    <section className="coach" aria-label="Move coach">
      <div className="coach-controls">
        <strong>Coach</strong>
        <select
          aria-label="Explanation level"
          value={level}
          onChange={(e) =>
            setLevel(
              e.target.value === "intermediate" ? "intermediate" : "beginner",
            )
          }
        >
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
        </select>
        {canHint && <Hint key={turnKey} current={current} />}
      </div>
      {report && (
        <Feedback
          key={[report.move.before, report.move.uci, level].join(":")}
          report={report}
          level={level}
        />
      )}
    </section>
  );
}
