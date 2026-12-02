# /validate — Pre-publish validation suite

No arguments required. Run this before any release or when you want a full health check of the project.

## What you must do

Run each step in order. If a step fails, report the error clearly and stop — do not continue to later steps.

---

### Step 1 — TypeScript typecheck

```bash
npm run typecheck
```

Report: ✅ typecheck passed, or ❌ typecheck failed with the compiler errors.

---

### Step 2 — Build

```bash
npm run build
```

Report: ✅ build passed, or ❌ build failed with the error output.

---

### Step 3 — Verify dist is in sync

After the build, check that the key dist files exist and are non-empty:
- `dist/index.js`
- `dist/index.d.ts`
- `dist/matchers.js`
- `dist/matchers.d.ts`
- `dist/prompts.js`
- `dist/providers/claude.js`
- `dist/providers/openai.js`
- `dist/providers/gemini.js`

Run: `ls -la dist/ dist/providers/`

Report any missing files. If all exist, report ✅ dist complete.

---

### Step 4 — Detect available provider API keys

Check which environment variables are set (without printing their values):
- `ANTHROPIC_API_KEY` → ClaudeProvider integration tests
- `OPENAI_API_KEY` → OpenAIProvider integration tests
- `GOOGLE_API_KEY` or `GEMINI_API_KEY` → GeminiProvider integration tests

For each key that IS set, run its integration test. For each key that is NOT set, report it as skipped.

Integration test commands (run with tsx):
```bash
# Cache test (only if ANTHROPIC_API_KEY is set)
npx tsx tests/integration/cache.ts

# Cross-provider contract test (runs whichever providers have keys)
npx tsx tests/integration/providers.ts

# Reasoning check (only if ANTHROPIC_API_KEY is set)
npx tsx tests/integration/reasoning_check.ts
```

For each test: report ✅ passed, ⏭ skipped (no key), or ❌ failed with error output.

---

### Step 5 — Package contents check

Run: `npm pack --dry-run`

This shows exactly what would be published to npm. Verify that:
- `dist/` files are included
- `src/` files are included
- `CHANGELOG.md` is included
- No sensitive files (`.env`, `tests/`, `node_modules/`) appear in the list

Report ✅ package contents look correct, or flag any unexpected inclusions/exclusions.

---

### Step 6 — Final summary

Print a summary table:

```
━━━ Validation Summary ━━━
  TypeScript typecheck   ✅ / ❌
  Build                  ✅ / ❌
  Dist files complete    ✅ / ❌
  Claude integration     ✅ / ❌ / ⏭ skipped
  OpenAI integration     ✅ / ❌ / ⏭ skipped
  Gemini integration     ✅ / ❌ / ⏭ skipped
  Reasoning check        ✅ / ❌ / ⏭ skipped
  Package contents       ✅ / ❌
━━━━━━━━━━━━━━━━━━━━━━━━━━
  Ready to release?      YES / NO
```

If all non-skipped steps passed: "✅ Ready to release. Run /release patch|minor|major when ready."
If any step failed: "❌ Not ready. Fix the issues above before releasing."
If all integration tests were skipped: "⚠️ No provider keys found — static checks passed but no live API validation ran. Set at least one key to validate end-to-end before publishing."
