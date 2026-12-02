# /release — Publish a new version of playwright-ai-matchers

Argument: `$ARGUMENTS` — must be `patch`, `minor`, or `major`.

## What you must do

1. **Validate the argument.** If `$ARGUMENTS` is not one of `patch`, `minor`, or `major`, stop immediately and tell the user to pass one of those three values.

2. **Read the current version** from `package.json`. Compute the next version by applying the bump type:
   - `patch`: increment the third number (1.2.3 → 1.2.4)
   - `minor`: increment the second number, reset patch (1.2.3 → 1.3.0)
   - `major`: increment the first number, reset minor and patch (1.2.3 → 2.0.0)

3. **Check for uncommitted changes.** Run `git status --short`. If there are uncommitted changes outside of what you are about to modify, warn the user and ask for confirmation before continuing.

4. **Run validation first.** Execute `npm run typecheck` and then `npm run build`. If either fails, stop and report the error. Do NOT continue to the release steps.

5. **Update `package.json`**: set `"version"` to the new version string.

6. **Update `CHANGELOG.md`**: insert a new section at the top (below the `# Changelog` heading) with this format:
   ```
   ## vX.Y.Z — YYYY-MM-DD
   
   <one-line summary of what changed, derived from recent git commits since the last tag>
   
   ### Changes
   - <bullet list of changes from git log since last tag, grouped logically>
   ```
   To get the commits, run: `git log $(git describe --tags --abbrev=0 2>/dev/null || git rev-list --max-parents=0 HEAD)..HEAD --oneline`
   If there are no commits to list, write "No code changes — version bump only."

7. **Stage both files**: `git add package.json CHANGELOG.md`

8. **Commit**: `git commit -m "chore(release): v{newVersion}"`

9. **Tag**: `git tag v{newVersion}`

10. **Confirm before pushing.** Show the user:
    - The new version
    - The CHANGELOG entry you wrote
    - The git tag
    Then ask: "Ready to push and publish? (yes/no)"

11. **If confirmed**: run `git push && git push --tags && npm publish --access public`
    If the user says no, tell them the commit and tag are local — they can push manually when ready.

## Important constraints
- Never skip the typecheck + build step.
- Never force-push.
- Never publish without explicit user confirmation in step 10.
- If `npm publish` fails, tell the user the commit and tag are already local — they should not run this command again without reverting the version bump first.
