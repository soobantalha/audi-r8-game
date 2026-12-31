// Privacy-friendly telemetry sender driven by VITE_ANALYTICS_URL in .env.
// Sends only driver display nickname, game mode, selected/driven vehicle, device type, playtime, FPS, and runtime errors.
const ENDPOINT = (import.meta.env.VITE_ANALYTICS_URL as string | undefined)?.trim() || ''
const SESSION = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
const START_MS = Date.now()

function deviceType() {
  const w = Math.min(window.screen?.width || innerWidth, innerWidth)
  const coarse = matchMedia?.('(pointer:coarse)').matches
  if (coarse && w < 700) return 'Mobile'
  if (coarse) return 'Tablet'
  return 'Desktop'
}

export type TelemetryPayload = {
  type: 'session' | 'heartbeat' | 'mode' | 'car' | 'error'
  name?: string
  mode?: string
  car?: string
  playSec?: number
  fps?: number
  detail?: string
  message?: string
  source?: string
}

export function track(payload: TelemetryPayload) {
  if (!ENDPOINT) return
  try {
    const body = JSON.stringify({
      ...payload,
      playSec: payload.playSec ?? Math.round((Date.now() - START_MS) / 1000),
      device: deviceType(),
      screen: `${innerWidth}x${innerHeight}`,
      session: SESSION,
    })
    if (navigator.sendBeacon) {
      navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain;charset=UTF-8' }))
    } else {
      void fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', body }).catch(() => {})
    }
  } catch {
    /* Analytics must never disrupt gameplay */
  }
}

export function installErrorRadar(getCtx: () => { name: string; mode: string; car: string }) {
  if (!ENDPOINT) return
  let sent = 0
  addEventListener('error', (e) => {
    if (sent++ > 8) return
    const ctx = getCtx()
    track({
      type: 'error',
      name: ctx.name,
      mode: ctx.mode,
      car: ctx.car,
      message: e.message || 'Unhandled error',
      source: `${e.filename || ''}:${e.lineno || 0}`,
    })
  })
  addEventListener('unhandledrejection', (e) => {
    if (sent++ > 8) return
    const ctx = getCtx()
    track({
      type: 'error',
      name: ctx.name,
      mode: ctx.mode,
      car: ctx.car,
      message: String(e.reason || 'Promise rejection').slice(0, 260),
    })
  })
}
