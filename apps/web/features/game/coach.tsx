import { useEffect, useMemo, useState } from "react";
import type { Analysis, Evaluation } from "@chessmind/evaluation";
import { explain, facts, validate, type Level, type Plan } from "./coaching";

function Feedback({
  report,
  level,
  online,
}: {
  report: Analysis;
  level: Level;
  online: boolean;
}) {
  const [plan, setPlan] = useState<Plan>();
  const feedback = useMemo(
    () => explain(report, level, plan),
    [report, level, plan],
  );
  useEffect(() => {
    if (!online) return;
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
  }, [report, level, online]);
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
  canHint,
  challenge,
  toggle,
  turnKey,
}: {
  report?: Analysis;
  current?: Evaluation;
  canHint: boolean;
  challenge: boolean;
  toggle: (on: boolean) => void;
  turnKey: string;
}) {
  const [level, setLevel] = useState<Level>("beginner");
  const [online, enable] = useState(false);
  const [revealed, reveal] = useState<Analysis>();
  const hidden = challenge && report !== revealed;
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
        <label>
          <input
            type="checkbox"
            checked={challenge}
            onChange={(e) => {
              reveal(undefined);
              toggle(e.target.checked);
            }}
          />{" "}
          Challenge
        </label>
      </div>
      {report &&
        (hidden ? (
          <button onClick={() => reveal(report)}>Reveal feedback</button>
        ) : (
          <Feedback
            key={[report.move.before, report.move.uci, level, online].join(":")}
            report={report}
            level={level}
            online={online}
          />
        ))}
      <div className="coach-controls">
        <label>
          <input
            type="checkbox"
            checked={online}
            onChange={(e) => enable(e.target.checked)}
          />{" "}
          Share move facts with AI
        </label>
        {canHint && <Hint key={turnKey} current={current} />}
      </div>
      {online && (
        <small>
          Configured provider may use Gemini cloud. Local feedback stays
          available.
        </small>
      )}
    </section>
  );
}
