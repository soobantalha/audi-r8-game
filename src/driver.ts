// A nickname is local to the player's browser, never sent to a server.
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
