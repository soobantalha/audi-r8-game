import './arrival.css'
import { driverName } from './driver'

const form = document.querySelector<HTMLFormElement>('#entry')!
const field = form.querySelector<HTMLInputElement>('#driver-name')!
const submit = document.querySelector<HTMLButtonElement>('#onb-submit')!
const skipBtn = document.querySelector<HTMLButtonElement>('#onb-skip')!
const status = document.querySelector('#entry-message')!
const boot = document.querySelector<HTMLElement>('#boot')!

const choices = { model: 2, style: 'cruise', control: 0, perf: 'bal' }
let returning = false

try {
  const saved = JSON.parse(localStorage.getItem('aurevolt-drive') || '{}')
  field.value = driverName(saved.name)
  if (saved.setup === true && field.value) returning = true
} catch {
  /* The profile loader also checks the backup save. */
}

async function enter(name: string, applyPrefs: boolean) {
  submit.disabled = true
  skipBtn.disabled = true
  field.readOnly = true
  status.textContent = 'Preparing your drive…'
  try {
    const { data, save, mobile } = await import('./state')
    data.name = name
    data.setup = true
    if (applyPrefs) {
      data.car.model = choices.model
      data.prefStyle = choices.style
      data.prefCat = choices.model === 2 ? 'offroad' : choices.model === 1 ? 'suv' : 'sports'
      data.control = choices.control
      if (choices.perf === 'low') data.quality = mobile ? 1 : 5
      else if (choices.perf === 'bal') data.quality = mobile ? 2 : 6
      else data.quality = mobile ? 3 : 8
      if (choices.style === 'offroad') data.camera = 0
      else if (choices.style === 'perf') data.camera = 1
    }
    save()
    boot.hidden = false
    await import('./main')
    document.querySelector('#welcome')?.remove()
    document.body.classList.remove('entry-open')
  } catch {
    boot.hidden = true
    submit.disabled = skipBtn.disabled = field.readOnly = false
    status.textContent = 'Could not load the game. Check your connection and reload.'
  }
}

// Returning players go straight into the live 3D landing experience without repeating onboarding
if (returning) {
  void enter(field.value || 'Driver 01', false)
}

document.querySelectorAll<HTMLDivElement>('.onb-chips').forEach((group) => {
  const opt = group.dataset.opt as keyof typeof choices
  group.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('button[data-val]') as HTMLButtonElement | null
    if (!btn) return
    const v = btn.dataset.val!
    if (opt === 'model' || opt === 'control') choices[opt] = Number(v)
    else choices[opt] = v
    group.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)))
  })
})

field.addEventListener('input', () => {
  field.setCustomValidity('')
  status.textContent = 'Saved locally on this device · Preferences can be changed later in Settings'
})

skipBtn.addEventListener('click', () => {
  void enter(driverName(field.value) || 'Driver 01', false)
})

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (submit.disabled) return
  const name = driverName(field.value)
  if (!name) {
    const hint = 'Enter a nickname with a letter or number.'
    status.textContent = hint
    field.setCustomValidity(hint)
    field.reportValidity()
    return
  }
  await enter(name, true)
})
