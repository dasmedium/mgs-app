import { chartSkills } from './vault-chart'
export type Role = { kind: string; value?: string }
export type Skill = { id: string; eventId: string; name: string; note?: string; mySkillField?: boolean; writeIn?: boolean; category: string; number: number; roles: Record<number, Role>; alternative?: boolean }
export type EventData = { id: string; title: string; short: string; color: string; flags: string; scoring: string[]; groups: string; levels: string[]; skills: Skill[] }
export const levelNames = Array.from({ length: 10 }, (_, i) => `${i + 1}N`)
const shared = [
  'Errors: small −0.1 · medium −0.2 · large −0.3 · fall −0.5 · skill outside the level’s difficulty range −0.5.',
  'Super Skills (SS): no difficulty value, but at 4N–9N they can fill an element group when the level allows Super Skills. 10N allows none.',
  'Spotting: 1N–3N a spot is allowed (the skill counts, with no difficulty credit). 4N–10N a spotted skill is −0.5 and gets no SR/EG credit.',
  'Fewer than 6 skills (short routine): −0.5. One skill can’t fill two element groups. Repeated skills get no credit (no deduction).',
  'A routine with 0.5 or more in deductions can score no higher than 9.95.',
  'Fall time: 30 seconds, starting when the gymnast is back on his feet. Extra matting may be used at all levels for safety.'
]
const standardLevels = [
  '10.0|A|8|+0.3|','10.0|A|8|+0.3|','10.0|A|8|+0.3|',
  '10.0|A–B|6|+0.3|','10.0|A–C|5|+0.3|','9.5|A–C|4|+0.7|element groups',
  '9.3|A–C|3|+1.0|element groups','9.0|A–C|2|+1.5|element groups',
  '8.5|A–D|1|+1.8|element groups','8.2|A–D+|0|Open|element groups, ⚠ check p. 20'
]
const standardRoutine = 'Routine: Levels 1N–5N have 4 required skills (SR) plus 2–4 more skills of your choice. Levels 6N–10N have 4 element groups (EG) plus 2–4 more.'
const missing = 'Missing a required skill or group: −0.5 each.'
const forms = 'Form breaks: small −0.1 · medium −0.2 · large −0.3 · fall −0.5.'
const swings = 'Extra swings: up to three extra swings allowed (1N–5N).'
const stick = 'Stick bonus: +0.1.'
const intermediate = 'Intermediate swings: ½ swing −0.2 · full swing −0.3.'
const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
function parseSkills(eventId: string, input: string): Skill[] {
  let category = '', number = 0, blanks = 0
  return input.trim().split('\n').flatMap(line => {
    if (line.startsWith('#')) { category = line.slice(1).trim(); return [] }
    const [name, counts, note, extra] = line.split('|')
    const writeIn = name.startsWith('[Write-in]')
    const roles: Record<number, Role> = {}
    for (const part of counts.split(';')) {
      const [range, role] = part.split(':')
      const [a, b = a] = range.split('-').map(Number)
      for (let i = a; i <= +b; i++) {
        if (/^\d+\.\d$/.test(role)) roles[i] = { kind: 'Start value', value: role }
        else roles[i] = { kind: ({ SS: 'Super Skill', SR: 'SR', Item: 'Item', Vault: 'Vault', Choice: 'Choice', Chart: 'Chart' } as Record<string, string>)[role] ?? role }
      }
    }
    return [{ id: writeIn ? `${eventId}-blank-${++blanks}` : `${eventId}-${slug(name)}`, eventId, name: writeIn ? name.slice(11) : name, note: note || undefined, mySkillField: extra === 'my', writeIn, category, number: ++number, roles, alternative: extra === 'alt' }]
  })
}
function makeEvent(id: string, title: string, short: string, color: string, flags: string, scoring: string[], groups: string, skills: string, levels = standardLevels): EventData {
  return { id, title, short, color, flags, scoring, groups, skills: parseSkills(id, skills), levels }
}

export const events: EventData[] = [
  makeEvent('fx', 'Floor Exercise', 'Floor', '#e4572e',
    '4N Super Skills: 6 on pp. 10 and 54, but 8 on the 4N level page (p. 17). 10N difficulty: A–D+ on pp. 20 and 54; only the overview on p. 12 shows A–D.',
    [
      standardRoutine, missing, 'Stick bonus: +0.1, on the dismount (last) pass only.', 'Time: 70 seconds.',
      '1N–9N: no double salto required. Adding a ½ (180°) twist makes it a separate skill. Tuck and pike versions count as separate skills.',
      '6N–10N: no scale required. The twisting-salto group means twisting single saltos, not dismounts.',
      ...shared
    ],
    'Forward acro element (6N–10N EG II); Backward acro element (6N–10N EG III)',
    `#Balances, holds & jumps
Arabesque hold|1:SR;4-9:SS|Also Super Skill 1.1 for Element Group I
Headstand hold|2:SR
Candlestick|4-9:SS|Super Skill 1.2 · hollow body, as vertical as possible, hips flat
L-hold, straddle or pike|4-9:SS|Super Skill 1.3 · body off the floor, legs straight and level
Straddle pancake|4-9:SS|Super Skill 1.4 · straddle legs, torso flat on the floor
Swedish fall|4-9:SS|Super Skill 1.5 · from scale with 90° split, fall to hands
Straight jump ½ or 1/1 turn|4-9:SS|Super Skill 1.6
Tuck jump|4-9:SS|Super Skill 1.7a · hips and knees at least 90°
Straddle jump|4-9:SS|Super Skill 1.7a
Pike jump|4-9:SS|Super Skill 1.7a
Sissone|4-9:SS|Super Skill 1.8 · 120° leg split
Press headstand|4-9:SS|Super Skill 1.9
Bridge, 2 seconds|4-9:SS|Super Skill 1.10
Handstand, no hold|4-9:SS|Super Skill 1.11
[Write-in] Another non-acrobatic element (Element Group I) from the WG Jr. Code of Points. Write in the skill name and value.|4-5:SR;6-10:EG I
[Write-in] Another non-acrobatic element (Element Group I) from the WG Jr. Code of Points. Write in the skill name and value.|4-5:SR;6-10:EG I
#Rolls
Forward roll|1:SR;6-9:SS|Bent-arm tuck forward roll is also Super Skill 2.4 (Element Group II)
Backward roll|1:SR;6-9:SS|Bent-arm backward roll in tuck, pike or straddle is also Super Skill 3.3 (Element Group III)
Handstand forward roll|2:SR
Back extension roll to prone|3:SR|Finish in push-up position
Pike forward roll|6-9:SS|Super Skill 2.5 (Element Group II)
Straddle forward roll|6-9:SS|Super Skill 2.6 (Element Group II)
#Handstands, cartwheels & walkovers
Cartwheel step-in backward|2:SR;6-9:SS|Also Super Skill 3.1 (Element Group III)
Kick handstand ½ turn|3:SR
Cartwheel step-out forward|3:SR;6-9:SS|Also Super Skill 2.2 (Element Group II)
Cartwheel sideways|6-9:SS|Super Skill 2.3 (Element Group II)
Backward walkover|6-9:SS|Super Skill 3.4 (Element Group III)
#Roundoffs & handsprings
Roundoff rebound|1-2:SR
Roundoff – back handspring rebound|3:SR
Front handspring|4:SR
Roundoff – two back handsprings|4:SR
Front handspring step-out – front handspring|5:SR
Roundoff|6-9:SS|Super Skill 3.2 (Element Group III)
Headspring|6-9:SS|Super Skill 2.1 (Element Group II)
#Saltos & rebound turns
Salto: tuck, pike or straight|4:SR
Roundoff – back handspring – back salto (T/P/S)|5:SR
Salto with ½ twist (T/P/S)|5:SR
Single salto with full twist (or more)|6-10:EG IV|Front or back salto with one or more full twists|my
Roundoff, rebound 1/1 turn|6-9:SS|Super Skill 4.1 (Element Group IV) · the rebound 1/1 is the Super Skill; the roundoff counts as a WG A
Back handspring, rebound 1/1 turn|6-9:SS|Super Skill 4.1 (Element Group IV)
Front handspring or headspring, rebound 1/1 turn|6-9:SS|Super Skill 4.1 (Element Group IV)
Front salto (T/P/S), rebound 1/1 turn|6-9:SS|Super Skill 4.1 (Element Group IV)
Back salto (T/P/S), rebound 1/1 turn|6-9:SS|Super Skill 4.1 (Element Group IV)`,
    [...standardLevels.slice(0, 3), '10.0|A–B|6|+0.3|⚠ SS limit conflict', ...standardLevels.slice(4, 9), '8.2|A–D+|0|Open|element groups, ⚠ Check the detailed table on handbook p. 20']
  ),
  makeEvent('ph', 'Mushroom / Pommel Horse', 'Mushroom', '#2f7dd1',
    'Stick bonus: pp. 10 and 12 give +0.1 at 4N–10N. The level pages (pp. 17–20) list it only at 4N and 6N. The pommel summary (p. 55) lists no stick bonus at any level.',
    [
      'Apparatus: 1N–5N on the mushroom · 6N–7N pommel horse without pommels · 8N–10N pommel horse.',
      'Start value, 1N–5N: 10.0 with the mushroom at floor level, 9.0 at full height.',
      '1N–3N: a set mushroom sequence. Missing a prescribed item: −1.0 each. Judges look at hip roll (counter to the circle), lean and extension. 1N must show both the ¼ and ¾ positions. 2N–3N finish in or through a fully extended rear support and dismount from rear support. No landing is judged at 1N.',
      '4N–5N: 4 required skills (SR) plus 2–4 more. 6N–10N: 4 element groups (EG) plus 2–4 more. Missing one: −0.5 each.',
      '8N–9N: a feint is allowed with no deduction.',
      'Socks are required on the mushroom. A panel mat may be used to mount the horse, and its height may be lowered to fit the gymnast.',
      ...shared
    ],
    'Circles/flairs, spindles, handstands, Kehrs, Russians, flops and combinations (6N–10N EG II)',
    `#Circles & support positions
¼ circle then ¾ circle, showing both positions|1:Item|Show front support and rear support
1½ or more circles|2:Item
Finish through rear support and dismount from rear support|2-3:Item
3½ or more circles|3:Item
Circle|4:SR|Circle in side support · WG A
½ circle in rear support|4-5:SR|Also Super Skill 4.1 as a dismount (mushroom only)
Swiss hop|6-10:EG II|WG B · Element Group II
Russian wendeswing: 180°, 360°, 720° or 1080°|6-10:EG II|WG A / A / B / C · Element Group II|my
Leg pick-up to front support|6-9:SS|Super Skill 2.1 · from straddle support, circle back leg forward, ½ circle to front support
Leg pick-up to rear support|6-9:SS|Super Skill 2.2 · from straddle support, circle front leg backward, ½ circle to rear support
#Flairs
Flair|4:SR;6:EG I|Flair in side support (Thomas) · WG A
Two flairs|5:SR;7:EG I
#Spindles & Kehrs
Circle with ¼ spindle|4:SR|WG A
Czechkehr|5:SR|WG B
Direct Stöckli|5:SR|WG B (Direct Stöckli A)
Circle with ½ spindle (in one circle)|6-10:EG II|WG B · Element Group II
#Single-leg swings & scissors
Forward false scissor, left side|8-9:SS|Super Skill 1.1 · from front support, cut right leg forward, finish in front support
Forward false scissor, right side|8-9:SS|Super Skill 1.2
Reverse false scissor, left side|8-9:SS|Super Skill 1.3 · from rear support, finish in rear support
Reverse false scissor, right side|8-9:SS|Super Skill 1.4
[Write-in] Another single-leg swing or scissor (Element Group I) from the WG Jr. Code of Points. Write in the skill name and value.|8-10:EG I
#Turns & travels
[Write-in] 180° turning skill worth a B (Element Group III at 6N). The handbook doesn't say which skills qualify, so ask your coach.|6:EG III
Single-leg travel|7-9:SS|Super Skill 3.1
½ forward side travel|7-10:EG III|WG A
3/3 forward side travel|7-10:EG III|WG B
½ backward side travel|7-10:EG III|WG A
3/3 backward side travel|7-10:EG III|WG B
½ side travel with ½ spindle|7-10:EG III|WG B
½ forward cross support travel|7-10:EG III|WG B
½ backward cross support travel|7-10:EG III|WG B
[Write-in] Another travel element (Element Group III), such as a C–E travel from the chart or the WG Jr. Code of Points.|7-10:EG III
#Dismounts
Leg cut forward, ¼ turn|6-9:SS|Super Skill 4.1 · finish standing sideways to the horse
Half circle, ¼ turn|6-9:SS|Super Skill 4.2 · finish standing sideways to the horse
Wende|6-10:EG IV|WG A
360° Russian to wende|6-10:EG IV|WG B · 720° to wende is a C, 1080° to wende is a D|my
Circle or flair to handstand|6-10:EG IV|WG C (special value for a handstand with no turn or travel)
[Write-in] Another dismount (Element Group IV). At 6N it must be worth at least a Super Skill.|6-10:EG IV`,
    standardLevels.map((s, i) => i < 5 ? s.replace('10.0|', '10.0 / 9.0|').replace('|+0.3|', i < 3 ? '|–|prescribed sequence' : '|+0.3|') : s)
  ),
  makeEvent('sr', 'Still Rings', 'Rings', '#7a4fd0',
    '6N–10N Super Skills: pp. 12 and 18–20 give 4 / 3 / 2 / 1 / 0, but the rings summary (p. 56) shows 4 at every level from 6N to 10N. 10N difficulty: A–D+ on pp. 20 and 56; only the overview on p. 12 shows A–D.',
    [standardRoutine, missing, forms, swings, 'No-spot bonus: +0.3 for a muscle-up (3N) or bent-arm kip (4N) done without a spot.', 'Holds in the strength element groups must be held 2 seconds.', stick, intermediate, ...shared],
    'Kip and swing elements; swings through/to handstand (6N–10N EG I); Strength and hold elements (2 seconds) (6N–10N EG II); Swing to strength hold elements (2 seconds) (6N–10N EG III); Dismounts (6N–10N EG IV)',
    `#Swings, giants, dislocates & inlocates
Basic swing|1-3:SR
Dislocate|4:SR
Inlocate|5:SR
Full swing to candlestick / reverse candlestick position|6-9:SS|Super Skill 1.3 · swing forward and backward, reaching 45° below horizontal
Forward giant, shoulder stand to shoulder stand|6-9:SS|Super Skill 1.1 · hold the shoulder stand 2 sec
Backward giant, shoulder stand to shoulder stand|6-9:SS|Super Skill 1.2 · hold the shoulder stand 2 sec
#Kips, uprises & muscle-ups
Muscle-up|3:SR;6-9:SS|3N: with a spot, or +0.3 without · Super Skill 2.2 (no hold, Element Group II)
Bent-arm kip|4:SR;6-9:SS|4N: with a spot, or +0.3 without · Super Skill 3.5: from inverted pike, kip with bent arms to straight support (Element Group III)
Back uprise|5:SR
Back uprise to tuck planche|6-9:SS|Super Skill 3.1 · hold the tuck planche 2 sec
Felge with bent arms to L|6-9:SS|Super Skill 3.2 · from bent-arm support, backward roll through to L, no hold
Felge with bent arms to tuck planche|6-9:SS|Super Skill 3.3 · hold 2 sec
#Hangs
Pull-up hold|1:SR;6-9:SS|Super Skill 2.8 as a 2-second bent-arm hang (Element Group II)
Swing to inverted hang|1-3:SR;6-9:SS|Super Skill 3.4 when held 2 sec (Element Group III)
L-hang hold, 2 seconds|2:SR;6-9:SS|Super Skill 2.7, hanging L (Element Group II)
Bent-arm L hang, 2 seconds|6-9:SS|Super Skill 2.9
Straight-arm tuck hang, 2 seconds|6-9:SS|Super Skill 2.13 · knees to horizontal, bent at least 90°
Bent-arm tuck hang, 2 seconds|6-9:SS|Super Skill 2.14
Inverted hang, 2 seconds|6-9:SS|Super Skill 2.11 · arms straight
German hang, 2 seconds|6-9:SS|Super Skill 2.12 · hips flat
#Support & inverted holds
L-hold in support|4:SR
Shoulder stand|5:SR
Straight or tuck support, 2 seconds|6-9:SS|Super Skill 2.3 · rings turned out, arms straight
Tuck planche, 2 seconds|6-9:SS|Super Skill 2.10
Press to shoulder stand, 2 seconds|6-9:SS|Super Skill 2.4 · straddle or pike press
Lower from handstand to shoulder stand, 2 seconds|6-9:SS|Super Skill 2.1
Bent-arm straddle press to handstand|6-9:SS|Super Skill 2.5 · feet may be inside the cables, no hold
Handstand, 2 seconds|6-9:SS|Super Skill 2.6 · feet may be inside the cables
#Dismounts
German hang drop|1-2:SR;6-9:SS|Super Skill 4.3 · from dislocate position, hips flat, release, land
Salto dismount: tuck, pike or straight|3-5:SR;6-9:SS|Back tuck from forward swing is Super Skill 4.1
Front tuck dismount|6-9:SS|Super Skill 4.2 · from backward swing`,
    standardLevels.map((s, i) => i >= 5 ? s.replace('element groups', 'element groups, ⚠ SS limit conflict') : s)
  ),
  makeEvent('vt', 'Vault', 'Vault', '#c48a00',
    'Values come from the chart summary on p. 34. A few of the detail pages show different numbers: 509 Yurchenko pike (8N: 9.9 on p. 34, 9.8 on p. 42), 517 roundoff ½ front pike (8N–10N), and 501 (9N). Check with your coach.',
    [
      'How many vaults: one vault at 1N–3N and 7N–10N. At 4N–6N, two different vaults, and the score is the average of the two.',
      'Landing is not judged at 1N, 2N, 5N and 6N.',
      'Tramp board is allowed at 1N–5N.',
      'Start value: 10.0 for any vault using the resi vault system (1N–6N). At 7N–10N the start value comes from the NGA vault chart.',
      'Stick bonus: +0.1 at 3N, 4N and 7N–10N.',
      'Zero vault: a gymnast who receives a zero vault may repeat it with a 1.0 deduction from the start value.',
      'Equipment: resi at least 32" high (10′ × 5′); extra matting on the resi allowed at 2N–6N. 3N–4N add a landing mat. 6N–10N use the table, at least 110 cm. Roundoff vaults need the board safety collar. Safety zone mandatory for roundoff and handspring-to-board entries; hand mat recommended for roundoff vaults. Runway up to 25 m.',
      '7N–10N bonus (by WG value): 2.0–2.9 +0.2 · 3.0–3.9 +0.4 · 4.0–4.9 +0.6 · 5.0–5.9 +0.8. Must land on feet.',
      'Judged in three phases: preflight and support/repulsion, postflight and body position, and landing (when judged). Errors: small −0.1 · medium −0.2 · large −0.3 · fall −0.5.',
      '7N–10N: one vault from the NGA chart. Its start value for each level is shown on the vault’s sign-off grid and in the chart table. Vaults with the same number but a different letter (a/b) count as the same vault.'
    ], '',
    `#Prescribed vaults (1N–6N)
Stretch jump – underarm reach – kick handstand – flat back to resi|1:Vault|No salute needed after the jump, before the kick to handstand · landing not judged
Handspring flat back to resi|2:Vault|Repulsion (push off the hands) required · no stick bonus
Front handspring vault|3-4:Vault;5-6:Choice|3N–4N over resi to landing mat (landing judged) · 5N to stand on resi · 6N over the table to stand on resi · 5N–6N: judging stops at foot touch, land bottom of feet first or the vault is void
Handspring sideways ¼ turn|4:Vault;5-6:Choice|4N over resi to landing mat · 5N to stand on resi · 6N over the table to stand or back on resi · 5N–6N: land on feet or back
Roundoff – back handspring vault|5-6:Choice|5N to stand on resi · 6N over the table to stand or back on resi · safety zone required, hand mat recommended
#Other chart vaults (9N–10N)
[Write-in] Another vault from the NGA chart that is only allowed at 9N–10N. Write in the vault number and name, and its start value from the chart table.|9-10:Chart
[Write-in] Another vault from the NGA chart that is only allowed at 9N–10N. Write in the vault number and name, and its start value from the chart table.|9-10:Chart`,
    [
      'Stretch jump – underarm reach – kick handstand – fall flat back onto the mat stack/resi|1 vault|No|Yes',
      'Handspring flat back to resi (repulsion required)|1 vault|No|Yes',
      'Front handspring over resi to landing mat · stick bonus +0.1|1 vault|Yes|Yes',
      'Front handspring and handspring sideways ¼ turn, over resi to landing mat · stick bonus +0.1|2 different vaults, averaged|Yes|Yes',
      'Choose two, to stand on resi: roundoff–back handspring, front handspring, handspring sideways ¼ turn|2 different vaults, averaged|No|Yes',
      'Choose two, over the table: roundoff–back handspring (to stand or back on resi), front handspring (to stand on resi), handspring sideways ¼ turn (to stand or back on resi)|2 different vaults, averaged|No|No',
      ...Array(4).fill('One allowable vault from the NGA chart (1 EG vault) · start value from the chart · stick bonus +0.1|1 vault|Yes|No')
    ]
  ),
  makeEvent('pb', 'Parallel Bars', 'P-bars', '#17a37a',
    '10N difficulty: A–D+ on p. 20 and on the event summary (pp. 58–59); only the overview on p. 13 shows A–D.',
    [standardRoutine, missing, forms, swings, 'Change of swing direction is allowed (1N–10N).', '4N–9N: a Stutz, a backward salto, or a giant to support (horizontal) counts as a B and fills an element group.', 'Equipment: a panel mat may be used to mount. The bars may be lowered to fit the gymnast, or raised up to 2 notches above WG height if a tall gymnast’s knees touch the floor while hanging.', '6N–10N: any WG Jr. Code of Points A fills an element group. Super Skills can count for an element group but have no difficulty value.', stick, intermediate, ...shared],
    'Elements starting in upper-arm position (6N–10N EG I); Elements in/through support on two bars (6N–10N EG II); Long swings in hang on one/two bars and underswings (6N–10N EG III); Dismounts (6N–10N EG IV)',
    `#Upper-arm skills
Upper-arm tuck hold|1:SR;6-9:SS|Super Skill 1.7 when held 2 sec · knees and hips at least 90°
Upper-arm swing|2:SR;6-9:SS|Super Skill 1.1 as a full upper-arm swing: straight body, 45° above horizontal both sides
Upper-arm pike, cast forward|6-9:SS|Super Skill 1.3 · finish in upper-arm support, straight body
Upper-arm swing backward to shoulder stand, 2 seconds|6-9:SS|Super Skill 1.4
Upper-arm forward roll|6-9:SS|Super Skill 1.5 · swing backward through shoulder stand, roll forward
Upper-arm backward roll|6-9:SS|Super Skill 1.6 · swing forward through shoulder stand, roll backward
#Support holds & swings
Support swing|1:SR;6-9:SS|Super Skill 2.1 as a full support swing: straight body, parallel to the bars both sides
Tuck hold|2:SR;6-9:SS|Super Skill 2.6 when held 2 sec · knees and hips at least 90°
L-hold|3:SR
Backswing 45° above horizontal|4:SR
Swing handstand, held|5:SR
Straddle front support hold (straddle L), 2 seconds|6-9:SS|Super Skill 2.5 · legs straight
Shoulder stand, 2 seconds|6-9:SS|Super Skill 2.2 · straight body
Handstand forward roll to upper arm|6-9:SS|Super Skill 2.3
Front toss to upper arms|6-9:SS|Super Skill 2.4 · swing backward through shoulder stand
#Long hang, kips & uprises
Long-hang tap swing|1-2:SR
Straddle front uprise|3:SR;6-9:SS|Super Skill 1.8 · from upper-arm support, swing forward, finish straddle support on the bar
Kip to upper arm or A kip|3:SR;6-9:SS|Glide kip to upper arm is Super Skill 3.3
Back uprise|4:SR;6-9:SS|Super Skill 1.2 · from upper-arm support, finish in front support
A kip|4:SR
A front uprise|5:SR
Moy to upper arm or support|5:SR;6-9:SS|Bent- or straight-leg Moy to upper arm is Super Skill 3.2
Full long-hang swing, 45° above horizontal|6-9:SS|Super Skill 3.1 · straight body, both sides
Glide kip to straddle sit|6-9:SS|Super Skill 3.10 · legs on the rails
Drop kip to upper arm|6-9:SS|Super Skill 3.4 · from full support
Drop kip to support|6-9:SS|Super Skill 3.5 · from full support
Giant to upper arm|6-9:SS|Super Skill 3.6 · doesn’t have to start from handstand
Basket to upper arm|6-9:SS|Super Skill 3.7 · backward fall, basket swing, pullover
Straddle up|6-9:SS|Super Skill 3.8 · long swing forward, straddle pull-up to upper arm
Uprise to upper arm|6-9:SS|Super Skill 3.9 · long-hang swing backward, legs straight
#Dismounts
Dismount (at least Super Skill value)|1-4:SR|Any Element Group IV dismount worth at least a Super Skill, such as the ones below
Long-hang swing forward, back tuck off the end|1-4:SR;6-9:SS|Super Skill 4.1|alt
Support swing forward, back tuck off the side|1-4:SR;6-9:SS|Super Skill 4.2|alt
Support swing backward, front tuck off the side|1-4:SR;6-9:SS|Super Skill 4.3|alt
Wende dismount|1-4:SR;6-9:SS|Super Skill 4.4 · backward swing through handstand, ½ turn over one bar|alt
Flank dismount|1-4:SR;6-9:SS|Super Skill 4.5 · from backward support swing|alt
Stutz ½ dismount|1-4:SR;6-9:SS|Super Skill 4.6 · forward support swing, ½ turn over the bar|alt
Drop dismount from backward swing|1-4:SR;6-9:SS|Super Skill 4.7|alt
Drop dismount from cast|1-4:SR;6-9:SS|Super Skill 4.8|alt
Salto dismount: tuck, pike or straight|5:SR`
  ),
  makeEvent('hb', 'High Bar', 'High bar', '#d13f7a',
    '10N difficulty: A–D+ on p. 20 and on the event summary (pp. 58–59); only the overview on p. 13 shows A–D.',
    [standardRoutine, missing, forms, swings, 'Change of direction is allowed with no deduction (1N–9N).', '1N–5N: up to five movements allowed to start the routine, with no deduction. WG Element Group III A skills only need to finish at horizontal to get credit, with no deduction.', '4N–9N: any Jam or Adler to 45° counts as a B and fills an element group.', 'Grip failure: the gymnast may choose to repeat the routine.', stick, intermediate, ...shared],
    'Long-hang swings with/without turns (6N–10N EG I); Flight elements (6N–10N EG II); In-bar and Adler elements (6N–10N EG III); Dismounts (6N–10N EG IV)',
    `#Hangs, swings & turns
Pull-up hold|1:SR;6-9:SS|Super Skill 1.6 as a 2-second bent-arm hang at chin level
Two tap swings|2:SR
Tap swing ½ turn|3:SR
Swing ½ turn above horizontal|5:SR;6-9:SS|Super Skill 1.5 · from long swing, any grip
Full tap swing, hollow body at 45° each side|6-9:SS|Super Skill 1.1 · must show hollow body
Hanging ½ turn|6-9:SS|Super Skill 1.4 · from straight hang, any grip to any grip
Back uprise to horizontal|6-9:SS|Super Skill 1.7 · overgrip, pull the bar in to make a shoulder angle
#Hops & flight elements
Double-hand hop|2-3:SR
Undergrip hop to overgrip|4:SR
Hop from any grip to another grip, above horizontal|6-9:SS|Super Skill 2.2 (Element Group II, flight)
Straddle cut and regrasp|6-9:SS|Super Skill 2.1 · stoop in, straddle cut legs out, regrasp
Back swing two-hand release and regrasp|6-9:SS|Super Skill 2.3 · any grip to any grip
#Mounts, casts & circles
Spotted pullover|1:SR
Cast 45° below horizontal|1:SR
Pullover|2:SR;6-9:SS|Super Skill 3.8 · from straight hang to straight front support, stop allowed
Back hip circle|3:SR;6-9:SS|Super Skill 3.3
Spotted kip or A kip|4:SR
Free hip to horizontal|5:SR
Cast to horizontal|6-9:SS|Super Skill 3.1 · leg drive backward to horizontal, any grip
Free hip circle, below horizontal to below horizontal|6-9:SS|Super Skill 3.4
Undershoot, hollow body throughout|6-9:SS|Super Skill 3.2
#Giants, Stalders & Endos
Backward ¾ giant|4:SR
Forward ¾ giant to hop|5:SR
Backward baby giant to support|6-9:SS|Super Skill 1.2 · long swing forward, pullover, finish front support arms straight
Forward baby giant to support|6-9:SS|Super Skill 1.3 · long swing backward, pullover, finish front support arms straight
Swing with ½ straddle Stalder|6-9:SS|Super Skill 3.5 · reverse grip, no swing height requirement
Swing with ½ pike Stalder|6-9:SS|Super Skill 3.6 · reverse grip, no swing height requirement
Full Endo circle|6-9:SS|Super Skill 3.7 · straddle, hips or shoulders above the bar both sides
Straddle Stalder circle, support to support|6-9:SS|Super Skill 3.7 (the handbook numbers both this and the Endo 3.7) · from straddle sit on top of the bar, overgrip, finish in the start position
#Dismounts
Dismount (at least Super Skill value)|1-3:SR|Any Element Group IV dismount worth at least a Super Skill, such as the ones below
Front tuck flyaway|1-3:SR;6-9:SS|Super Skill 4.2 · from long swing backward, undergrip|alt
Undershoot dismount to stand|1-3:SR;6-9:SS|Super Skill 4.3 · hollow undershoot, pull bar overhead with straight shoulder angle|alt
Front swing ½ turn dismount|1-3:SR;6-9:SS|Super Skill 4.4 · any grip before release|alt
Drop from back swing|1-3:SR;6-9:SS|Super Skill 4.5 · reverse grip, release the bar on the back swing|alt
Salto dismount: tuck, pike or straight|4-5:SR;6-9:SS|Back tuck flyaway is Super Skill 4.1`
  )
]

const vault = events.find(event => event.id === 'vt')!
vault.skills.splice(5, 0, ...chartSkills)
vault.skills.forEach((skill, index) => { skill.number = index + 1 })
export const allSkills = events.flatMap(event => event.skills)
