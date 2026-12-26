---
name: design-review
description: "Review one Junk Battle design doc (game brief or design/systems/*.md) for completeness, internal consistency, multiplayer soundness and Babylon.js implementability before code is written. Read-only."
argument-hint: "[path-to-design-doc]"
---

# Design Review (Junk Battle)

Adapted from Claude Code Game Studios `/design-review` (MIT). This skill is read-only: it reports
findings and writes nothing unless the user asks you to save the review.

## 0. Inputs

- Read the target doc. If it is missing, empty or only placeholders, the verdict is
  **NOT ASSESSED**: say what is missing and that `/brainstorm` writes it. Stop there.
- Also read `design/game-brief.md` (pillars, Avoid, Out of scope),
  `.claude/docs/genres/car-combat-arena.md`, and every doc the target lists as a dependency.
  Read big docs by section: grep `^#` first, then read the ranges you need.

## 1. Completeness

For a **system doc**, these sections are required: Overview · Rules · Edge cases · Networking ·
Dependencies · Acceptance criteria. Formulas are also required whenever the system has numbers
(damage, speed, cooldowns, spawn timers). Player fantasy and Tuning knobs are advisory.
For the **game brief**: Pitch, Core loop, Match format, Features (7 or fewer), Out of scope,
Build order.
A heading with no content counts as missing.

## 2. Consistency

- Do the formulas produce the behaviour the text describes? Work through one example by hand
  (for example, time-to-kill with the base weapon against the heaviest car).
- Do any edge cases contradict the rules?
- Does it clash with another system doc, the brief's Avoid list, or the genre-sheet defaults it
  doesn't mean to break?
- If a value is stated in more than one doc (or in `data/*.json`), grep for it everywhere and flag
  any mismatch, with line numbers.

## 3. Multiplayer soundness

- Is the server (or host) authoritative for anything that decides a match: damage, knockouts,
  pickups, score? If anything trusts the client, flag it.
- What is replicated, how often, and is it reliable or unreliable? What is predicted on the
  client and reconciled?
- What happens on disconnect, rejoin, or a player joining mid-match? What happens at 150 ms
  latency and 2% packet loss?
- Are random outcomes seeded or decided by the server?

## 4. Babylon.js implementability

- Is each rule precise enough to code without guessing? Flag hand-waves.
- **Physics**: is it Havok (`@babylonjs/havok`) or custom arcade logic? Collision proxies must be
  primitive or convex shapes, never the visual GLB mesh. Fast projectiles need raycasts or CCD.
- **Rendering**: new shaders are a NodeMaterial, a MaterialPlugin or a ShaderMaterial; outlines and
  toon shading follow the art-direction rules in the genre sheet. Repeated props use instances or
  thin instances. Note the cost in draw calls and particles.
- **Assets**: a GLB under `assets/models/`, low-poly, coming through the Tripo pipeline.
- **Data**: tuning values belong in `data/*.json` with min/max/step, not hard-coded.
- **Acceptance criteria**: each one must be testable (Vitest for pure rules, Playwright through
  `window.game` for in-game behaviour). Quote any vague criterion ("feels good", "works well") and
  suggest a measurable rewrite.

## 5. Output

```
## Design Review: <doc title>
### Completeness: <x>/<n required>   (list missing required sections; advisory gaps separately)
### Dependencies: each listed doc with ✓ exists or ✗ missing
### Required before implementation   (numbered, blocking only)
### Recommended revisions
### Multiplayer risks
### Babylon.js notes                  (APIs, budgets, assets needed)
### Scope signal: S / M / L / XL      (S = one system, no formulas; XL = cross-cutting, new netcode)
### Verdict: APPROVED / NEEDS REVISION / MAJOR REVISION NEEDED / NOT ASSESSED
```

`NOT ASSESSED` means the review couldn't be done; it is never an approval.
Next step: on NEEDS REVISION, offer to make the changes (ask first). On APPROVED, suggest
`/sprint-plan` or start the build. You may also offer to save the review to
`design/reviews/<doc>-<YYYY-MM-DD>.md` (ask first).
