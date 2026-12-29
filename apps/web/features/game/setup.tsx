import { useState } from "react";
import { Cpu, UsersRound } from "lucide-react";
import { presets } from "@chessmind/adaptive-engine";
import type { Opponent } from "./store";

export function Setup({
  initial,
  computer,
  start,
}: {
  initial: Opponent | null;
  computer: boolean;
  start: (opponent: Opponent | null) => void;
}) {
  const [bot, setBot] = useState(computer);
  const [adaptive, setAdaptive] = useState(initial?.adaptive ?? false);
  const [assist, setAssist] = useState(initial?.assist ?? false);
  const [prior, setPrior] = useState(initial?.prior?.toString() ?? "");
  const invalid =
    bot &&
    adaptive &&
    assist &&
    prior !== "" &&
    (!Number.isInteger(Number(prior)) ||
      Number(prior) < 100 ||
      Number(prior) > 4000);
  const [color, setColor] = useState<"w" | "b" | "random">(
    initial?.human ?? "w",
  );
  const [level, setLevel] = useState<Opponent["level"]>(
    initial?.level ?? "Club",
  );
  const [time, setTime] = useState(initial?.moveTimeMs ?? 500);
  return (
    <div className="setup">
      <fieldset>
        <legend>Opponent</legend>
        <div>
          <button aria-pressed={!bot} onClick={() => setBot(false)}>
            <UsersRound size={17} />
            Local
          </button>
          <button aria-pressed={bot} onClick={() => setBot(true)}>
            <Cpu size={17} />
            Computer
          </button>
        </div>
      </fieldset>
      {bot && (
        <>
          <fieldset>
            <legend>Play as</legend>
            <div>
              {(["w", "b", "random"] as const).map((c) => (
                <button
                  key={c}
                  aria-pressed={color === c}
                  onClick={() => setColor(c)}
                >
                  {c === "w" ? "White" : c === "b" ? "Black" : "Random"}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Difficulty</legend>
            <div>
              <button
                aria-pressed={!adaptive}
                onClick={() => setAdaptive(false)}
              >
                Fixed
              </button>
              <button aria-pressed={adaptive} onClick={() => setAdaptive(true)}>
                Adaptive
              </button>
            </div>
            {adaptive && (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={assist}
                    onChange={(e) => setAssist(e.target.checked)}
                  />{" "}
                  ML assistance · experimental
                </label>
                {assist && (
                  <label>
                    Long-term Lichess rating (optional)
                    <input
                      type="number"
                      min="100"
                      max="4000"
                      value={prior}
                      onChange={(e) => setPrior(e.target.value)}
                    />
                    {invalid && (
                      <span role="alert">
                        Enter a whole rating from 100 to 4000.
                      </span>
                    )}
                  </label>
                )}
              </>
            )}
            {adaptive && (
              <p className="mode-help">
                {assist
                  ? "After 10 full moves, opening statistics go to the configured API. Your rating stays local."
                  : "Strength changes gradually with your recent moves."}
              </p>
            )}
          </fieldset>
          <fieldset>
            <legend>{adaptive ? "Starting level" : "Stockfish level"}</legend>
            <div>
              {(Object.keys(presets) as Opponent["level"][]).map((l) => (
                <button
                  key={l}
                  aria-pressed={level === l}
                  onClick={() => setLevel(l)}
                >
                  {l}
                </button>
              ))}
            </div>
          </fieldset>
          <label>
            Time per move
            <select
              value={time}
              onChange={(e) => setTime(Number(e.target.value))}
            >
              <option value={200}>0.2 seconds</option>
              <option value={500}>0.5 seconds</option>
              <option value={1000}>1 second</option>
              <option value={3000}>3 seconds</option>
            </select>
          </label>
        </>
      )}
      <p>Starting a new game replaces the current one.</p>
      <button
        className="primary"
        disabled={invalid}
        onClick={() =>
          start(
            bot
              ? {
                  human:
                    color === "random"
                      ? Math.random() < 0.5
                        ? "w"
                        : "b"
                      : color,
                  level,
                  adaptive,
                  assist: adaptive && assist,
                  prior:
                    adaptive && assist && prior ? Number(prior) : undefined,
                  moveTimeMs: time,
                }
              : null,
          )
        }
      >
        Start new game
      </button>
    </div>
  );
}
