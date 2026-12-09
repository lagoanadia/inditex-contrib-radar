import type { Config, Issue, ScoreResult } from "./types.js";

/** Compara etiquetas ignorando mayúsculas y espacios sobrantes. */
const normalize = (s: string): string => s.trim().toLowerCase();

/**
 * Busca las palabras clave en el título y el cuerpo.
 * Se compara en minúsculas y como subcadena, así "docs" encaja en "docs:" y
 * "test" en "tests" o "testing".
 */
export function findKeywords(issue: Pick<Issue, "title" | "body">, keywords: string[]): string[] {
  const text = `${issue.title}\n${issue.body}`.toLowerCase();
  return keywords.filter((k) => text.includes(normalize(k)));
}

/**
 * Función pura de puntuación: no llama a la API, solo mira los datos de la
 * issue y la configuración. Por eso es fácil de testear.
 *
 * Cada criterio suma su peso UNA vez (aunque coincidan varias palabras clave
 * o varias etiquetas), y añade un motivo legible a `reasons`.
 */
export function scoreIssue(issue: Issue, config: Config): ScoreResult {
  const { weights } = config;
  const labels = issue.labels.map(normalize);
  let score = 0;
  const reasons: string[] = [];

  // 1. Lenguaje del repo dentro de mi stack
  const languages = config.languages.map(normalize);
  if (issue.language && languages.includes(normalize(issue.language))) {
    score += weights.language;
    reasons.push(`lenguaje ${issue.language} (${fmt(weights.language)})`);
  }

  // 2. Palabras clave típicas de tareas abordables
  const matched = findKeywords(issue, config.keywords);
  if (matched.length > 0) {
    score += weights.keyword;
    reasons.push(`palabras clave: ${matched.join(", ")} (${fmt(weights.keyword)})`);
  }

  // 3. Etiquetas "amigables"
  const friendly = config.friendlyLabels.filter((l) => labels.includes(normalize(l)));
  if (friendly.length > 0) {
    score += weights.friendlyLabel;
    reasons.push(`etiqueta ${friendly.join(", ")} (${fmt(weights.friendlyLabel)})`);
  }

  // 4. Nadie ha comentado todavía
  if (issue.comments === 0) {
    score += weights.noComments;
    reasons.push(`sin comentarios (${fmt(weights.noComments)})`);
  }

  // 5. Prioridad alta/crítica: suele ser trabajo urgente del equipo interno
  const blocking = config.blockingLabels.filter((l) => labels.includes(normalize(l)));
  if (blocking.length > 0) {
    score += weights.highPriority;
    reasons.push(`${blocking.join(", ")} (${fmt(weights.highPriority)})`);
  }

  // 6. Ya hay alguien trabajando en ello
  if (issue.hasLinkedPullRequest) {
    score += weights.linkedPullRequest;
    reasons.push(`ya tiene PR enlazada (${fmt(weights.linkedPullRequest)})`);
  }

  return { score, reasons };
}

/** Formatea un peso con signo: +3, −5. */
function fmt(n: number): string {
  return n >= 0 ? `+${n}` : `−${Math.abs(n)}`;
}
