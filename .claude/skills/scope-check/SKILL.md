---
name: scope-check
description: "Detect scope creep against the brief/sprint/system doc, and propose what to cut plus a polish list to finish a milestone. Use for 'any scope creep?', 'what should I cut?', 'how do we finish this?'."
argument-hint: "[brief | sprint-N | <system-name> | cut]"
---

# Scope Check and Cut (Junk Battle)

Merged from Claude Code Game Studios `/scope-check` and `/cut` (MIT). Reading and reporting are
read-only. Only the cut step writes, and only after the user picks.

## 1. Baseline

- `brief` or `cut` (the default): the Features, Out of scope, Avoid and Build order in
  `design/game-brief.md`.
- `sprint-N`: `production/sprints/sprint-NNN.md`.
- `<system>`: `design/systems/<system>.md`.
If the baseline is missing, or has no listed items, the verdict is **NOT ASSESSED**: say what to
write first. Never compute a percentage from zero items.

## 2. Current state

- `git log --oneline` since the baseline date, plus the files changed in `src/`, `data/` and
  `assets/`.
- TODO/FIXME comments in `src/`.
- What actually runs: if `package.json` exists, run `npm run smoke` once and record the result.
If you can't tell the current state (no code, no commits), the verdict is NOT ASSESSED.

## 3. Report

```
## Scope Check: <baseline>
### Planned          (items from the baseline, with status: built / in progress / not started)
### Added            | Item | Commit/source | Justified? | Effort S/M/L |
### Dropped          | Item | Why | Impact |
### Bloat: planned N · added N (+x%) · dropped N · net ±x%
### Risk: schedule / quality / netcode-integration: Low/Med/High, one line each
### Verdict: PASS (≤10%) · CONCERNS (10–25%) · FAIL (>25%) · NOT ASSESSED
```

Typical Junk Battle creep to watch for: extra cars or weapons before one feels good, new modes
before the netcode is stable, cosmetics before the core loop is fun, shader polish before the
frame budget is set.

## 4. Cut proposals (verdict is CONCERNS/FAIL, or the argument is `cut`)

Propose cuts in this order, each with a reason taken from what exists:
1. Not-started items the brief's Out of scope or Avoid already rules out.
2. Built items that fail their acceptance criteria or the smoke run: cut or polish.
3. Not-started items that the Question, Hooks, Core loop or Build order don't need.
Never propose cutting an item the user marked Keep. The user can still name any item.

**Polish list**: build it only from evidence (failing tests, smoke failures, playtest reports in
`production/playtests/`, things the user said). Every row ends with `· from: <source>`.

Show the list, then ask with AskUserQuestion (multi-select): "Cut which? Pick none to cut nothing."
If there's a release goal, also ask for a target date, and propose a feature freeze 70% of the
way from today to that date.

## 5. Write (only after the pick)

Before writing, name every file. Move each cut item from Features to Out of scope as
`- [-] <item> · cut: <reason> (<date>)`, and update `production/polish-list.md`. Commit only if
the user asks. Re-run `/scope-check` after cuts to confirm the verdict improved.

## Rules

- Scope creep means additions with no matching cuts or extra time. Some additions are discovered
  requirements: acknowledge those and keep them.
- Protect the core player experience first: drive, shoot, knock out, rematch.
- Quantify it. "+35% items" is useful; "it feels bigger" is not.
