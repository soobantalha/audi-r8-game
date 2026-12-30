# AURÉVOLT DRIVE

**SOOBAN TALHA TECHNOLOGIES** · [Play in your browser](https://audi-r8-game.vercel.app)

Drive the Audi R8 on a 32 km route through the Alps, Rivière Claire, the coast and the forest. The road continues at either end with a repeating route profile. Each of the ten hillside villages has a connecting road about 1.1 km long. Take the right fork over Lake Serein for a second crossing.

**Open World** starts on the village road in Val Fleuri. Follow the first uphill fork to Chalet Lumière or follow the village street back onto the highway. Keep driving for the high pass, river valley and seaside. The 22 named houses each have a climbing driveway, a level courtyard and another exit onto the village road. Pull over anywhere in the courtyard and drive off whenever you like. Buildings are exteriors.

Every lap also has **Péage de la Rivière**, a working toll plaza just past the Pont de Roche viaduct. Its barrier arms lift as you approach. Village junctions have cycling traffic signals, posted speed limit signs stand where the limit changes, and four speed cameras report your speed as you pass. AI traffic mixes cars, SUVs, vans, trucks, coaches and motorcycles. Vehicles keep their lane, follow the posted limit, keep distance from the car ahead, stop for red and amber signals, slow through the toll, and show headlights, brake lights and turn indicators. Set traffic density in Settings.

In **Map**, the Chalet, Summit and Seaside shortcuts select destinations in this same world. **Navigate** highlights the route. **Fast travel** puts you before the driveway entrance or at the selected landmark. Follow the gold branches to the houses. Blue P icons indicate public parking, including eight river and coastal pull-offs. Coloured markers show fuel, food, hotels, viewpoints and the toll plaza, with a legend, north arrow, scale bar and live traffic dots.

## Running locally

Use Node 22.12 or later, npm and a browser with WebGL 2. No account, API key or environment file is required.

~~~sh
npm ci
npm run dev
~~~

Open the local address printed by Vite. Serve the static production build over HTTP or HTTPS so workers, audio and model requests can load.

~~~sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4896 --strictPort
~~~

## Playing

Select **Open World** to configure the local driver or skip setup. **Continue** restores the saved location with the car stopped. **Modes** starts a different route. Drive through six marker pairs on a scored route. In Precision Driving, drive through all six pairs of cones. Contact and resets add time. Open World and Cinematic Cruise are open-ended.

Select **Modes → Cinematic Cruise** for a golden-hour drive at Lake Serein. The camera cycles through a rear three-quarter tracking shot, a front tracking shot, a rising wide shot and a long-lens follow. You still control the car. Press **C** or use the camera button to switch views at any time.

| Action | Desktop | Mobile |
| --- | --- | --- |
| Accelerate and brake | W and S or arrows | Gas and brake |
| Reverse | Hold S after stopping | R |
| Steer | A and D or arrows | Drag the virtual wheel |
| Handbrake | Space | H/B |
| Camera | C | Camera icon or vertical swipe |
| Look and zoom | Drag and scroll | Drag and pinch |
| Map | M | Tap the mini-map |
| Pause | P or Escape | Pause icon |
| Reset or headlights | R or F | Reset or light icon |
| Manual shifts | X and Z | + and − |
| Photo mode | T | Pause, then Photo Mode |

Use Q and E for indicators and Shift for sport throttle. Remap keys in **Controls**. Standard gamepads use the left stick and triggers. The mobile layout is selected automatically and can also be chosen in settings. Landscape provides the most room for the controls. Browser audio starts after an interaction.

In **Garage**, select an angle or drag to orbit. Change body colour and finish, wheels, calipers, trim, tint, lights and plate. Level 2 unlocks chrome. **Photo Mode** lets you adjust composition, weather and light, then download a PNG. Lens effects depend on float render target support.

## Data and performance

- Versioned localStorage saves contain the current run, stats, best times, settings, controls and customisation. Autosave runs during play and on pause. Use the profile to export or import JSON. Photos stay in a separate IndexedDB album on that device. Download them individually before clearing browser storage.
- Phones can use Battery Saver or Mobile Performance, Medium, High, Ultra or Cinematic. The game caps frame rate on low battery if the browser exposes battery state. Dynamic resolution adapts to measured frame rate.
- Three.js WebGL 2 uses ACES tone mapping, HDR lighting, PBR surfaces and custom GLSL. A worker attempts a WebGPU compute pass for the cloud volume on supported devices. A CPU worker supplies a smaller volume otherwise. Low presets skip the volume. WebGPU is limited to this compute task.
- The car uses a fixed 120 Hz tire and body simulation with four analytic surface contacts. The model approximates an R8 and has no manufacturer calibration. Traffic, dashboard and collisions are simplified. AI vehicles are not a full traffic simulation: they obey lane, distance, signal and toll rules rather than individual steering. The playable area follows the roads and shoulders.
- A worker builds 160 m road sections and 96 m ground tiles. The carriageway, props and camera sample one terrain surface through the hairpins. Adjacent tiles share boundary heights and normals. Compatible devices transcode KTX2 textures through Basis Universal. WebP remains available. Ultra and Cinematic load a 4K asphalt image. Other textures use smaller resolutions.
- The foreground uses real-time 3D with instanced trees, grass, scanned rocks, and layered terrain materials. The distant ranges use two photographic backdrops at different visual depths. These are scenic approximations of Switzerland. The route is fictional. The lake reflects the mountain panorama with animated ripples. Higher presets use a planar garage reflection. On desktop High, the camera and photo modes can use a local reflection probe and depth of field, with chromatic aberration and film grain in the photo and cinematic lens pass. Very High and above also enable the probe during regular driving. Dynamic resolution and battery conditions can turn these effects off. There is no hardware ray tracing, full global illumination, screen-space reflection pass, temporal upscaling, full erosion simulation or direct thermal monitoring. German localisation covers the main menu. Physical Android and iOS testing is still needed.

## Source and assets

| Files | Purpose |
| --- | --- |
| src/main.ts, src/ui.ts, src/style.css, src/salon.css, src/premium.css | Screens, input, scoring, controls and the premium HUD and landing style |
| src/highway.ts, src/fleet.ts | Toll plaza, signals, speed limit signs, speed cameras and the mixed traffic fleet |
| src/car.ts, src/vehicle.ts | Vehicle rig, materials and dynamics |
| src/route.ts, src/map.ts, src/land.ts, src/world.ts, src/terrain.ts, src/foliage.ts | Road coordinates, map, terrain, scenery and traffic |
| src/render.ts, src/clouds.ts, src/foothills.ts, src/reflections.ts, worker modules | Cameras, garage, lighting, clouds, weather and photo effects |
| src/audio.ts, src/state.ts | Web Audio, settings, saves and photo album |
| public/car/r8.glb | Meshopt-compressed R8 derived from the supplied KeyShot OBJ |

Run `node tools/traffic.mjs` to regenerate the smaller shared vehicle model for parked cars and traffic from the playable car. The playable vehicle is included. Rebuild from the matching 167-group source with `npm run car -- "path/to/r8.obj"`. Keep the grille, trim and aluminium images in public/car/r8.textures. The converter assigns material groups and pivots using that specific hierarchy. Other exports require rig mapping. The game does not import arbitrary FBX, Blender or OBJ files at runtime.

The [Poly Haven CC0 assets](https://polyhaven.com/license) are [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Aerial Rocks 02](https://polyhaven.com/a/aerial_rocks_02), [Grass Path 2](https://polyhaven.com/a/grass_path_2), [Snow 02](https://polyhaven.com/a/snow_02) and [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky). To refresh these prepared files, run `node tools/assets.mjs`, then `node tools/compress.mjs`. The latter also copies the Three.js Basis decoder. See [third-party notices](public/NOTICE.txt).

The Swiss skyline uses [Gornergrat by H. Zell](https://commons.wikimedia.org/wiki/File:Gornergrat_-_360%C2%B0-Panorama.JPG) under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The lake uses [Panorama of Brienzersee by Nicojonesgodel](https://commons.wikimedia.org/wiki/File:Panorama_of_Brienzersee.jpg) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The crops, mirrored displays and colour adjustments for each photo retain its respective licence. See [alpine asset credits](public/ALPINE-CREDITS.txt) for all sources, including the additional CC0 terrain, rock and fir assets. Refresh those with `node tools/alpine-assets.mjs gornergrat brienz rock_face_03 rock_face_04 leafy_grass asphalt_floor` and `node tools/nature.mjs`.

The instrumental score, title artwork, fallback reflection texture and spruce cutout were generated for this project. Vehicle assets come from the owner's export and are separate from Poly Haven's CC0 assets.

## Tests

Run `npm test` for physics, traction, terrain and junction tests. Start the preview on port 4896 and run these in another terminal with Chrome installed. Set TEST_URL to test a deployed copy. Screenshots go to the ignored .qa folder.

~~~sh
npm run smoke
npm run smoke -- mobile
node tools/views.mjs
node tools/gameplay.mjs
~~~

`npm test` also checks the posted limits, sign placement, toll furniture, camera and signal stations and the signal cycle.

These checks use isolated profiles. Mobile tests emulate touch and phone dimensions in Chromium. The gameplay test imports final-checkpoint fixtures to verify scoring. The physics tests drive two complete stretches and both directions of the spur.

Run `node --import tsx tools/tour.mjs` to drive from saved positions across several regions, or `node --import tsx tools/open-world.mjs` for touch search, travel, navigation and save migration. The physics tests steer through the villages, all 22 private drives in both directions, 28 public parking areas and eight scenic pull-offs.

## Deployment

The production repository is [soobantalha/audi-r8-game](https://github.com/soobantalha/audi-r8-game). The Vercel project builds the main branch with `npm run build` and publishes `dist` using the Vite preset. To deploy a fork, import the repository in Vercel with those settings. Keep private originals and credentials outside the deployment.
