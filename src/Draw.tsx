import type { Skill } from '@mgs/gymnastics'

type Pose = { body?: number; arms?: [number, number]; elbows?: [number, number]; legs?: [number, number]; knees?: [number, number]; y?: number; label?: string }
const stand: Pose = { arms: [150, -150], legs: [165, 195] }
const reach: Pose = { arms: [-35, 35], legs: [165, 195] }
const inverted: Pose = { body: 180, arms: [0, 0], legs: [165, 195], y: 0 }
const tuck: Pose = { body: 230, arms: [85, -85], legs: [70, -70], knees: [155, 205], y: -17 }
const pike: Pose = { body: 225, arms: [70, -70], legs: [65, 72], knees: [155, 155], y: -18 }
const straightFlight: Pose = { body: 230, arms: [-20, 20], legs: [165, 195], y: -18 }
const sit: Pose = { arms: [120, -120], legs: [90, 95], knees: [175, 180], y: -5 }
const swing: Pose = { body: 48, arms: [0, 0], legs: [165, 195], y: -5 }
const horizontal: Pose = { body: 90, arms: [125, -125], legs: [165, 195], y: -9 }
const hold: Pose = { ...sit, label: 'hold' }

function sequence(skill: Skill): Pose[] {
  const n = skill.name.toLowerCase()
  if (/salto|tuck off|tuck flyaway|pike off/.test(n)) return [reach, /pike/.test(n) ? pike : /straight|layout/.test(n) ? straightFlight : tuck, stand]
  if (/roll|circle|giant|stalder|endo|wendeswing|kehr|stockli|stöckli|flair|spindle/.test(n)) return [horizontal, { ...inverted, y: -6 }, horizontal]
  if (/handstand|headstand|shoulder stand|press/.test(n)) return [stand, inverted, { ...inverted, label: 'hold' }]
  if (/jump|hop|sissone|rebound/.test(n)) return [stand, { ...reach, y: -15 }, stand]
  if (/turn|twist/.test(n)) return [reach, { ...horizontal, label: '½ turn' }, stand]
  if (/hang|pull-up|muscle-up|kip|uprise/.test(n)) return [swing, { ...sit, y: -10 }, hold]
  if (/swing|cast|dislocate|inlocate|undershoot/.test(n)) return [swing, { ...horizontal, label: n.includes('45°') ? '45°' : undefined }, { ...swing, body: -45 }]
  if (/hold|planche|support|candlestick|pancake|bridge|arabesque/.test(n)) return [stand, hold, { ...hold, label: 'hold' }]
  if (/cartwheel|roundoff|handspring|vault|yamashita|tsukahara|yurchenko|cuervo/.test(n)) return [reach, inverted, straightFlight, stand]
  return [stand, horizontal, stand]
}
const rad = (a: number) => a * Math.PI / 180
const end = (x: number, y: number, angle: number, length: number): [number, number] => [x + Math.sin(rad(angle)) * length, y - Math.cos(rad(angle)) * length]

function Figure({ pose, x, eventId }: { pose: Pose; x: number; eventId: string }) {
  const hipY = (eventId === 'hb' || eventId === 'sr' ? 44 : eventId === 'pb' || eventId === 'ph' ? 37 : 48) + (pose.y ?? 0)
  const rotation = pose.body ?? 0
  const torso = end(0, 0, rotation, 15)
  const shoulder: [number, number] = torso
  const hands = (pose.arms ?? stand.arms!).map((angle, index) => {
    const elbow = end(...shoulder, rotation + angle, 11)
    return { elbow, hand: end(...elbow, rotation + (pose.elbows ?? [angle, angle])[index], 10) }
  })
  const feet = (pose.legs ?? stand.legs!).map((angle, index) => {
    const knee = end(0, 0, rotation + angle, 12)
    return { knee, foot: end(...knee, rotation + (pose.knees ?? [angle, angle])[index], 12) }
  })
  const stroke = (a: [number, number], b: [number, number], color: string, width = 2.5) => <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth={width} strokeLinecap="round" />
  return <g transform={`translate(${x} ${hipY})`}>
    {feet.map((part, i) => <g key={`l${i}`}>{stroke([0, 0], part.knee, i ? '#8897aa' : '#243653')}{stroke(part.knee, part.foot, i ? '#8897aa' : '#243653')}</g>)}
    {hands.map((part, i) => <g key={`a${i}`}>{stroke(shoulder, part.elbow, i ? '#8897aa' : '#243653')}{stroke(part.elbow, part.hand, i ? '#8897aa' : '#243653')}</g>)}
    {stroke([0, 0], torso, '#243653', 3)}
    <circle cx={end(...torso, rotation, 5)[0]} cy={end(...torso, rotation, 5)[1]} r="4" fill="#fff" stroke="#243653" strokeWidth="2" />
  </g>
}
export default function Draw({ skill, color }: { skill: Skill; color: string }) {
  if (skill.writeIn) return <div className="write-drawing" aria-hidden="true">✎<span>My move</span></div>
  const poses = sequence(skill)
  const positions = poses.map((_, i) => 18 + i * (84 / (poses.length - 1)))
  const isFlight = /salto|vault|tuck off|flyaway|yurchenko|tsukahara/.test(skill.name.toLowerCase())
  return <svg className="drawing" viewBox="0 0 120 76" role="img" aria-label={`Original stick-figure sequence for ${skill.name}`}>
    <line x1="5" y1="72" x2="115" y2="72" stroke="#cdd7dc" strokeWidth="1.5" />
    <path d="M10 65h96m-4-3 5 3-5 3" fill="none" stroke={color} strokeOpacity=".36" strokeWidth="1" />
    {skill.eventId === 'hb' && <><line x1="4" y1="19" x2="116" y2="19" stroke="#9eaebb" strokeWidth="1.5"/><circle cx="8" cy="19" r="2.5" fill={color} /></>}
    {skill.eventId === 'pb' && <><line x1="4" y1="31" x2="116" y2="31" stroke="#9eaebb" strokeWidth="1.5"/><circle cx="8" cy="31" r="2.5" fill={color}/><circle cx="12" cy="35" r="2" fill="#c6d1dc"/></>}
    {skill.eventId === 'sr' && <><path d="M15 0v22m0 0a4 4 0 1 0 0 8 4 4 0 1 0 0-8ZM103 0v22m0 0a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z" fill="none" stroke="#a7b2bf" strokeWidth="1.5"/></>}
    {skill.eventId === 'ph' && <><path d="M8 62q0-11 12-11h80q12 0 12 11" fill="#e6f0f9" stroke="#a4b9cc"/><path d="M46 51v-7m28 7v-7" stroke="#a4b9cc" strokeWidth="2"/></>}
    {skill.eventId === 'vt' && <><path d="M8 68h23l-5-3H13Zm46-19h20v19H54Zm25 0h22v19H79Z" fill="#f8e9b8" stroke="#c6ac60"/><path d="M71 48h31v4H71" fill="#f3dca1" stroke="#c6ac60"/></>}
    {isFlight && <path d="M17 49Q60 2 103 48" fill="none" stroke={color} strokeOpacity=".4" strokeDasharray="2.5 3" />}
    {poses.map((pose, i) => <g key={i}><Figure pose={pose} x={positions[i]} eventId={skill.eventId}/>{pose.label && <text x={positions[i]} y="9" textAnchor="middle" fontSize="7" fill={color} fontWeight="700">{pose.label}</text>}</g>)}
  </svg>
}
