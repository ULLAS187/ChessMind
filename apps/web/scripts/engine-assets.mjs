import { copyFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const source = dirname(fileURLToPath(import.meta.resolve("stockfish")));
const destination = "public/stockfish";
await mkdir(destination, { recursive: true });
for (const extension of ["js", "wasm"]) {
  const name = "stockfish-19-lite-single." + extension;
  await copyFile(join(source, "bin", name), join(destination, name));
}
await copyFile(join(source, "Copying.txt"), join(destination, "Copying.txt"));
