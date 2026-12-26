---
name: babylon-scaffold
description: "Set up or extend the Junk Battle web project: Vite + TypeScript + Babylon.js (+ Havok, loaders), tuning data in data/*.json, pure-TS rules tested by Vitest, and a window.game test hook driven by Playwright with deterministic stepping. Use when creating the project, adding test/build tooling, or when the threejs-gameplay-systems scaffold would otherwise be used."
argument-hint: "[init | add-tests | check]"
---

# Babylon Scaffold (Junk Battle)

This takes the web-scaffold pattern from Claude Code Game Studios (MIT) and rebuilds it for
Babylon.js. Use it instead of `threejs-gameplay-systems/scripts/create_threejs_game.py`, which
generates a Three.js project.

## Layout

```
index.html                 canvas#game, loads src/main.ts
src/main.ts                Babylon Engine/Scene, input, fixed-step loop, rendering
src/hook.ts                window.game test hook, ?manual=1, ?seed=, injected clock
src/game/rules.ts          pure TS game rules: NO Babylon imports, so Vitest runs them in Node
src/game/*.ts              more pure systems (weapons, damage, match), same rule
src/render/*.ts            Babylon-only code: meshes, materials, VFX, camera
data/config.json           every tuning value: { value, min, max, step }
public/assets/models/*.glb models served by Vite (move from assets/models/, update CLAUDE.md)
tests/unit/*.test.ts       Vitest: rules
tests/e2e/*.spec.ts        Playwright: boot + scripted, same-seed runs through window.game
```

The key split: **simulation in `src/game/` is pure and deterministic, and `src/render/` only reads
it.** That keeps rules testable, supports server-authoritative netcode later (the same `rules.ts`
can run on a Node server), and lets `?manual=1` step the game frame by frame in tests.

## init

Ask before creating files at the repo root. Then:

```bash
npm create vite@latest . -- --template vanilla-ts   # or create files by hand if the dir isn't empty
npm i @babylonjs/core @babylonjs/loaders @babylonjs/havok @babylonjs/inspector
npm i -D typescript vite vitest @playwright/test
npx playwright install chromium
```

Copy the templates in `templates/` into place, keeping their paths (drop the `.tmpl` suffix). That includes `tsconfig.json`, which overwrites the one Vite generates.
Add these scripts to `package.json`:

```json
"dev": "vite", "build": "tsc --noEmit && vite build", "preview": "vite preview --port 4173 --strictPort",
"test:unit": "vitest run", "test:e2e": "playwright test", "test": "npm run test:unit && npm run test:e2e",
"smoke": "playwright test --grep @boot"
```

Then run `npm run build`, `npm run test:unit` and `npm run smoke`, and report the real output.
Finally, update CLAUDE.md's asset paths if you moved `assets/models/` to `public/assets/models/`.

## The test hook (`window.game`)

A canvas is opaque to DOM snapshots, so checks drive the game through this hook:
- `press(code)` / `hold(code, on)`: input, using `KeyboardEvent.code` names.
- `step(n, draw)`: advance n fixed steps (1/60 s each), then render once.
- `state`: a JSON-safe snapshot of the simulation. `scene` is the current screen name.
- `?manual=1`: the render loop doesn't advance the simulation; only `step()` does.
- `?seed=n`: the seed for all gameplay randomness (use the seeded RNG in rules.ts, never `Math.random`).
- `window.GAME_CLOCK`: a clock that tests can inject.

Players never see any of this. Gate debug UI (Inspector, tweak panel) behind `?debug=1` or the
dev build.

## Babylon specifics

- Import from `@babylonjs/core` subpaths (e.g. `@babylonjs/core/Engines/engine`) once bundle size
  matters. The templates use the root import for simplicity.
- Physics: start with the arcade car in `rules.ts` (deterministic, easy to tune and replicate).
  Switch to Havok (`HavokPhysics()` + `new HavokPlugin(true, hk)` + `scene.enablePhysics`) for
  ramps, ragdoll junk and car-to-car impulses. Exclude `@babylonjs/havok` from Vite's
  `optimizeDeps`, as the template does. Havok steps inside `scene.render()` by default. Before
  relying on manual or deterministic stepping, check the current Babylon docs for fixed-timestep
  options (`deterministicLockstep`, physics `setTimeStep`). Don't assume them from memory.
- GLB: `import '@babylonjs/loaders/glTF'`, then
  `await ImportMeshAsync('assets/models/x.glb', scene)` (or `SceneLoader.ImportMeshAsync` on older
  versions). Use separate primitive physics shapes, never the visual mesh.
- Pixel checks in Playwright need `preserveDrawingBuffer: true` on the Engine (it's in the
  template) and software WebGL in CI (`--use-angle=swiftshader`).
- Inspector: `import('@babylonjs/inspector').then(() => scene.debugLayer.show())`, behind `?debug=1`.

## check

Run `npm run build`, `npm run test:unit` and `npm run smoke`, and report the real output. A step
you couldn't run is "not checked", never "passed".

## Verified

On 2026-12-26 the templates were installed in a scratch folder with @babylonjs/core 9.40.0,
@babylonjs/havok 1.3.14, Vite 8.4, Vitest 5.1, Playwright 1.66 and TypeScript 7.1. Results:
`npm run build` passed, Vitest passed 4/4, and Playwright passed 2/2 (boot, and the same-seed
determinism check) on software WebGL. The `'use client'` warning from `@babylonjs/inspector`
during the build is harmless.
