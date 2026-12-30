import { cameras, levels, data as d, level, weather, touch } from './state'
import { icon as i, mark, title, Icon } from './icons'
import { modes, locations, region } from './route'
import { photoDefault } from './render'
import { Vehicle } from './vehicle'
export const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export const two = (n: number) => String(Math.floor(n)).padStart(2, '0')
export const time = (s: number) => two(s / 60) + ':' + two(s % 60) + '.' + two((s * 100) % 100)
export const clock = () => two(d.hour % 24) + ':' + two((d.hour * 60) % 60)
export const weatherIcon = (): Icon =>
  (
    [
      'Sun',
      'Cloud',
      'CloudRain',
      'CloudRain',
      'CloudLightning',
      'CloudFog',
      'CloudSnow',
      'CloudSnow',
      'CloudSnow',
      'Wind',
      'CloudSun',
    ] as Icon[]
  )[d.weather] === 'Sun' &&
  (d.hour < 6 || d.hour >= 18)
    ? 'Moon'
    : (
        [
          'Sun',
          'Cloud',
          'CloudRain',
          'CloudRain',
          'CloudLightning',
          'CloudFog',
          'CloudSnow',
          'CloudSnow',
          'CloudSnow',
          'Wind',
          'CloudSun',
        ] as Icon[]
      )[d.weather]
export const tr = (en: string, de: string) => (d.lang ? de : en)
export function btn(id: string, label: string, ic?: Icon, css = '') {
  return `<button class="${css}" data-act="${id}">${ic ? i(ic) : ''}${label}</button>`
}
export function round(id: string, label: string, ic: Icon, css = '') {
  return `<button class="round ${css}" data-act="${id}" aria-label="${label}" title="${label}">${i(ic)}</button>`
}
export const brand = `<div class="brand">${mark}<span>SOOBAN TALHA<small>TECHNOLOGIES</small></span></div>`
export function home() {
  const has = d.run.valid
  return `<section class="home salon aaa-home">
 <header class="aaa-header">${brand}<div class="tools">
 <button class="driver" data-act="profile" aria-label="Player profile"><span class="avatar">${i('UserRound')}</span><span class="name">${escape(d.name)}<small>LVL ${two(level())}<span class="xp"><b style="width:${(d.xp % 300) / 3}%"></b></span></small></span></button>
 <span class="divider"></span>${round('mute', d.muted ? 'Enable sound' : 'Mute sound', d.muted ? 'VolumeX' : 'Volume2')}${round('fullscreen', 'Fullscreen', document.fullscreenElement ? 'Minimize' : 'Maximize', 'fs')}
 </div></header>
 <main class="aaa-hero">
  <div class="aaa-title">${title}<p class="aaa-studio">SOOBAN TALHA TECHNOLOGIES</p></div>
  <nav class="aaa-rail ${has ? 'has-save' : ''}" aria-label="Main menu">
   <button class="aaa-btn gold" data-act="start">${i('Play')}<span>${tr('START GAME', 'SPIEL STARTEN')}</span></button>
   ${has ? `<button class="aaa-btn" data-act="continue">${i('ChevronsRight')}<span>${tr('CONTINUE', 'WEITER')}</span></button>` : ''}
   <button class="aaa-btn" data-act="mode-0">${i('Mountain')}<span>${tr('FREE ROAM', 'FREIE FAHRT')}</span></button>
   <button class="aaa-btn" data-act="garage">${i('Warehouse')}<span>${tr('GARAGE', 'GARAGE')}</span></button>
   <button class="aaa-btn" data-act="map">${i('Map')}<span>${tr('WORLD MAP', 'WELTKARTE')}</span></button>
   <button class="aaa-btn" data-act="photo">${i('Camera')}<span>${tr('PHOTO MODE', 'FOTOMODUS')}</span></button>
   <button class="aaa-btn" data-act="settings">${i('Settings')}<span>${tr('SETTINGS', 'EINSTELLUNGEN')}</span></button>
  </nav>
  <div class="aaa-hero-cars" aria-label="Quick select vehicle">
   ${[
     [0, 'R8 V10'],
     [1, 'FORTUNER'],
     [2, 'DEFENDER'],
   ]
     .map(([m, label]) => `<button class="${d.car.model === m ? 'active' : ''}" data-act="pickCar-${m}">${label}</button>`)
     .join('')}
  </div>
 </main>
 <footer class="aaa-footer">
  <div class="guide">${btn('controls', tr('Controls', 'Steuerung'), 'Gamepad2', 'plain')}${btn('modes', tr('Game Modes', 'Spielmodi'), 'Flag', 'plain')}</div>
  <div class="right-note">${btn('conditions', '<b>' + region(d.run.s)[1] + '</b>', 'MapPin', 'plain place')}<span class="divider"></span>${btn('conditions', weather[d.weather] + ' &nbsp; ' + clock(), weatherIcon(), 'plain')}</div>
 </footer>
 </section>`
}
export function panel(label: string, body: string, cls = '', sub = 'AURÉVOLT DRIVE') {
  return `<div class="shade"><section role="dialog" aria-label="${label}" class="panel ${cls}"><div class="panel-title">${mark}${round('back', 'Back', 'ArrowLeft')}<div><small>${sub}</small><h2>${label}</h2></div></div><div class="scroll">${body}</div></section></div>`
}
type Settings = Record<string, any>
function row(name: string, el: string) {
  return '<label class="field"><span>' + name + '</span>' + el + '</label>'
}
export function select(
  id: string,
  name: string,
  items: readonly string[],
  value: number = (d as Settings)[id],
) {
  return row(
    name,
    `<select data-field="${id}">${items.map((item, n) => `<option value="${n}" ${value === n ? 'selected' : ''}>${item}</option>`).join('')}</select>`,
  )
}
export function range(
  id: string,
  name: string,
  min = 0,
  max = 1,
  step = 0.01,
  value: number = (d as Settings)[id],
) {
  return row(
    name,
    `<span class="slide"><input aria-label="${name}" data-field="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"><output>${id === 'hour' ? clock() : Number(value.toFixed(2))}</output></span>`,
  )
}
const toggle = (id: string, name: string) =>
  row(name, `<input type="checkbox" data-field="${id}" ${(d as Settings)[id] ? 'checked' : ''}>`)
const nameField = () =>
  row('Display name', `<input type="text" maxlength="18" value="${escape(d.name)}" data-field="name">`)
const prefs = () =>
  select('camera', 'Camera', cameras) +
  select('quality', 'Graphics', levels) +
  select('control', 'Controls', ['Automatic', 'Touch', 'Keyboard / pad']) +
  select('lang', 'Menu language', ['English', 'Deutsch']) +
  range('master', 'Master volume') +
  range('music', 'Music')
export const conditions = () =>
  select('weather', 'Weather', weather) +
  range('hour', 'Time of day', 0, 23.99, 0.05) +
  toggle('cycle', 'Day / night cycle') +
  toggle('dynamic', 'Changing weather')
export const setup = () =>
  panel(
    'Driver setup',
    `<p>Choose your preferences or drive as a guest. Progress stays on this device.</p>${nameField() + prefs()}<div class="actions">${btn('guest', 'Skip')}${btn('go', 'Start Drive', 'ChevronsRight', 'primary')}</div>`,
    '',
    'First drive',
  )
export const settings = () =>
  panel(
    tr('Settings', 'Einstellungen'),
    prefs() +
      `<h3>Display</h3>` +
      toggle('adaptive', 'Dynamic resolution') +
      range('res', 'Render scale', 0.5, 1.35, 0.05) +
      select('fps', 'Frame limit', ['Automatic', '30 FPS', '45 FPS', '60 FPS']) +
      toggle('shadows', 'Sun shadows') +
      toggle('traffic', 'Road traffic') +
      range('density', 'Traffic density', 0, 1, 0.05) +
      toggle('hud', 'Detailed HUD') +
      toggle('shake', 'Camera shake') +
      toggle('contrast', 'High contrast') +
      range('scale', 'Menu text size', 0.8, 1.2, 0.05) +
      '<h3>Driving</h3>' +
      toggle('mph', 'Use MPH') +
      toggle('manual', 'Manual transmission') +
      toggle('abs', 'Anti-lock brakes') +
      toggle('tc', 'Traction control') +
      toggle('esc', 'Stability control') +
      range('steering', 'Steering sensitivity', 0.4, 1.6, 0.05) +
      range('smoothing', 'Steering response', 3, 20, 1) +
      range('deadzone', 'Controller dead zone', 0.02, 0.4, 0.01) +
      '<h3>Audio</h3>' +
      toggle('muted', 'Mute all') +
      range('engine', 'Engine') +
      range('environment', 'Environment') +
      range('ui', 'Menu sounds') +
      '<h3>World</h3>' +
      conditions() +
      `<div class="actions">${btn('controls', 'Controls', 'Gamepad2')}${btn('credits', 'Credits', 'Info')}${btn('back', 'Done', 'Check', 'primary')}</div>`,
  )
export const controls = () =>
  panel(
    'Controls',
    `<p>Drag to look around, pinch or scroll to zoom. H/B operates the handbrake, and R reverses on touchscreens. Swipe up or down to cycle cameras. Turn the wheel while holding a pedal. Hold brake at a standstill for reverse.</p><p>On a gamepad, steer with the left stick, use the triggers for pedals, A for handbrake, Y for camera, and Start to pause.</p>${select('control', 'Layout', ['Automatic', 'Touch', 'Keyboard / pad'])}<h3>Keyboard</h3><p>Select a binding and press its replacement key. Arrow keys also drive.</p>` +
      Object.entries(d.keys)
        .map(([k, v], j) =>
          row(
            [
              'Accelerate',
              'Brake / reverse',
              'Left',
              'Right',
              'Handbrake',
              'Sport throttle',
              'Change camera',
              'Reset car',
              'Headlights',
              'Left indicator',
              'Right indicator',
              'Map',
              'Pause',
              'Photo mode',
              'Shift up',
              'Shift down',
              'Horn',
            ][j],
            btn('key-' + k, escape(v.replace('Key', ''))),
          ),
        )
        .join('') +
      btn('bindings', 'Reset keys', 'RotateCcw', 'wide'),
  )
export const credits = () =>
  panel(
    'Credits',
    `<div class="credit">${brand}${title}<p>Design &amp; development by SOOBAN TALHA TECHNOLOGIES.</p><p>Built with Three.js. Playable vehicles: Audi R8 V10, Toyota Fortuner, and Land Rover Defender 130 Outbound. Includes owner-supplied Indian Highway Toll Plaza and AURÉVOLT Fuel Station 3D assets. Alpine materials and HDR sky by Poly Haven (CC0).</p><p>Mountain photography adapted from Gornergrat by H. Zell (CC BY-SA 3.0) and Panorama of Brienzersee by Nicojonesgodel (CC BY-SA 4.0). <a href="./ALPINE-CREDITS.txt" target="_blank" rel="noopener">Sources and licences</a>.</p><p>Inter and Barlow Condensed typefaces. Icons by Lucide.</p></div>${btn('title', 'Return to title', 'Power', 'wide')}`,
  )
const modeIcons: Icon[] = [
  'Compass',
  'Mountain',
  'Timer',
  'MountainSnow',
  'ArrowDown',
  'Target',
  'Clapperboard',
]
export const gameModes = () =>
  panel(
    tr('Game Modes', 'Spielmodi'),
    `<div class="modes">${modes.map((m, j) => btn('mode-' + j, `<span><b>${m.name}</b><em>${m.desc}</em><small>${m.xp ? m.end - m.start + ' M &nbsp;·&nbsp; ' + m.xp + ' XP' : 'OPEN ROAD'}${d.best[j] ? ' &nbsp; PB ' + time(d.best[j]) : ''}</small></span>${i('ChevronRight')}`, modeIcons[j], 'mode')).join('')}${btn('photo', '<span><b>Photo Mode</b><em>Compose a shot with a free orbit camera.</em><small>PHOTO STUDIO</small></span>' + i('ChevronRight'), 'Camera', 'mode')}</div>`,
    'wide-panel',
  )
export const missions = [
  'Drive your first kilometre',
  'Discover five landmarks',
  'Finish the hill climb',
  'Take a photograph',
  'Win a gold medal',
  'Drive 500 metres without contact',
]
export const profile = () =>
  panel(
    'Player profile',
    nameField() +
      `<div class="stats"><b>LVL ${two(level())}<small>${d.xp} XP</small></b><b>${(d.distance / 1000).toFixed(1)} km<small>Driven</small></b><b>${d.wins}<small>Finishes</small></b><b>${d.discovered.length}/${locations.length}<small>Landmarks</small></b></div><h3>Missions</h3>${missions.map((label, j) => row(label, d.achieved.includes(j) ? i('Check') : '50 XP')).join('')}<p>Reach level 2 for polished chrome paint. Every 300 XP adds a level.</p><div class="actions">${btn('gallery', 'Photos · ' + d.photos, 'Image')}${btn('save', 'Save', 'Save')}${btn('export', 'Export', 'Download')}${btn('import', 'Import', 'Upload')}${btn('resetSave', 'Reset', 'Trash2')}</div><input id="file" hidden type="file" accept=".json"></input>`,
  )
export function pause(v: Vehicle) {
  return panel(
    'Paused',
    `<div class="pause">${btn('resume', 'Resume', 'Play', 'primary')}${btn('restart', 'Restart route', 'RotateCcw')}${btn('camera', cameras[d.camera], 'Camera')}${btn('map', 'World map', 'Map')}${btn('photo', 'Photo mode', 'Aperture')}${btn('garage', 'Garage', 'Warehouse')}${btn('conditions', 'Time & weather', 'Sun')}${btn('settings', 'Settings', 'Settings')}${btn('controls', 'Controls', 'Gamepad2')}${btn('save', 'Save game', 'Save')}${btn('home', 'Main menu', 'House')}</div>`,
    '',
    region(v.s)[1] + ' &nbsp; / &nbsp; ' + modes[d.run.mode].name,
  )
}
export function worldMap(v: Vehicle) {
  const legend: [string, string][] = [
    ['white', 'Main Highway'],
    ['gold', 'Mountain Road'],
    ['ochre', 'Off-Road (Dirt/Mud)'],
    ['red', 'Mountain Village'],
    ['orange', 'AURÉVOLT Fuel'],
    ['violet', 'Toll Plaza'],
    ['green', 'Viewpoint'],
    ['blue', 'Parking & Camp'],
  ]
  return panel(
    'World Map',
    `<div class="atlas"><div class="mapbox"><canvas id="atlas"></canvas><div class="explore">${btn('site-0', 'Chalet')}${btn('site-8', 'Summit')}${btn('loc-' + locations.findIndex((v) => v[0] === 6320), 'Village')}${btn('loc-' + locations.findIndex((v) => v[0] === 13290), 'Fuel')}${btn('loc-' + locations.findIndex((v) => v[0] === 19680), 'Seaside')}</div><div class="zoom">${round('plus', 'Zoom in', 'Plus') + round('minus', 'Zoom out', 'Minus') + round('center', 'Center', 'LocateFixed')}</div><div class="legend">${legend.map(([c, l]) => `<span class="chip ${c}"><b></b>${l}</span>`).join('')}</div></div><div class="places"></div></div><div class="actions" id="mapActions"></div>`,
    'map-panel',
    '32 km + Mountain Network &nbsp; / &nbsp; ' + region(v.s)[1],
  )
}
const colors = {
  'Metallic black': '#10141c',
  'Pearl white': '#f5f4ed',
  'Racing red': '#c71018',
  'Deep blue': '#1644b7',
  Gunmetal: '#4b535c',
  Silver: '#b4beca',
  'Racing green': '#065444',
  'Matte black': '#171717',
  'Solar yellow': '#ffb50b',
}
type GarageCat = 'all' | 'suv' | 'indian' | 'sports' | 'luxury' | 'offroad'
let garageCat: GarageCat = 'all'
let garageCustom = false
export const setGarageCat = (c: string) => (garageCat = (c as GarageCat) || 'all')
export const toggleGarageCustom = () => (garageCustom = !garageCustom)

const SHOWROOM_FLEET: {
  id: number
  name: string
  brand: string
  cats: GarageCat[]
  playable: boolean
  power: string
  torque: string
  zero100: string
  drive: string
  swatch: string
}[] = [
  { id: 2, name: 'Defender 130', brand: 'Land Rover', cats: ['all', 'suv', 'luxury', 'offroad'], playable: true, power: '300 hp', torque: '650 Nm', zero100: '7.5 s', drive: '4WD', swatch: '#7e786c' },
  { id: 1, name: 'Fortuner', brand: 'Toyota', cats: ['all', 'suv', 'indian', 'offroad'], playable: true, power: '204 hp', torque: '500 Nm', zero100: '9.4 s', drive: '4WD', swatch: '#e8e8e4' },
  { id: 0, name: 'Audi R8 V10', brand: 'Audi', cats: ['all', 'sports', 'luxury'], playable: true, power: '610 hp', torque: '560 Nm', zero100: '3.2 s', drive: 'AWD', swatch: '#b4beca' },
  { id: -1, name: 'Thar', brand: 'Mahindra', cats: ['all', 'suv', 'indian', 'offroad'], playable: false, power: '150 hp', torque: '320 Nm', zero100: '10.2 s', drive: '4WD', swatch: '#a8241e' },
  { id: -2, name: 'Scorpio-N', brand: 'Mahindra', cats: ['all', 'suv', 'indian'], playable: false, power: '200 hp', torque: '380 Nm', zero100: '9.1 s', drive: '4WD', swatch: '#1d2228' },
  { id: -3, name: 'Safari', brand: 'Tata', cats: ['all', 'suv', 'indian'], playable: false, power: '170 hp', torque: '350 Nm', zero100: '10.8 s', drive: 'FWD', swatch: '#35495e' },
  { id: -4, name: 'Jimny', brand: 'Maruti', cats: ['all', 'suv', 'indian', 'offroad'], playable: false, power: '103 hp', torque: '134 Nm', zero100: '12.5 s', drive: '4WD', swatch: '#79853b' },
  { id: -5, name: 'Innova Hycross', brand: 'Toyota', cats: ['all', 'indian', 'luxury'], playable: false, power: '184 hp', torque: '206 Nm', zero100: '9.6 s', drive: 'FWD', swatch: '#cfd4d8' },
  { id: -6, name: 'Porsche 911', brand: 'Porsche', cats: ['all', 'sports', 'luxury'], playable: false, power: '473 hp', torque: '570 Nm', zero100: '3.5 s', drive: 'RWD', swatch: '#b6bfc7' },
  { id: -7, name: 'Mercedes G63', brand: 'Mercedes-AMG', cats: ['all', 'suv', 'luxury', 'offroad'], playable: false, power: '585 hp', torque: '850 Nm', zero100: '4.5 s', drive: '4WD', swatch: '#14171a' },
  { id: -8, name: 'BMW M5', brand: 'BMW', cats: ['all', 'sports', 'luxury'], playable: false, power: '617 hp', torque: '750 Nm', zero100: '3.3 s', drive: 'AWD', swatch: '#1f3654' },
  { id: -9, name: 'Huracán', brand: 'Lamborghini', cats: ['all', 'sports', 'luxury'], playable: false, power: '630 hp', torque: '600 Nm', zero100: '2.9 s', drive: 'AWD', swatch: '#e5a417' },
  { id: -10, name: 'Range Rover', brand: 'Land Rover', cats: ['all', 'suv', 'luxury', 'offroad'], playable: false, power: '523 hp', torque: '750 Nm', zero100: '4.6 s', drive: '4WD', swatch: '#3d4240' },
]

export function studio(view: number, photo: boolean, p: typeof photoDefault) {
  const color = (k: string, name: string) =>
    row(name, `<input data-field="car.${k}" type="color" value="${(d.car as Settings)[k]}">`)
  const slider = (k: keyof typeof p, label: string, min: number, max: number, step = 0.01) =>
    range('photo.' + k, label, min, max, step, p[k])
  if (photo) {
    const camera =
      slider('lens', 'Lens · mm', 20, 105, 1) +
      slider('distance', 'Distance', 2.5, 22, 0.1) +
      slider('height', 'Camera height', 0, 4) +
      slider('pan', 'Pan', -4, 4) +
      slider('tilt', 'Tilt', -0.08, 1.4) +
      slider('rotation', 'Turn car', -3.14, 3.14) +
      slider('aperture', 'Background blur', 0, 1) +
      slider('focus', 'Focus · m', 0.5, 30, 0.1) +
      slider('exposure', 'Exposure', 0.4, 2) +
      slider('contrast', 'Contrast', 0.6, 1.4) +
      select('photo.grade', 'Colour grade', ['Natural', 'Amber', 'Arctic', 'Mono'], p.grade) +
      conditions() +
      btn('photoReset', 'Reset camera', 'RotateCcw', 'wide')
    return `<div class="studio"><div class="studio-bar">${round('back', 'Back', 'ArrowLeft')}<h2>Photo Mode</h2></div>
 <section class="studio-tools"><div class="scroll"><img class="studioLogo" alt="AURÉVOLT DRIVE" src="./aurevolt.svg">${camera}</div><div class="actions">${round('hide', 'Hide interface', 'EyeOff') + btn('capture', 'Capture', 'Camera', 'primary')}</div></section><div class="studio-hint">${i('Move')} Drag to orbit &nbsp; ${i('ZoomIn')} Pinch or scroll</div></div>`
  }

  const active = SHOWROOM_FLEET.find((v) => v.id === d.car.model) ?? SHOWROOM_FLEET[0]
  const visibleFleet = SHOWROOM_FLEET.filter((v) => v.cats.includes(garageCat))
  const cats: [GarageCat, string, Icon][] = [
    ['all', 'All Vehicles', 'CarFront'],
    ['suv', 'SUV', 'Mountain'],
    ['indian', 'Indian', 'Flag'],
    ['sports', 'Sports', 'Gauge'],
    ['luxury', 'Luxury', 'Medal'],
    ['offroad', 'Off-Road', 'Compass'],
  ]
  const customDrawer = garageCustom
    ? `<div class="g-custom scroll"><h3>Body colour</h3><div class="swatches">${Object.entries(colors)
        .map(
          ([name, c]) =>
            `<button data-act="paint-${c}" aria-label="${name}" title="${name}" style="background:${c}" class="${c === d.car.paint ? 'checked' : ''}"></button>`,
        )
        .join('')}</div>${color('paint', 'Custom colour')}${select('car.finish', 'Finish', ['Metallic', 'Matte', 'Satin', ...(level() > 1 ? ['Chrome'] : [])], d.car.finish)}${d.car.model === 0 ? select('car.wheels', 'Wheel style', ['Original', 'Ten spoke'], d.car.wheels) + color('rims', 'Wheels') + color('brakes', 'Calipers') + color('leather', 'Interior') : ''}${color('led', 'Headlights')}${range('car.tint', 'Glass tint', 0.12, 0.94, 0.02, d.car.tint)}${row('Plate', `<input data-field="car.plate" type="text" value="${escape(d.car.plate)}" maxlength="9">`)}<div class="actions">${btn('stock', 'Factory', 'RotateCcw')}${btn('gcustom', 'Done', 'Check', 'primary')}</div></div>`
    : ''

  return `<div class="studio g-showroom">
  <div class="g-top">
    ${round('back', 'Back', 'ArrowLeft')}
    <div><small>VEHICLE COLLECTION</small><h2>GARAGE</h2></div>
    <div class="g-angles">${[
      [0, '360°'],
      [1, 'Front'],
      [2, 'Rear'],
      [3, 'Side'],
      [6, 'Cabin'],
    ]
      .map(([idx, lbl]) => `<button class="${view === idx ? 'active' : ''}" data-act="gangle-${idx}">${lbl}</button>`)
      .join('')}</div>
  </div>
  <aside class="g-cats">
    ${cats.map(([k, lbl, ic]) => `<button class="${garageCat === k ? 'active' : ''}" data-act="gcat-${k}">${i(ic)}<span>${lbl}</span></button>`).join('')}
  </aside>
  <button class="g-arrow left" data-act="gprev" aria-label="Previous vehicle">${i('ChevronLeft')}</button>
  <button class="g-arrow right" data-act="gnext" aria-label="Next vehicle">${i('ChevronRight')}</button>
  <aside class="g-specs">
    <div class="g-badge">${active.brand.toUpperCase()}</div>
    <strong>${active.name}</strong>
    <dl>
      <div><dt>Power</dt><dd>${active.power}</dd></div>
      <div><dt>Torque</dt><dd>${active.torque}</dd></div>
      <div><dt>0–100</dt><dd>${active.zero100}</dd></div>
      <div><dt>Drive</dt><dd>${active.drive}</dd></div>
    </dl>
    <div class="g-spec-actions">
      <button class="g-rev" data-act="rev">${i('Volume2')}<span>Sound</span></button>
      <button class="g-gold" data-act="gcustom">${i('Settings2')}<span>${garageCustom ? 'CLOSE' : 'CUSTOMIZE'}</span></button>
      <button class="g-drive" data-act="drive">${i('ChevronsRight')}<span>DRIVE</span></button>
    </div>
    ${customDrawer}
  </aside>
  <div class="g-strip-wrap">
    <div class="g-strip">
      ${visibleFleet
        .map(
          (v) => `<button class="g-card ${v.id === d.car.model ? 'active' : ''} ${v.playable ? '' : 'locked'}" ${v.playable ? `data-act="pickCar-${v.id}"` : 'disabled'}>
            <span class="g-swatch" style="background:linear-gradient(135deg,${v.swatch},#161a20)">${v.playable ? i('CarFront') : i('Flag')}</span>
            <b>${v.name}</b>
            <small>${v.playable ? v.drive : 'COMING SOON'}</small>
          </button>`,
        )
        .join('')}
    </div>
  </div>
  </div>`
}
export function hud() {
  const run = d.run,
    pads = touch()
  return `<section class="hud ${pads ? 'touch' : ''} ${d.hud ? '' : 'minimal'}">
 <div class="hud-title"><small>${modes[run.mode].name}</small><b id="region"></b></div>
 <div class="objective" id="mission"></div>
 <div class="tools hud-tools">${round('horn', 'Horn · H', 'Volume2')}${round('lights', 'Headlights', 'Lightbulb')}${round('camera', 'Change camera', 'Camera')}${round('reset', 'Reset vehicle', 'RotateCcw')}${round('pause', 'Pause', 'Pause')}</div>
 <button class="minimap" data-act="map" aria-label="Open world map"><canvas id="mini"></canvas><span class="map-chip">${i('Map')}${tr('Map', 'Karte')}</span></button>
 <div class="gauge" aria-label="Speedometer">
 <svg class="dial" viewBox="0 0 200 200" aria-hidden="true">
 <defs><linearGradient id="gaugeGold" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#d9b57c"/><stop offset="1" stop-color="#fff3d6"/></linearGradient></defs>
 <circle class="track" cx="100" cy="100" r="86" pathLength="100"/>
 <circle id="speedArc" class="speed-arc" cx="100" cy="100" r="86" pathLength="100"/>
 <circle class="track inner" cx="100" cy="100" r="72" pathLength="100"/>
 <circle id="rpmArc" class="rpm-arc" cx="100" cy="100" r="72" pathLength="100"/>
 </svg>
 <div class="gauge-core"><span id="gear">1</span><strong id="speed">000</strong><small>${d.mph ? 'MPH' : 'KM/H'}</small></div>
 <div class="rev" aria-hidden="true"><b></b></div>
 </div>
 <div class="dash-info"><div id="telemetry"></div><div id="weather"></div><div class="fuel-meter"><span id="fuelPct">⛽ 100%</span><div class="fuel-track"><b id="fuelBar"></b></div></div><div id="limit"></div></div>
 <div id="count"></div>
 ${
   pads
     ? `<div class="signals">${round('leftSignal', 'Left indicator', 'ChevronLeft')}${round('rightSignal', 'Right indicator', 'ChevronRight')}${round('horn', 'Horn', 'Volume2')}</div><div id="wheel" aria-label="Steering wheel"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="#10161a77" stroke="#f0f2f4bd" stroke-width="10"/><path d="M8 50 44 55 55 73 58 111 64 111 65 73 76 55 112 50" fill="none" stroke="#f5f6f8be" stroke-width="9"/><path d="M60 2v12" stroke="var(--accent)" stroke-width="7"/></svg>${mark}</div>
 <div class="pedals"><div><button data-pedal="reverse" aria-label="Reverse">R</button><button data-pedal="hand" aria-label="Handbrake">P</button></div><button data-pedal="brake">BRAKE</button><button data-pedal="gas">GAS</button></div>
 ${d.manual ? '<div class="shift">' + round('down', 'Shift down', 'Minus') + round('up', 'Shift up', 'Plus') + '</div>' : ''}`
     : ''
 }
 </section>`
}
