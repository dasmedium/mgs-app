import type { Skill } from './data'

// Handbook chart summary, p. 34. A dash means not allowed at that level.
// Each category line begins with #. Skill cards use the subset from the brief;
// the remaining chart entries appear only in the reference table.
const chart = `#Handspring / Yamashita, no salto
201|Handspring / Yamashita|8.5|8.5|8.0|8.0|
202|Handspring ½ / Yamashita ½|9.0|8.8|8.6|8.4|
203|Handspring 1/1 / Yamashita 1/1|9.8|9.6|9.3|9.0|
204|Handspring 1½ / Yamashita 1½|10.0|9.8|9.4|9.2|
205|Handspring 2/1 / Yamashita 2/1|10.0|9.9|9.6|9.4|+0.2
206|Handspring 2½ / Yamashita 2½ (Tsygankov)|10.0|10.0|9.8|9.6|+0.2
#Tsukahara / handspring sideways, no salto
301|Tsukahara ¼ flight off / handspring sideways ¼ off|8.5|8.5|8.0|8.0|
302|Tsukahara ½ off / handspring sideways ¾ off|9.0|8.8|8.6|8.4|
303|Tsukahara 1/1 off / handspring sideways 1¼ off|9.8|9.6|9.3|9.0|
#Roundoff – back handspring (Yurchenko), no salto
501|Roundoff–back handspring, flight off|8.5|8.5|8.0|8.0|
502|Roundoff–back handspring, ½ off|9.0|8.8|8.6|8.4|
503|Roundoff–back handspring, 1/1 off|9.8|9.6|9.3|9.0|
#Roundoff ½ on, no salto
513|Roundoff ½ on, handspring off|9.0|8.8|8.6|8.4|
514|Roundoff ½ on, handspring ½ off|9.8|9.6|9.3|9.0|
515|Roundoff ½ on, handspring 1/1 off|10.0|9.8|9.4|9.2|
#Handspring front tuck salto
207|Handspring front tuck|10.0|9.9|9.6|9.4|+0.2
101|Handspring front tuck ½ / Cuervo tuck|10.0|10.0|9.9|9.7|+0.2
102|Handspring front tuck 1/1 / Cuervo tuck ½|–|10.0|10.0|9.8|+0.2
103|Handspring front tuck 1½ (Kroll)|–|–|10.0|9.9|+0.4
104|Handspring front tuck 2/1 (Canbas)|–|–|10.0|10.0|+0.4
#Handspring front pike salto
213|Handspring front pike|10.0|10.0|9.9|9.7|+0.2
107|Handspring front pike ½ / Cuervo pike|–|10.0|10.0|9.8|+0.4
108|Handspring front pike 1/1 / Cuervo pike ½|–|–|10.0|9.9|+0.4
109|Handspring front pike 1½|–|–|10.0|10.0|+0.4
#Handspring front layout salto
219|Handspring front layout|–|–|10.0|9.9|+0.4
113|Handspring front layout ½ / Cuervo layout|–|–|–|10.0|+0.4
114|Handspring front layout 1/1 / Cuervo layout ½|–|–|–|10.0|+0.6
115|Handspring front layout 1½ (Lou Yun) / Cuervo layout 1/1|–|–|–|10.0|+0.6
116|Handspring front layout 2/1|–|–|–|10.0|+0.6
117|Handspring front layout 2½ (Yeo 2)|–|–|–|10.0|+0.8
118|Handspring front layout 3/1 (Yang Hak Seon)|–|–|–|10.0|+0.8
#Tsukahara / Kasamatsu tuck salto
307|Tsukahara tuck|10.0|9.8|9.4|9.2|
309|Tsukahara tuck ½ / handspring sideways ¼ front tuck|10.0|9.9|9.6|9.4|
119|Tsukahara tuck 1/1 / Kasamatsu tuck|10.0|10.0|9.9|9.7|+0.2
120|Tsukahara tuck 1½ / Kasamatsu tuck ½|–|10.0|10.0|9.8|+0.4
121|Tsukahara tuck 2/1 (Barbieri) / Kasamatsu tuck 1/1|–|–|10.0|9.9|+0.4
122|Tsukahara tuck 2½ / Kasamatsu tuck 1½|–|–|–|10.0|+0.4
#Tsukahara / Kasamatsu pike salto
308|Tsukahara pike / handspring sideways ¼ front pike|10.0|9.9|9.6|9.4|+0.2
#Tsukahara / Kasamatsu layout salto
313|Tsukahara layout|–|10.0|10.0|9.8|+0.2
314|Tsukahara layout ½ / handspring sideways ¼ front layout|–|–|10.0|9.9|+0.4
125|Tsukahara layout 1/1 / Kasamatsu layout|–|–|–|10.0|+0.4
126|Tsukahara layout 1½ / Kasamatsu layout ½|–|–|–|10.0|+0.6
127|Tsukahara layout 2/1 (Akopian) / Kasamatsu layout 1/1|–|–|–|10.0|+0.6
131|Tsukahara layout 2½ (Driggs)|–|–|–|10.0|+0.6
132|Tsukahara layout 3/1 (Lopez)|–|–|–|10.0|+0.8
133|Tsukahara layout 3½ (Yonekura)|–|–|–|10.0|+0.8
#Yurchenko tuck salto
507|Yurchenko tuck|10.0|9.8|9.4|9.2|
508|Yurchenko tuck ½ / Yurchenko ½ front tuck|10.0|9.9|9.6|9.4|+0.2
401|Yurchenko tuck 1/1 / Yurchenko ½ front tuck ½|10.0|10.0|9.9|9.7|+0.2
402|Yurchenko tuck 1½|–|10.0|10.0|9.8|+0.2
403|Yurchenko tuck 2/1|–|–|10.0|9.9|+0.4
404|Yurchenko tuck 2½|–|–|–|10.0|+0.4
#Yurchenko pike salto
509|Yurchenko pike|10.0|9.9|9.6|9.4|+0.2
#Yurchenko layout salto
510|Yurchenko layout|–|10.0|10.0|9.8|+0.2
511|Yurchenko layout ½ / Yurchenko ½ front layout|–|–|10.0|9.9|+0.4
405|Yurchenko layout 1/1|–|–|–|10.0|+0.4
406|Yurchenko layout 1½|–|–|–|10.0|+0.6
407|Yurchenko layout 2/1|–|–|–|10.0|+0.6
408|Yurchenko layout 2½ (Shewfelt)|–|–|–|10.0|+0.6
409|Yurchenko layout 3/1 (Shirai–Kim Hee Hoon)|–|–|–|10.0|+0.8
410|Yurchenko layout 3½ (Shirai 2)|–|–|–|10.0|+0.8
#Roundoff ½ on, tuck salto
516|Roundoff ½ on, front tuck|10.0|10.0|9.8|9.6|+0.2
413|Roundoff ½ on, front tuck ½ / ½ back tuck|–|10.0|10.0|9.8|+0.2
#Roundoff ½ on, pike salto
517|Roundoff ½ on, front pike|10.0|9.9|9.6|9.4|+0.2
414|Roundoff ½ on, front pike ½ (Nemov) / ½ back pike|–|10.0|9.9|9.7|+0.4
#Roundoff ½ on, layout salto
518|Roundoff ½ on, front layout|–|–|–|10.0|+0.4
415|Roundoff ½ on, front layout ½ (Hutcheon) / ½ back layout|–|–|–|10.0|+0.4
416|Roundoff ½ on, front layout 1/1|–|–|–|10.0|+0.6
417|Roundoff ½ on, front layout 1½|–|–|–|10.0|+0.6
419|Roundoff ½ on, front layout 2/1|–|–|–|10.0|+0.8
420|Roundoff ½ on, front layout 2½ (Li Xiao Peng)|–|–|–|10.0|+0.8`

export type ChartRow = { category: string; number: string; name: string; values: string[]; bonus: string }
let category = ''
export const vaultChart: ChartRow[] = chart.split('\n').flatMap(line => {
  if (line.startsWith('#')) { category = line.slice(1); return [] }
  const [number, name, ...rest] = line.split('|')
  return [{ category, number, name, values: rest.slice(0, 4), bonus: rest[4] }]
})
const cardNumbers = new Set(['201','202','203','204','205','206','301','302','303','501','502','503','513','514','515','207','101','102','213','107','307','309','119','120','308','313','507','508','401','402','509','510','516','413','517','414'])
export const chartSkills: Skill[] = vaultChart.filter(row => cardNumbers.has(row.number)).map(row => {
  const roles: Skill['roles'] = {}
  row.values.forEach((value, index) => { if (value !== '–') roles[index + 7] = { kind: 'Start value', value } })
  return {
    id: `vt-${row.number}-${row.name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
    eventId: 'vt', name: `${row.number} · ${row.name}`, category: row.category, number: 0, roles,
    note: row.bonus ? `Bonus ${row.bonus}` : undefined
  }
})
