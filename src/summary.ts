import type { ScoredIssue } from "./types.js";

/** Escapa | para no romper la tabla Markdown. */
const cell = (s: string): string => s.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");

/**
 * Genera el resumen en Markdown. Las issues deben venir ya ordenadas
 * de mayor a menor puntuación.
 */
export function buildSummary(issues: ScoredIssue[], org: string, date = new Date()): string {
  const day = date.toISOString().slice(0, 10);
  const lines: string[] = [
    `## 🎯 Issues abordables en ${org} — ${day}`,
    "",
    `Se han encontrado **${issues.length}** issues nuevas con buena puntuación.`,
    "",
    "| Pts | Repo | Issue | Lenguaje | Etiquetas | Motivo |",
    "|---:|---|---|---|---|---|",
  ];
  for (const i of issues) {
    const labels = i.labels.length ? i.labels.map((l) => `\`${cell(l)}\``).join(" ") : "—";
    lines.push(
      `| **${i.score}** | ${cell(i.repo)} | [#${i.number} ${cell(i.title)}](${i.url}) | ${i.language ?? "—"} | ${labels} | ${cell(i.reasons.join("; "))} |`,
    );
  }
  lines.push("", "_Generado automáticamente por inditex-contrib-radar._");
  return lines.join("\n");
}

/** Versión corta en texto plano para Telegram (límite 4096 caracteres). */
export function buildTelegramText(issues: ScoredIssue[], org: string, reportUrl?: string): string {
  const header = `🎯 ${issues.length} issues nuevas en ${org}\n`;
  const body = issues
    .slice(0, 15)
    .map((i) => `\n[${i.score}] ${i.repo}#${i.number} (${i.language ?? "?"})\n${i.title}\n${i.url}`)
    .join("\n");
  const more = issues.length > 15 ? `\n\n…y ${issues.length - 15} más.` : "";
  const link = reportUrl ? `\n\nResumen completo: ${reportUrl}` : "";
  return (header + body + more + link).slice(0, 4000);
}
