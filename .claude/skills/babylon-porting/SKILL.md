---
name: babylon-porting
description: "Translate advice or code from the threejs-* skills (graphics, VFX, gameplay, UI, debug, QA, audio) into Babylon.js for Junk Battle. Use whenever a threejs-* skill is loaded, or when porting a Three.js technique, shader, or API to Babylon."
---

# Three.js → Babylon.js porting guide (Junk Battle)

The `threejs-*` skills in this repo are kept for their **design, art-direction and process**
knowledge. Their code targets Three.js. Load this skill alongside any of them and port as you go.
Check uncertain API names against the Babylon docs (doc.babylonjs.com) for the installed
version (`npm ls @babylonjs/core`). Don't trust memory for APIs added or renamed recently.

## Per-skill notes

| Skill | Use | Ignore / replace |
| --- | --- | --- |
| `threejs-game-director` | Scope rules, the phase order (loop → look → VFX → UI → perf → QA), the evidence discipline | Its routing to `threejs-3d-generator` and `threejs-image-generator` (both removed). Assets follow the CLAUDE.md pipeline: Gemini app → Tripo MCP → GLB. `probe_asset_credentials.sh` doesn't apply. |
| `threejs-gameplay-systems` | Design briefs, core loop, game feel (`game-feel.md`: hitstop, trauma shake, FOV punch), `genre-design.md`, camera and input design | `create_threejs_game.py` and `assets/threejs-vite-game` → use `babylon-scaffold`. Physics ladder: prefer **Havok** (`@babylonjs/havok`, first-class in Babylon) over Rapier/cannon-es; custom arcade logic stays the first rung. |
| `threejs-aaa-graphics-builder` | Art-direction critique, the 10-category visual scorecard, render budgets, lighting principles, PBR/material thinking | `onBeforeCompile` shader injection → `MaterialPluginBase` (or NodeMaterial / ShaderMaterial). See the mapping table below. |
| `threejs-aaa-vfx-builder` | 5-beat choreography, silhouette variety, timing, the zero-allocation rule, selective bloom | `assets/vfx-kit/*.ts` imports three: don't import it, port the ideas instead. |
| `threejs-game-ui-designer` | All of it. DOM HUD/menus are engine-neutral | Prefer a DOM overlay for menus. Babylon GUI (`AdvancedDynamicTexture`) fits in-world labels (name tags, damage numbers). |
| `threejs-debug-profiler` | The method (reproduce → measure → fix root cause → verify) and the NaN and blank-canvas checklists | `renderer.info` → `SceneInstrumentation`/`EngineInstrumentation`, `engine.getFps()`, the Inspector (`scene.debugLayer.show()`) and Spector.js. |
| `threejs-qa-release` | Release checklist, playtest-bot idea, visual-regression approach, mobile checks | `inspect-threejs-canvas.mjs` expects `window.__THREE_GAME_TEST_HOOKS__`. Our hook is `window.game` (`babylon-scaffold`). Use our Playwright specs, or alias the hook if you want that script. |
| `threejs-audio-generator` | Prompt patterns, the audio matrix, event-to-sound mapping, "one sound first, then the batch" | Its Python script and its Three.js runtime. Sounds are made with `npm run sfx` from `tools/sfx.json` and played by `src/audio/` through Web Audio directly, without Babylon's audio engine. See `design/systems/effects.md`. |

## API mapping

| Three.js | Babylon.js |
| --- | --- |
| `WebGLRenderer` | `Engine` (WebGL2) / `WebGPUEngine`; `engine.runRenderLoop(() => scene.render())` |
| `Scene`, `PerspectiveCamera` | `Scene`; `UniversalCamera` / `FreeCamera`, `ArcRotateCamera`, `FollowCamera` (or a manual chase camera, as in the scaffold) |
| `Mesh(geometry, material)` | `MeshBuilder.CreateBox/Sphere/...`; `Mesh` + `VertexData` for custom geometry |
| `MeshStandardMaterial` | `PBRMaterial` (or `PBRMetallicRoughnessMaterial`); `StandardMaterial` for cheap, unlit-ish looks |
| `MeshToonMaterial` / toon ramp | `NodeMaterial` with a stepped NdotL, a `MaterialPluginBase` that quantizes lighting, or `CellMaterial` from `@babylonjs/materials` for a quick start |
| `ShaderMaterial` / `RawShaderMaterial` | `ShaderMaterial` (GLSL via `Effect.ShadersStore`) or `NodeMaterial` (visual graph, exportable as JSON or code) |
| `material.onBeforeCompile` | `MaterialPluginBase` (inject into PBR/Standard shaders) |
| Outline pass / inverted hull | `mesh.renderOutline = true` + `outlineWidth/outlineColor`; `EdgesRenderer`; inverted-hull clone with `sideOrientation`; or a depth/normal edge post-process |
| `EffectComposer` + passes | `DefaultRenderingPipeline` (bloom, FXAA, tone mapping, chromatic aberration, grain), `PostProcess` for custom passes, `PostProcessRenderPipeline` |
| `UnrealBloomPass` (selective) | `GlowLayer` (per-mesh include/exclude, emissive-driven) or pipeline bloom with an HDR threshold |
| `DepthTexture` (soft particles, rims) | `scene.enableDepthRenderer()` → `getDepthMap()`; `GeometryBufferRenderer` / `PrePassRenderer` for normals |
| `Points` / custom particle meshes | `ParticleSystem`, `GPUParticleSystem`, `SolidParticleSystem` (mesh particles), Node Particle Editor where available |
| Trails / ribbons | `TrailMesh`; custom ribbons via `MeshBuilder.CreateRibbon` (updatable) |
| `InstancedMesh` | `mesh.createInstance()` or thin instances (`thinInstanceAdd`, the fastest) |
| `LOD` | `mesh.addLODLevel(distance, mesh)` |
| `GLTFLoader` | `import '@babylonjs/loaders/glTF'` + `ImportMeshAsync` / `LoadAssetContainerAsync` (`SceneLoader.*Async` on older versions) |
| `AnimationMixer` | `AnimationGroup` (from glTF), `scene.beginAnimation` |
| `Raycaster` | `scene.pickWithRay(ray)`, `scene.pick(x, y)`; physics raycast `physicsEngine.raycastToRef` (Havok) |
| `Clock` / delta | `engine.getDeltaTime()` (ms). For gameplay, use our fixed-step loop instead |
| `ShadowMap` | `ShadowGenerator` / `CascadedShadowGenerator`; mark casters with `addShadowCaster`, receivers with `receiveShadows` |
| `Fog` | `scene.fogMode`, `fogColor`, `fogDensity` |
| `CubeTexture` env / PMREM | `scene.environmentTexture = CubeTexture.CreateFromPrefilteredData('x.env')`; `scene.createDefaultEnvironment()` |
| `CSS2DRenderer` labels | Babylon GUI `AdvancedDynamicTexture.CreateFullscreenUI` + `linkWithMesh`, or a DOM overlay projected with `Vector3.Project` |
| Rapier / cannon-es | Havok: `PhysicsAggregate` (quick) or `PhysicsBody` + `PhysicsShape*` (control) |

## Junk Battle look: cartoon + anime shaders

- Toon: a 2–3 band ramp on NdotL plus a rim term (`1 - NdotV`, raised to a power), with a specular
  highlight snapped to a hard band. Build it as a NodeMaterial for fast iteration, then freeze it
  to a ShaderMaterial or plugin if perf demands.
- Outlines on cars and pickups only. Start with `renderOutline`; move to an inverted hull for
  thickness control.
- Impact frames and speed lines: a full-screen `PostProcess` toggled for 2–4 frames on big hits.
  Speed lines are a radial-noise PostProcess scaled by the car's speed.
- Selective glow: `GlowLayer` with an `includedOnlyMeshes` list (projectiles, pickups, boost
  flames).
- Budget it, and measure with SceneInstrumentation before polishing.
