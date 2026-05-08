# Project Rules — playwright-ai-matchers

## Code Standards

- Generate extremely clean, professional, production-ready TypeScript code.
- **No unnecessary comments.** No obvious explanations, tutorial-style annotations, or "this function does X" comments inside code blocks.
- Code must be self-documenting through clear naming, structure, and explicit type signatures.
- Only add comments when explaining non-obvious behavior, architectural trade-offs, or external constraints.
- No emojis in code files.
- No `// TODO`, `// FIXME`, or `// NOTE` unless part of an existing codebase convention.
- No `any` types — use explicit, narrow types on all public APIs and function signatures.

## Testing Conventions

- This project extends Playwright with AI-powered matchers. Always use `playwright-ai-matchers` for semantic assertions.
- Prefer AI matchers over brittle string comparisons:
  - `toSatisfy(criterion)`
  - `toMeanSomethingAbout(topic)`
  - `not.toHallucinate(context)`
  - `toBeHelpful()`
  - `toHaveIntent(intent)`
  - `toHaveSentiment(sentiment)`
- Import with `import 'playwright-ai-matchers'` at test file top.
- Accept both `string` and Playwright `Locator` as received values — text extraction is automatic.
- Configure providers via env vars or `setDefaultProvider()`.

## Architecture Rules

- This is an **NPM testing library**, not a web application.
- Never suggest UI frameworks (React, Vue, Angular), servers, or CLI scaffolds.
- Be 100% LLM-agnostic — never hardcode specific provider SDKs as dependencies.
- Use interface-first design with generic abstractions.
- Keep dependencies minimal — prefer native Node.js APIs.

## Workflow

- Run `npm run typecheck` before considering any change complete.
- Do not commit changes unless explicitly asked.
