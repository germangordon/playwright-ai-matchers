# LinkedIn Post — Lanzamiento / Visibilidad

*Instrucciones: publicar en LinkedIn como post de texto. Puede ir con o sin imagen.
Si usás imagen, capturá el output de terminal mostrando el Reason del matcher fallido.*

---

## Versión A — Hook técnico (recomendado para audiencia de devs/QA)

Testing AI apps with Playwright's `toContain()` is like using a ruler to measure temperature.

I got tired of tests failing because the LLM said "I sincerely apologize" instead of "sorry" — same meaning, broken test.

So I built playwright-ai-matchers: semantic assertions for Playwright's expect() that validate meaning, not characters.

```
await expect(response).toHaveSentiment('empathetic');
await expect(response).not.toHallucinate(productCatalog);
await expect(response).toSatisfy('includes a specific price');
```

When a test fails, you get the reason in plain English:

```
Reason: Tone is purely procedural — no acknowledgment of user frustration.
```

Works with Claude, GPT-4o, Gemini, and now local models via Ollama (no API key needed).

📦 npm install playwright-ai-matchers
⭐ github.com/germangordon/playwright-ai-matchers

If you're testing AI-powered products, this solves the problem nobody talks about.

#testing #playwright #ai #typescript #qualityassurance #llm #testautomation

---

## Versión B — Hook de carrera (para audiencia de managers/recruiters)

Most QA engineers testing AI apps are doing it wrong — not because they're bad engineers, but because the tools weren't built for it.

Traditional matchers check characters. AI outputs change every run. Result: constant false failures, eroded trust in the test suite, engineers wasting hours on "flaky" tests that aren't actually flaky.

I spent months solving this problem and built playwright-ai-matchers: semantic assertions powered by LLMs that validate what the response *means*, not what it *contains*.

The library now supports Claude, OpenAI, Gemini, and local models. It's used in Playwright E2E suites to catch:
- Hallucinated facts in RAG-powered chatbots
- Wrong tone in customer support bots
- Broken intent routing in AI agents
- Unhelpful refusals that slip past human reviewers

Open source. MIT. Zero setup.

If your team is building AI-powered products and struggling with test reliability, let's connect.

#aiengineering #qualityassurance #testautomation #playwright #llmtesting

---

## Versión C — Post de comunidad corto (para cuando compartís el blog post)

I wrote about the pattern I've seen break every team that starts testing AI features with traditional assertions — and what I built to fix it.

The short version: `toContain` can't tell you if a chatbot hallucinated. `toSatisfy('mentions a specific price from the catalog')` can.

Link in comments (LinkedIn penaliza links en el cuerpo del post).

#playwright #testing #ai #typescript

---

## Dónde más publicar (además de LinkedIn)

1. **dev.to** — publicar el blog post completo. Agregar el tag `#playwright`, `#testing`, `#ai`, `#typescript`.
   URL del blog: dev.to/new

2. **Reddit r/QualityAssurance** — título: "I built semantic Playwright matchers for testing AI outputs (open source)"
   No pegar el post entero — un párrafo de contexto + link al repo.

3. **Reddit r/PlaywrightTesting o r/softwaretesting** — mismo enfoque.

4. **Playwright GitHub Discussions** (microsoft/playwright) — abrir un Discussion en la categoría "Show and tell":
   Título: "playwright-ai-matchers: semantic expect() matchers for testing LLM outputs"
   Contenido: descripción breve + los 6 matchers + link. El equipo de Playwright lo ve.

5. **Hacker News** — "Show HN: playwright-ai-matchers – semantic assertions for testing AI apps"
   Timing: martes o miércoles, entre 9am-11am EST.
   Tono: técnico, sin hype.
