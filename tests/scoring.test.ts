import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { findKeywords, scoreIssue } from "../src/scoring.js";
import type { Config, Issue } from "../src/types.js";

const config = JSON.parse(readFileSync("config.json", "utf8")) as Config;

/** Issue base "neutra": puntúa 0. Cada test cambia solo lo que prueba. */
const base = (over: Partial<Issue> = {}): Issue => ({
  id: 1,
  number: 1,
  repo: "InditexTech/demo",
  title: "Refactor internal module",
  body: "",
  url: "https://github.com/InditexTech/demo/issues/1",
  labels: [],
  comments: 2,
  language: "Python",
  hasLinkedPullRequest: false,
  ...over,
});

test("issue neutra puntúa 0", () => {
  assert.equal(scoreIssue(base(), config).score, 0);
});

test("+3 por lenguaje del stack (sin distinguir mayúsculas)", () => {
  assert.equal(scoreIssue(base({ language: "Kotlin" }), config).score, 3);
  assert.equal(scoreIssue(base({ language: "typescript" }), config).score, 3);
  assert.equal(scoreIssue(base({ language: null }), config).score, 0);
});

test("+2 por palabra clave en título o cuerpo, una sola vez", () => {
  assert.equal(scoreIssue(base({ title: "Fix typo in README" }), config).score, 2);
  assert.equal(scoreIssue(base({ body: "Add an example for the plugin" }), config).score, 2);
});

test("findKeywords detecta varias palabras", () => {
  assert.deepEqual(findKeywords({ title: "Update Docs", body: "add tests" }, config.keywords), ["docs", "test"]);
});

test("+2 por etiqueta amigable", () => {
  assert.equal(scoreIssue(base({ labels: ["Help Wanted"] }), config).score, 2);
});

test("+1 sin comentarios", () => {
  assert.equal(scoreIssue(base({ comments: 0 }), config).score, 1);
});

test("−3 por prioridad alta o crítica", () => {
  assert.equal(scoreIssue(base({ labels: ["priority/high"] }), config).score, -3);
  assert.equal(scoreIssue(base({ labels: ["priority/critical"] }), config).score, -3);
});

test("−5 si ya tiene PR enlazada", () => {
  assert.equal(scoreIssue(base({ hasLinkedPullRequest: true }), config).score, -5);
});

test("combinación completa y motivos", () => {
  const r = scoreIssue(
    base({ language: "Java", title: "Improve docs", labels: ["documentation"], comments: 0 }),
    config,
  );
  assert.equal(r.score, 3 + 2 + 2 + 1);
  assert.equal(r.reasons.length, 4);
});

test("los pesos salen de la configuración", () => {
  const custom: Config = { ...config, weights: { ...config.weights, language: 10 } };
  assert.equal(scoreIssue(base({ language: "Java" }), custom).score, 10);
});
