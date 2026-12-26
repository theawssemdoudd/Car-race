# AR-RACE-X — Gameplay Specification

## 1. Core Vehicle Dynamics
- **Arcade-Sim Physics**: Forward velocity + lateral slip vector with speed-sensitive steering curve, weight transfer (pitch on gas/brake, roll on steer), suspension bounce response on kerbs/impacts, and handbrake drift (`Space`) that kicks out the rear and charges Nitro (`Shift` / `E`).
- **Surface Modifiers**:
  - Asphalt (Dry): 100% grip
  - Asphalt (Rain / Wet): 84% lateral grip, longer braking, visible glossy road sheen
  - Apex Kerbs: slight speed drag + chassis shake feedback
  - Guardrails: momentum-preserving tangent bounce + visual spark/damage hit
- **Damage & Recovery**: Collisions deal light damage affecting top speed subtly if heavily worn; players can press `V` (or the HUD Recovery button) at any time to smoothly reset upright onto the racing centerline.

## 2. Game Modes
1. **Circuit Race (`circuit`)**: 3-lap race vs 3 competitive AI racers across Easy / Medium / Hard difficulties. Full lap & checkpoint validation.
2. **Time Trial (`timetrial`)**: Solo time attack against Gold / Silver / Bronze target times.
3. **Drift Challenge (`drift`)**: 90-second scored drift session where sustained angle and speed build a live combo multiplier (`1x` to `5x`).
4. **Police Pursuit (`pursuit`)**: High-speed evasion mode against escalating AI police interceptors (Heat 1 → Heat 3) with flashing lightbars & sirens. Stay out of arrest range to escape and bank pursuit bonus credits!
5. **Free Drive (`freedrive`)**: Relaxed open-track cruising with civilian traffic, live weather/time controls, and no lap pressure.

## 3. Environments
1. **Desert Canyon (`desert`)**: Wide high-speed sandstone sweepers, dunes, rock monoliths, palm groves.
2. **Modern Urban (`city`)**: Neon-lit skyscrapers, illuminated street grids, urban overpasses, fast chicanes.
3. **Coastal Highway (`coast`)**: Turquoise ocean shoreline, beach terrain, lighthouse landmark, coastal palms.
4. **Mountain Roads (`mountain`)**: Technical switchbacks with dramatic elevation changes and pine forests.
5. **Grand Prix Circuit (`circuit`)**: FIA-inspired wide racing track, grandstands, pit garages, tire stacks, fast straights.

## 4. Vehicles, Upgrades & Customization
- **14 Playable Vehicles** across 4 classes: Street, Sport, Muscle, Supercar (6 unique 3D chassis archetypes).
- **6 Performance Upgrades** (Levels 0–3): Engine, Turbo, Brakes, Suspension, Tires, Transmission.
- **Visual Customization**: Body Paint (10 metallic colors), Rims (4 styles), Spoiler (4 styles), Body Kit (Stock / Street / Wide / Track), Decal/Stripe (None / Center / Dual / Side).

## 5. Career, Economy & Replayability
- **Currency (`CR`)**: Earned from races, podium bonuses, drift scores, pursuit evasions, career stars, achievements, and daily challenges.
- **Career Mode**: 10 progressive championship events spanning all 5 tracks, modes, and weather presets.
- **Achievements**: 12 unlockable milestones with credit rewards.
- **Daily Challenges**: 3 rotating goals generated deterministically from the calendar date.
- **Instant Replay**: Ring-buffer captures the latest race and lets players watch the full replay from dynamic camera angles right after finishing.
