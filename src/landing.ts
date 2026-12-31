import './landing.css'

const nav = document.getElementById('txNav')!
const links = Array.from(nav.querySelectorAll<HTMLAnchorElement>('nav a[href^="#"]'))
const sections = links.map((a) => document.querySelector(a.getAttribute('href')!)).filter(Boolean) as Element[]

addEventListener('scroll', () => {
  nav.classList.toggle('scrolled', scrollY > 36)
  let current = '#home'
  for (const s of sections) {
    if (s.getBoundingClientRect().top <= innerHeight * 0.42) current = '#' + s.id
  }
  for (const a of links) a.classList.toggle('active', a.getAttribute('href') === current)
}, { passive: true })

// Copy support email
const copyBtn = document.getElementById('copyMail') as HTMLButtonElement | null
copyBtn?.addEventListener('click', async () => {
  const email = copyBtn.dataset.mail || 'soobantalhatechnologies@gmail.com'
  const span = copyBtn.querySelector('span') || copyBtn
  try {
    await navigator.clipboard.writeText(email)
    span.textContent = 'Copied!'
  } catch {
    span.textContent = 'Select email'
  }
  setTimeout(() => (span.textContent = 'Copy'), 2200)
})

const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('in')
        io.unobserve(e.target)
      }
    }
  },
  { threshold: 0.12 },
)
document.querySelectorAll('.tx-split, .tx-card, .tx-metrics > div, .tx-founder, .tx-features article, .tx-gallery a, .tx-support article').forEach((el, idx) => {
  el.classList.add('reveal')
  ;(el as HTMLElement).style.transitionDelay = `${(idx % 4) * 55}ms`
  io.observe(el)
})

const toggle=document.querySelector<HTMLButtonElement>('#site-toggle')!
function setOpen(open:boolean){
  nav.classList.toggle('open',open)
  toggle.setAttribute('aria-expanded',String(open))
  toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation')
}
toggle.onclick=()=>setOpen(!nav.classList.contains('open'))
nav.querySelector('nav')!.addEventListener('click',()=>setOpen(false))
document.addEventListener('click',e=>{if(!nav.contains(e.target as Node))setOpen(false)})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&nav.classList.contains('open')){setOpen(false);toggle.focus()}
})

