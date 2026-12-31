# AURÉVOLT DRIVE — Engineering & Quality Registers

**Studio:** SOOBAN TALHA TECHNOLOGIES  
**Date:** 2026-12-31  
**Stack Preserved:** TypeScript + Vite 7 + Three.js 0.180.0 + WebGL 2 + Meshopt/KTX2 + Web Audio DSP (no unnecessary engine migration)

---

## Reference Technology Evaluation (Part 1 — Godot-Oriented Stack vs Browser Reality)

| Technology | Role | Browser / Three.js Compatibility | Decision | Equivalent / Active System |
|---|---|---|---|---|
| **Jolt Physics** | Rigid-body & vehicle dynamics | WASM port exists (`jolt-physics`), adds ~1–2 MB runtime + migration risk | **Deferred (not installed)** | Custom 120 Hz fixed-timestep solver (`src/vehicle.ts`) with asymmetric rebound damping, load-sensitive µ, RPM/ratio engine braking, anti-roll bars, Ackermann steering & sliding collision recovery — **59/59 tests passing** |
| **Terrain3D** | Multi-resolution terrain clipmaps & painting | Godot C++ GDExtension — **incompatible** with Three.js | **Alternative used** | Worker-streamed chunked heightfield tiles (`src/terrain.ts`), triplanar rock strata, moisture/snow/sand/grass/cliff shader blending & 2K/4K trail streaming (`src/world.ts`) |
| **Effekseer** | Complex particle / VFX runtime | WASM/WebGL port exists (`EffekseerForWebGL`), heavy runtime for dust/rain | **Alternative used** | Pooled Three.js `Points` VFX (`src/render.ts`) with custom GLSL rain streaks, surface-driven dust/gravel/mud/snow/wet spray, asphalt skid smoke & waterfall mist |
| **Voxel Tools** | Volumetric editable terrain & caves | Godot C++ module — **incompatible** with Three.js | **Not needed** | Static sculpted heightfields, carved road/forecourt pads, road tunnels & scanned `rock_07.glb` outcrops |
| **Recast Navigation** | Pedestrian navmesh / crowd pathfinding | WASM port exists (`recast-navigation-js`); **not** lane-aware vehicle AI | **Alternative used** | Purpose-built road-graph traffic AI (`src/traffic.ts`) supporting lane tracking, curve braking, toll slowdowns, signals, passing/overtaking, following distances & parking stops |
| **ozz-animation** | Skeletal character animation blending | WASM feasible, zero animated character/animal models in project | **Not needed** | Lightweight Three.js rig transforms for wheels, calipers, steering wheels, gauges, wipers/indicators & animated toll barriers |

---

## 1. Asset Acquisition & 2. License Register

| Asset | Category | Source | Licence | Resolution / Format | Integrated In |
|---|---|---|---|---|---|
| `asphalt_02`, `asphalt_floor`, `gravel_road`, `forest_floor`, `grass_path_2` | Roads & Off-Road | Poly Haven | CC0 | `_s` / 2K / 4K WebP + KTX2 | `src/world.ts` |
| `rock_face_03`, `rock_face_04`, `aerial_rocks_02`, `rock_07.glb` | Terrain & Cliffs | Poly Haven | CC0 | 2K WebP + KTX2 / GLB | `src/world.ts` |
| `medieval_blocks_05`, `brown_planks_07`, `clay_roof_tiles`, `cobblestone_floor_01`, `red_brick` | Village | Poly Haven | CC0 | `_s` / 2K WebP | `src/riviera.ts`, `src/land.ts` |
| `leafy_grass`, `pine`, `twigs`, `bark`, `coast_sand_01`, `snow_02` | Vegetation / Coast / Snow | Poly Haven | CC0 | WebP / KTX2 | `src/foliage.ts`, `src/world.ts` |
| `kloppenheim_06_puresky_hdri.hdr`, `gornergrat_8k.webp`, `brienz.webp` | Sky & HDRI | Poly Haven / Wikimedia | CC0 / CC BY-SA 3.0 / 4.0 | HDR + up to 8K WebP | `src/render.ts`, `src/clouds.ts` |
| `toll_plaza.glb` (+ `-drive`), `gas_station.glb` (+ `-drive`) | Infrastructure | Sketchfab (Ram Surya / sherif shawky) | CC-BY-4.0 / Standard | GLB (Meshopt) | `src/world.ts` (3 tolls, 6 fuel stops) |
| `defender.glb`, `fortuner.glb` (+ `-mobile`, `-traffic`) | Vehicles | Sketchfab (geyges / Asadawut.Kaewma) | Standard / CC-BY-4.0 | GLB (rigged) | `src/car.ts`, `src/fleet.ts` |
| `r8.glb`, `tourer.glb` (+ `-far`) | Vehicle / Traffic | Supplied OBJ* | *Unverified commercial rights | GLB | `src/car.ts`, `src/fleet.ts` |
| `montclair*.mp3`, `altis*.mp3`, `veloce*.mp3`, `summit.mp3` + Web Audio DSP | Audio | Freesound + Original DSP | CC0 / CC-BY-4.0 / Original | MP3 + Web Audio | `src/audio.ts` |

*(No external CDN assets could be downloaded inside this offline sandbox; existing verified `public/` assets were optimized and documented in `public/ASSET_MANIFEST.md`.)*

---

## 3–8. Defect Registers (Physics, Roads, Graphics, NPCs, Audio, Performance)

| ID | System | File / Location | Severity | Root Cause | Fix Applied | Verification |
|---|---|---|---|---|---|---|
| PHY-01 | Physics | `src/vehicle.ts` | High | Symmetric damper, linear grip, flat coast decel | `1.42×` rebound damping, load-sensitive µ, RPM/ratio engine braking, hydro drag, caster centering | `59/59` unit tests passed |
| RD-01 | Roads / Props | `src/settlement.ts:52` | Critical | `lamp()` placed a street lamp on `s=13248` gas forecourt | Guarded `lamp()` against `gasForecourt` & `tollBulge` | `13-clean-fuel-fixed.png` verified clear |
| RD-02 | Roads / POIs | `src/land.ts:556` | High | `MOUNTAIN_POIS` roofs/rails/tents ignored `-p.a` rotation & center Y | Applied local-space `-p.a` transform + `groundMin()` foundations | `59/59` tests passed |
| RD-03 | Terrain Props | `src/land.ts`, `src/settlement.ts` | High | Steep-bank rocks & trees sampled single-center Y | Added `groundMin()` / `groundSlope()` helpers; skipped sheer overhangs | `14-clean-summit-fixed.png` clean |
| RD-04 | Spawn | `src/main.ts:1328` | Medium | `?go=summit` spawned at `d=98` beside `Eagle Summit` track | Centered spawn at `(9735, 104)` | `14-clean-summit-fixed.png` flat & centered |
| GFX-01 | PBR / Perf | `src/world.ts:219` | High | `upgradeTrails()` ignored `MOUNTAIN_BRANCHES` & leaked `m` | Checked all 10 branches & added `m.dispose()` | `04-fortuner-village-drive.png` sharp cobbles |
| GFX-02 | Weather / VFX | `src/world.ts:495`, `src/render.ts:617` | Medium | Dry mud in rain; spray stopped instantly when rain paused; no skid smoke or waterfall mist | Added `wet` mud shader, persistent `this.wet > 0.22` spray, asphalt skid smoke & `Chute Blanche` mist | Tested in `qa-npc-and-rain.mjs` |
| NPC-01 | NPC Logos | `src/car.ts:69`, `src/fleet.ts:45` | High | `altisBadges` 3 mm offset lacked `transparent` & `polygonOffset` (Z-fighting); `tourer.glb` NPCs had zero front/rear `crest.svg` badges or plates | Bumped `altisBadges` clearance to 1.4 cm, added `polygonOffset` + `transparent`, mounted raycasted front/rear dark-backed `crest.svg` emblems + `AURÉVOLT` plates on every `tourer` NPC | Verified in `final-qa/` captures |
| AUD-01 | Audio | `src/audio.ts` | Medium | Fixed `904 Hz` loose-surface filter; no ambient world bed | Dynamic per-surface frequency sweep + positional surf, waterfall, rain, breeze + diesel turbo chirp / V10 burble | Build clean; real-speaker listening recommended |
| UI-01 | HUD / Map / Mobile | `src/ui.ts`, `src/apex.css` | High | Button `clip-path` squared minimap; map card overlapped canvas; mobile setup dropdowns crushed & landscape clipped | Restored circular radar minimap, docked preview card in `.map-side`, fixed nearest `Port Azur` fuel routing (`80 m`), fixed portrait/landscape setup modal | Verified across 5 viewports (`ISSUES: 0`, `ERRORS: 0`) |
| RD-05 | Roads / Overlooks | `src/terrain.ts:184`, `src/settlement.ts` | Critical | `Cap Rouge` (`s=23840`) cliffside parking pad floated `3.5–6.9 m` above terrain (`Les Galets` `0.7 m`) | Expanded flat `padOuter` shelf + 10 m outer blend (`coast` included) and added solid stone retaining embankment walls under all 8 overlooks | Overlook scan: all 8 ≤ `0.16 m`; verified in `10b-cap-rouge-wheels.png` |
| RD-06 | Viaduct / Bridges | `src/land.ts:180–242` | Critical | `Serein Scenic Spur` (`s=480..912`) lacked underside girder thickness & piers for `5.0 < b <= 10.4` (looked floating over lake) | Added continuous masonry deck girder underside & full-height `24 m` piers every `24 m` (`b > 5.2`); `22 m` piers on main bridges | Verified solid in `11-serein-spur-fixed.png`, `12-pont-de-roche.png`, `13b-viaduc-marin-coast-fixed.png` |
| RD-07 | Steep Props / Spawn | `src/land.ts:280,333`, `src/terrain.ts:309`, `src/main.ts:1393` | Medium | Steep hillside spruce billboards floated at edges; `?go=summit` spawned beside wooden deck post | Tightened slope limit (`0.58` / `0.85` / `0.82`) + wider `groundMin()` neighbor anchors; shifted `?go=summit` to `d: 102.6` | Verified in `08b-photo-mode-trees-fixed.png` & `17b-eagle-summit-fixed.png` |
| NPC-02 | NPC Grounding | `src/fleet.ts:119`, `src/world.ts:1061` | Medium | `tourer.glb` low-profile tires sat slightly low (`y=0.025`) with contact shadow plane at `y=0.05` | Raised `tourer.glb` to `y=0.075` and dropped shadow plane to `y=0.02` | Build + `59/59` tests passed (re-check passing red `tourer` visually next drive) |
| PERF-01 | Startup & Smoothness | `src/world.ts:39–67`, `src/render.ts:490–502`, `src/car.ts` | High | `~13.5 MB` of 2K WebP textures fired at once during boot + synchronous `r.compile()` stalled splash; headlight toggle recompiled `NUM_SPOT_LIGHTS` | Staggered 2K upgrades into a FIFO queue (`3400 ms` delay, `320 ms` gap), deferred `warmAllCars` past splash, kept SpotLights permanent (`.intensity` toggle) | `profile-boot.mjs`: `tSetup` **`12,359 → 5,727 ms` (`2.16×` faster)**, `tBootGone` **`12,921 → 6,542 ms` (`1.98×` faster)**; `bench-switch-and-lights.mjs`: lights `21.3 ms`, car switch `19.0 ms` |
| OPEN-01 | Coast Seam (Open) | `src/terrain.ts:177–226` | Low | Green coastal headland past `Viaduc Marin` (`s≈21060..21150`) retains a sharp rectangular edge where `cutSea` meets `coast()` | Applied `bayPinch` cove taper (partial softening); road itself is solid & level | Documented openly for future terrain smoothing pass |
