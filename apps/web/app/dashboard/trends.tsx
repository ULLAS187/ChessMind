import {
  CartesianGrid,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
  ResponsiveContainer,
} from "recharts";
import type { Archive } from "./history";

type Point = { date: string; value: number; detail?: string };
export function series(profile: Archive["profile"]) {
  return [
    {
      title: "Reported rating",
      points: profile.ratings.flatMap((r) =>
        r.prior === null ? [] : [{ date: r.saved_at, value: r.prior }],
      ),
      note: "Your entered Lichess ratings.",
    },
    {
      title: "Opening estimate",
      points: profile.ratings.flatMap((r) =>
        r.prediction
          ? [
              {
                date: r.saved_at,
                value: Math.round(r.prediction.rating),
                detail:
                  "± " +
                  Math.ceil(r.prediction.radius) +
                  " · " +
                  r.prediction.model_version,
              },
            ]
          : [],
      ),
      note: "Model estimates from assisted openings. Uncalibrated outside the training pool.",
    },
    {
      title: "Move accuracy",
      points: profile.progress.map((w) => ({
        date: w.through,
        detail: w.games + " games · " + w.moves + " eligible moves",
        value: Math.round((1 - w.error_rate) * 1000) / 10,
      })),
      note: "Share of eligible moves without a mistake, blunder or missed mate. Each window needs 12 moves across 3 games.",
      percent: true,
    },
  ];
}
function Trend({
  title,
  points,
  note,
  percent,
}: {
  title: string;
  points: Point[];
  note: string;
  percent?: boolean;
}) {
  const unit = percent ? "%" : "";
  return (
    <section className="trend">
      <h3>{title}</h3>
      {points.length ? (
        <>
          <strong>
            {points.at(-1)!.value}
            {unit}
          </strong>
          {points.at(-1)?.detail && <small>{points.at(-1)?.detail}</small>}
          <ResponsiveContainer width="100%" height={128}>
            <LineChart
              data={points}
              margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                tick={{ fill: "var(--subtle)" }}
                dataKey="date"
                tickFormatter={(date) =>
                  new Date(date).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })
                }
                fontSize={11}
                minTickGap={24}
              />
              <YAxis
                tick={{ fill: "var(--subtle)" }}
                width={42}
                domain={percent ? [0, 100] : ["auto", "auto"]}
                fontSize={11}
                allowDecimals={false}
              />
              <Tooltip
                labelFormatter={(label) =>
                  new Date(String(label)).toLocaleString()
                }
                contentStyle={{ background: "var(--panel)" }}
              />
              <Line
                dataKey="value"
                name={title}
                unit={unit}
                stroke="var(--brand)"
                strokeWidth={2.5}
                dot={{ r: 3 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
          <details>
            <summary>
              View {points.length}{" "}
              {points.length === 1 ? "observation" : "observations"}
            </summary>
            {points.map((point, i) => (
              <p key={i}>
                {new Date(point.date).toLocaleString()} · {point.value}
                {unit} {point.detail}
              </p>
            ))}
          </details>
        </>
      ) : (
        <p className="missing">
          {percent ? "Waiting for a complete window" : "No rating recorded"}
        </p>
      )}
      <p>{note}</p>
    </section>
  );
}
export function Trends({ profile }: { profile: Archive["profile"] }) {
  return (
    <div className="trends">
      {series(profile).map((s) => (
        <Trend key={s.title} {...s} />
      ))}
    </div>
  );
}
