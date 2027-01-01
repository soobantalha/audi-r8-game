import { ramp, trail } from './network'
import { installAnalytics, telemetryFrame, track, setSharing } from './analytics'
import { SPECS as models } from './vehicle'
import { villagePlateau, GAS_STATIONS, MOUNTAIN_POIS } from './mountainNet'
import { closeDirectory, showDirectory } from './destinations'
import {
  activeHome,
  approach,
  bay,
  district,
  bearing,
  driveAngle,
  driveway,
  entries,
  homeAt,
  lane,
  onLane,
} from './places'
import './style.css'
import './salon.css'
import './premium.css'
import './touring.css'
import './aaa.css'
import './edition.css'
import './dashboard.css'
import './atelier.css'
import './titanium.css'
import './apex.css'
import { driverName } from './driver'
import {
  data as d,
  mobile,
  save,
  restore,
  exportData,
  parse,
  download,
  gallery,
  factory, chooseModel,
  cameras,
  weather,
  bindings,
  preset,
} from './state'
import { modes, road, local, locations, gates, region, onSpur, clamp, mod, length } from './route'
import { CAMERAS, limitAt } from './highway'
import { Vehicle, Inputs } from './vehicle'
import { Simulation, photoDefault } from './render'
import { Sound } from './audio'
import { Atlas } from './map'
import * as UI from './ui'

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
const ui = $('#ui'),
  audio = new Sound(),
  atlas = new Atlas(),
  car = new Vehicle(),
  showcase = new Vehicle()
let sim: Simulation,
  sceneReady = false,
  failed = false
let screen = 'home',
  stack: string[] = [],
  nextAction = 'mode-0',
  hiddenTools = false,
  keyBinding = '',
  messageTimer = 0,
  score = '',
  medal = '',
  pending = '',
  countdown = 0,
  clean = 0
const keys = new Set<string>(),
  pedals = new Map<number, string>()
let turn = 0,
  activeGamepad: Gamepad | null = null,
  gameButtons: number[] = [],
  navIndex = -1
let driveInput: Inputs = { gas: 0, brake: 0, steer: 0, reverse: false, hand: false, boost: false }
const run = () => d.run,
  mode = () => run().mode
let checkpoints = gates(mode())
const playing = () => screen === 'drive'
const activeScene = () => playing() || screen === 'garage' || screen === 'photo'
const setNotice = (msg: string, duration = 2350) => {
  clearTimeout(messageTimer)
  $('#notice').textContent = msg
  if (msg) messageTimer = window.setTimeout(() => ($('#notice').textContent = ''), duration)
}
function applyPrefs() {
  document.body.classList.toggle('contrast', d.contrast)
  document.documentElement.style.setProperty('--scale', String(d.scale))
}
function record() {
  if (run().valid)
    Object.assign(run(), {
      s: car.s,
      d: car.d,
      angle: mod(car.heading - road(car.s).a + Math.PI, 2 * Math.PI) - Math.PI,
    })
  return save()
}
function clearInput() {
  keys.clear()
  pedals.clear()
  turn = 0
  keyBinding = ''
  navIndex = -1
  drags.clear()
}
function show(name: string, replace = false) {
  if (playing() && name !== 'drive') {track('pause'); record()}
  if (screen === 'photo' && name !== 'photo') sim.lens?.target.setSize(8, 8)
  if (name === 'pause') setNotice('', 0)
  if (name === 'home' || name === 'drive') stack = []
  else if (name !== screen && !replace) stack.push(screen)
  screen = name
  hiddenTools = false
  clearInput()
  if (sim) {
    sim.initCam = true
    sim.look = 0
    sim.elevation = 0
    sim.zoom = 1
  }
  render()
}
function render() {
  closeDirectory()
  const visible = activeScene() || (screen === 'home' && sceneReady) || stack.includes('pause') || screen === 'pause' || screen === 'result'
  document.body.classList.toggle('live', visible && sceneReady)
  document.body.classList.toggle('playing', playing())
  applyPrefs()
  switch (screen) {
    case 'home':
      ui.innerHTML = UI.home()
      break
    case 'setup':
      ui.innerHTML = UI.setup()
      break
    case 'guide':
      ui.innerHTML = UI.guide()
      break
    case 'modes':
      ui.innerHTML = UI.gameModes()
      break
    case 'drive':
      ui.innerHTML = UI.hud()
      updateHUD()
      break
    case 'map':
      ui.innerHTML = UI.worldMap(car)
      showDirectory(car.s)
      drawMap()
      break
    case 'pause':
      ui.innerHTML = UI.pause(car)
      break
    case 'profile':
      ui.innerHTML = UI.profile()
      break
    case 'settings':
      ui.innerHTML = UI.settings()
      break
    case 'controls':
      ui.innerHTML = UI.controls()
      break
    case 'credits':
      ui.innerHTML = UI.credits()
      break
    case 'about':
      ui.innerHTML = UI.about()
      break
    case 'conditions':
      ui.innerHTML = UI.panel(
        'World conditions',
        UI.conditions() + UI.btn('back', 'Done', 'Check', 'wide primary'),
      )
      break
    case 'photo':
    case 'garage':
      ui.innerHTML = hiddenTools
        ? UI.round('reveal', 'Show controls', 'PanelLeftOpen', 'studio-bar')
        : UI.studio(sim.view, screen === 'photo', sim.photo)
      break
    case 'result':
      ui.innerHTML = UI.panel(
        medal,
        score +
          '<div class="actions">' +
          UI.btn('home', 'Main menu', 'House') +
          UI.btn('restart', 'Drive again', 'RotateCcw', 'primary') +
          '</div>',
        '',
        'Route results',
      )
      break
    case 'confirm':
      ui.innerHTML = UI.panel(
        'Reset save?',
        '<p class="required">This removes your local settings, photos and driving progress.</p><div class="actions">' +
          UI.btn('back', 'Cancel') +
          UI.btn('erase', 'Reset save', 'Trash2', 'primary') +
          '</div>',
      )
      break
    case 'exit':
      ui.innerHTML = UI.panel(
        UI.tr('Exit game', 'Spiel beenden'),
        '<p class="required">' +
          UI.tr(
            'Close AURÉVOLT DRIVE? Your progress is saved on this device.',
            'AURÉVOLT DRIVE schließen? Dein Fortschritt bleibt gespeichert.',
          ) +
          '</p><div class="actions">' +
          UI.btn('back', UI.tr('Cancel', 'Abbrechen'), 'ArrowLeft') +
          UI.btn('quit', UI.tr('Exit', 'Beenden'), 'Power', 'primary') +
          '</div>',
        '',
        'AURÉVOLT DRIVE',
      )
      break
    case 'title':
      ui.innerHTML = UI.panel(
        'AURÉVOLT DRIVE',
        UI.brand + UI.btn('home', 'Main menu', 'Play', 'wide primary'),
      )
      break
    case 'gallery':
      ui.innerHTML = UI.panel('Photo collection', '<div id="photos">Loading photos…</div>', 'wide-panel')
      void loadGallery()
      break
  }
}
async function loadGallery() {
  try {
    const photos = await gallery('read')
    if (screen !== 'gallery') return
    const target = $('#photos')
    target.textContent = photos.length ? '' : 'Capture your first shot in Photo Mode.'
    for (const blob of photos.reverse()) {
      const img = new Image(),
        btn = document.createElement('button')
      img.style.width = '100%'
      img.src = URL.createObjectURL(blob)
      img.onload = () => URL.revokeObjectURL(img.src)
      btn.onclick = () => download(URL.createObjectURL(blob), 'Aurevolt-Drive.png')
      btn.setAttribute('aria-label', 'Download photo')
      btn.append(img)
      target.append(btn)
    }
  } catch {
    setNotice('Photo storage is unavailable in this browser.')
  }
}
function routePreview(){
  const card=document.querySelector<HTMLElement>('.map-preview-card')
  if(!card)return
  // Keep the nearby suggestion only until a destination is selected.
  if(atlas.waypoint===null){
    if(card.dataset.nearby){card.innerHTML=card.dataset.nearby;delete card.dataset.nearby}
    return
  }
  card.dataset.nearby??=card.innerHTML
  const s=local(atlas.waypoint)
  const site=atlas.site<0?undefined:entries[atlas.site],place=locations.find(([station])=>station===s)
  const fuel=GAS_STATIONS.find(p=>p.s===s),peak=MOUNTAIN_POIS.find(p=>p.s===s)
  const name=site?.[1]??fuel?.name??peak?.name??place?.[1]??'Dropped pin'
  const type=site?.[2]??(fuel?'Fuel':peak?.kind??place?.[2]??'Waypoint')
  const image=type==='Fuel'||type==='Petrol'?'fuel':type==='Toll'?'toll':type==='Viewpoint'?'summit':site||type==='Village'?'village':''
  const photo=card.querySelector('img')!
  photo.hidden=!image
  if(image&&photo.getAttribute('src')!=='./gallery/'+image+'.jpg')photo.src='./gallery/'+image+'.jpg'
  photo.alt=''
  card.querySelector('small')!.textContent=type.toUpperCase()
  card.querySelector('strong')!.textContent=name
  const metres=atlas.remaining(car)
  card.querySelector('.pv-dist')!.textContent=metres>=1000?(metres/1000).toFixed(1)+' km':Math.round(metres)+' m'
  const button=card.querySelector('button')!
  button.dataset.act='navigate'
}
function drawMap() {
  if (screen !== 'map') return
  atlas.draw($('#atlas'), car, false, undefined, sim?.world.traffic)
  routePreview()
  $('#mapActions').innerHTML =
    atlas.waypoint !== null
      ? (atlas.hasAlternative(car)
          ? UI.round(
              'scenic',
              atlas.scenic ? 'Use main road' : 'Use scenic route',
              atlas.scenic ? 'Mountain' : 'Route',
            )
          : '') +
        UI.btn('clear', 'Clear pin') +
        UI.btn('travel', 'Fast travel', 'MapPin') +
        UI.btn('navigate', 'Navigate', 'Navigation', 'primary')
      : UI.btn('center', 'Recenter', 'LocateFixed') + UI.btn('back', 'Back', 'ArrowLeft', 'primary')
}
function back() {
  if (hiddenTools) {
    hiddenTools = false
    render()
    return
  }
  if (playing()) {
    show('pause')
    return
  }
  if (screen === 'home') return
  if(screen==='setup'&&!d.setup){location.href='./index.html';return}
  const dest = stack.pop() || 'home'
  if (screen === 'result' || (!run().valid && dest === 'drive')) show('home')
  else show(dest, true)
}
function launch(j: number, s = modes[j].start, resume = false) {
  clean = 0
  if (!resume) {
    d.run = { valid: true, mode: j, s, d: 1.85, angle: 0, time: 0, gate: 0, penalty: 0 }
    if (j === 0 && s === modes[0].start && Math.abs(s - 22690) > 10) {
      run().d = lane(s)
      run().angle = bearing(s)
    }
    if (j === 6) {
      d.camera = 5
      d.hour = 17.25
      d.weather = 0
    } else if (d.camera === 5 && j > 0) d.camera = 0
  }
  track('mode')
  checkpoints = gates(j)
  car.model=d.car.model
  car.reset(s, run().d, run().angle)
  acc = 0
  last = performance.now()
  countdown = modes[j].gold && !resume ? 3 : 0
  sim.light = d.hour < 6 || d.hour >= 18
  sim.indicator = 0
  sim.world.traffic.forEach((t) => (t.userData.started = false))
  sim.world.obstacles.moving.length = 0
  sim.world.stream(s, car.d)
  record()
  show('drive')
}
function inspect(j: number) {
  const poses = [
    [-0.94, 0.15, 6.15],
    [0, 0.15, 6.1],
    [Math.PI, 0.18, 6.1],
    [Math.PI / 2, 0.11, 7.7],
    [-Math.PI / 2, 0.1, 7.7],
    [0, 1.568, 9.5],
    [0, 0, 0],
    [1.49, 0.1, 1.62],
  ]
  sim.view = j
  ;[sim.orbit, sim.tilt, sim.distance] = poses[j]
  sim.initCam = true
}
function ready(action: string) {
  if (sceneReady) return true
  if (failed) {
    setNotice('3D unavailable. Enable WebGL 2 and reload the game.', 6000)
    return false
  }
  pending = action
  setNotice('Loading cars and roads…', 30000)
  return false
}
function act(action: string) {
  if (!action) return
  if (action === 'customize') {
    act('garage')
    requestAnimationFrame(() => document.querySelector('.swatches')?.scrollIntoView({ block: 'center' }))
    return
  }
  audio.init()
  if (action !== 'horn') audio.fx()
  const [id, arg] = action.split('-')
  if (
    [
      'photo',
      'garage',
      'start',
      'mode',
      'continue',
      'restart',
      'go',
      'navigate',
      'travel',
      'drive',
    ].includes(id) &&
    !ready(action)
  )
    return
  if (id === 'mode' || id === 'start' || id === 'continue' || id === 'navigate' || id === 'travel') {
    nextAction = id === 'start' ? 'autoroute' : action
    if (!d.setup || !driverName(d.name)) {
      show('setup')
      return
    }
    begin(nextAction)
    return
  }
  switch (id) {
    case 'go':
      if (!driverName(d.name)) { setNotice('Enter a driver name'); return }
      d.setup = true
      d.name = driverName(d.name)
      sim?.car.apply()
      sim?.configure()
      save()
      track('session')
      if (!d.guideSeen && !pending) {
        UI.setGuideStep(0)
        show('guide', true)
      } else if (pending) {
        const after=pending
        pending=''
        show('home',true)
        act(after)
      }
      else if (nextAction) begin(nextAction)
      else show('home')
      break
    case 'setupCar': {
      const m = Number(arg)
      if (m >= 0 && m <= 2) {
        chooseModel(m)
        sim?.car.apply()
        save()
        render()
      }
      break
    }
    case 'setupStyle':
      d.prefStyle = arg || 'cruise'
      d.steering = arg==='offroad'?1.17:arg==='perf'?1.06:1
      d.smoothing = arg==='offroad'?10:arg==='perf'?14:9
      save()
      render()
      break
    case 'back':
      back()
      break
    case 'home':
    case 'title':
    case 'guide':
      UI.setGuideStep(0)
      show('guide')
      break
    case 'guideStep':
      UI.setGuideStep(Number(arg) || 0)
      render()
      break
    case 'guidePrev':
      UI.setGuideStep(UI.getGuideStep() - 1)
      render()
      break
    case 'guideNext':
      UI.setGuideStep(UI.getGuideStep() + 1)
      render()
      break
    case 'guideClose':
      d.guideSeen = true
      save()
      if (pending) {
        const after = pending
        pending = ''
        show('home', true)
        act(after)
      } else if (nextAction && !stack.length) {
        const na = nextAction
        nextAction = ''
        begin(na)
      } else if (stack.length) {
        back()
      } else show('home', true)
      break
    case 'guideGo': {
      d.guideSeen = true
      save()
      pending = ''
      nextAction = ''
      const target = action.slice('guideGo-'.length)
      show('home', true)
      act(target)
      break
    }
    case 'modes':
    case 'settings':
    case 'profile':
    case 'credits':
    case 'about':
    case 'controls':
    case 'conditions':
    case 'gallery':
      show(id)
      break
    case 'map':
      atlas.reset()
      atlas.focus = car.s
      atlas.zoom = 5.5
      show('map')
      break
    case 'pause':
      show('pause')
      break
    case 'resume':
      show('drive')
      break
    case 'drive':
      if (stack.includes('pause')) show('drive')
      else act(run().valid ? 'continue' : 'start')
      break
    case 'restart':
      atlas.clear()
      launch(mode())
      break
    case 'mute':
      d.muted = !d.muted
      save()
      render()
      break
    case 'fullscreen':
      if(!document.fullscreenElement && !document.documentElement.requestFullscreen){
        setNotice('Fullscreen is unavailable here.')
        break
      }
      void (
        document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen?.()
      )?.catch(() => setNotice('Fullscreen is unavailable here.'))
      break
    case 'resetOnb':
      d.setup = false
      save()
      location.href = './index.html'
      break
    case 'rev':
      audio.revPreview(d.car.model)
      setNotice(models[d.car.model].name)
      break
    case 'pickCar': {
      if(!ready(action))return
      const m = Number(arg)
      if (m >= 0 && m <= 2) {
        chooseModel(m)
        sim?.car.apply()
        inspect(0)
        save()
        render()
        setTimeout(() => audio.revPreview(m), 0)
        setNotice(models[m].name)
        track('car')
      }
      break
    }
    case 'gcat':
      UI.setGarageCat(arg)
      if(!UI.currentInCategory()) {act('pickCar-'+UI.cycleCar(1));return}
      render()
      break
    case 'stab':
      UI.setSettingsTab(arg)
      render()
      break
    case 'gcustom':
      UI.toggleGarageCustom()
      render()
      break
    case 'gprev':
    case 'gnext': {
      const step = id === 'gnext' ? 1 : -1
      act('pickCar-'+UI.cycleCar(step))
      break
    }
    case 'glight':
      sim.studioLight=(sim.studioLight+1)%3
      sim.updateStudio()
      setNotice(['Champagne','Daylight','Midnight'][sim.studioLight])
      break
    case 'gangle':
      inspect(Number(arg))
      render()
      break
    case 'garage':
      UI.openAtelier()
      inspect(0)
      show('garage')
      break
    case 'photo':
      sim.photo = { ...photoDefault }
      show('photo')
      break
    case 'photoReset':
      sim.photo = { ...photoDefault }
      render()
      break
    case 'hide':
    case 'inspect':
    case 'reveal':
      hiddenTools = !hiddenTools
      render()
      break
    case 'capture':
      capture()
      break
    case 'camera':
      d.camera = (d.camera + 1) % cameras.length
      sim.initCam = true
      sim.look = 0
      sim.elevation = 0
      sim.zoom = 1
      save()
      setNotice(cameras[d.camera])
      if (screen === 'pause') render()
      break
    case 'horn':
      audio.horn()
      break
    case 'lights':
      sim.light = !sim.light
      setNotice(sim.light ? 'Headlights on' : 'Headlights off')
      break
    case 'leftSignal':
    case 'rightSignal': {
      const turn = id === 'leftSignal' ? 1 : 2
      sim.indicator = sim.indicator === turn ? 0 : turn
      break
    }
    case 'up':
    case 'down':
      car.change(id === 'up' ? 1 : -1)
      break
    case 'reset':
      const home = activeHome(car.s, car.d)
      if (home) car.reset(car.s, driveway(car.s, home), driveAngle(car.s, home))
      else if (onLane(car.s, car.d)) car.reset(car.s, lane(car.s), bearing(car.s))
      else car.reset(car.s)
      sim.initCam = true
      if (checkpoints.length) run().penalty += 3
      setNotice('Car reset' + (checkpoints.length ? '  ·  +3 s' : ''))
      break
    case 'paint':
      d.car.paint = arg
      d.car.finish = arg === '#171717' ? 1 : 0
      sim.car.apply()
      save()
      render()
      break
    case 'stock':
      d.car = factory(d.car.model)
      sim.car.apply()
      save()
      render()
      break
    case 'key':
      keyBinding = arg
      setNotice('Press a new key. Escape cancels.', 15000)
      break
    case 'bindings':
      d.keys = { ...bindings }
      save()
      render()
      break
    case 'center':
      atlas.reset()
      drawMap()
      break
    case 'plus':
    case 'minus':
      atlas.scale(id === 'plus' ? 1.3 : 0.77)
      drawMap()
      break
    case 'pump':
    case 'summit': {
      const station=id==='summit'?9735:Number(arg)
      atlas.choose(station+car.s-local(car.s))
      drawMap()
      break
    }
    case 'site': {
      const i = Number(arg)
      atlas.choose(entries[i][0] + car.s - local(car.s), i)
      drawMap()
      break
    }
    case 'loc':
      atlas.choose(
        locations[Number(arg)][0] + car.s - local(car.s),
        -1,
        ['Village', 'City'].includes(locations[Number(arg)][2]),
      )
      drawMap()
      break
    case 'scenic':
      atlas.scenic = !atlas.scenic
      setNotice(atlas.scenic ? 'Scenic route' : 'Main road')
      drawMap()
      break
    case 'clear':
      atlas.clear()
      drawMap()
      break
    case 'save':
      setNotice(record() ? 'Saved on this device' : 'Browser storage unavailable')
      break
    case 'export':
      record()
      exportData()
      break
    case 'import':
      $('#file').click()
      break
    case 'resetSave':
      show('confirm')
      break
    case 'erase':
      const nickname = d.name
      setSharing(false)
      void gallery('clear').catch(() => {})
      restore()
      d.name = nickname
      d.setup = true
      save()
      reapply()
      break
    case 'exit':
      show('exit')
      break
    case 'quit':
      record()
      audio.music.pause()
      void audio.ctx?.suspend()
      window.close()
      setTimeout(() => setNotice('Your browser blocked window closing. Close this tab to exit.'), 240)
      break
  }
}
function begin(action: string) {
  const [id, arg] = action.split('-')
  if (id === 'autoroute') {
    atlas.clear()
    launch(0, 22690)
  } else if (id === 'travel') {
    const s = atlas.waypoint ?? 0
    const village = atlas.sideRoad
    const house = atlas.site >= 0 ? homeAt(s) : undefined
    const start = house ? s - local(s) + approach(house) : village ? s - 27 : s
    const branch = atlas.branch || atlas.mountain,
      offset = atlas.targetD(s),
      bend = Math.atan(atlas.targetD(s + 1) - offset)
    if (!house) atlas.clear()
    launch(0, start)
    if (branch) {
      car.reset(s, offset, bend)
      sim.initCam = true
      record()
    }
    if (village) {
      car.reset(start, lane(start), bearing(start))
      sim.initCam = true
      record()
    }
  } else if (id === 'navigate') {
    if (run().valid && mode() === 0) launch(0, car.s, true)
    else launch(0, car.s)
    // Navigation never moves a car that is already on the road.
  } else if (id === 'continue') launch(mode(), run().s, true)
  else {
    atlas.clear()
    launch(Number(arg))
  }
}
function reapply() {
  save()
  sim?.car.apply()
  sim?.configure()
  car.reset(run().s, run().d, run().angle)
  checkpoints = gates(mode())
  show('home')
}
function capture() {
  // Capture the same frame without any DOM controls or a panel's composition offset.
  const tools = document.querySelector<HTMLElement>('.studio-tools')
  if (tools) tools.hidden = true
  if (tools) tools.style.display = 'none'
  sim.frame(car, 0, 'photo', mode())
  if (tools) {
    tools.hidden = false
    tools.style.display = ''
  }
  sim.canvas.toBlob(async (blob) => {
    if (!blob) return setNotice('Capture unavailable')
    download(URL.createObjectURL(blob), 'Aurevolt-Drive-' + Date.now() + '.png')
    try {
      await gallery('add', blob)
      d.photos++
      checkMissions()
      record()
      setNotice('Photo saved to collection')
    } catch {
      setNotice('Photo downloaded. Local album unavailable.')
    }
  })
}
ui.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]')
  if (target) {
    if (target.dataset.horn && Date.now() - lastHornDown < 650) return
    target.blur()
    act(target.dataset.act!)
  } else if ((e.target as HTMLElement).classList.contains('shade')) back()
})
ui.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement,
    key = el.dataset.field
  if (!key) return
  if (key === 'shareStats') {setSharing(el.checked);return}
  if (key === 'name') {
    const valid=driverName(el.value)
    if (valid || screen==='setup') {d.name=valid; save()}
    return
  }
  const [group, name] = key.split('.')
  const obj: any = group === 'car' ? d.car : group === 'photo' ? sim.photo : d
  const value =
    el.type === 'checkbox'
      ? el.checked
      : el.type === 'text' || el.type === 'color'
        ? el.value
        : Number(el.value)
  if (key === 'view') inspect(value as number)
  else obj[name || group] = value
  if (el.type === 'range')
    el.nextElementSibling!.textContent = key === 'hour' ? UI.clock() : String(value)
  if (group === 'car') sim.car.apply()
  if (key === 'car.model') {
    inspect(0)
    save()
    render()
    setNotice(models[Number(value)].name)
    return
  }
  if (key === 'shadows' || key === 'quality') sim?.configure()
  if (key === 'res') sim?.resize()
  if (key === 'contrast' || key === 'scale') applyPrefs()

  save()
})
ui.addEventListener('change', async (e) => {
  const el = e.target as HTMLInputElement
  if (el.dataset.field === 'name') {
    if (!driverName(el.value)) setNotice('Please keep a valid driver name')
    el.value = d.name==='Driver 01'?'':d.name
    save()
  }
  if (el.id === 'file' && el.files?.length)
    try {
      if (el.files[0].size > 200000) throw Error('Invalid save')
      const loaded = parse(await el.files[0].text())
      loaded.name = driverName(loaded.name) || d.name
      loaded.setup = true
      if(d.playerId!==loaded.playerId)setSharing(false)
      Object.assign(d, loaded)
      reapply()
      setNotice('Save imported')
    } catch {
      setNotice('Could not read this save. Current progress kept.')
    }
})
function checkMissions(gold = false) {
  const met = [
    d.distance >= 1000,
    d.discovered.length >= 5,
    d.completed.includes(3),
    d.photos > 0,
    gold,
    clean >= 500,
  ]
  met.forEach((yes, i) => {
    if (yes && !d.achieved.includes(i)) {
      d.achieved.push(i)
      d.xp += 50
      setNotice(UI.missions[i] + '  ·  +50 XP')
    }
  })
}
function finish() {
  const m = modes[mode()],
    t = run().time + run().penalty,
    pb = !d.best[mode()] || t < d.best[mode()]
  medal = !m.gold ? 'Route complete' : t <= m.gold ? 'Gold' : t <= m.gold * 1.36 ? 'Silver' : 'Bronze'
  if (pb) d.best[mode()] = t
  if (!d.completed.includes(mode())) d.completed.push(mode())
  d.wins++
  d.xp += m.xp
  run().valid = false
  checkMissions(medal === 'Gold')
  save()
  score =
    '<h2>' +
    m.name +
    '</h2><p class="required">' +
    UI.time(t) +
    ' · ' +
    run().penalty +
    's penalty · +' +
    m.xp +
    ' XP</p><h3>' +
    (pb ? 'New personal best' : 'Best · ' + UI.time(d.best[mode()])) +
    '</h3>'
  audio.fx(1300, 0.48, 0.3)
  setNotice('')
  show('result')
}
function crash() {
  audio.fx(0, 0.34, 0.72)
  clean = 0
  if (checkpoints.length) {
    run().penalty += 3
    setNotice('Contact  ·  +3 s')
  }
  activeGamepad?.vibrationActuator
    ?.playEffect('dual-rumble', { duration: 175, weakMagnitude: 0.35, strongMagnitude: 0.56 })
    .catch(() => {})
}
const prior = new Vehicle(),
  visual = new Vehicle()
  const renderSprings=visual.spring
  const poses = ['x', 'y', 'z', 'pitch', 'roll', 'heading', 'spin', 'steer'] as const
  function interpolate() {
    Object.assign(visual, car)
    if (
      Math.abs(prior.s - car.s) < 2 &&
      Math.abs(prior.d - car.d) < 1 &&
      Math.abs(car.heading - prior.heading) < 0.5
    ) {
      const alpha = clamp(acc * 120)
      for (const k of poses) visual[k] = prior[k] + (car[k] - prior[k]) * alpha
      visual.spring=renderSprings
      for(let i=0;i<4;i++)renderSprings[i]=prior.spring[i]+(car.spring[i]-prior.spring[i])*alpha
    }
    return visual
  }
function step(h: number) {
  const springs=prior.spring
  Object.assign(prior, car)
  prior.spring=springs
  for(let i=0;i<4;i++)prior.spring[i]=car.spring[i]
  if (countdown > 0) {
    countdown = Math.max(0, countdown - h)
    return
  }
  const s0 = car.s,
    before = car.travel
  if (car.step(h, driveInput, d, sim.wet, sim.snow, sim.world.obstacles)) crash()
  run().time += h
  d.distance += car.travel - before
  clean += car.travel - before
  d.high = Math.max(d.high, Math.abs(car.speed) * 3.6)
  for (const cam of CAMERAS) {
    const station = Math.floor(car.s / length) * length + cam
    if (s0 < station && car.s >= station && Math.abs(car.d) < 7) {
      const kmh = Math.round(Math.abs(car.speed) * 3.6)
      if (kmh > limitAt(cam) + 6) {
        setNotice('Speed camera  ·  ' + kmh + ' km/h  ·  limit ' + limitAt(cam))
        audio.fx(1400, 0.4, 0.2)
      } else setNotice('Speed camera  ·  ' + kmh + ' km/h')
    }
  }
  if (d.cycle) d.hour = mod(d.hour + h / 110, 24)
  if (d.dynamic && Math.floor(run().time / 135) !== Math.floor((run().time - h) / 135))
    d.weather = Math.floor(Math.random() * weather.length)
  const cp = checkpoints[run().gate]
  if (cp && car.s >= cp.s) {
    if (mode() === 5) {
      if (Math.abs(car.d - cp.d) > 1.33) {
        run().penalty += 3
        setNotice('Missed cones  ·  +3 s')
      }
    } else if (Math.abs(car.d) > 4.35) {
      run().penalty += 2
      setNotice('Wide gate  ·  +2 s')
    }
    audio.fx(1150, 0.17)
    run().gate++
    if (run().gate === checkpoints.length) {
      finish()
      return
    }
  }
  if (
    atlas.waypoint !== null &&
    (!(atlas.branch || atlas.mountain) || Math.abs(car.d - atlas.targetD(car.s)) < 5) &&
    (atlas.site < 0 || Math.abs(car.d - (homeAt(atlas.waypoint)?.top ?? bay(atlas.waypoint))) < 6) &&
    Math.abs(car.s - atlas.waypoint) < 10 &&
    (!atlas.sideRoad || onLane(car.s, car.d))
  ) {
    atlas.clear()
    setNotice('Waypoint reached')
    audio.fx(950, 0.35)
  }
  const progress = local(car.s)
  // Each discovery zone is 90 m long. One test per metre is sufficient.
  if(Math.floor(local(s0))===Math.floor(progress))return
  const index = locations.findIndex(([s], i) => Math.abs(s - progress) < 45 && !d.discovered.includes(i))
  if (index >= 0) {
    const zone = locations[index]
    d.discovered.push(index)
    d.xp += 25
    if (index > 0) setNotice(zone[1] + ' discovered  ·  +25 XP')
  }
}
function updateHUD() {
  if (!playing()) return
  $('.hud').classList.toggle('film', d.camera === 5)
  const speed = Math.round(Math.abs(car.speed) * (d.mph ? 2.237 : 3.6)),
    next = checkpoints[run().gate]
  $('#speed').textContent = String(speed).padStart(3, '0')
  $('#gear').textContent = car.speed < -0.12 ? 'R' : String(car.gear)
  const redline = car.spec.redline
  $('.rev b').style.width = (car.rpm / redline) * 100 + '%'
  const speedArc = document.querySelector<SVGCircleElement>('#speedArc')
  if (speedArc)
    speedArc.style.strokeDashoffset = String(100 - clamp((Math.abs(car.speed) * 3.6) / 300) * 100)
  const rpmArc = document.querySelector<SVGCircleElement>('#rpmArc')
  if (rpmArc) {
    rpmArc.style.strokeDashoffset = String(100 - clamp(car.rpm / redline) * 100)
    rpmArc.classList.toggle('red', car.rpm > redline * 0.85)
  }
  const fuelEl = document.querySelector('#fuelPct')
  if (fuelEl) fuelEl.textContent = (car.refueling ? 'FUELING ' : '⛽ ') + Math.round(car.fuel * 100) + '%'
  const fuelBar = document.querySelector<HTMLElement>('#fuelBar')
  if (fuelBar) {
    fuelBar.style.width = Math.round(car.fuel * 100) + '%'
    fuelBar.classList.toggle('low', car.fuel < 0.2)
  }
  const landmark=MOUNTAIN_POIS.find(p=>Math.abs(p.s-local(car.s))<35 && Math.abs(p.d-car.d)<15)
  const station=GAS_STATIONS.find(st=>Math.abs(local(car.s)-st.s)<st.length/2 && Math.abs(car.d-st.d)<st.depth/2)
  $('#region').textContent = station?.name ?? landmark?.name ?? (onSpur(car.s, car.d)
    ? 'Serein Scenic Spur'
    : villagePlateau(car.s, car.d)
      ? 'Hameau des Cimes'
      : (activeHome(car.s, car.d)?.name ?? district(car.s)?.[1] ?? region(car.s)[1]))
  $('#telemetry').textContent = Math.round(car.rpm)+' RPM  ·  '+car.surface.toUpperCase()
  $('#weather').textContent =
    weather[d.weather] + '   ' + UI.clock() + '   ·   ' + (car.travel / 1000).toFixed(1) + ' km'
  const limit = document.querySelector('#limit')
  if (limit) {
    const detour = trail(car.s) && Math.abs(car.d - trail(car.s)) < 3
    const slip = ramp(car.s) && Math.abs(car.d - ramp(car.s)) < 4
    if (station) limit.textContent = 'FUEL'
    else if (villagePlateau(car.s, car.d) || car.surface === 'stone') limit.textContent = 'LIMIT 20'
    else if (slip) limit.textContent = 'LIMIT 60'
    else if (onLane(car.s,car.d)) limit.textContent = 'LIMIT 30'
    else if (detour || !['asphalt','snow'].includes(car.surface)) limit.textContent = 'TRAIL'
    else limit.textContent = 'LIMIT ' + limitAt(car.s)
  }
  $('#count').textContent = countdown ? String(Math.ceil(countdown)) : ''
  document.querySelector('[data-act=leftSignal]')?.classList.toggle('active', sim.indicator === 1)
  document.querySelector('[data-act=rightSignal]')?.classList.toggle('active', sim.indicator === 2)
  $('#mission').textContent = next
    ? run().gate +
      1 +
      ' / 6' +
      '  ·  ' +
      Math.ceil(Math.max(0, next.s - car.s)) +
      ' m  ·  ' +
      UI.time(run().time + run().penalty)
    : atlas.waypoint !== null
      ? atlas.guidance(car)
      : sim.indicator === 1
        ? '←'
        : sim.indicator === 2
          ? '→'
          : ''
  atlas.draw($('#mini'), car, true, next?.s, sim?.world.traffic)
}
function menuNav(delta: number) {
  const list = Array.from(ui.querySelectorAll<HTMLButtonElement>('button')).filter(
    (b) => b.offsetWidth > 0,
  )
  if (screen === 'home') list.sort((a, b) => Number(!!b.closest('nav')) - Number(!!a.closest('nav')))
  if (!list.length) return
  navIndex = navIndex === -1 ? (delta < 0 ? list.length - 1 : 0) : mod(navIndex + delta, list.length)
  list[navIndex].focus()
}
document.addEventListener('keydown', (e) => {
  if (ui.inert || e.ctrlKey || e.altKey || e.metaKey) return
  if (keyBinding) {
    e.preventDefault()
    if (e.code !== 'Escape') {
      const k = keyBinding as keyof typeof d.keys,
        duplicate = (Object.keys(d.keys) as (keyof typeof d.keys)[]).find((k) => d.keys[k] === e.code)
      if (duplicate) d.keys[duplicate] = d.keys[k]
      d.keys[k] = e.code
      save()
    }
    keyBinding = ''
    setNotice('')
    render()
    return
  }
  if (e.code === 'Escape') {
    if (screen === 'guide') act('guideClose')
    else back()
    return
  }
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
  if (screen === 'guide') {
    if (e.code === 'ArrowRight' || e.code === 'Enter') {
      e.preventDefault()
      if (UI.getGuideStep() < 4) act('guideNext')
      else act('guideClose')
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault()
      act('guidePrev')
    }
    return
  }
  if (!playing()) {
    if (e.code === d.keys.pause && screen === 'pause') back()
    else if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
      e.preventDefault()
      menuNav(e.code === 'ArrowDown' ? 1 : -1)
    } else if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement) && screen === 'home')
      act(run().valid ? 'continue' : 'start')
    return
  }
  e.preventDefault()
  keys.add(e.code)
  const action = Object.keys(d.keys).find((k) => (d.keys as any)[k] === e.code)
  if (!e.repeat && action && !['gas', 'brake', 'left', 'right', 'hand', 'boost'].includes(action))
    act(action)
})
document.addEventListener('keyup', (e) => keys.delete(e.code))
const drags = new Map<number, { x: number; y: number; startX: number; startY: number; type: string }>()

function deltaZoom(f: number) {
  if (screen === 'map') {
    atlas.scale(1 / f)
    drawMap()
  }
  if (screen === 'garage') sim.distance = clamp(sim.distance * f, 1.3, 13)
  if (screen === 'photo') sim.photo.distance = clamp(sim.photo.distance * f, 2.5, 22)
  if (playing()) sim.zoom = clamp(sim.zoom * f, 0.66, 2.1)
}
document.addEventListener(
  'wheel',
  (e) => {
    if ((e.target as HTMLElement).matches('#atlas,#scene')) {
      e.preventDefault()
      deltaZoom(Math.exp(e.deltaY * 0.001))
    }
  },
  { passive: false },
)
let lastHornDown = 0
document.addEventListener('pointerdown', (e) => {
  const el = e.target as HTMLElement,
    hornBtn = el.closest<HTMLElement>('[data-horn]')
  if (hornBtn && playing()) {
    lastHornDown = Date.now()
    navigator.vibrate?.(18)
    e.preventDefault()
    hornBtn.classList.add('honking')
    audio.init()
    audio.horn()
    return
  }
  const btn = el.closest<HTMLElement>('[data-pedal],#wheel')
  if (btn && playing()) {
    navigator.vibrate?.(9)
    e.preventDefault()
    btn.setPointerCapture(e.pointerId)
    if (btn.dataset.pedal) {
      pedals.set(e.pointerId, btn.dataset.pedal)
      btn.classList.add('held')
    } else {
      // Relative center anchor prevents sudden sideways jerk on initial wheel touch
      btn.classList.add('dragging')
      drags.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        startX: e.clientX,
        startY: e.clientY,
        type: 'wheel',
      })
    }
  } else if (el.id === 'scene' || el.id === 'atlas') {
    el.setPointerCapture(e.pointerId)
    drags.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      type: el.id,
    })
  }
})
document.addEventListener('pointermove', (e) => {
  const p = drags.get(e.pointerId)
  if (!p) return
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y
  const other = [...drags.values()].find((q) => q !== p && q.type === p.type)
  if (other) {
    deltaZoom(
      Math.hypot(other.x - p.x, other.y - p.y) /
        Math.max(2, Math.hypot(other.x - e.clientX, other.y - e.clientY)),
    )
  } else if (p.type === 'wheel') {
    const wheel = $('#wheel')
    if (wheel) {
      const raw = clamp((e.clientX - p.startX) / (wheel.offsetWidth * 0.56), -1, 1)
      const mag = Math.abs(raw)
      turn = mag < 0.04 ? 0 : Math.sign(raw) * (0.32 * mag + 0.68 * mag * mag)
      wheel.style.transform = 'rotate(' + raw * 92 + 'deg)'
    }
  } else if (p.type === 'atlas') {
    atlas.dx += dx
    atlas.dy += dy
    drawMap()
  } else if (screen === 'garage') {
    sim.orbit += dx * 0.009
    sim.tilt = clamp(sim.tilt + dy * 0.006, -0.04, 1.56)
  } else if (screen === 'photo') {
    sim.photo.angle += dx * 0.009
    sim.photo.tilt = clamp(sim.photo.tilt + dy * 0.005, -0.08, 1.4)
  } else if (playing()) {
    sim.look += dx * 0.009
    sim.elevation = clamp(sim.elevation + dy * 0.005, -0.28, 0.72)
  }
  p.x = e.clientX
  p.y = e.clientY
})
function endTouch(e: PointerEvent) {
  document.querySelectorAll('.honking').forEach((n) => n.classList.remove('honking'))
  const p = drags.get(e.pointerId),
    pedal = pedals.get(e.pointerId)
  if (pedal) {
    pedals.delete(e.pointerId)
    document.querySelector('[data-pedal="' + pedal + '"]')?.classList.remove('held')
  }
  if (!p) return
  if (p.type === 'wheel') {
    turn = 0
    const wheel = $('#wheel')
    if (wheel) {
      wheel.classList.remove('dragging')
      wheel.style.transform = ''
    }
  }
  if (p.type === 'atlas' && screen === 'map' && Math.hypot(p.startX - p.x, p.startY - p.y) < 6) {
    const b = $('#atlas').getBoundingClientRect()
    atlas.set(p.x - b.left, p.y - b.top)
    drawMap()
  }
  if (playing() && p.type === 'scene') {
    if (e.pointerType === 'touch' && Math.abs(p.y - p.startY) > 90 && Math.abs(p.x - p.startX) < 36)
      act('camera')
    if (d.camera !== 6) {
      sim.look = 0
      sim.elevation = 0
    }
  }
  drags.delete(e.pointerId)
}
document.addEventListener('pointerup', endTouch)
document.addEventListener('pointercancel', endTouch)
document.addEventListener('contextmenu', (e) => {
  if (playing()) e.preventDefault()
})
function readInput() {
  activeGamepad = navigator.getGamepads?.()[0] ?? null
  const pad = activeGamepad,
    b = (j: number) => pad?.buttons[j]?.value || 0
  if (pad) {
    for (const j of [0, 1, 3, 9, 12, 13]) {
      const down = b(j) > 0.5
      if (down && !gameButtons[j]) {
        if (playing()) {
          if (j === 9) act('pause')
          if (j === 3) act('camera')
        } else if (j === 1 || j === 9) back()
        else if (j === 12 || j === 13) menuNav(j === 12 ? -1 : 1)
        else if (j === 0) {
          if (document.activeElement instanceof HTMLButtonElement) document.activeElement.click()
          else menuNav(1)
        }
      }
      gameButtons[j] = Number(down)
    }
  }
  const pressed = (k: keyof typeof d.keys, arrow = '') => {
    if(keys.has(d.keys[k]) || keys.has(arrow))return true
    for(const p of pedals.values())if(p===k)return true
    return false
  }
  const axis = pad?.axes[0] || 0
  driveInput = {
    gas: Math.max(+pressed('gas', 'ArrowUp'), b(7)),
    brake: Math.max(+pressed('brake', 'ArrowDown'), b(6)),
    reverse: pedals.size>0 && [...pedals.values()].includes('reverse'),
    hand: pressed('hand') || b(0) > 0.5,
    boost: pressed('boost') || keys.has('ShiftRight'),
    steer: clamp(
      turn +
        Number(pressed('right', 'ArrowRight')) -
        Number(pressed('left', 'ArrowLeft')) +
        (Math.abs(axis) > d.deadzone ? axis : 0),
      -1,
      1,
    ),
  }
}
let last = 0,
  acc = 0,
  lastHUD = 0,
  lastAudio = 0
let lastHero=-1000, lastHeroModel=-1, deadline=0, previousCap=0
function frame(now: number) {
  requestAnimationFrame(frame)
  if (document.hidden) return
  const delta = (now - last) / 1000,
    cap = activeScene() ? (sim?.lowPower ? 24 : screen==='garage'&&mobile?Math.min(30,preset().fps):preset().fps) : 20
  // Retain the fractional time after a late display frame.
  const interval = 1000/cap
  if(previousCap!==cap || now-deadline>interval) deadline=now
  previousCap=cap
  if(now+1.1<deadline)return
  deadline+=interval
  last = now
  const dt = Math.min(0.05, Math.max(0.001, delta))
  readInput()
  if (now - lastAudio > 45) {
    audio.update(
      car,
      playing(),
      driveInput.gas,
      mode() === 6,
      screen === 'home' || screen === 'modes',
      sim?.world.traffic,
    )
    lastAudio = now
  }
  const heroLive = (screen === 'home' || screen === 'guide') && sceneReady
  if ((!activeScene() && !heroLive) || !sceneReady) return
  if (heroLive) {
    if (now-lastHero < (mobile?66:33) && lastHeroModel===d.car.model)return
    lastHero=now
    lastHeroModel=d.car.model
    showcase.model=d.car.model
    showcase.suv=d.car.model!==0
    sim.frame(showcase, dt, 'hero', 0, undefined, 0)
    return
  }
  if (playing()) {
    acc += dt
    while (acc >= 1 / 120 && playing()) {
      step(1 / 120)
      acc -= 1 / 120
    }
    if (!playing()) return
    telemetryFrame(delta)
    sim.brake = driveInput.brake > 0.1 || driveInput.hand
    if (now - lastHUD > (mobile?55:33)) {
      updateHUD()
      lastHUD = now
    }
  }
  if (
    sim.frame(
      playing() ? interpolate() : car,
      dt,
      playing() ? 'drive' : screen === 'garage' ? 'garage' : 'photo',
      mode(),
      checkpoints[run().gate],
      playing() ? dt : 0,
    )
  ) {
    car.collide()
    crash()
  }
  sim.performance(Math.min(0.19, delta))
}
window.addEventListener('blur', () => {
  clearInput()
  if (playing()) show('pause')
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (playing()) show('pause')
    record()
    audio.music.pause()
    void audio.ctx?.suspend()
  } else if (audio.ctx) {
    void audio.ctx.resume()
    void audio.music.play().catch(() => {})
  }
})
document.addEventListener('fullscreenchange', () => {
  if (screen === 'home' || screen==='settings') render()
})
addEventListener('resize', () => {
  if (screen === 'map') drawMap()
})
window.addEventListener('pagehide', record)
setInterval(() => {
  if (playing()) {
    checkMissions()
    record()
  }
}, 4500)
async function start() {
  const boot = $('#boot'),
    progress = $<HTMLProgressElement>('#boot progress')
  car.reset(run().s, run().d, run().angle)
  showcase.reset(22690, 1.85)
  render()
  requestAnimationFrame(frame)
  function status(n: number, label: string) {
    progress.value = n
    $('#boot small').textContent = label
  }
  status(26, 'Roads')
  const dismiss = () => {
    boot.style.opacity = '0'
    setTimeout(() => boot.remove(), 380)
  }
  // Keep the first-run form and the underlying menu mutually exclusive,
  // including when GLBs take longer than the initial splash animation.
  ui.inert=true
  const timeout = setTimeout(() => {
    if (boot.isConnected) status(72,'Preparing vehicles and terrain…')
  }, 4500)
  try {
    await new Promise((r) => requestAnimationFrame(r))
    sim = new Simulation()
    status(54, 'Garage')
    await sim.load()
    sceneReady = true
    if (boot.isConnected) status(100, 'Ready')
    render()
    installAnalytics(()=>({name:d.name,playerId:d.playerId,distance:d.distance,mode:modes[mode()].name,car:models[d.car.model].name}),playing)
    const params = new URLSearchParams(location.search)
    const carParam = params.get('car')
    if (carParam !== null && ['0', '1', '2'].includes(carParam)) {
      chooseModel(Number(carParam))
      sim.car.apply()
      save()
    }
    const go = params.get('go')
    if (!d.setup && go && ['garage','map','photo','settings'].includes(go)){
      nextAction=''
      pending=go
      show('setup')
    }
    else if (go === 'garage') act('garage')
    else if (go === 'map') act('map')
    else if (go === 'photo') act('photo')
    else if (go === 'settings') act('settings')
    else if (go === 'freeroam') act('mode-0')
    else if (go === 'village') {
      d.run = { valid: true, mode: 0, s: 9535, d: 74, angle: 0, time: 0, gate: 0, penalty: 0 }
      save()
      act('continue')
    } else if (go === 'summit') {
      d.run = { valid: true, mode: 0, s: 9735, d: 102.6, angle: 0.15, time: 0, gate: 0, penalty: 0 }
      save()
      act('continue')
    } else if (go === 'fuel') {
      d.run = { valid: true, mode: 0, s: 13245, d: -3.5, angle: -0.25, time: 0, gate: 0, penalty: 0 }
      save()
      act('continue')
    } else if (go === 'toll') {
      d.run = { valid: true, mode: 0, s: 13598, d: 2.35, angle: 0, time: 0, gate: 0, penalty: 0 }
      save()
      act('continue')
    } else if (!d.setup) {
      nextAction = ''
      show('setup')
    } else if (pending) {
      const a = pending
      pending = ''
      setNotice('')
      act(a)
    }
  } catch (err) {
    failed = true
    console.error(err)
    setNotice('3D loading failed. Check WebGL 2 and reload.', 6500)
  }
  clearTimeout(timeout)
  ui.inert=false
  setTimeout(dismiss, Math.max(300, 900 - performance.now()))
}
void start()
