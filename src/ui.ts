import { GAS_STATIONS } from './mountainNet'
import {configured,sharing,syncStatus} from './analytics'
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
export const brand = '<div class="studio-id"><i><img src="./st.png" alt=""></i><span>SOOBAN TALHA<small>TECHNOLOGIES</small></span></div>'
let guideStep = 0
export const getGuideStep = () => guideStep
export const setGuideStep = (n: number) => (guideStep = Math.max(0, Math.min(4, n)))
export function guide() {
  const steps: [string, string, Icon][] = [
    ['World', 'Inside', 'MountainSnow'],
    ['Fleet', 'Vehicles', 'CarFront'],
    ['Drive', 'Controls', 'Gamepad2'],
    ['Spots', 'Highlights', 'MapPin'],
    ['Ready', 'Launch', 'ChevronsRight'],
  ]
  const s = guideStep
  const pct = ((s + 1) / steps.length) * 100
  const body =
    s === 0
      ? `<div class="gd-hero">
          <img class="gd-hero-img" src="./landing-scenery.webp" alt="AURÉVOLT DRIVE mountain highway">
          <div class="gd-hero-scrim"></div>
          <div class="gd-hero-copy">
            <span class="gd-kicker">DRIVER BRIEFING · ${escape(d.name || 'DRIVER')}</span>
            <h3>Welcome to a 32 km Open World</h3>
            <p>Seamless highway loops, alpine dirt switchbacks, remote villages, tolls, fuel stations and coastal cliffs — no mandatory sign-in.</p>
          </div>
        </div>
        <div class="gd-stats">
          <div class="gd-stat c-lime">${i('Route')}<b>32 KM</b><small>Highway + 10 mountain trails</small></div>
          <div class="gd-stat c-red">${i('Milestone')}<b>3 TOLLS</b><small>6-lane gates & barriers</small></div>
          <div class="gd-stat c-cyan">${i('Gauge')}<b>6 FUEL</b><small>Stop inside forecourt to refuel</small></div>
          <div class="gd-stat c-orange">${i('House')}<b>22 HOMES</b><small>Drive into village courtyards</small></div>
        </div>`
      : s === 1
        ? `<div class="gd-lead"><span class="gd-kicker">SHOWROOM COLLECTION</span><h3>3 Distinct Vehicles, Full 3D Customization</h3></div>
          <div class="gd-fleet">
            <div class="gd-car c-emerald"><div class="gd-car-img"><img src="./thumbs/montclair.webp" alt="Montclair 130"><span>DEFAULT</span></div><b>Montclair 130</b><small>Expedition SUV · 296 hp · 4WD</small><em>Strongest on mud, rocks & steep alpine climbs.</em></div>
            <div class="gd-car c-cyan"><div class="gd-car-img"><img src="./thumbs/altis.webp" alt="Altis SUV"><span>SUV</span></div><b>Altis SUV</b><small>Touring SUV · 201 hp · 4WD</small><em>Smooth cruiser built for highway & village roads.</em></div>
            <div class="gd-car c-red"><div class="gd-car-img"><img src="./thumbs/veloce.webp" alt="Véloce V10"><span>SPORT</span></div><b>Véloce V10</b><small>Supercar · 612 hp · AWD V10</small><em>Fastest asphalt grip, sharp braking & V10 soundtrack.</em></div>
          </div>
          <div class="gd-strip">${i('SlidersHorizontal')}<span>Open <b>Garage</b> anytime to switch cars, paint finishes, rim colours, glass tint, plates, camera angles & rev engine sound previews.</span></div>`
        : s === 2
          ? `<div class="gd-lead"><span class="gd-kicker">DESKTOP & MOBILE</span><h3>How to Drive</h3></div>
            <div class="gd-ctrl-grid">
              <div class="gd-ctrl-box">
                <div class="gd-box-head">${i('Keyboard')}<b>Keyboard & Gamepad</b></div>
                <div class="gd-keys">
                  <div><kbd>W</kbd><span>Accelerate</span></div>
                  <div><kbd>S</kbd><span>Brake / Reverse</span></div>
                  <div><kbd>A</kbd><kbd>D</kbd><span>Steer</span></div>
                  <div><kbd>Space</kbd><span>Handbrake</span></div>
                  <div><kbd>F</kbd><span>Headlights</span></div>
                  <div><kbd>C</kbd><span>Camera view</span></div>
                  <div><kbd>H</kbd><span>Horn</span></div>
                  <div><kbd>M</kbd><span>World map</span></div>
                  <div><kbd>Q</kbd><kbd>E</kbd><span>Indicators</span></div>
                  <div><kbd>R</kbd><span>Reset car</span></div>
                  <div><kbd>X</kbd><kbd>Z</kbd><span>Shift gear</span></div>
                  <div><kbd>P</kbd><span>Pause</span></div>
                </div>
              </div>
              <div class="gd-ctrl-box">
                <div class="gd-box-head">${i('Gamepad2')}<b>Touch & On-Screen HUD</b></div>
                <ul class="gd-touch-list">
                  <li><span class="gd-dot c-lime"></span><div><b>Steering Wheel</b><small>Drag left/right · smooth speed-sensitive steering</small></div></li>
                  <li><span class="gd-dot c-red"></span><div><b>Pedals & Gears</b><small>Hold Gas / Brake · tap <b>R</b> reverse or <b>P</b> handbrake</small></div></li>
                  <li><span class="gd-dot c-cyan"></span><div><b>Circular Radar</b><small>Tap bottom-left / top-left minimap to route POIs</small></div></li>
                  <li><span class="gd-dot c-orange"></span><div><b>Quick Tools</b><small>Lights, Horn, Camera cycle, Reset & Photo mode</small></div></li>
                </ul>
              </div>
            </div>`
          : s === 3
            ? `<div class="gd-lead"><span class="gd-kicker">EXPLORE EVERYTHING</span><h3>What’s Waiting Inside</h3></div>
              <div class="gd-places">
                <figure class="gd-place c-red"><img src="./gallery/toll.jpg" alt="Péage Aurévolt toll plaza"><figcaption><span class="gd-tag">TOLL PLAZA</span><b>Péage Aurévolt</b><small>Slow near 30 km/h — barriers open as you pass.</small></figcaption></figure>
                <figure class="gd-place c-cyan"><img src="./gallery/fuel.jpg" alt="AURÉVOLT Fuel station"><figcaption><span class="gd-tag">REFUEL</span><b>AURÉVOLT Fuel</b><small>Pull into the forecourt & stop to fill the tank.</small></figcaption></figure>
                <figure class="gd-place c-orange"><img src="./gallery/village.jpg" alt="Hameau des Cimes village"><figcaption><span class="gd-tag">VILLAGE</span><b>Hameau des Cimes</b><small>Cobble streets & 22 house driveways to park in.</small></figcaption></figure>
                <figure class="gd-place c-lime"><img src="./gallery/summit.jpg" alt="Eagle Summit viewpoint"><figcaption><span class="gd-tag">SUMMIT</span><b>Eagle Summit</b><small>Climb the alpine trail for sweeping lake views.</small></figcaption></figure>
              </div>`
            : `<div class="gd-lead"><span class="gd-kicker">ALL SET, ${escape(d.name || 'DRIVER').toUpperCase()}</span><h3>Smart Quality & Quick Launch</h3></div>
              <div class="gd-ready-cards">
                <div class="gd-rcard c-emerald">${i('Sun')}<div><b>Auto Very High Showcase</b><small>Main Menu & Garage render in Very High / Ultra with mirror reflections automatically.</small></div></div>
                <div class="gd-rcard c-cyan">${i('Gauge')}<div><b>Smooth Medium Gameplay</b><small>Driving defaults to Medium for silky frame rates — change anytime in Settings.</small></div></div>
                <div class="gd-rcard c-lime">${i('Settings')}<div><b>Analytics & Re-Open Guide</b><small>Auto Google Sheets stats can be disabled in Settings. Re-open this demo anytime from Menu, Pause, or Settings.</small></div></div>
              </div>
              <div class="gd-launch">
                <button class="gd-launch-main" data-act="guideGo-mode-0">${i('Play')}<span>Start Free Roam</span>${i('ChevronsRight')}</button>
                <button class="gd-launch-sub" data-act="guideGo-garage">${i('Warehouse')}<span>Open Garage</span></button>
                <button class="gd-launch-sub" data-act="guideGo-map">${i('Map')}<span>World Map</span></button>
              </div>`
  return `<div class="shade gd-shade"><section role="dialog" aria-label="How to play and what's inside" class="panel wide-panel gd-shell">
    <div class="gd-head">
      <div class="gd-brand">${mark}<div><small>INTERACTIVE DEMO · ${two(s + 1)} / ${two(steps.length)}</small><h2>How to Play & What’s Inside</h2></div></div>
      <button class="round" data-act="guideClose" aria-label="Close guide" title="Close">${i('X')}</button>
    </div>
    <div class="gd-progress"><b style="width:${pct}%"></b></div>
    <div class="gd-tabs" role="tablist">${steps
      .map(
        ([short, lbl, ic], idx) =>
          `<button role="tab" aria-selected="${idx === s}" class="${idx === s ? 'active' : idx < s ? 'done' : ''}" data-act="guideStep-${idx}">${i(ic)}<span>${lbl}</span><small>${short}</small></button>`,
      )
      .join('')}</div>
    <div class="gd-stage scroll" data-step="${s}">${body}</div>
    <div class="gd-foot">
      <button class="gd-skip" data-act="guideClose">Skip tour</button>
      <div class="gd-dots">${steps.map((_, idx) => `<button class="${idx === s ? 'on' : ''}" data-act="guideStep-${idx}" aria-label="Step ${idx + 1}"></button>`).join('')}</div>
      <div class="gd-nav">
        ${s > 0 ? `<button class="gd-btn" data-act="guidePrev">${i('ChevronLeft')}<span>Back</span></button>` : ''}
        ${s < steps.length - 1 ? `<button class="gd-btn primary" data-act="guideNext"><span>Next</span>${i('ChevronRight')}</button>` : `<button class="gd-btn primary" data-act="guideClose">${i('Check')}<span>Done</span></button>`}
      </div>
    </div>
  </section></div>`
}
export function home(){
  const has=d.run.valid
  const names=['Véloce V10','Altis','Montclair 130']
  return `<section class="home cockpit-home">
    <header>${brand}<div class="suite-tools">
    <a class="profile-tool landing-back" href="./index.html" aria-label="Landing website">${i('House')}<span>Landing</span></a>
    <button class="profile-tool" data-act="profile" aria-label="Player profile">${i('UserRound')}<span>${escape(d.name)}<small>LVL ${two(level())}</small></span></button>
    ${round('mute',d.muted?'Enable sound':'Mute sound',d.muted?'VolumeX':'Volume2')}${round('fullscreen','Fullscreen',document.fullscreenElement?'Minimize':'Maximize','fs')}
    </div></header>
    <main><div class="dash-word">${title}</div>
    <nav aria-label="Main menu">
    ${btn(has?'continue':'start', has?tr('Continue','Weiter'):tr('Start game','Spiel starten'),'Play','ignite')}
    ${has?btn('start',tr('Start game','Spiel starten'),'Gauge'):''}
    ${btn('mode-0',tr('Free roam','Freie Fahrt'),'MountainSnow')}
    ${btn('garage',tr('Garage','Garage'),'Warehouse')}
    ${btn('map',tr('World map','Weltkarte'),'Map')}
    ${btn('photo',tr('Photo mode','Fotomodus'),'Camera')}
    ${btn('settings',tr('Settings','Einstellungen'),'Settings')}
    </nav></main>
    <aside aria-label="Vehicle selection">${names.map((n,m)=>`<button data-act="pickCar-${m}" aria-pressed="${d.car.model===m}"><small>0${m+1}</small>${n}</button>`).join('')}</aside>
    <footer>${btn('modes',tr('Game modes','Spielmodi'),'Flag')}${btn('controls',tr('Controls','Steuerung'),'Gamepad2')}${btn('guide',tr('How to play','Guide'),'BookOpen')}
    ${btn('conditions',weather[d.weather]+' · '+clock(),weatherIcon(),'when')}</footer>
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
  row('Display name', `<input type="text" maxlength="18" value="${d.name==='Driver 01'?'':escape(d.name)}" aria-label="Display name" autocomplete="nickname" placeholder="Driver name" data-field="name">`)
export const conditions = () =>
  select('weather', 'Weather', weather) +
  range('hour', 'Time of day', 0, 23.99, 0.05) +
  toggle('cycle', 'Day / night cycle') +
  toggle('dynamic', 'Changing weather')
export const setup = () => {
  const cars: [number, string, string][] = [
    [2, 'Montclair 130', 'montclair'],
    [1, 'Altis SUV', 'altis'],
    [0, 'Véloce V10', 'veloce'],
  ]
  const styles: [string, string][] = [
    ['cruise', 'Relaxed Cruise'],
    ['offroad', 'Off-Road'],
    ['perf', 'Performance'],
  ]
  return panel(
    'Welcome Driver',
    `<div class="setup-pro">
      ${nameField()}
      <div class="setup-label">Choose your starting vehicle</div>
      <div class="setup-cars">${cars
        .map(
          ([id, lbl, img]) =>
            `<button type="button" class="setup-car ${d.car.model === id ? 'active' : ''}" data-act="setupCar-${id}"><img src="./thumbs/${img}.webp" alt="${lbl}"><b>${lbl}</b></button>`,
        )
        .join('')}</div>
      <div class="setup-label">Driving preference</div>
      <div class="setup-chips">${styles
        .map(
          ([k, lbl]) =>
            `<button type="button" class="${d.prefStyle === k ? 'active' : ''}" data-act="setupStyle-${k}">${lbl}</button>`,
        )
        .join('')}</div>
      <div class="setup-row2">
        ${select('quality', 'Graphics', levels)}
        ${select('control', 'Controls', ['Automatic', 'Touch', 'Keyboard / pad'])}
        ${select('camera', 'Camera', cameras)}
      </div>
      <small class="setup-note">Saved on this device · Auto stats sync can be disabled in Settings</small>
      <div class="actions">${btn('go', 'Enter AURÉVOLT DRIVE', 'ChevronsRight', 'wide primary gamey-cta')}</div>
    </div>`,
    'wide-panel',
    'First-time driver setup',
  )
}
let settingsTab: 'gfx' | 'audio' | 'ctrl' | 'disp' | 'world' = 'gfx'
export const setSettingsTab = (t: string) => (settingsTab = (t as typeof settingsTab) || 'gfx')
export const settings = () => {
  const tabs: [typeof settingsTab, string, Icon][] = [
    ['gfx', 'Graphics', 'Gauge'],
    ['audio', 'Audio', 'Headphones'],
    ['ctrl', 'Controls', 'Gamepad2'],
    ['disp', 'Display', 'Maximize'],
    ['world', 'World', 'Sun'],
  ]
  const body =
    settingsTab === 'gfx'
      ? select('quality', 'Graphics preset', levels) +
        toggle('adaptive', 'Dynamic resolution') +
        range('res', 'Render scale', 0.5, 1.35, 0.05) +
        select('fps', 'Frame limit', ['Automatic', '30 FPS', '45 FPS', '60 FPS']) +
        toggle('shadows', 'Sun shadows') +
        toggle('traffic', 'Road traffic') +
        range('density', 'Traffic density', 0, 1, 0.05)
      : settingsTab === 'audio'
        ? toggle('muted', 'Mute all') +
          range('master', 'Master volume') +
          range('engine', 'Engine & turbo') +
          range('music', 'Music') +
          range('environment', 'Environment & tires') +
          range('ui', 'Menu sounds')
        : settingsTab === 'ctrl'
          ? select('control', 'Control layout', ['Automatic', 'Touch', 'Keyboard / pad']) +
            select('camera', 'Default camera', cameras) +
            toggle('manual', 'Manual transmission') +
            toggle('abs', 'Anti-lock brakes') +
            toggle('tc', 'Traction control') +
            toggle('esc', 'Stability control') +
            range('steering', 'Steering sensitivity', 0.4, 1.6, 0.05) +
            range('smoothing', 'Steering response', 3, 20, 1) +
            range('deadzone', 'Controller dead zone', 0.02, 0.4, 0.01)
          : settingsTab === 'disp'
            ? select('lang', 'Menu language', ['English', 'Deutsch']) +
              toggle('mph', 'Use MPH') +
              toggle('hud', 'Detailed HUD') +
              toggle('shake', 'Camera shake') +
              toggle('contrast', 'High contrast') +
              range('scale', 'Menu text size', 0.8, 1.2, 0.05)
            : conditions()
  return panel(
    tr('Settings', 'Einstellungen'),
    `<div class="stab-bar">${tabs.map(([k, lbl, ic]) => `<button class="${settingsTab === k ? 'active' : ''}" data-act="stab-${k}">${i(ic)}<span>${lbl}</span></button>`).join('')}</div>` +
      `<div class="stab-body">${body}</div>` +
      (configured?`<div class="stab-sync">${row('Auto-send stats (Google Sheets)',`<span class="sync"><small id="sync-state">${syncStatus()}</small><input type="checkbox" data-field="shareStats" ${sharing()?'checked':''}></span>`)}</div>`:'')+
      `<div class="actions">${btn('fullscreen', document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen', document.fullscreenElement ? 'Minimize' : 'Maximize')}${btn('controls', 'Keys', 'Keyboard')}${btn('guide', 'How to play', 'BookOpen')}${btn('resetOnb', 'Reset name', 'RotateCcw')}${btn('back', 'Done', 'Check', 'primary')}</div>`,
    'wide-panel',
  )
}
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
    'Credits &amp; licenses',
    `<iframe title="Asset credits and licenses" style="width:100%;height:58dvh;display:block;border:0;border-radius:10px" src="./licenses.html?embed"></iframe>`,
    'wide-panel',
  )
export const about = () =>
  panel(
    'About AURÉVOLT DRIVE',
    `<div class="about-wrap">
      <p class="about-lead">A browser-based open-world driving simulator built by <strong>SOOBAN TALHA TECHNOLOGIES</strong> using WebGL 2, Three.js, Meshopt compression and a 120 Hz fixed-timestep vehicle physics engine.</p>
      <div class="about-grid">
        <article><h4>Open World &amp; Off-Road</h4><p>Explore a 32 km alpine-to-coast loop featuring mountain switchbacks, dirt, gravel, mud and rock trails, a flat mountain-top village (<em>Hameau des Cimes</em>), six fuel stations and three six-lane toll plazas.</p></article>
        <article><h4>Garage &amp; Vehicles</h4><p>Three playable vehicles with tuned physics, surface-specific traction, distinct synthesized &amp; sampled audio, custom paint, tint, plates and camera inspection: <em>Véloce V10</em>, <em>Altis</em> and <em>Montclair 130</em>.</p></article>
        <article><h4>Graphics &amp; Performance</h4><p>Adaptive dynamic resolution, worker-based terrain &amp; road streaming, GPU instancing, quality presets from Battery Saver to Ultra, and lightweight mobile resource packs.</p></article>
        <article><h4>Privacy &amp; Data</h4><p>No account required. Names, settings and progress stay locally in <code>localStorage</code>; Photo Mode snapshots stay in IndexedDB. Reset anytime inside Profile.</p></article>
        <article><h4>Terms of Use</h4><p>Provided &ldquo;as is&rdquo; for personal, non-commercial play. Third-party models, panoramas and audio remain under their respective licences.</p></article>
        <article><h4>Contact &amp; Support</h4><p>Email: <a href="mailto:soobantalhatechnologies@gmail.com">soobantalhatechnologies@gmail.com</a><br>Instagram: <a href="https://www.instagram.com/developer_sooban/" target="_blank" rel="noopener noreferrer">@developer_sooban ↗</a> · <a href="https://www.instagram.com/soobantalha.technologies/" target="_blank" rel="noopener noreferrer">@soobantalha.technologies ↗</a></p></article>
      </div>
      <div class="actions">${btn('garage', 'Open Garage', 'Warehouse')}${btn('map', 'World Map', 'Map')}${btn('credits', 'Licenses &amp; Attributions', 'Info', 'primary')}</div>
    </div>`,
    'wide-panel',
    'SOOBAN TALHA TECHNOLOGIES',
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
    `<div class="modes">${[0, 1, 3, 2, 6].map((j) => {
      const m = modes[j]
      return btn('mode-' + j, `<span><b>${m.name}</b><em>${m.desc}</em><small>${m.xp ? m.end - m.start + ' M · ' + m.xp + ' XP' : 'OPEN ROAM'}${d.best[j] ? ' · PB ' + time(d.best[j]) : ''}</small></span>${i('ChevronRight')}`, modeIcons[j], 'mode')
    }).join('')}${btn('photo', '<span><b>Photo Studio</b><em>Free orbit camera, lens blur & colour grades.</em><small>PHOTO STUDIO</small></span>' + i('ChevronRight'), 'Camera', 'mode')}</div>`,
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
      row('Driver ID', '<code class="driver-id">'+d.playerId+'</code>') +
      (configured?row('Share name & drive stats',`<span class="sync"><small id="sync-state">${syncStatus()}</small><input type="checkbox" data-field="shareStats" ${sharing()?'checked':''}></span>`):'')+
      `<div class="stats"><b>LVL ${two(level())}<small>${d.xp} XP</small></b><b>${(d.distance / 1000).toFixed(1)} km<small>Driven</small></b><b>${d.wins}<small>Finishes</small></b><b>${d.discovered.length}/${locations.length}<small>Landmarks</small></b></div><h3>Missions</h3>${missions.map((label, j) => row(label, d.achieved.includes(j) ? i('Check') : '50 XP')).join('')}<p>Reach level 2 for polished chrome paint. Every 300 XP adds a level.</p><div class="actions">${btn('gallery', 'Photos · ' + d.photos, 'Image')}${btn('save', 'Save', 'Save')}${btn('export', 'Export', 'Download')}${btn('import', 'Import', 'Upload')}${btn('resetSave', 'Reset', 'Trash2')}</div><input id="file" hidden type="file" accept=".json"></input>`,
  )
export function pause(v: Vehicle) {
  return panel(
    'Paused',
    `<div class="pause">${btn('resume', 'Resume', 'Play', 'primary')}${btn('restart', 'Restart route', 'RotateCcw')}${btn('camera', cameras[d.camera], 'Camera')}${btn('map', 'World map', 'Map')}${btn('photo', 'Photo mode', 'Aperture')}${btn('garage', 'Garage', 'Warehouse')}${btn('conditions', 'Time & weather', 'Sun')}${btn('settings', 'Settings', 'Settings')}${btn('controls', 'Controls', 'Gamepad2')}${btn('guide', 'How to play', 'BookOpen')}${btn('save', 'Save game', 'Save')}${btn('home', 'Main menu', 'House')}</div>`,
    '',
    region(v.s)[1] + ' &nbsp; / &nbsp; ' + modes[d.run.mode].name,
  )
}
export function worldMap(v: Vehicle) {
  const legend: [string, string][] = [
    ['white', 'Main Highway'],
    ['gold', 'Mountain Road'],
    ['ochre', 'Village & Camp'],
    ['orange', 'AURÉVOLT Fuel'],
    ['violet', 'Toll Plaza'],
    ['green', 'Viewpoint'],
    ['blue', 'Parking & Lake'],
  ]
  const near = ((v.s % 32000) + 32000) % 32000
  const loopDist = (a: number, b: number) => {
    const raw = Math.abs((((a - b) % 32000) + 32000) % 32000)
    return Math.min(raw, 32000 - raw)
  }
  const fmtDist = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`)
  const pickNearest = (cat: string) => {
    let bestI = -1,
      bestD = Infinity
    locations.forEach((l, idx) => {
      if (l[2] !== cat) return
      const d = loopDist(l[0], near)
      if (d < bestD) {
        bestD = d
        bestI = idx
      }
    })
    return { idx: bestI, dist: bestD, loc: bestI >= 0 ? locations[bestI] : null }
  }
  const nearFuel = GAS_STATIONS.reduce((best,p)=>loopDist(p.s,near)<loopDist(best.s,near)?p:best)
  const fuelDistance=loopDist(nearFuel.s,near)
  const nearToll = pickNearest('Toll')
  const villageIdx = locations.findIndex((x) => x[0] === 9575)
  const villageDist = villageIdx >= 0 ? loopDist(9575, near) : Infinity
  const pv =
    fuelDistance<=1400 && fuelDistance<=nearToll.dist
      ? { img: 'fuel.jpg', tag: 'NEAREST FUEL STATION', title: nearFuel.name, dist: fmtDist(fuelDistance) + ' away', act: 'pump-'+nearFuel.s }
      : nearToll.loc && nearToll.dist <= 1600
        ? { img: 'toll.jpg', tag: 'NEAREST TOLL PLAZA', title: nearToll.loc[1], dist: fmtDist(nearToll.dist) + ' away', act: 'loc-' + nearToll.idx }
        : villageDist <= 1800
          ? { img: 'village.jpg', tag: 'MOUNTAIN VILLAGE', title: 'Hameau des Cimes', dist: fmtDist(villageDist) + ' away', act: 'loc-' + villageIdx }
          : { img: 'summit.jpg', tag: 'FEATURED VIEWPOINT', title: 'Eagle Summit', dist: 'Scenic Pass', act: 'summit' }
  return panel(
    'World Map',
    `<div class="atlas"><div class="mapbox"><canvas id="atlas"></canvas><div class="explore map-pills">${btn('site-0', 'Chalet')}${btn('summit', 'Summit')}${btn('loc-' + villageIdx, 'Village')}${btn('pump-'+nearFuel.s, 'Fuel')}${nearToll.idx >= 0 ? btn('loc-' + nearToll.idx, 'Toll') : ''}</div><div class="zoom">${round('plus', 'Zoom in', 'Plus') + round('minus', 'Zoom out', 'Minus') + round('center', 'Center', 'LocateFixed')}</div><div class="legend">${legend.map(([c, l]) => `<span class="chip ${c}"><b></b>${l}</span>`).join('')}</div></div><div class="map-side"><div class="map-preview-card"><img src="./gallery/${pv.img}" alt="${pv.title}"><div class="map-preview-body"><small>${pv.tag}</small><strong>${pv.title}</strong><span class="pv-dist">${pv.dist}</span>${btn(pv.act, 'Set Route', 'Navigation', 'primary')}</div></div><div class="places"></div></div></div><div class="actions" id="mapActions"></div>`,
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
  catLabel: string
  engine: string
  weight: string
  capability: string
  cats: GarageCat[]
  playable: boolean
  power: string
  torque: string
  zero100: string
  drive: string
  swatch: string
}[] = [
  { id: 2, name: 'Montclair 130', brand: 'SOOBAN · OFF-ROAD', catLabel: 'Expedition SUV', engine: '3.0L I6 Diesel (tuned)', weight: '2,492 kg', capability: 'High · Mud / Rock', cats: ['all', 'suv', 'luxury', 'offroad'], playable: true, power: '296 hp', torque: '650 Nm', zero100: '7.5 s', drive: '4WD', swatch: '#6a665d' },
  { id: 1, name: 'Altis', brand: 'SOOBAN · SUV', catLabel: 'All-Terrain SUV', engine: '2.8L I4 Diesel (tuned)', weight: '2,160 kg', capability: 'Strong · Gravel / Dirt', cats: ['all', 'suv', 'indian', 'offroad'], playable: true, power: '201 hp', torque: '500 Nm', zero100: '9.4 s', drive: '4WD', swatch: '#d9dde2' },
  { id: 0, name: 'Véloce V10', brand: 'SOOBAN · GT', catLabel: 'Mid-Engine Coupé', engine: '5.2L V10 (tuned)', weight: '1,630 kg', capability: 'Tarmac / Track', cats: ['all', 'sports', 'luxury'], playable: true, power: '602 hp', torque: '560 Nm', zero100: '3.2 s', drive: 'AWD', swatch: '#a8b2be' },
]

export function openAtelier(){garageCat='all';garageCustom=false}
const filtered=()=>SHOWROOM_FLEET.filter(v=>v.cats.includes(garageCat))
export function currentInCategory(){return filtered().some(v=>v.id===d.car.model)}
export function cycleCar(step:number){
  const items=filtered(),n=items.findIndex(v=>v.id===d.car.model)
  return items[n<0?0:(n+step+items.length)%items.length].id
}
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
  const visibleFleet=filtered()
  const cats: [GarageCat,string,Icon][]=[['all','All','CarFront'],['suv','SUV','Mountain'],['sports','Sport','Gauge'],['luxury','Luxury','Medal'],['offroad','Trail','Compass']]
  const customDrawer = garageCustom
    ? `<div class="g-custom scroll"><h3>Body colour</h3><div class="swatches">${Object.entries(colors)
        .map(
          ([name, c]) =>
            `<button data-act="paint-${c}" aria-label="${name}" title="${name}" style="background:${c}" class="${c === d.car.paint ? 'checked' : ''}"></button>`,
        )
        .join('')}</div>${color('paint', 'Custom colour')}${select('car.finish', 'Paint finish', ['Metallic', 'Matte', 'Satin', ...(level() > 1 ? ['Chrome'] : [])], d.car.finish)}${d.car.model === 0 ? select('car.wheels', 'Wheel style', ['Original', 'Ten spoke'], d.car.wheels) : ''}${color('rims', 'Wheel finish')}${d.car.model===1?'':color('brakes', 'Calipers')}${d.car.model === 0 ? color('leather', 'Interior') : ''}${d.car.model===1?'':color('led', 'Headlights')}${range('car.tint', 'Glass tint', 0.12, 0.94, 0.02, d.car.tint)}${row('Plate', `<input data-field="car.plate" type="text" value="${escape(d.car.plate)}" maxlength="9">`)}<div class="actions">${btn('stock', 'Factory', 'RotateCcw')}${btn('gcustom', 'Done', 'Check', 'primary')}</div></div>`
    : ''

  const angles:[number,string,Icon][]=[[0,'Orbit','RotateCcw'],[1,'Front','CarFront'],[2,'Rear','ArrowDown'],[3,'Side','ChevronRight'],[5,'Top','Scan'],[6,'Cabin','Gauge'],[7,'Wheel','Disc3']]
  return `<section class="atelier ${garageCustom?'editing':''}">
    <header>${round('back','Back','ArrowLeft')}<strong>Garage</strong>
    <div class="view-strip">${angles.map(([idx,label,ic])=>`<button data-act="gangle-${idx}" title="${label}" aria-label="${label}" aria-pressed="${view===idx}">${i(ic)}<span>${label}</span></button>`).join('')}</div>
    ${round('glight','Studio lighting','Sun')}${round('inspect','Hide controls','EyeOff')}</header>
    <aside>
      <section class="spec-head"><small>${active.catLabel}</small><h2>${active.name}</h2></section>
      ${garageCustom?customDrawer:`<div class="metrics">
       ${[['Gauge','Power',active.power],['Disc3','Torque',active.torque],['Timer','0–100',active.zero100],['CarFront','Drive',active.drive]].map(([icon,label,text])=>`<div>${i(icon as Icon)}<div><small>${label}</small><b>${text}</b></div></div>`).join('')}
       </div><div class="quick-colors">${Object.entries(colors).slice(0,7).map(([name,c])=>`<button data-act="paint-${c}" style="--chip:${c}" title="${name}" aria-label="${name}" aria-pressed="${d.car.paint===c}"></button>`).join('')}</div>
      <div class="tune">${round('rev','Engine sound','Volume2')}${btn('gcustom','Customize','SlidersHorizontal')}</div>
      ${btn('drive','Drive','ChevronsRight','road')}`}
    </aside>
    <footer><div class="filters">${cats.map(([key,lbl,ic])=>`<button data-act="gcat-${key}" aria-label="${lbl}" title="${lbl}" aria-pressed="${key===garageCat}">${i(ic)}<span>${lbl}</span></button>`).join('')}</div>
    <div class="collection">${visibleFleet.length>1?round('gprev','Previous car','ChevronLeft'):''}
    ${visibleFleet.map(v=>`<button class="g-card" data-act="pickCar-${v.id}" aria-pressed="${v.id===d.car.model}" aria-label="${v.name}"><img alt="" src="./thumbs/${['veloce','altis','montclair'][v.id]}.webp"><span>${v.name}</span></button>`).join('')}
    ${visibleFleet.length>1?round('gnext','Next car','ChevronRight'):''}</div></footer>
    </section>`
}
const hornIcon = `<svg class="horn-svg" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10v4a1 1 0 0 0 1 1h3l5 4V5L7 9H4a1 1 0 0 0-1 1Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19.5 6a9 9 0 0 1 0 12"/></svg>`
export function hud() {
  const run = d.run,
    pads = touch()
  return `<section class="hud ${pads ? 'touch' : ''} ${d.hud ? '' : 'minimal'}">
 <div class="hud-title"><small>${modes[run.mode].name}</small><b id="region"></b></div>
 <div class="objective" id="mission"></div>
 <div class="tools hud-tools">${pads?'':`<button class="round horn-tool" data-act="horn" data-horn="1" aria-label="Horn · H" title="Horn · H">${hornIcon}</button>`}${round('lights', 'Headlights', 'Lightbulb')}${round('camera', 'Change camera', 'Camera')}${round('reset', 'Reset vehicle', 'RotateCcw')}${round('pause', 'Pause', 'Pause')}</div>
 <button class="minimap" data-act="map" aria-label="Open world map"><canvas id="mini"></canvas><span class="map-chip">${i('Map')}${tr('Map', 'Karte')}</span></button>
 <div class="gauge" aria-label="Speedometer">
 <svg class="dial" viewBox="0 0 200 200" aria-hidden="true">
 <defs><linearGradient id="gaugeGold" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#10b981"/><stop offset="0.45" stop-color="#84cc16"/><stop offset="0.78" stop-color="#f97316"/><stop offset="1" stop-color="#ef233c"/></linearGradient></defs>
 <circle class="track" cx="100" cy="100" r="86" pathLength="100"/>
 <circle id="speedArc" class="speed-arc" cx="100" cy="100" r="86" pathLength="100"/>
 <circle class="track inner" cx="100" cy="100" r="72" pathLength="100"/>
 <circle id="rpmArc" class="rpm-arc" cx="100" cy="100" r="72" pathLength="100"/>
 </svg>
 <div class="gauge-core"><span id="gear">1</span><strong id="speed">000</strong><small>${d.mph ? 'MPH' : 'KM/H'}</small></div>
 <div class="rev" aria-hidden="true"><b></b></div>
 </div>
 <div class="dash-info"><div id="telemetry"></div><div id="weather"></div><div class="fuel-meter"><span id="fuelPct">⛽ 100%</span><div class="fuel-track"><b id="fuelBar"></b></div></div><div class="hud-assists"><i class="${d.abs ? 'on-cyan' : ''}">ABS</i><i class="${d.tc ? 'on-cyan' : ''}">TCS</i><i class="${d.esc ? 'on-cyan' : ''}">ESP</i><i class="on-lime">${d.car.model ? '4WD' : 'AWD'}</i></div><div id="limit"></div></div>
 <div id="count"></div>
 ${
   pads
     ? `<div class="signals">${round('leftSignal', 'Left indicator', 'ChevronLeft')}${round('rightSignal', 'Right indicator', 'ChevronRight')}</div><button class="horn-btn" data-horn="1" data-act="horn" aria-label="Horn" title="Horn">${hornIcon}<span>HORN</span></button><div id="wheel" aria-label="Steering wheel"><svg viewBox="0 0 120 120" aria-hidden="true">
 <defs><linearGradient id="aluminium" x2=".25" y2="1">
 <stop stop-color="#fafcff"/><stop offset=".3" stop-color="#a3b1bc"/><stop offset=".6" stop-color="#424e5c"/><stop offset="1" stop-color="#ced9e1"/>
 </linearGradient></defs>
 <circle cx="60" cy="60" r="51" stroke="url(#aluminium)" stroke-width="14" fill="#070e1870"/>
 <circle cx="60" cy="60" r="51" stroke="#121821" stroke-width="11" fill="none"/>
 <path d="M10 49 42 50Q60 46 78 50L110 49 108 65 83 69Q72 73 67 109L53 109Q48 73 37 69L12 65Z" fill="url(#aluminium)" stroke="#131923"/>
 <path d="M11 51 38 53 49 67 57 105 63 105 71 67 82 53 109 51 107 62 79 65Q67 67 60 87Q53 67 41 65L13 62Z" fill="#1e2631"/>
 <circle cx="60" cy="60" r="21" fill="#111821" stroke="#4a5663" stroke-width="1.3"/>
 <path d="M60 3v11" stroke="#ef233c" stroke-width="5"/><path d="M20 57h10m-5-4v8m65-4h10" stroke="white" stroke-width="1.4"/></svg>${mark}</div>
 <div class="pedals"><div><button data-pedal="reverse" aria-label="Reverse">R</button><button data-pedal="hand" aria-label="Handbrake">P</button></div><button data-pedal="brake" aria-label="Brake"><span>Brake</span></button><button data-pedal="gas" aria-label="Accelerate"><span>Gas</span></button></div>
 ${d.manual ? '<div class="shift">' + round('down', 'Shift down', 'Minus') + round('up', 'Shift up', 'Plus') + '</div>' : ''}`
     : ''
 }
 </section>`
}
