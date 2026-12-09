import { buildSearchQuery, loadConfig } from "./config.js";
import { createClient, createReportIssue, enrichIssue, searchIssues } from "./github.js";
import { scoreIssue } from "./scoring.js";
import { loadSeen, saveSeen } from "./seen.js";
import { buildSummary, buildTelegramText } from "./summary.js";
import { sendTelegram } from "./telegram.js";
import type { ScoredIssue } from "./types.js";

/**
 * Flujo principal:
 *  1. buscar issues  2. descartar las ya vistas  3. enriquecer y puntuar
 *  4. resumen  5. publicar issue + Telegram  6. actualizar seen.json
 *
 * Variables de entorno:
 *  GITHUB_TOKEN       token de la API (en Actions lo pone GitHub)
 *  GITHUB_REPOSITORY  owner/repo donde abrir el resumen (en Actions lo pone GitHub)
 *  TELEGRAM_TOKEN, TELEGRAM_CHAT_ID  opcionales
 *  DRY_RUN=1          solo imprime el resumen, no publica ni guarda
 */
async function main(): Promise<void> {
  const config = loadConfig();
  const dryRun = process.env.DRY_RUN === "1";
  const client = createClient(process.env.GITHUB_TOKEN);
  const seen = loadSeen();

  const query = buildSearchQuery(config);
  console.log(`🔎 Buscando: ${query}`);
  const found = await searchIssues(client, query, config.maxIssues);
  const fresh = found.filter((i) => !seen.has(i.id));
  console.log(`   ${found.length} encontradas, ${fresh.length} no notificadas antes`);

  // Secuencial a propósito: es más amable con el límite de la API.
  const scored: ScoredIssue[] = [];
  for (const item of fresh) {
    const issue = await enrichIssue(client, item);
    scored.push({ ...issue, ...scoreIssue(issue, config) });
  }

  const best = scored
    .filter((i) => i.score >= config.minScore)
    .sort((a, b) => b.score - a.score || a.repo.localeCompare(b.repo));
  console.log(`⭐ ${best.length} con puntuación ≥ ${config.minScore}`);

  if (best.length === 0) {
    console.log("Nada nuevo que notificar.");
    return;
  }

  const summary = buildSummary(best, config.org);
  if (dryRun) {
    console.log("\n" + summary);
    return;
  }

  const target = process.env.GITHUB_REPOSITORY;
  let reportUrl: string | undefined;
  if (target) {
    const title = config.report.issueTitle
      .replace("{count}", String(best.length))
      .replace("{date}", new Date().toISOString().slice(0, 10));
    reportUrl = await createReportIssue(client, target, title, summary, config.report.issueLabels);
    console.log(`📝 Resumen publicado: ${reportUrl}`);
  } else {
    console.log("GITHUB_REPOSITORY no definido: se imprime el resumen.\n\n" + summary);
  }

  try {
    if (await sendTelegram(buildTelegramText(best, config.org, reportUrl))) console.log("📨 Enviado por Telegram");
  } catch (err) {
    // Un fallo de Telegram no debe impedir guardar seen.json
    console.error("⚠️ Error enviando a Telegram:", err);
  }

  // Solo se marcan como vistas las que se han notificado.
  for (const i of best) seen.add(i.id);
  saveSeen(seen);
  console.log(`💾 seen.json actualizado (${seen.size} IDs)`);
}

main().catch((err) => {
  console.error("❌", err);
  process.exit(1);
});
