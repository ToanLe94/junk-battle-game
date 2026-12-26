---
name: brainstorm
description: "Turn a rough idea into a one-page game brief, or explore new directions for Junk Battle (modes, cars, weapons, arenas, power-ups). Use when the user wants ideas, a new mode or feature concept, or to write/refine design/game-brief.md."
argument-hint: "[topic: open | mode | car | weapon | arena | power-up | <free text>]"
---

# Brainstorm (Junk Battle)

Adapted from Claude Code Game Studios `/brainstorm` (MIT). This version is design-only: it writes
markdown and no code. Code is written in Babylon.js later (see `babylon-scaffold`).

Read first:
- `README.md` (the concept) and `design/game-brief.md` if it exists.
- `.claude/docs/genres/car-combat-arena.md`: the genre defaults. Each default has a "Break it
  when" line. Break a default only for a reason the user gives.

## Ask, don't assume

Ask with the AskUserQuestion tool. If it isn't available, list numbered options and end the turn.
A skipped question is not an answer: ask again in plain text.

## Flow A: the game brief (`design/game-brief.md` missing, or the topic is `open`)

1. **Concept**: propose 2 or 3 one-line directions for the core loop of the README concept (for
   example "knockout brawl", "scrap-collection king-of-the-hill", "team ram-ball"). The user picks
   or combines them. This is the one creative question every run asks.
2. **Fill the brief** in conversation, several fields per exchange:
   - **In your words**: everything the user writes, word for word. Never rewrite it, only add to it.
   - **Working title** · **Pitch** (one excited line) · **Controls** (keyboard+mouse and gamepad)
   - **Look**: in the user's words, then the art-direction form from the genre sheet.
   - **Core loop**: the 2–4 steps a player repeats in a match.
   - **Match format, win and lose**: rounds, score, respawn, length.
   - **Online level**: local+bots first, then session multiplayer (server-authoritative). Say
     which is built first.
   - **Question**: what the first playable must answer ("is driving + shooting fun at 60 fps?").
   - **Hooks**: what makes this Junk Battle and not just any car-combat game.
   - **Features**: the short list, each `[ ]`. **More than 7: push back** and propose cuts, which
     go to Out of scope.
   - **Out of scope** · **Avoid** (every "no X" the user says) · **Build order** (riskiest first:
     usually car handling, then a weapon, then netcode)
   - **Kill condition** · **Who it's for / what they feel** · **Games you love / don't**: offer these, don't force them.
   Mark fields the user didn't give as *(guessed)*, or *(provisional)* when they said "you pick".
3. **Show the full brief**, then ask: "May I write this to `design/game-brief.md`?" Write only on
   an explicit yes. If the user asks for changes, show the field before and after, then ask again.
4. **Next step**: suggest `/design-review design/game-brief.md`, then a system doc for the
   riskiest Build-order item.

## Flow B: one feature (`mode`, `car`, `weapon`, `arena`, `power-up`, or free text)

1. Read the brief. Its Avoid, Out of scope and Hooks lines limit the ideas.
2. Propose 3 options. Each gets one line of fantasy, one line of mechanics, a counter-play line
   ("how do you beat it?"), and a rough cost (S/M/L) in Babylon.js terms (new mesh/GLB? new shader?
   new physics shape? new network message?).
3. Once the user picks one, offer to write a system doc to `design/systems/<name>.md` with these
   sections: Overview · Player fantasy · Rules · Formulas · Tuning knobs (they belong in
   `data/*.json`) · Edge cases · Networking (who is authoritative, what is replicated) ·
   Dependencies · Acceptance criteria (testable). Ask before writing.
4. New 3D assets go through the CLAUDE.md pipeline: write a Gemini image prompt; the user
   generates the image; then Tripo MCP turns it into a GLB in `assets/models/`. Never batch
   generation without the user confirming.

## Rules

- Every car, weapon and pickup needs a distinct silhouette and a counter.
- Don't copy a named game's characters, cars, logos or art. A named game guides direction only.
- If the user stops before the write, say the brief or doc was not saved.
