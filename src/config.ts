import { readFileSync } from "node:fs";
import type { Config } from "./types.js";

/**
 * Carga y valida config.json. Si falta algún campo obligatorio, falla pronto
 * con un mensaje claro en lugar de producir resultados raros más adelante.
 */
export function loadConfig(path = "config.json"): Config {
  const config = JSON.parse(readFileSync(path, "utf8")) as Config;

  const required: (keyof Config)[] = ["org", "searchQuery", "languages", "keywords", "weights"];
  for (const key of required) {
    if (config[key] === undefined) {
      throw new Error(`config.json: falta el campo obligatorio "${key}"`);
    }
  }
  return config;
}

/** Sustituye {org} en la query de búsqueda. */
export function buildSearchQuery(config: Config): string {
  return config.searchQuery.replaceAll("{org}", config.org);
}
