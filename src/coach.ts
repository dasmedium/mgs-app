export const coachSessionMs = 15 * 60 * 1000
export const validPin = (pin: string) => /^\d{4,12}$/.test(pin)
export const coachActive = (until: number, now = Date.now()) => until > now

export function fallbackPinHash(pin: string) {
  let hash = 0
  for (const char of `nga-tracker:${pin}`) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0
  return `d${(hash >>> 0).toString(16)}`
}
export async function hashPin(pin: string) {
  if (!globalThis.crypto?.subtle) return fallbackPinHash(pin)
  const bytes = new TextEncoder().encode(`nga-tracker:${pin}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}
export async function checkPin(pin: string, hash: string) {
  return validPin(pin) && (hash.startsWith('d') && hash.length !== 64 ? fallbackPinHash(pin) : await hashPin(pin)) === hash
}
