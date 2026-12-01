import type { ZodType } from 'zod'
import { AppError } from './errors'

export function parse<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value)
  if (!result.success) {
    throw new AppError(400, 'invalid_request', 'Check the request and try again.', result.error.flatten())
  }
  return result.data
}

export function stringParam(value: unknown, name: string) {
  if (typeof value !== 'string' || !value) throw new AppError(400, 'invalid_request', `Missing ${name}.`)
  return value
}

export function slotParam(value: unknown) {
  const slot = Number(value)
  if (!Number.isInteger(slot) || slot < 1 || slot > 3) throw new AppError(400, 'invalid_slot', 'Goals use slots 1, 2, or 3.')
  return slot
}
