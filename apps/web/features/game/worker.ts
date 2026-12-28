import { UciEngine } from "@chessmind/engine";

export function createStockfish() {
  return new UciEngine(
    () => new Worker("/stockfish/stockfish-19-lite-single.js"),
  );
}
