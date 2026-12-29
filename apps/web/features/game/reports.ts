import type { Analysis } from "@chessmind/evaluation";

export type Reports = Pick<ReadonlyMap<number, Analysis>, "size" | "get">;

// A connection publishes each ply once, possibly out of order. Capture the
// insertion count so earlier Zustand snapshots never expose later reports.
export function createReportLog() {
  const entries = new Map<number, { order: number; report: Analysis }>();
  return {
    append(ply: number, report: Analysis) {
      if (entries.has(ply)) throw Error("Duplicate move report");
      entries.set(ply, { order: entries.size, report });
    },
    snapshot(): Reports {
      const size = entries.size;
      return {
        size,
        get(ply) {
          const entry = entries.get(ply);
          return entry && entry.order < size ? entry.report : undefined;
        },
      };
    },
  };
}
