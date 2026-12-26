---
name: playtest-report
description: "Create a Junk Battle playtest report template, or turn raw playtest notes into a structured report routed to design changes, balance, bugs and polish. Use after someone plays a build."
argument-hint: "[new | analyze <path-to-notes>]"
---

# Playtest Report (Junk Battle)

Adapted from Claude Code Game Studios `/playtest-report` (MIT).

No argument: ask "New blank template, or analyze notes (give the path)?"

## new: output this template (save nothing)

```markdown
# Playtest: <YYYY-MM-DD> · <tester>
## Session
- Build: <commit> · Browser/GPU: <e.g. Chrome 1xx / RTX / integrated> · Avg FPS: <n>
- Input: KB+M / gamepad · Players: <humans> + <bots> · Network: local / LAN / online, ping <ms>
- Mode / arena / car(s) used · Duration · First time or returning
## Test focus
## First 2 minutes
- Understood the goal? Controls? How to shoot / boost / drift / reset? (Yes/No/Partly)
- Emotion: engaged / confused / bored / frustrated / excited
## Driving feel        (too floaty / too twitchy / good; drift; jumps; flips and reset)
## Combat feel         (hits readable? who-hit-who clear? TTK too fast/slow? ramming?)
## Power-ups           (noticed? fought over? any useless or overpowered?)
## Network feel        (rubber-banding, hits that didn't count, desync)
## What worked · Pain points (H/M/L) · Confusion · Moments of delight
## Bugs                | # | What happened | Severity | Repro steps |
## Numbers (if logged) knockouts, deaths by cause, pickups taken, match length
## Overall             play again? difficulty · pacing · match length
## Top 3 priorities
```

## analyze <path>

1. Read the notes, `design/game-brief.md` and the related `design/systems/*.md`.
2. Fill in the template. A crash, an FPS drop, a softlock or a desync is a **bug**, not a pain
   point. Flag anything that contradicts what the design intended, quoting the doc line.
3. Route each finding:
   - **Design change** (fun, confusion, broken mechanic): edit the system doc, then `/design-review`.
   - **Balance** (numbers feel off): `/balance-check <domain>`.
   - **Bug**: list it with repro steps. Offer to reproduce it in a Playwright test through
     `window.game`.
   - **Polish**: add it to `production/polish-list.md` with `· from: playtest <date>`.
   - **Performance** (low FPS, hitches): profile with the Babylon Inspector (`scene.debugLayer`)
     and SceneInstrumentation; see `babylon-porting` for the debug-profiler notes.
4. Ask: "May I write this to `production/playtests/playtest-<date>-<tester>.md`?" Write only on yes.

The person playing is the real test. Never invent observations the notes don't contain.
