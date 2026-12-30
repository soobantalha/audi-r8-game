import { cameras, levels, data as d, level, weather, touch } from './state'
import { icon as i, mark, title, rings, Icon } from './icons'
import { modes, locations, region } from './route'
import { views, photoDefault } from './render'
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
  const tiles: [string, string, Icon][] = [
    ['modes', tr('Game Modes', 'Spielmodi'), 'Flag'],
    ['garage', tr('Garage', 'Garage'), 'Warehouse'],
    ['map', tr('World Map', 'Weltkarte'), 'Map'],
    ['photo', tr('Photo Mode', 'Fotomodus'), 'Camera'],
    ['customize', tr('Customize', 'Anpassen'), 'Settings2'],
    ['settings', tr('Settings', 'Einstellungen'), 'Settings'],
  ]
  return `<section class="home salon">
 <div class="hero-fx" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
 <header>${brand}<div class="tools">
 <button class="driver" data-act="profile" aria-label="Player profile"><span class="avatar">${i('UserRound')}</span><span class="name">${escape(d.name)}<small>LVL ${two(level())}<span class="xp"><b style="width:${(d.xp % 300) / 3}%"></b></span></small></span></button>
 <span class="divider"></span>${round('mute', d.muted ? 'Enable sound' : 'Mute sound', d.muted ? 'VolumeX' : 'Volume2')}${round('fullscreen', 'Fullscreen', document.fullscreenElement ? 'Minimize' : 'Maximize', 'fs')}
 </div></header>
 <main><div class="hero-copy">
 ${title}
 <nav class="${has ? 'has-save' : ''}" aria-label="Main menu">
 <div class="hero-actions">
 <button class="start" data-act="start">${i('Play')}<span>${tr('Start Game', 'Spiel starten')}</span></button>
 ${has ? `<button class="continue" data-act="continue">${i('ChevronsRight')}<span>${tr('Continue', 'Weiter')}</span></button>` : ''}
 </div>
 <div class="menu-grid">${tiles.map(([id, label, svg]) => `<button class="tile" data-act="${id}">${i(svg)}<span>${label}</span></button>`).join('')}</div>
 <div class="tour-links">${btn('mode-0', tr('Free roam', 'Freie Fahrt'), 'Route')}${btn('exit', tr('Exit', 'Beenden'), 'Power')}</div>
 </nav>
 </div></main>
 <footer><div class="guide">${btn('controls', tr('Controls', 'Steuerung'), 'Gamepad2', 'plain')}</div>
 <div class="right-note">${btn('conditions', '<b>' + region(d.run.s)[1] + '</b>', 'MapPin', 'plain place')}<span class="divider"></span>${btn('conditions', weather[d.weather] + ' &nbsp; ' + clock(), weatherIcon(), 'plain')}</div></footer>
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
    `<div class="credit">${brand}${title}<p>Design &amp; development by SOOBAN TALHA TECHNOLOGIES.</p><p>Built with Three.js. Audi R8 from the supplied KeyShot export. Toyota Fortuner and highway interchange models from owner-supplied GLB files. Alpine materials and HDR sky by Poly Haven (CC0). Original generated title art, spruce cutout and instrumental score.</p><p>Mountain photography adapted from Gornergrat by H. Zell (CC BY-SA 3.0) and Panorama of Brienzersee by Nicojonesgodel (CC BY-SA 4.0). <a href="./ALPINE-CREDITS.txt" target="_blank" rel="noopener">Sources and licences</a>.</p><p>Inter and Barlow Condensed typefaces. Icons by Lucide.</p></div>${btn('title', 'Return to title', 'Power', 'wide')}`,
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
    ['gold', 'Villages & sights'],
    ['amber', 'Food & hotels'],
    ['orange', 'Fuel'],
    ['blue', 'Parking'],
    ['cyan', 'Viewpoints'],
    ['violet', 'Toll'],
  ]
  return panel(
    'World Map',
    `<div class="atlas"><div class="mapbox"><canvas id="atlas"></canvas><div class="explore">${btn('site-0', 'Chalet')}${btn('site-8', 'Summit')}${btn('loc-' + locations.findIndex((v) => v[0] === 19680), 'Seaside')}</div><div class="zoom">${round('plus', 'Zoom in', 'Plus') + round('minus', 'Zoom out', 'Minus') + round('center', 'Center', 'LocateFixed')}</div><div class="legend">${legend.map(([c, l]) => `<span class="chip ${c}"><b></b>${l}</span>`).join('')}</div></div><div class="places"></div></div><div class="actions" id="mapActions"></div>`,
    'map-panel',
    '32 km &nbsp; / &nbsp; ' + region(v.s)[1],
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
export function studio(view: number, photo: boolean, p: typeof photoDefault) {
  const color = (k: string, name: string) =>
    row(name, `<input data-field="car.${k}" type="color" value="${(d.car as Settings)[k]}">`)
  const slider = (k: keyof typeof p, label: string, min: number, max: number, step = 0.01) =>
    range('photo.' + k, label, min, max, step, p[k])
  const paint =
    `<div class="car-title">${d.car.model === 1 ? '' : rings}<strong>${d.car.model === 1 ? 'Toyota Fortuner' : 'Audi R8'}</strong></div>${select('view', 'Inspect', views, view)}${row('Vehicle', `<select data-field="car.model"><option value="0" ${d.car.model === 0 ? 'selected' : ''}>Audi R8</option><option value="1" ${d.car.model === 1 ? 'selected' : ''}>Toyota Fortuner</option></select>`)}<h3>Body colour</h3><div class="swatches">${Object.entries(
      colors,
    )
      .map(
        ([name, c]) =>
          `<button data-act="paint-${c}" aria-label="${name}" title="${name}" style="background:${c}" class="${c === d.car.paint ? 'checked' : ''}"></button>`,
      )
      .join('')}</div>` +
    color('paint', 'Custom colour') +
    select(
      'car.finish',
      'Finish',
      ['Metallic', 'Matte', 'Satin', ...(level() > 1 ? ['Chrome'] : [])],
      d.car.finish,
    ) +
    (d.car.model
      ? ''
      : select('car.wheels', 'Wheel style', ['Original', 'Ten spoke'], d.car.wheels) +
        color('rims', 'Wheels') +
        color('brakes', 'Calipers') +
        color('leather', 'Interior')) +
    color('led', 'Headlights') +
    range('car.tint', 'Glass tint', 0.12, 0.94, 0.02, d.car.tint) +
    row(
      'Plate',
      `<input data-field="car.plate" type="text" value="${escape(d.car.plate)}" maxlength="9">`,
    ) +
    btn('stock', 'Restore factory styling', 'RotateCcw', 'wide')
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
  return `<div class="studio"><div class="studio-bar">${round('back', 'Back', 'ArrowLeft')}<h2>${photo ? 'Photo Mode' : 'Garage'}</h2></div>
 <section class="studio-tools"><div class="scroll"><img class="studioLogo" alt="AURÉVOLT DRIVE" src="./aurevolt.svg">${photo ? camera : paint}</div><div class="actions">${photo ? round('hide', 'Hide interface', 'EyeOff') + btn('capture', 'Capture', 'Camera', 'primary') : btn('inspect', 'Inspect', 'Scan') + btn('drive', 'Drive', 'ChevronsRight', 'primary')}</div></section><div class="studio-hint">${i('Move')} Drag to orbit &nbsp; ${i('ZoomIn')} Pinch or scroll</div></div>`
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
 <div class="dash-info"><div id="telemetry"></div><div id="weather"></div><div id="limit"></div></div>
 <div id="count"></div>
 ${
   pads
     ? `<div class="signals">${round('leftSignal', 'Left indicator', 'ChevronLeft')}${round('rightSignal', 'Right indicator', 'ChevronRight')}</div><div id="wheel" aria-label="Steering wheel"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="#10161a77" stroke="#f0f2f4bd" stroke-width="10"/><path d="M8 50 44 55 55 73 58 111 64 111 65 73 76 55 112 50" fill="none" stroke="#f5f6f8be" stroke-width="9"/><path d="M60 2v12" stroke="var(--accent)" stroke-width="7"/></svg>${mark}</div>
 <div class="pedals"><div><button data-pedal="reverse" aria-label="Reverse">R</button><button data-pedal="hand" aria-label="Handbrake">H/B</button></div><button data-pedal="brake">BRAKE</button><button data-pedal="gas">GAS</button></div>
 ${d.manual ? '<div class="shift">' + round('down', 'Shift down', 'Minus') + round('up', 'Shift up', 'Plus') + '</div>' : ''}`
     : ''
 }
 </section>`
}
