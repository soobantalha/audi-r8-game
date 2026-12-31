// A profile survives nickname changes, reloads and exported saves.
export const validID = (value: unknown): value is string => typeof value==='string' && /^AV-[0-9a-f]{32}$/.test(value)
export function newID() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return 'AV-'+Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
}
export function driverName(value: unknown) {
  if (typeof value !== 'string') return ''
  const name = value
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .trim()
    .replace(/\s+/gu, ' ')
  if (!/[\p{L}\p{N}]/u.test(name) || name.length > 18 || /^driver 01$/i.test(name)) return ''
  return name
}
