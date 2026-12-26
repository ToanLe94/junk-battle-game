---
name: sprint-plan
description: "Plan a short Junk Battle sprint (1–2 weeks) from the brief's build order, open bugs and the polish list; or update/close the current sprint. Lightweight, solo/small-team friendly."
argument-hint: "[new | status | close]"
---

# Sprint Plan (Junk Battle)

A lightweight version of Claude Code Game Studios `/sprint-plan` (MIT): no director gates, no
story files. Sprints live in `production/sprints/sprint-NNN.md`.

## new

1. Read `design/game-brief.md` (Build order, Features), the last sprint file, `production/polish-list.md`,
   the latest `production/playtests/*`, and `git log --oneline -30`.
2. Ask: sprint length, and hours available. Use the answer as is; don't invent capacity.
3. Propose the **sprint goal** in one sentence that a playtest can verify (for example "2 players +
   2 bots can finish a 3-minute knockout match at 60 fps on a mid laptop").
4. Propose 3–8 tasks, riskiest first. Each task gets:
   `- [ ] <task> · size S/M/L · done when: <testable check> · files: <src/... data/... assets/...>`
   Typical risk order: car handling (Havok vehicle or arcade controller) → one weapon end to end
   → netcode slice → match loop → art pass (toon shader, outlines) → audio → UI polish.
   New 3D assets are tasks too: Gemini prompt → user image → Tripo GLB, confirmed before spending
   credits.
5. If the total size is more than ~80% of capacity, cut from the bottom and say what moved out.
6. Show the plan. Ask: "May I write this to `production/sprints/sprint-NNN.md`?"

## status

Read the current sprint file and the git log. Mark each task done, in progress or not started,
with evidence (a commit, a passing test). Say whether the goal is on track, and which task to
cut if it isn't.

## close

Record what was done, what slipped (and why), and one lesson. Move unfinished tasks to the next
sprint or to Out of scope (ask which). Suggest `/playtest-report` if no playtest happened this
sprint, and `/scope-check sprint-N`.
