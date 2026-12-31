import './arrival.css'
import { driverName } from './driver'

const form = document.querySelector<HTMLFormElement>('#entry')!
const field = form.querySelector('input')!
const submit = form.querySelector('button')!
const status = document.querySelector('#entry-message')!
const boot = document.querySelector<HTMLElement>('#boot')!
try {
  field.value = driverName(JSON.parse(localStorage.getItem('aurevolt-drive') || '{}').name)
} catch {
  /* The profile loader also checks the previous save. */
}
field.addEventListener('input', () => {
  field.setCustomValidity('')
  status.textContent = 'Saved on this device'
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
  submit.disabled = true
  field.readOnly = true
  status.textContent = 'Preparing your drive…'
  try {
    const { data, save } = await import('./state')
    data.name = name
    data.setup = true
    save()
    boot.hidden = false
    await import('./main')
    document.querySelector('#welcome')!.remove()
    document.body.classList.remove('entry-open')
  } catch {
    boot.hidden = true
    submit.disabled = field.readOnly = false
    status.textContent = 'Could not load the game. Check your connection and reload.'
  }
})
