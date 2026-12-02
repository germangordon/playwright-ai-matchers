# Changelog

## 2.3.0

- **Claude Opus 5.5 by default** (was Opus 4.7): the current Opus model, at a lower price ($4 / $20
  per million tokens, cache reads $0.20). Override with `new ClaudeProvider({ model })`.
- **Structured outputs:** the Claude verdict comes back as JSON guaranteed to match
  `{ pass: boolean, reason: string }`, instead of a tool call that the model could skip.
- **Fix:** `effort: 'low'` no longer sends `thinking: { type: "disabled" }`, which current models
  reject with a 400 error; thinking is simply left out at low effort.
- **Refusals:** server-side refusal fallbacks are on, and a refusal that still happens is reported
  as a clear `AIProviderError` with its category. The result's `model` is the model that answered.
- **`AI_MATCHERS_PROVIDER`** (`claude` | `openai` | `gemini` | `ollama`) forces a provider over
  API-key detection, so a stray key can't pick a paid provider by accident.
- **Usage reporter:** `reporter: [['playwright-ai-matchers/reporter']]` prints tokens and an
  estimated cost per model at the end of every run. Each matcher call also adds an
  `ai-matchers-usage` annotation to its test.
- `@anthropic-ai/sdk` dev dependency moved to 1.x (API version `2026-10-21`; the SDK is now
  licensed Apache 2.0). The provider works with any SDK `>=0.85.0`, so the peer range is unchanged.
- `npm run test:unit` runs the unit tests (no API key needed).

## v2.0.0 — 2026-04-20

Primera release estable de la v2: API multi-provider con matchers semánticos.

### Nuevos matchers
- `toSatisfy(criterion)` — valida una respuesta contra un criterio en lenguaje natural.
- `toMeanSomethingAbout(topic)` — valida que la respuesta trate genuinamente sobre un tema.
- `toHallucinate(context)` — detecta hechos inventados contra una fuente de verdad. Usable con `.not`.
- `toBeHelpful()` — valida que la respuesta no sea una negativa, error o respuesta vacía.
- `toIAHaveIntent(intent)` — valida la intención comunicativa.
- `toIAHaveSentiment(sentiment)` — valida el tono emocional.

### Proveedores
- `ClaudeProvider` (default) — Claude Opus 4.7 con prompt caching, thinking adaptive y forced tool use.
- `OpenAIProvider` — GPT-4o / o3-mini.
- `GeminiProvider` — Gemini 2.5.
- Auto-detección por variable de entorno (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GOOGLE_API_KEY`).
- `setDefaultProvider()` y opción `provider` por matcher para overrides.

### Effort levels
- `low | medium | high | xhigh`, default `medium`.

## v0.1.0

- Initial release.
