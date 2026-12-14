# Adoption guide

## 1. Pick your stack example
- Next.js: `examples/nextjs` · React/Vite: `examples/react` · Vue: `examples/vue`
Each example passes `uipact check` with its own `uipact.config.json`.

## 2. Install the gate
GitHub Action (no npm account needed):
```yaml
- uses: uipact/uipact@v0.1.0
  with: { path: ., config: uipact.config.json }
```
CLI from source until npm publish: clone, then `node src/cli.js check . --config uipact.config.json`.
After npm publish: `npx uipact check .` / `npm i -D uipact`.

## 3. Install the agent skill
Copy `skills/uipact/SKILL.md` to your agent's skills directory:
- Claude Code: `.claude/skills/uipact/SKILL.md` (project) or `~/.claude/skills/uipact/SKILL.md`
- Codex: `$CODEX_HOME/skills/uipact/SKILL.md` or your configured skills folder
The skill runs the gate before/after UI work and forbids weakening rules to pass.

## 4. Legacy codebases
`uipact baseline . --output .uipact-baseline.json`, commit it, then check with
`--baseline`. New drift fails; the baseline only shrinks.

## 5. False positives
Suppress one line with a reason, or tune `exclude`/`tokenFiles`/`componentRegistry`.
Report recurring false positives as issues with a minimal fixture — they become tests.

## Maintainer traction plan (honest, no inflated metrics)
1. Dogfood: this repo's CI runs the gate on its examples; publish before/after evidence.
2. Distribution: GitHub Marketplace (live), npm publish, awesome-list PRs
   (klaufel/awesome-design-systems — tools/testing section; awesome-claude-skills /
   awesome-claude-code — skill section; awesome-ai-agents — tooling), each following
   that list's contribution rules and only where UIPact genuinely fits.
3. Evidence: real external installs, issues, and false-positive reports before
   claiming adoption in any program application (OpenAI Codex for OSS, Claude for OSS).
4. Iterate weekly from real findings; never buy stars/downloads or fabricate usage.
