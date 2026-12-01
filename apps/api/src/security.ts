import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const N = 16_384
const R = 8
const P = 1
const KEY_LENGTH = 64
const MAX_MEMORY = 64 * 1024 * 1024

/**
 * Passwords and PINs use scrypt. The verifier format is versioned so the
 * parameters can be raised later without invalidating existing accounts.
 */
export function hashSecret(secret: string) {
  const salt = randomBytes(16)
  const hash = scryptSync(secret, salt, KEY_LENGTH, { N, r: R, p: P, maxmem: MAX_MEMORY })
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${hash.toString('base64')}`
}

export function verifySecret(secret: string, verifier: string) {
  const parts = verifier.split('$')
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false
  const [, n, r, p, salt, expected] = parts
  try {
    const hash = scryptSync(secret, Buffer.from(salt, 'base64'), Buffer.from(expected, 'base64').length, {
      N: Number(n), r: Number(r), p: Number(p), maxmem: MAX_MEMORY,
    })
    const target = Buffer.from(expected, 'base64')
    return hash.length === target.length && timingSafeEqual(hash, target)
  } catch {
    return false
  }
}

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

export const PIN_MAX_ATTEMPTS = 5
export const PIN_LOCK_MS = 15 * 60_000
