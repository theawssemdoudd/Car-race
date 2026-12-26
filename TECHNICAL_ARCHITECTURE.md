# AR-RACE-X — Technical Architecture

## 1. High-Level Stack
- **UI Shell**: React 19 + TypeScript + Tailwind CSS v4 (strict RTL/LTR support via `dir` attribute)
- **3D Renderer**: Three.js 0.188 (`WebGLRenderer`, ACES Filmic Tone Mapping, `SRGBColorSpace`, `PCFSoftShadowMap`)
- **Environment Reflections**: `RoomEnvironment` + `PMREMGenerator` (zero external HDR downloads)
- **Audio**: Procedural Web Audio API synthesizer (`src/game/audio.ts`)
- **Persistence**: Typed `localStorage` store (`src/game/storage.ts`) with schema versioning

## 2. Module Responsibilities (15 Specialist Ownership)
| Module | Owner Role(s) | Responsibility |
|---|---|---|
| `src/game/types.ts` | Technical Director, Gameplay Engineer | Shared types, enums, HUD snapshots, replay frames |
| `src/game/i18n.ts` | UI/UX Designer, Frontend Engineer | Arabic (RTL), English (LTR), French (LTR) translations |
| `src/game/vehicles.ts` | Vehicle Artist, Game Director | 14 playable vehicles, 6 chassis styles, customization & upgrade catalogs |
| `src/game/tracks.ts` | Environment Artist, Game Director | 5 spline tracks, 10 career events, 12 achievements, daily challenges |
| `src/game/storage.ts` | Backend Engineer | Player profile, economy, garage state, leaderboards, settings |
| `src/game/textures.ts` | Graphics Engineer | Procedural PBR Canvas textures (albedo, roughness, decals, buildings) |
| `src/game/carModel.ts` | Vehicle Artist, Animation Engineer | Multi-part procedural `THREE.Group` cars, custom parts, lights, police bars |
| `src/game/track.ts` | Environment Artist, Graphics Engineer | Spline road builder, 5 unique biome props, weather/time visuals, water/city |
| `src/game/audio.ts` | Audio Engineer | Engine RPM synth, turbo, drift screech, rain ambience, police siren, SFX |
| `src/game/engine.ts` | Physics, AI, Graphics & Perf Engineers | Fixed-bounded loop, vehicle dynamics, AI/traffic/police, replay, cameras |
| `src/components/*` | UI/UX Designer, Frontend Engineer | Minimap, SpeedGauge, GaragePanel, CareerPanel, SettingsModal |
| `src/App.tsx` | Frontend Engineer, QA Engineer | Orchestration, responsive mobile-first layouts, WebGL error boundary |

## 3. Performance & Software WebGL Strategy
- **GPU Probe**: `detectSoftwareGl()` checks WebGL2 `UNMASKED_RENDERER_WEBGL` for SwiftShader/llvmpipe/softpipe.
- **Pacing**: Uses `requestAnimationFrame` on hardware GPUs and `gl.fenceSync` + `afterDraw` on software WebGL (with safe null-sync fallback for WebGL1).
- **Zero GC in Loop**: Pre-allocated `_vecA.._vecC` and camera vectors plus pooled particle typed arrays (`Float32Array`).
- **Instancing**: Repeated roadside assets (lamp posts, barrier reflectors, trees, rocks, city buildings) use `THREE.InstancedMesh` with `computeBoundingSphere()`.
- **Scalable Quality Presets**:
  - `low`: DPR 1.0, shadows off, reduced weather/smoke particles.
  - `medium`: DPR up to 1.5, shadows on (1024 map), balanced particles.
  - `high`: DPR up to 2.0, shadows on (2048 map), full weather & reflection fidelity.

## 4. Real Multiplayer Integration Blueprint (Future Backend Phase)
Per production rules, AR-RACE-X does **not** fake online multiplayer with local AI. When dedicated server infrastructure is provisioned, the following architecture plugs cleanly into `src/game/engine.ts`:
- **Transport**: WebSocket (Socket.IO or Colyseus) over TLS with server-authoritative tick rate (20–30 Hz).
- **State Sync**: Client sends `{ seq, dt, input }` packets; server validates max acceleration/speed limits (anti-cheat) and broadcasts quantized `{ id, x, y, z, heading, speed, steer, nitro }` snapshots with client-side interpolation + reconciliation.
- **Matchmaking & Rooms**: Room code creation, race invites, lobby track/car vote, and disconnect grace timers.
- **Cloud Persistence**: Firebase Auth + Firestore collections (`profiles/{uid}`, `leaderboards/{trackId_mode}`) replacing `src/game/storage.ts` adapters.

## 5. Memory Management & Disposal
- Every track swap calls `track.dispose()`, clearing all geometries, materials, and instanced buffers.
- Every vehicle swap disposes all car geometries and materials.
- Engine `dispose()` cancels `rAF`/`setTimeout`, removes all DOM/input listeners, closes `AudioContext`, disposes textures/envMap/renderer.
