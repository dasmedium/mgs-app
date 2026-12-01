// Minimal fixed-window limiter for invitation routes.
//
// Caveat: state is held in this process only. A multi-instance deployment needs a
// shared store (for example Redis) or per-instance limits that accept the higher
// aggregate rate. Keep this in mind before scaling the API horizontally.
export type RateLimiter = {
  hit(key: string, now: number): boolean
}

export function createRateLimiter(options: { windowMs: number; max: number; maxEntries?: number }): RateLimiter {
  const buckets = new Map<string, { start: number; count: number }>()
  const windowMs = Number.isFinite(options.windowMs) && options.windowMs > 0 ? options.windowMs : 60_000
  const max = Number.isFinite(options.max) && options.max > 0 ? options.max : 20
  const maxEntries = Math.max(1, options.maxEntries ?? 10_000)

  return {
    hit(key, now) {
      // Opportunistic cleanup keeps the map bounded without a background timer.
      if (buckets.size >= maxEntries) {
        for (const [bucketKey, bucket] of buckets) {
          if (now - bucket.start >= windowMs) buckets.delete(bucketKey)
        }
        // If every bucket is still active, evict the oldest keys rather than
        // allowing the map to grow without bound.
        while (buckets.size >= maxEntries) {
          const oldest = buckets.keys().next().value
          if (oldest === undefined) break
          buckets.delete(oldest)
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
