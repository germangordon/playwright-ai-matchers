# /new-matcher — Scaffold a new semantic matcher

Argument: `$ARGUMENTS` — format: `matcherName "plain-language description of what it validates"`

Examples:
- `toBeAccurate "validates the response contains no factual errors"`
- `toBeConsistent "validates the response is internally consistent and does not contradict itself"`

## What you must do

Parse `$ARGUMENTS` as: first token = camelCase matcher name, rest = description string (may be quoted).

If the argument is missing or malformed (no matcher name), stop and show the expected format.

---

### Step 1 — Determine the eval type key

The eval type key is the snake_case version of the matcher name without the `to` prefix.
Example: `toBeAccurate` → eval type = `be_accurate`

---

### Step 2 — Add the eval type to `src/providers/base.ts`

Read the current `EvalType` union. Add the new eval type key to the end of the union:

```ts
export type EvalType =
  | 'means_about'
  | ...existing types...
  | 'your_new_type';
```

---

### Step 3 — Add the rubric section to `src/prompts.ts`

In the `RUBRIC_PROMPT` string, after the last `## Type:` section and before `# Extended calibration set`, add:

```
## Type: your_new_type
You are given a RESPONSE [and any relevant inputs]. Decide whether [what this matcher checks].

Pass criteria:
- [when it passes]

Fail criteria:
- [when it fails]

Calibration:
- [example 1] → PASS. ([short reason])
- [example 2] → FAIL. ([short reason])
```

Write the rubric section in the same style and level of detail as the existing sections. Be concrete and specific — vague rubrics produce inconsistent verdicts.

In the `renderTypeBlock` function, add a new `case` for the eval type:
```ts
case 'your_new_type':
  return `Evaluation type: your_new_type\nYOUR_LABEL: "${criteria}"`;
```

If the matcher takes no criteria (like `toBeHelpful`), use:
```ts
case 'your_new_type':
  return `Evaluation type: your_new_type\n(No additional criteria — judge the response on its own merits per the rubric.)`;
```

---

### Step 4 — Implement the matcher in `src/matchers.ts`

Add the async matcher function inside the `expect.extend({...})` block, following the exact same pattern as the existing matchers:

```ts
async toMatcherName(
  this: ExpectMatcherState,
  received: string,
  // add criterion param if the matcher takes one, omit if it doesn't (like toBeHelpful)
  criterion: string,
  options?: MatcherOptions,
) {
  return runMatcher({
    received,
    criteria: criterion, // or '' if no criterion
    type: 'your_new_type',
    options,
    isNot: this.isNot,
    passHeader: `Expected response NOT to [positive condition], but it did.`,
    failHeader: `Expected response to [positive condition], but it didn't.`,
  });
},
```

---

### Step 5 — Add the TypeScript declaration to `src/index.ts`

Inside the `PlaywrightTest.Matchers<R, T>` interface, add the method signature with a JSDoc comment:

```ts
/**
 * [One-sentence description of what the matcher asserts.]
 *
 * @example
 * await expect(response).toMatcherName('criterion');
 */
toMatcherName(criterion: string, options?: MatcherOptions): Promise<R>;
```

---

### Step 6 — Document in `docs/GUIDE.md`

In the matcher table (section 4), add a new row:
```
| `toMatcherName(criterion)` | [short description] | [when to use it] |
```

After the table, add a subsection `### toMatcherName` with:
- One paragraph explaining what it validates and when to use it
- A code example showing the most common usage
- One sentence on when NOT to use it if relevant

---

### Step 7 — Run validation

After all edits are done, run:
```
npm run typecheck
```

If typecheck fails, read the error, fix it, and re-run until it passes. Do not declare the task done until typecheck is clean.

---

### Final output

Tell the user:
- Which 5 files were modified
- The name of the new eval type key
- The full matcher signature
- A reminder to add integration test cases in `tests/integration/providers.ts` if they want cross-provider validation
