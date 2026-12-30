import { useState } from "react";
import { Cpu, UsersRound } from "lucide-react";
import {
  presets,
  personalities,
  type Personality,
} from "@chessmind/adaptive-engine";
import { computerDefaults, type Opponent } from "./store";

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
  const [personality, setPersonality] = useState<Personality>(
    initial?.personality ?? "Balanced",
  );
  const [assist, setAssist] = useState(initial?.assist ?? false);
  const [prior, setPrior] = useState(initial?.prior?.toString() ?? "");
  const invalid =
    bot &&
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
            <legend>Starting level</legend>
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
          <fieldset>
            <legend>Playing style</legend>
            <div>
              {(Object.keys(personalities) as Personality[]).map((style) => (
                <button
                  key={style}
                  aria-pressed={style === personality}
                  onClick={() => setPersonality(style)}
                >
                  {style}
                </button>
              ))}
            </div>
            <p className="mode-help">
              {
                {
                  Balanced:
                    "Mixes strong replies with occasional safe alternatives.",
                  Precise:
                    "Follows the strongest line at the current search depth.",
                  Varied: "Explores close alternatives more often.",
                }[personality]
              }{" "}
              All styles adapt to your play.
            </p>
          </fieldset>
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
                <span role="alert">Enter a whole rating from 100 to 4000.</span>
              )}
            </label>
          )}
          {assist && (
            <p className="mode-help">
              After 10 full moves, opening statistics go to the configured API.
              Your rating stays local.
            </p>
          )}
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
                  ...computerDefaults,
                  personality,
                  assist,
                  prior: assist && prior ? Number(prior) : undefined,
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
