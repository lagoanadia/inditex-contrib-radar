import { Octokit } from "@octokit/rest";
import { throttling } from "@octokit/plugin-throttling";
import { retry } from "@octokit/plugin-retry";
import type { Issue } from "./types.js";

/**
 * Octokit con dos plugins:
 *  - throttling: espera cuando GitHub devuelve límite de tasa (primario o secundario)
 *  - retry: reintenta errores transitorios (5xx)
 */
const RadarOctokit = Octokit.plugin(throttling, retry);
export type Client = InstanceType<typeof RadarOctokit>;

export function createClient(token: string | undefined): Client {
  return new RadarOctokit({
    auth: token,
    userAgent: "inditex-contrib-radar",
    throttle: {
      onRateLimit: (retryAfter, options, _octokit, retryCount) => {
        console.warn(`⏳ Límite de API en ${options.method} ${options.url}; reintento en ${retryAfter}s`);
        return retryCount < 2; // reintenta hasta 2 veces
      },
      onSecondaryRateLimit: (retryAfter, options, _octokit, retryCount) => {
        console.warn(`⏳ Límite secundario en ${options.method} ${options.url}; reintento en ${retryAfter}s`);
        return retryCount < 2;
      },
    },
  });
}

/** Datos mínimos de la búsqueda que usamos antes de enriquecer la issue. */
type SearchItem = {
  id: number;
  number: number;
  title: string;
  body?: string | null;
  html_url: string;
  repository_url: string;
  comments: number;
  labels: ({ name?: string } | string)[];
  user: { login: string; type: string } | null;
  pull_request?: unknown;
};

/**
 * Busca issues con la Search API (máx. 30 peticiones/min, 1000 resultados).
 * Descarta las creadas por bots y cualquier PR que se colara.
 */
export async function searchIssues(client: Client, query: string, max: number): Promise<SearchItem[]> {
  const items: SearchItem[] = [];
  for await (const page of client.paginate.iterator("GET /search/issues", {
    q: query,
    sort: "created",
    order: "desc",
    per_page: 100,
  })) {
    for (const item of page.data as SearchItem[]) {
      const isBot = item.user?.type === "Bot" || item.user?.login.endsWith("[bot]");
      if (!isBot && !item.pull_request) items.push(item);
    }
    if (items.length >= max) break;
  }
  return items.slice(0, max);
}

/** Caché de lenguajes por repo: muchas issues comparten repo, así ahorramos llamadas. */
const languageCache = new Map<string, string | null>();

export async function getRepoLanguage(client: Client, fullName: string): Promise<string | null> {
  if (languageCache.has(fullName)) return languageCache.get(fullName)!;
  const [owner, repo] = fullName.split("/");
  const { data } = await client.rest.repos.get({ owner, repo });
  languageCache.set(fullName, data.language ?? null);
  return data.language ?? null;
}

/**
 * ¿Hay una PR enlazada? Se mira la timeline de la issue:
 *  - "connected": alguien vinculó una PR desde la barra lateral
 *  - "cross-referenced" desde una PR abierta (o mergeada) que la menciona
 */
export async function hasLinkedPullRequest(client: Client, fullName: string, number: number): Promise<boolean> {
  const [owner, repo] = fullName.split("/");
  const events = await client.paginate(client.rest.issues.listEventsForTimeline, {
    owner,
    repo,
    issue_number: number,
    per_page: 100,
  });
  return events.some((e) => {
    const ev = e as {
      event?: string;
      source?: { issue?: { state?: string; pull_request?: { merged_at?: string | null } } };
    };
    if (ev.event === "connected") return true;
    if (ev.event !== "cross-referenced") return false;
    const src = ev.source?.issue;
    return !!src?.pull_request && (src.state === "open" || !!src.pull_request.merged_at);
  });
}

/** Convierte un resultado de búsqueda en nuestra Issue, consultando lenguaje y PRs. */
export async function enrichIssue(client: Client, item: SearchItem): Promise<Issue> {
  // repository_url = https://api.github.com/repos/OWNER/REPO
  const repo = item.repository_url.split("/repos/")[1];
  const [language, linked] = await Promise.all([
    getRepoLanguage(client, repo),
    hasLinkedPullRequest(client, repo, item.number),
  ]);
  return {
    id: item.id,
    number: item.number,
    repo,
    title: item.title,
    body: item.body ?? "",
    url: item.html_url,
    labels: item.labels.map((l) => (typeof l === "string" ? l : l.name ?? "")).filter(Boolean),
    comments: item.comments,
    language,
    hasLinkedPullRequest: linked,
  };
}

/** Abre la issue de resumen en el repo donde corre la herramienta. */
export async function createReportIssue(
  client: Client,
  fullName: string,
  title: string,
  body: string,
  labels: string[],
): Promise<string> {
  const [owner, repo] = fullName.split("/");
  const { data } = await client.rest.issues.create({ owner, repo, title, body, labels });
  return data.html_url;
}
