import { events, skillForProgressKey } from '@mgs/gymnastics'
import Draw from '../Draw'

export function SkillThumbnail({ skillKey }: { skillKey: string }) {
  const skill = skillForProgressKey(skillKey)
  const event = skill ? events.find(item => item.id === skill.eventId) : undefined
  if (!skill || !event) return <span className="skill-thumbnail skill-thumbnail-empty" aria-hidden="true">✦</span>
  return <span className="skill-thumbnail" aria-hidden="true"><Draw skill={skill} color={event.color}/></span>
}
