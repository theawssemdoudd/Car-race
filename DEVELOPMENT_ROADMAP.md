# AR-RACE-X — Six-Month Production Roadmap

## Studio Overview
- **Product**: AR-RACE-X (evolution of حلبة الغروب / Sunset Circuit)
- **Engine**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Three.js 0.188 (100% procedural WebGL & Web Audio, zero external asset 404 risk)
- **Target Platforms**: Desktop & Mobile browsers (RTL Arabic, LTR English, LTR French)

## Phase 0 — Technical Audit (Completed)
- Audited existing codebase (`src/game/{engine,track,carModel,textures,audio,types}.ts`, `src/components/{Minimap,SpeedGauge}.tsx`, `src/App.tsx`).
- Verified clean build (`vite build`) and TypeScript strict check (`tsc --noEmit`).
- Preserved: `isSoftwareGl` guard + `afterDraw` pacing, `RoomEnvironment` PMREM studio reflections, procedural Canvas PBR textures, Web Audio engine synthesizer, spline track framework, and SVG minimap.
- Created architecture, gameplay, QA, and changelog documentation.

## Month 1 — Core Engine & Driving Foundation
- [x] Acceleration, braking, reverse, handbrake, nitro boost, speed-dependent steering
- [x] Weight transfer (pitch/roll), suspension compression visuals, surface grip (dry/wet/kerb)
- [x] Drift mechanics with lateral slip, tire smoke, and nitro charge loop
- [x] Collision response, vehicle damage state, instant track recovery (`V` key / button)
- [x] Multi-mode camera system (Chase, Hood, Overview, Garage Orbit, Replay) with smooth damping & shake
- [x] Keyboard, touch controls, Gamepad API support, and optional DeviceOrientation tilt steering

## Month 2 — Graphics & 5 Distinct World Environments
- [x] Upgraded multi-part vehicle models (6 distinct chassis silhouettes, clearcoat metallic paint, custom rims/spoilers/body kits/decals, working headlights/brake lights/nitro flames, police lightbar)
- [x] 5 distinct environments:
  1. Desert Canyon (`desert`)
  2. Modern Urban City (`city`)
  3. Coastal Highway (`coast`)
  4. Mountain Switchbacks (`mountain`)
  5. Grand Prix Circuit (`circuit`)
- [x] Dynamic Day/Night cycle (`sunset`, `day`, `night`, `auto`)
- [x] Dynamic Weather (`clear`, `rain` with wet-road sheen & rain streaks, `fog`, `dust` storm)
- [x] Environmental particles, roadside props, buildings, ocean shoreline, grandstands, pit garages

## Month 3 — Gameplay Modes & AI Systems
- [x] Competitive Racing AI with Easy / Medium / Hard difficulties, racing line offsets, corner braking, overtaking, and recovery (no teleportation or impossible physics)
- [x] Police Pursuit AI (escalating Heat 1–3, flashing lightbars, interception steering, bust meter, escape timer, pursuit score)
- [x] Civilian Traffic AI (lane following, speed variation, collision reactions)
- [x] 5 Playable Modes: Circuit Race, Time Trial, Drift Challenge, Police Pursuit, Free Drive
- [x] Race countdown, lap/checkpoint tracking, results screen, rewards, and in-race **Replay System**

## Month 4 — Cars, Garage, Career & Economy
- [x] 14 distinct playable vehicles across 4 classes (Street, Sport, Muscle, Supercar)
- [x] Full visual customization (paint, rims, spoilers, body kits, decals)
- [x] 6 performance upgrade paths (Engine, Turbo, Brakes, Suspension, Tires, Transmission)
- [x] Interactive 3D Garage with drag-to-rotate inspection and live stat comparisons
- [x] Career Mode (10 progressive championship events with star ratings & payouts)
- [x] Economy (`CR` currency, unlock/buy flow, rewards, 12 Achievements, 3 Daily Challenges)

## Month 5 — Advanced Systems & Localization
- [x] Persistent Player Profile, Stats, Achievements, Local Leaderboards (`localStorage`)
- [x] Full 3-language localization: **Arabic (RTL)**, **English (LTR)**, **French (LTR)**
- [x] Real multiplayer architecture documented in `TECHNICAL_ARCHITECTURE.md` (no fake local-AI multiplayer)

## Month 6 — Polish, Performance & Release
- [x] Scalable Graphics Quality (`low`, `medium`, `high`) adjusting DPR, shadows, particles, and weather density
- [x] Mobile-first HUD with non-overlapping touch controls and responsive panels
- [x] Pause menu, settings, controls guide, credits, error handling, WebGL fallback
- [x] Production build & TypeScript verification
