# AR-RACE-X — QA Test Plan

## 1. Automated Verification
- `npm run lint` (`tsc --noEmit`): Zero TypeScript errors across all modules.
- `npm run build` (`vite build`): Clean production bundle with zero missing imports or syntax errors.

## 2. Functional Test Checklist
- [ ] All 14 vehicles load, render cleanly, and apply distinct stats in race.
- [ ] All 5 tracks (`desert`, `city`, `coast`, `mountain`, `circuit`) load, generate valid minimaps, and dispose cleanly on switch.
- [ ] All 4 lighting modes (`sunset`, `day`, `night`, `auto`) and 4 weather presets (`clear`, `rain`, `fog`, `dust`) update sky, fog, lighting, road sheen, and particles.
- [ ] All 5 game modes (`circuit`, `timetrial`, `drift`, `pursuit`, `freedrive`) start, track objectives properly, and complete to a Results screen with rewards.
- [ ] Keyboard (`WASD`/Arrows, `Space` drift, `Shift` nitro, `C` camera, `V` recover, `R` restart, `P` pause), touch controls, and Gamepad API respond correctly.
- [ ] Garage drag-to-rotate works smoothly; buying cars, upgrading parts, and changing customization deduct credits, persist to `localStorage`, and reflect on the 3D model immediately.
- [ ] Career events unlock stars and pay rewards; Achievements trigger; Daily Challenges track progress.
- [ ] Instant Replay plays back recorded player movement after a race finishes.
- [ ] Language switch (`AR` / `EN` / `FR`) cleanly flips document direction (`rtl` / `ltr`) without breaking layouts.

## 3. UI & Mobile Usability Criteria
- [ ] No overlapping HUD buttons at `390×844` mobile, `768×1024` tablet, and `1440×900` desktop.
- [ ] Touch targets `>= 44px` on mobile controls.
- [ ] Zero `backdrop-filter` / `backdrop-blur` over the WebGL canvas.
- [ ] WebGL error fallback displays clearly if context creation fails.

## 4. Performance Targets
- Hardware GPU: smooth 60 FPS on `high` / `medium`.
- Weaker / Mobile devices: stable playable frame rate on `low`.
- Software WebGL: non-blocking `afterDraw` pacing with full visual parity.
- Zero unbounded memory growth across repeated track/car switches.
