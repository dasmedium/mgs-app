import { createAvatar } from '@dicebear/core'
import { create } from '@dicebear/bottts'

const avatarUrl = new Map<string, string>()

function bottts(seed: string) {
  const cached = avatarUrl.get(seed)
  if (cached) return cached
  const url = createAvatar({ create }, {
    seed,
    backgroundColor: ['b6e3f4', 'c0aede', 'd1d4f9', 'ffd5dc'],
    radius: 22,
    size: 96,
  }).toDataUri()
  avatarUrl.set(seed, url)
  return url
}

export function Avatar({
  seed,
  label,
  size = 'medium',
  decorative = true,
}: {
  seed: string
  label: string
  size?: 'small' | 'medium' | 'large'
  decorative?: boolean
}) {
  return <img
    className={`avatar avatar-${size}`}
    src={bottts(seed)}
    alt={decorative ? '' : label}
    aria-hidden={decorative ? true : undefined}
  />
}
