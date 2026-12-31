import './landing.css'
import { driverName } from './driver'
import { track } from './analytics'

const nav = document.getElementById('lpNav')!
addEventListener('scroll', () => {
  nav.classList.toggle('scrolled', scrollY > 40)
}, { passive: true })

const modal = document.getElementById('nameModal')!
const nameInput = document.getElementById('lpName') as HTMLInputElement
const nameForm = document.getElementById('nameForm') as HTMLFormElement
const nameSkip = document.getElementById('nameSkip')!
const startBtn = document.getElementById('lpStart')!

let pendingHref = './play.html'

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem('aurevolt-drive') || '{}')
  } catch {
    return {}
  }
}

function saveNameAndGo(rawName: string, href: string) {
  const saved = readSaved()
  const name = driverName(rawName) || 'Driver'
  const next = {
    version: 2,
    ...saved,
    setup: true,
    name,
    car: { model: 2, ...(saved.car || {}) },
  }
  try {
    const s = JSON.stringify(next)
    localStorage.setItem('aurevolt-drive', s)
    localStorage.setItem('aurevolt-drive-backup', s)
  } catch {}
  track({ type: 'session', name, car: 'Montclair 130', mode: 'Landing -> Play', detail: href })
  location.href = href
}

function launch(href: string) {
  const saved = readSaved()
  if (saved.setup === true && driverName(saved.name)) {
    track({ type: 'session', name: saved.name, mode: 'Returning', detail: href })
    location.href = href
    return
  }
  pendingHref = href
  nameInput.value = driverName(saved.name) || ''
  modal.hidden = false
  setTimeout(() => nameInput.focus(), 60)
}

startBtn.addEventListener('click', () => launch('./play.html'))
document.querySelectorAll<HTMLAnchorElement>('a[data-launch]').forEach((a) => {
  a.addEventListener('click', (e) => {
    e.preventDefault()
    launch(a.getAttribute('href') || './play.html')
  })
})

nameForm.addEventListener('submit', (e) => {
  e.preventDefault()
  const clean = driverName(nameInput.value)
  if (!clean) {
    nameInput.setCustomValidity('Enter a nickname with a letter or number.')
    nameInput.reportValidity()
    return
  }
  nameInput.setCustomValidity('')
  saveNameAndGo(clean, pendingHref)
})
nameSkip.addEventListener('click', () => saveNameAndGo('Driver', pendingHref))
modal.addEventListener('click', (e) => {
  if (e.target === modal) modal.hidden = true
})
