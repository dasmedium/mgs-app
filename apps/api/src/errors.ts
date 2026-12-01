export class AppError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export const notFound = (message = 'Not found.') => new AppError(404, 'not_found', message)

export const forbidden = (message = 'You do not have access to this action.', code = 'forbidden') => new AppError(403, code, message)

export const conflict = (code: string, message: string, details?: unknown) => new AppError(409, code, message, details)

export function isUniqueViolation(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === '23505'
}
