import { useEffect, useMemo, useState } from "react";
import type { Analysis, Evaluation } from "@chessmind/evaluation";
import { explain, facts, validate, type Plan } from "./coaching";

function Feedback({ report }: { report: Analysis }) {
  const [plan, setPlan] = useState<Plan>();
  const feedback = useMemo(() => explain(report, plan), [report, plan]);
  useEffect(() => {
    const cancel = new AbortController();
    const signal = AbortSignal.any([cancel.signal, AbortSignal.timeout(6000)]);
    const payload = facts(report);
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
  }, [report]);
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
  turnKey,
}: {
  report?: Analysis;
  current?: Evaluation;
  canHint: boolean;
  turnKey: string;
}) {
  return (
    <section className="coach" aria-label="Move coach">
      <div className="coach-controls">
        <strong>Coach</strong>

        {canHint && <Hint key={turnKey} current={current} />}
      </div>
      {report && (
        <Feedback
          key={[report.move.before, report.move.uci].join(":")}
          report={report}
        />
      )}
    </section>
  );
}
