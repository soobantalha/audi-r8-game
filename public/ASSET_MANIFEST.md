# AURÉVOLT DRIVE — Verified Asset Manifest

**Studio:** SOOBAN TALHA TECHNOLOGIES  
**Last Verified:** 2026-12-31  
**Note:** Only assets physically present in `public/` and wired into `src/` are marked **Integrated**. No fabricated 16K labels or unverified downloads are listed.

| # | Category | Asset / Files | Source | Licence | Resolution / Format | Status |
|---|---|---|---|---|---|---|
| 1 | Mountain & Terrain | `rock_face_03`, `rock_face_04`, `aerial_rocks_02`, `rock_07.glb` | Poly Haven | CC0 | 2K WebP + KTX2 / GLB | Integrated (`src/world.ts`) |
| 2 | Roads & Surfaces | `asphalt_02` (up to 4K), `asphalt_floor`, `gravel_road` (up to 4K), `forest_floor` (up to 4K), `grass_path_2` | Poly Haven | CC0 | `_s` / 2K / 4K WebP + KTX2 (diffuse, OpenGL normal, ARM, displacement) | Integrated (`src/world.ts`) |
| 3 | Village Architecture | `medieval_blocks_05`, `brown_planks_07`, `clay_roof_tiles`, `cobblestone_floor_01`, `red_brick` | Poly Haven | CC0 | `_s` / 2K WebP (diffuse + normal) | Integrated (`src/riviera.ts`, `src/land.ts`) |
| 4 | Vegetation | `leafy_grass`, `pine.webp`/`.ktx2`, `twigs.webp`, `bark.webp`, `fir_tree_01` ref | Poly Haven | CC0 | WebP / KTX2 | Integrated (`src/foliage.ts`, `src/world.ts`) |
| 5 | Off-Road Debris & Snow | `coast_sand_01`, `snow_02`, `rock_07.glb` | Poly Haven | CC0 | WebP / GLB | Integrated (`src/world.ts`, `src/land.ts`) |
| 6 | Infrastructure | `models/toll_plaza.glb` (+ `-drive.glb`), `models/gas_station.glb` (+ `-drive.glb`) | Sketchfab — Ram Surya (`toll`), sherif shawky (`gas_station`) | CC-BY-4.0 / Sketchfab Standard | GLB (Meshopt optimized) | Integrated (`src/world.ts`, 3 tolls & 6 fuel stations) |
| 7 | Water & Coast | `coast_sand_01`, procedural Three.js `Reflector` + animated normal maps | Poly Haven + Original shader | CC0 + Original | WebP + GLSL | Integrated (`src/world.ts`, `src/render.ts`) |
| 8 | Sky, HDRI & Atmosphere | `kloppenheim_06_puresky_hdri.hdr`, `gornergrat_8k.webp` (CC BY-SA 3.0), `brienz.webp` (CC BY-SA 4.0), `alps.webp`, `riviera.webp`, `col-rouge.webp` | Poly Haven / Wikimedia Commons | CC0 / CC BY-SA 3.0 / 4.0 | HDR + up to 8K WebP | Integrated (`src/render.ts`, `src/clouds.ts`) |
| 9 | Vehicles & Interiors | `car/defender.glb` (+ `-mobile`), `car/fortuner.glb` (+ `-mobile`, `-traffic`), `car/r8.glb`, `car/tourer.glb` | Sketchfab — geyges (Defender 130), Asadawut.Kaewma (Fortuner), supplied R8 OBJ* | Sketchfab Standard / CC-BY-4.0 / *Unverified | GLB (rigged wheels, steering & gauges) | Integrated (`src/car.ts`, `src/fleet.ts`) |
| 10 | Audio & Ambience | `sounds/montclair*.mp3`, `sounds/altis*.mp3`, `sounds/veloce*.mp3`, `summit.mp3` + procedural Web Audio surf, waterfall, rain, breeze, turbo chirp & surface noise | Freesound — Mihacappy, ebuzer, vacuumfan7072, Jonas Jocys, iainmccurdy + Original Web Audio | CC0 / CC-BY-4.0 / Original | MP3 + Web Audio DSP | Integrated (`src/audio.ts`) |

> **Honest Limitations:**
> - Instagram reference `https://www.instagram.com/p/DhmsAjLKTII/` could not be fetched or indexed automatically (no public search results returned); please share a screenshot if you want specific elements matched from it.
> - Sandbox offline mode blocks live downloads from external CDNs; this pass optimized and fixed streaming for the verified Poly Haven / Sketchfab / Freesound assets already present in `public/` rather than fabricating unverified downloads.
> - `car/r8.glb` (`Véloce V10`) and derived `tourer.glb` originate from a supplied OBJ whose commercial redistribution rights remain marked unverified in `public/ALPINE-CREDITS.txt`.
> - SUV engine clips (`altis.mp3`, `montclair.mp3`) are adapted CC0 diesel recordings, not OEM manufacturer field recordings.
