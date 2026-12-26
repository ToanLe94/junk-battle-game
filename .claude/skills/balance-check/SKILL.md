---
name: balance-check
description: "Find balance outliers and degenerate strategies in Junk Battle's cars, weapons, power-ups, ramming and match economy, using the tuning data (data/*.json) and the design docs. Use for 'check balance', 'is this weapon OP', TTK/DPS questions."
argument-hint: "[cars | weapons | power-ups | ramming | match | path-to-data-file]"
---

# Balance Check (Junk Battle)

Adapted from Claude Code Game Studios `/balance-check` (MIT).

## Rule 0: no data means NOT ASSESSED

List the inputs you need and mark each FOUND or ABSENT. If a section's input is absent, that
section is `NOT ASSESSED: NO DATA`. Don't estimate it, and don't fill it in from an adjacent file.
A clean result on missing data is a false pass. If every input is absent, stop and say what is
missing (data comes from the game code, targets come from `/brainstorm` or system docs).

## 1. Domain and inputs

Get the domain from the argument, or ask. Read:
- **Data**: `data/*.json` (tuning values with value/min/max/step), plus any constants in `src/`
  that should have been data (flag those).
- **Targets**: `design/systems/*.md` (Formulas, Tuning knobs), `design/game-brief.md` (match
  length, feel), and `design/balance/` if it exists.

## 2. Compare to targets

Compare each value with its stated target. A value outside its target is an outlier. A value with
no target is listed as `no stated range: not judged`, never as fine.

## 3. Domain checks

- **Cars**: compare speed, acceleration, turn rate, mass and HP per class. Is any car better on
  every axis (dominant)? Does each class have a counter? Does a heavier car turn too fast for its
  weight?
- **Weapons**: DPS, burst, time-to-kill (TTK) against each car class, effective range, projectile
  speed against car top speed (can it hit a strafing car at all?), and ammo/cooldown uptime. Flag
  any TTK under ~1.5 s (no time to react) or over ~10 s (fights drag) unless the design says
  otherwise. Flag any weapon that is best at every range.
- **Ramming**: damage = f(relative speed, mass). Can a heavy car one-shot at boost speed? Is
  ramming strictly better than shooting?
- **Power-ups**: compare spawn timers, durations and stacking. Can one player chain-hold the best
  pickup? Is catch-up only gentle (trailing players get better odds, never free kills)? Does any
  pickup do nothing in some situation?
- **Match**: compute expected knockouts per minute for the match length. Check respawn time and
  invulnerability. Check for spawn-camping risk and snowballing (does the leader get stronger?).
- **Network fairness**: do hit windows or lag compensation favour high-ping players beyond
  ~150 ms?

Show the maths in a small table, and give formulas with numbers plugged in.

## 4. Report

```
## Balance Check: <domain>
### Data sources            (every file read)
### Health: CRITICAL ISSUES / CONCERNS / NOT ASSESSED / HEALTHY
### Outliers                | Item | Target | Actual | Issue |
### Degenerate strategies
### Key numbers             (TTK / DPS / speed tables)
### Recommendations         | Priority | Issue | Fix (exact value change) | Impact |
### Not judged              (values with no stated target)
```

Pick the verdict from the worst finding:
- **CRITICAL ISSUES**: a dominant option, an unkillable state, or a snowball with no brake.
- **CONCERNS**: outliers that tuning can fix.
- **NOT ASSESSED**: missing data or targets.
- **HEALTHY**: everything was judged and passed.

## 5. Next

Offer: (A) fix the top issue now by editing `data/*.json`, then re-run the affected check;
(B) save to `design/balance/balance-<domain>-<YYYY-MM-DD>.md`; (C) stop. Ask before writing.
If a fix changes a value a design doc states, update that doc too, or flag it.
