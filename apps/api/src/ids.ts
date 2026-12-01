import { randomBytes, randomUUID } from 'node:crypto'

const displayAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const newId = () => randomUUID()

export function displayCode(length = 5) {
  const bytes = randomBytes(length)
  let code = ''
  for (let i = 0; i < length; i++) code += displayAlphabet[bytes[i] % displayAlphabet.length]
  return code
}

export function token() {
  return randomBytes(32).toString('base64url')
}

export function ageYears(dob: string, on: string) {
  const [y, m, d] = dob.split('-').map(Number)
  const [oy, om, od] = on.split('-').map(Number)
  if (!y || !oy) return null
  return oy - y - (om < m || (om === m && od < d) ? 1 : 0)
}

export function daysFromNow(days: number, from = new Date()) {
  return new Date(from.getTime() + days * 86_400_000).toISOString()
}
