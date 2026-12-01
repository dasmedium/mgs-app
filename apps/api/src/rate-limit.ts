// Minimal fixed-window limiter for invitation routes.
//
// Caveat: state is held in this process only. A multi-instance deployment needs a
// shared store (for example Redis) or per-instance limits that accept the higher
// aggregate rate. Keep this in mind before scaling the API horizontally.
export type RateLimiter = {
  hit(key: string, now: number): boolean
}

export function createRateLimiter(options: { windowMs: number; max: number }): RateLimiter {
  const buckets = new Map<string, { start: number; count: number }>()
  const windowMs = Math.max(1, options.windowMs)
  const max = Math.max(1, options.max)

  return {
    hit(key, now) {
      // Opportunistic cleanup keeps the map bounded without a background timer.
      if (buckets.size > 10_000) {
        for (const [bucketKey, bucket] of buckets) {
          if (now - bucket.start >= windowMs) buckets.delete(bucketKey)
        }
      }
      const bucket = buckets.get(key)
      if (!bucket || now - bucket.start >= windowMs) {
        buckets.set(key, { start: now, count: 1 })
        return true
      }
      if (bucket.count >= max) return false
      bucket.count += 1
      return true
    },
  }
}
