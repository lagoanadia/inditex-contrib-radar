/**
 * Tipos compartidos por toda la herramienta.
 * Se usa siempre la forma `type Nombre = { campo: tipo }`.
 */

/** Pesos de cada criterio de puntuación (se leen de config.json). */
export type Weights = {
  language: number;
  keyword: number;
  friendlyLabel: number;
  noComments: number;
  highPriority: number;
  linkedPullRequest: number;
};

/** Configuración completa cargada desde config.json. */
export type Config = {
  org: string;
  searchQuery: string;
  maxIssues: number;
  minScore: number;
  languages: string[];
  keywords: string[];
  friendlyLabels: string[];
  blockingLabels: string[];
  weights: Weights;
  report: {
    issueTitle: string;
    issueLabels: string[];
  };
};

/** Issue normalizada, independiente del formato de la API de GitHub. */
export type Issue = {
  id: number;
  number: number;
  repo: string; // formato "owner/nombre"
  title: string;
  body: string;
  url: string;
  labels: string[];
  comments: number;
  language: string | null;
  hasLinkedPullRequest: boolean;
};

/** Resultado de puntuar una issue: total y motivos legibles. */
export type ScoreResult = {
  score: number;
  reasons: string[];
};

/** Issue ya puntuada, lista para el resumen. */
export type ScoredIssue = Issue & ScoreResult;
