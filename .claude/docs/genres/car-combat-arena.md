# Genre sheet: car-combat arena (Junk Battle)

The design defaults for Junk Battle, combined from the racing, competitive-multiplayer,
twin-stick-shooter and arcade-sports sheets in `source/` (Claude Code Game Studios, MIT).
Each default has a **Why** and a **Break it when**: keep the default unless the brief gives a reason.
The design skills (`brainstorm`, `design-review`, `balance-check`, `playtest-report`) read this file.

**Camera:** chase camera behind the car, slightly raised, leading toward where you aim. Offer a
higher three-quarter view as an option when the arena is crowded.
**Online:** real multiplayer is the goal (see README). Until the netcode exists, bots fill empty
seats and are named as bots. Treat lag as a variable to design for, not something to hide.

## Match defaults

- **short-rounds**: a match is 3–5 minutes, first to N knockouts or the most when the clock runs
  out. The score stays on screen, and a rematch is one key away. Why: losing leads straight to
  another try. Break it when: a battle-royale or survival format is chosen on purpose.
- **fair-arena**: a mirrored or rotationally symmetric arena with loops, ramps and cover. Everyone
  starts equal, and you respawn away from whoever knocked you out. Why: wins come from driving
  better, not from spawn luck. Break it when: an asymmetric mode (one juggernaut vs many) is the
  point.
- **bot-rivals**: bots react after a human-like delay, miss sometimes, and never see through walls.
  Why: one player still gets a real match. Break it when: the mode is local-only party play.
- **catch-up-light**: trailing players get slightly better pickups, never free kills. Why: matches
  stay close without punishing skill. Break it when: a ranked or strict mode is chosen.

## Driving feel

- **easy-drift**: steering is quick but smoothed. Holding drift starts a slide that is easy to keep
  and easy to leave, and drifting builds boost. Why: a corner is a choice, not a spin you suffer.
- **brake-to-turn**: braking slows hard, and slower cars turn tighter. Why: a corner you can't slow
  down for is a wall.
- **quick-reset**: if you flip or get stuck, one key puts you back on your wheels, facing a
  sensible way. Why: a crash costs seconds, not the match.
- **speed-shows**: field of view widens and wind and engine pitch rise with speed. Reduced-motion
  mode turns this down. Why: you feel speed without the car handling worse.
- **weight-classes**: light cars are nimble and fragile, heavy ones slow and hit hard. Each class
  has its own silhouette. Why: car choice is a readable playstyle.

## Combat feel

- **move-and-aim**: driving and aiming are separate jobs. Mouse or right stick aims the turret,
  with gentle aim assist on gamepad only. Why: dodging and shooting at the same time is the skill.
- **who-hit-who**: every hit shows who landed it (the hitter's colour flashes, a kill feed line), and
  a knockout has its own sound. Why: a death teaches you something and is never a mystery.
- **gun-kick**: muzzle flash, a small recoil impulse on the car, and big, readable projectiles.
  Why: weapons feel strong without numbers on screen.
- **ram-damage**: collision damage scales with relative speed and mass, and the faster car takes
  less. Why: ramming is a real tactic and fits the junk theme.
- **dodge-and-punish**: a short boost or hop dodge beats a timed attack and leaves the attacker open
  for a moment. Why: the better player wins exchanges.
- **telegraphed-power-ups**: pickups spawn on a visible timer at fixed spots, and a big pickup
  announces itself. Why: fights happen over map control, not luck.
- **match-point**: when someone is one knockout from winning, the screen says so and the music
  rises. Why: the end of a close match is its best moment.

## Art direction (from the README: colourful cartoon, anime-inspired shaders)

- **Mood:** loud, scrappy, joyful junkyard brawl.
- **Shapes:** chunky, exaggerated cars built from recognisable junk (bathtubs, shopping carts,
  oil drums). Every car class has a unique outline at play size.
- **Values:** cars and projectiles are the brightest and most saturated. The arena sits in a
  narrower, slightly desaturated range.
- **Palette:** each player gets a team hue, with rust/orange as the world accent. Shadows shift
  cool (blue-violet) and lights shift warm.
- **Rules:** one toon ramp (2–3 bands), one outline rule (inverted hull or edge render on cars and
  pickups only), rim light on cars, and selective glow on projectiles and pickups.
- **Signature:** pick one and keep it. Suggestions: speed lines and impact frames on big hits, or
  hand-drawn smoke puffs.
- **Not a copy:** a named reference game guides the direction only. Its characters, cars and
  logos stay its owner's.

## Later, not in the first playable

Matchmaking, ranks and seasons · anti-cheat · replays and kill cam · car customisation and
unlocks · deformable cars · split-screen · more arenas and modes. Each needs its own design doc
and a `scope-check` before work starts.
