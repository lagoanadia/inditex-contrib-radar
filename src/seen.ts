import { existsSync, readFileSync, writeFileSync } from "node:fs";

/**
 * seen.json guarda los IDs de las issues que ya se notificaron, para no
 * repetir avisos. Es un array de números ordenado.
 */
export function loadSeen(path = "seen.json"): Set<number> {
  if (!existsSync(path)) return new Set();
  const raw = readFileSync(path, "utf8").trim();
  return new Set(raw ? (JSON.parse(raw) as number[]) : []);
}

export function saveSeen(seen: Set<number>, path = "seen.json"): void {
  const sorted = [...seen].sort((a, b) => a - b);
  writeFileSync(path, JSON.stringify(sorted, null, 2) + "\n");
}
