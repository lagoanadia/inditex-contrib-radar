# 🎯 inditex-contrib-radar

Vigila las issues de los repos públicos de **[InditexTech](https://github.com/InditexTech)** y te avisa de las que son buenas para contribuir.

InditexTech no usa la etiqueta `good first issue`, así que la herramienta **puntúa** cada issue para encontrar las abordables según tu stack (por defecto Java, Kotlin y TypeScript/JavaScript).

## Qué hace

1. Busca con la API de GitHub (Octokit): `org:InditexTech is:issue is:open no:assignee` y descarta las creadas por bots.
2. Para cada issue obtiene el lenguaje principal del repo, mira si ya tiene una PR enlazada y calcula una puntuación:

   | Criterio | Puntos |
   |---|---:|
   | Lenguaje Java, Kotlin, TypeScript o JavaScript | +3 |
   | Título o cuerpo con: document, docs, README, example, test, typo, plugin, image | +2 |
   | Etiqueta `enhancement`, `documentation` o `help wanted` | +2 |
   | 0 comentarios | +1 |
   | Etiqueta `priority/critical` o `priority/high` | −3 |
   | Ya tiene una PR enlazada | −5 |

3. Guarda en `seen.json` los IDs ya notificados, así solo avisa de las nuevas.
4. Genera un resumen en Markdown con las de puntuación ≥ 3, de mayor a menor.
5. Lo publica como una issue nueva en **tu** repositorio y, si están configurados, lo manda por Telegram.

Se ejecuta en GitHub Actions cada 12 horas (y a mano con *Run workflow*), y tras cada ejecución hace commit de `seen.json`.

## Estructura

```
config.json              ← organización, lenguajes, palabras clave, pesos
seen.json                ← IDs ya notificados (lo actualiza el workflow)
src/
  index.ts               ← flujo principal
  config.ts              ← carga config.json
  github.ts              ← Octokit con throttling/retry, búsqueda, lenguaje, PRs
  scoring.ts             ← función pura de puntuación
  summary.ts             ← resumen Markdown y texto para Telegram
  telegram.ts            ← envío opcional por Telegram
  seen.ts                ← lectura/escritura de seen.json
  types.ts               ← tipos
tests/scoring.test.ts    ← tests de la puntuación
.github/workflows/radar.yml
```

## Instalación local

Requisitos: Node 20 o superior.

```bash
npm install
npm test
```

Probar sin publicar nada (imprime el resumen por consola y no toca `seen.json`). Necesitas un token personal de GitHub (sin permisos especiales, basta con acceso público):

```bash
GITHUB_TOKEN=ghp_tu_token npm run dry-run
```

## Configuración

Todo se cambia en `config.json`, sin tocar código:

| Campo | Para qué sirve |
|---|---|
| `org` | Organización a vigilar |
| `searchQuery` | Query de búsqueda; `{org}` se sustituye por `org` |
| `maxIssues` | Máximo de issues a analizar por ejecución |
| `minScore` | Puntuación mínima para aparecer en el resumen |
| `languages` | Lenguajes de tu stack |
| `keywords` | Palabras clave en título/cuerpo (sin distinguir mayúsculas) |
| `friendlyLabels` | Etiquetas que suman |
| `blockingLabels` | Etiquetas de prioridad que restan |
| `weights` | Peso de cada criterio |
| `report.issueTitle` | Título de la issue de resumen (`{count}`, `{date}`) |
| `report.issueLabels` | Etiquetas de la issue de resumen |

Cada criterio suma su peso **una sola vez**, aunque coincidan varias palabras o etiquetas.

### Variables de entorno

| Variable | Obligatoria | Descripción |
|---|---|---|
| `GITHUB_TOKEN` | Sí | En Actions la pone GitHub automáticamente |
| `GITHUB_REPOSITORY` | En Actions | Repo donde se abre la issue de resumen (automática en Actions) |
| `TELEGRAM_TOKEN` | No | Token del bot (de @BotFather) |
| `TELEGRAM_CHAT_ID` | No | Tu chat ID |
| `DRY_RUN` | No | `1` para solo imprimir |

### Telegram (opcional)

1. Habla con [@BotFather](https://t.me/BotFather), `/newbot`, y copia el token.
2. Escribe cualquier mensaje a tu bot y abre `https://api.telegram.org/bot<TOKEN>/getUpdates`; el `chat.id` que aparece es tu `TELEGRAM_CHAT_ID`.
3. Guárdalos como secretos del repo (*Settings → Secrets and variables → Actions*).

## Límite de la API

- Octokit usa `@octokit/plugin-throttling` (espera y reintenta si GitHub devuelve límite de tasa) y `@octokit/plugin-retry` (errores 5xx).
- El lenguaje de cada repo se cachea, y las issues se procesan en secuencia.
- Las issues ya notificadas no se vuelven a consultar.
- Con `GITHUB_TOKEN` tienes 1000 peticiones/hora por repo; cada issue nueva cuesta ~1 llamada (timeline) más 1 por repo distinto.

## Ejemplo de resumen

> ## 🎯 Issues abordables en InditexTech — 2026-12-09
>
> Se han encontrado **3** issues nuevas con buena puntuación.
>
> | Pts | Repo | Issue | Lenguaje | Etiquetas | Motivo |
> |---:|---|---|---|---|---|
> | **8** | InditexTech/ejemplo-java | [#42 Add example for custom plugin](https://github.com/InditexTech) | Java | `enhancement` | lenguaje Java (+3); palabras clave: example, plugin (+2); etiqueta enhancement (+2); sin comentarios (+1) |
> | **6** | InditexTech/ejemplo-web | [#17 Fix typo in README](https://github.com/InditexTech) | TypeScript | — | lenguaje TypeScript (+3); palabras clave: readme, typo (+2); sin comentarios (+1) |
> | **5** | InditexTech/ejemplo-py | [#5 Improve docs](https://github.com/InditexTech) | Python | `documentation` | palabras clave: docs (+2); etiqueta documentation (+2); sin comentarios (+1) |
>
> _Generado automáticamente por inditex-contrib-radar._

(Ejemplo ilustrativo: los repos y las issues son inventados.)

## Subirlo a GitHub y activarlo

1. Sube el código a tu repo (ver abajo).
2. En el repo: **Settings → Actions → General → Workflow permissions** → marca **Read and write permissions** y guarda.
3. (Opcional) Añade los secretos `TELEGRAM_TOKEN` y `TELEGRAM_CHAT_ID`.
4. **Actions → Radar InditexTech → Run workflow** para la primera ejecución.
5. Revisa la pestaña **Issues**: aparecerá el resumen. A partir de ahí se ejecuta solo cada 12 horas.

> Nota: GitHub desactiva los workflows programados en repos sin actividad durante 60 días. El commit de `seen.json` cuenta como actividad solo cuando hay novedades; si un día lo ves desactivado, reactívalo desde la pestaña Actions.
