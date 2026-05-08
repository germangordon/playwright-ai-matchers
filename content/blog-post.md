# How I stopped writing brittle AI tests — and built a library to fix it

*Tags: testing, playwright, ai, typescript, llm*

---

Every QA engineer who starts testing AI-powered apps hits the same wall.

You write this:

```ts
await expect(response).toContain('sorry for the inconvenience');
```

And the AI says *"I sincerely apologize for the trouble this has caused"* — and your test fails. The user gets the right experience. Your CI is red. You spend 20 minutes figuring out why.

This isn't a flaky test. It's a category error. You're using a character-matching tool to validate semantic meaning. Those are different problems.

---

## The real question isn't "does this string appear?"

When you test an AI chatbot, what you actually want to know is:

- Did the bot respond with empathy, or was it cold and procedural?
- Did it hallucinate a price that's not in our product catalog?
- Did it give the user a concrete next step, or just filler?
- Is the response about billing, or did the router misfire?

None of those questions are answerable with `toContain` or `toMatch`. They require understanding meaning.

---

## What I built

`playwright-ai-matchers` extends Playwright's `expect()` with six semantic matchers that delegate evaluation to an LLM judge:

```ts
import { test, expect } from '@playwright/test';
import 'playwright-ai-matchers';

test('support bot is empathetic and helpful', async () => {
  const response = await chatbot.ask('My order has been stuck for 3 days');

  await expect(response).toHaveSentiment('empathetic');
  await expect(response).toBeHelpful();
  await expect(response).not.toHallucinate(productCatalog);
});
```

When a test fails, you don't just get a red line — you get the reason:

```
Error: Expected response to convey "empathetic" sentiment, but it didn't.
Model:     claude-opus-4-7 (effort: medium)
Reason:    Tone is purely procedural ("Submit a ticket via the portal") with no acknowledgment of the user's frustration.
Received:  "Submit a ticket via the portal."
```

That `Reason` line is what makes this useful in practice. You know *exactly* what to fix without re-running anything.

---

## The six matchers

**`toSatisfy(criterion)`** — the Swiss Army knife. Pass any plain-language criterion:

```ts
await expect(response).toSatisfy('explains the three parts of a JWT');
await expect(response).toSatisfy('includes a specific price and delivery estimate');
```

**`toMeanSomethingAbout(topic)`** — validates that the response genuinely engages with a topic. Great for testing AI routers and intent classifiers:

```ts
await expect(response).toMeanSomethingAbout('pricing');
await expect(response).not.toMeanSomethingAbout('competitor products');
```

**`toHallucinate(context)`** — detects facts invented outside a given ground truth. The most valuable matcher for RAG systems:

```ts
const groundTruth = await fs.readFile('./fixtures/product-catalog.md', 'utf-8');
await expect(response).not.toHallucinate(groundTruth);
```

**`toBeHelpful()`** — catches refusals, empty responses, and content-free filler. Fails against *"Sorry, I can't help with that"* but passes for *"I can't do X directly, but you can do Y"*:

```ts
await expect(response).toBeHelpful();
```

**`toHaveIntent(intent)`** — validates what the response is *doing* communicatively, not what it's *about*:

```ts
await expect(response).toHaveIntent('escalating to a human agent');
await expect(response).toHaveIntent('asking for clarification before proceeding');
```

**`toHaveSentiment(sentiment)`** — checks emotional register with any descriptive label:

```ts
await expect(response).toHaveSentiment('reassuring');
await expect(response).not.toHaveSentiment('dismissive');
```

---

## Works with Playwright Locators too

You don't need to extract text manually. Pass a Locator and text is extracted automatically:

```ts
test('landing page hero section has a clear CTA', async ({ page }) => {
  await page.goto('https://myapp.com');
  await expect(page.locator('.hero')).toSatisfy('has a clear call to action');
  await expect(page.locator('main')).toHaveIntent('attracting visitors to start a trial');
});
```

---

## Zero cost option: run locally with Ollama

No API key? No budget? No problem. The library works with any local model via Ollama:

```bash
ollama pull llama3.2
```

```ts
import { setDefaultProvider, OllamaProvider } from 'playwright-ai-matchers';
setDefaultProvider(new OllamaProvider({ model: 'llama3.2' }));
```

Your data never leaves your machine. Useful for development, privacy-sensitive environments, or just avoiding costs during early iteration.

---

## Cross-run caching for CI

Each assertion is one LLM call. For large suites that run daily, that adds up. `CachedProvider` wraps any provider and caches results to disk by input hash — identical assertions on the same text don't make a second API call:

```ts
import { ClaudeProvider, CachedProvider, setDefaultProvider } from 'playwright-ai-matchers';

setDefaultProvider(
  new CachedProvider(new ClaudeProvider(), { ttlSeconds: 86400 })
);
```

---

## How it works under the hood

The library ships a ~200-line evaluation rubric written specifically for automated testing contexts. It covers all six evaluation types with calibration examples and edge cases. The rubric is designed to produce consistent, defensible verdicts — not clever interpretations.

For Claude, the rubric is sent as a cached system prompt (Anthropic's prompt caching API), so after the first assertion in a run, subsequent calls pay only for the new input — not the 10k-token rubric again.

The evaluator is instructed to return a structured verdict via tool use (Claude) or JSON schema (OpenAI/Gemini), which guarantees parseable output and prevents the model from "hedging" with free-form prose.

---

## Getting started

```bash
npm install --save-dev playwright-ai-matchers @anthropic-ai/sdk
export ANTHROPIC_API_KEY=sk-ant-...
```

```ts
import 'playwright-ai-matchers';

test('my AI feature works correctly', async () => {
  const response = await myAIFeature.run('some input');
  await expect(response).toSatisfy('my criterion');
});
```

That's it. No `expect.extend()`, no setup file, no configuration.

Full docs and examples: [github.com/germangordon/playwright-ai-matchers](https://github.com/germangordon/playwright-ai-matchers)

---

*I'm a QA Engineer focused on testing AI-powered products. If you're working on AI testing challenges or want to contribute to the library, reach out.*
