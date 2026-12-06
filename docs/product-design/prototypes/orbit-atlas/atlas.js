'use strict';

// Fictional, presentation-only fixtures. No user input is persisted or sent anywhere.
const stages = {
  none: 'Not started', learning: 'Learning', practicing: 'Practicing', gold: 'Competing'
};
// [id, title, map label, ring color, sample ready, total, target, x, y]
const events = [
  ['floor','Floor exercise','Floor','#ffa790',4,6,'3N',50,16],
  ['pommel','Mushroom / Pommel horse','Mushroom / Pommel','#81b7ff',2,4,'3N',83,32],
  ['rings','Still rings','Still rings','#c8b3ff',3,6,'3N',83,70],
  ['vault','Vault','Vault','#e6c394',1,2,'4N',50,85],
  ['parallel','Parallel bars','Parallel bars','#80d5c1',2,6,'3N',17,70],
  ['high','Horizontal bar','High bar','#ffabc9',3,6,'3N',17,32]
];
// [id, label, stage, x, y, catalog note, independently marked supervision]
const skills = {
  cartwheel:['cartwheel','Cartwheel', 'learning',17,27,'Example only: the catalog distinguishes cartwheel variants.',false],
  roundoff:['roundoff','Roundoff','practicing',50,47,'Example: 6N–9N Super Skill in the current app catalog.',false],
  rebound:['rebound','Roundoff rebound','gold',83,24,'Example: 1N–2N required skill in the current app catalog.',false],
  handspring:['handspring','Roundoff connection','none',83,72,'Exploratory label; not mapped to a curriculum key.',true],
  roll:['roll','Forward roll','gold',18,45,'Example: 1N required skill in the current app catalog.',false],
  backroll:['backroll','Backward roll','gold',50,27,'Example: 1N required skill in the current app catalog.',false],
  handroll:['handroll','Handstand forward roll','learning',81,50,'Example: 2N required skill in the current app catalog.',false],
  circle:['circle','Circle','practicing',23,35,'Example: 4N required skill in the current app catalog.',true],
  flair:['flair','Flair','learning',73,60,'Example: 4N required skill in the current app catalog.',true],
  longhang:['longhang','Long hang','gold',25,42,'Illustrative label, not mapped to a curriculum key.',true],
  stillhang:['stillhang','Still hang','learning',73,60,'Illustrative label, not mapped to a curriculum key.',true],
  approach:['approach','Approach','practicing',25,34,'Illustrative label, not mapped to a curriculum key.',true],
  landing:['landing','Landing','learning',73,63,'Illustrative label, not mapped to a curriculum key.',true],
  support:['support','Support hold','learning',25,40,'Illustrative label, not mapped to a curriculum key.',true],
  barswing:['barswing','Support swing','none',73,62,'Illustrative label, not mapped to a curriculum key.',true],
  hang:['hang','Hang','gold',25,32,'Illustrative label, not mapped to a curriculum key.',true],
  swing:['swing','Tap swing','practicing',73,65,'Illustrative label, not mapped to a curriculum key.',true]
};
// Edges are only illustrations of leads_to; do not treat them as prerequisites.
const skies = {
  floor:[
    { id:'roundoff-arc', label:'Roundoff arc', members:['cartwheel','roundoff','rebound','handspring'], edges:[['cartwheel','roundoff'],['roundoff','rebound'],['roundoff','handspring']] },
    { id:'rolls', label:'Rolls', members:['roll','backroll','handroll'], edges:[['roll','handroll']], completion:'Forward roll and Backward roll both have a fictional adult sign-off; Handstand forward roll is optional in this example.' }
  ],
  pommel:[{ id:'circles', label:'Circles & flairs', members:['circle','flair'], edges:[] }],
  rings:[{ id:'shapes', label:'Hang shapes', members:['longhang','stillhang'], edges:[] }],
  vault:[{ id:'phases', label:'Vault phases', members:['approach','landing'], edges:[] }],
  parallel:[{ id:'support', label:'Support skills', members:['support','barswing'], edges:[] }],
  high:[{ id:'hang', label:'Hangs & swings', members:['hang','swing'], edges:[] }]
};
const historyRows = {
  rebound:[['12 Nov 2026','Competing · sample coach sign-off'],['18 Sep 2026','Practicing · sample progress update']],
  roundoff:[['02 Nov 2026','Practicing · sample athlete update'],['18 Sep 2026','Learning · sample progress update']],
  roll:[['15 Oct 2026','Competing · sample coach sign-off']],
  backroll:[['24 Oct 2026','Competing · sample coach sign-off']]
};
const earlierFloor = {cartwheel:'none',roundoff:'learning',rebound:'practicing',handspring:'none',roll:'practicing',backroll:'learning',handroll:'none'};
const main = document.getElementById('content');
const title = t => t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const h = (k,t,p) => `<div class="intro"><p class="kicker">${k}</p><h1 tabindex="-1">${title(t)}</h1><p>${p}</p></div>`;
const back = (url,label) => `<a class="back" href="${url}"><span aria-hidden="true">←</span>${title(label)}</a>`;
const arrow = '<span class="arrow" aria-hidden="true">↗</span>';
const skillLink = (event,family,id) => `#skill/${event}/${family}/${id}`;
const eventLink = (event,family='') => `#sky/${event}${family ? `/${family}` : ''}`;
const focusLink = skillLink('floor','roundoff-arc','roundoff');
const modeByEvent = {}, timeByEvent = {}, queryByEvent = {};

function star(stage, supervised = false) {
  const shape = 'M16 5l2.7 7.6 7.9.2-6.3 4.8 2.2 7.5-6.5-4.5-6.5 4.5 2.2-7.5-6.3-4.8 7.9-.2Z';
  return `<svg class="star ${stage}" viewBox="0 0 32 32" aria-hidden="true">
    ${supervised ? '<circle cx="16" cy="16" r="15" fill="none" stroke="#a3ebd7" stroke-width="1.4" stroke-dasharray="3 2"/>' : ''}
    <path d="${shape}" fill="${stage === 'gold' || stage === 'practicing' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.4"/>
    ${stage === 'learning' ? '<path d="M16 12v8m-4-4h8" stroke="currentColor" stroke-width="1.3"/>' : ''}
    ${stage === 'gold' ? '<path d="m12.8 16 2.1 2.2 4.2-4.3" fill="none" stroke="#19283d" stroke-width="1.8"/>' : ''}
  </svg>`;
}
function planet(e) {
  const [id,,,color,count,total] = e;
  const gleam = {floor:'M9 29Q25 15 51 31M10 38Q27 24 49 39',pommel:'M13 37Q30 50 47 31M12 23Q29 32 50 21',rings:'M12 25Q29 11 48 26M14 39Q33 50 48 33',vault:'M16 38Q29 20 45 19M25 47Q37 32 48 32',parallel:'M11 34Q30 45 50 30M11 25Q26 35 50 23',high:'M14 20Q26 37 49 40M10 29Q25 45 39 48'}[id];
  return `<svg viewBox="0 0 60 60" style="--planet:${color}" aria-hidden="true">
    <circle cx="30" cy="30" r="27" fill="none" stroke="#7890b1" stroke-width="1.5"/>
    <circle cx="30" cy="30" r="27" pathLength="100" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-dasharray="${100*count/total} 100" transform="rotate(-90 30 30)"/>
    <circle cx="30" cy="30" r="19" fill="currentColor" opacity="${.26 + .55*count/total}"/>
    <circle cx="30" cy="30" r="19" fill="none" stroke="currentColor" opacity=".65"/>
    <path d="${gleam}" fill="none" stroke="#f5f2e9" stroke-width="1" opacity=".7"/>
  </svg>`;
}
const dots = Array.from({length:44},(_,i) => `<circle cx="${(i*71+19)%620}" cy="${(i*i*47+29)%414}" r="${i%7===0?1.4:.65}" opacity="${i%7===0?.64:.38}" fill="currentColor"/>`).join('');
function universe() {
  return `${h('Athlete view · Competitive example','Alex’s universe','Explore an event, pick a skill, or return to what you’re working on. There’s no required path through the sky.')}
  <div class="workspace">
    <section class="chart" aria-labelledby="atlas-chart"><div class="chart-head"><h2 id="atlas-chart">Event map</h2><p class="caption">Six events · sample checklist counts</p></div>
      <div class="universe"><div class="universe-layout">
        <svg class="orbit-lines" viewBox="0 0 620 420" preserveAspectRatio="none" aria-hidden="true">${dots}<g fill="none" stroke="currentColor" opacity=".5"><ellipse cx="310" cy="210" rx="101" ry="66"/><ellipse cx="310" cy="210" rx="198" ry="139"/><ellipse cx="310" cy="210" rx="249" ry="174" stroke-dasharray="3 7"/><path d="M310 22v376M29 210h562" opacity=".45"/></g></svg>
        <div class="core"><span>Sample all-around</span><strong>2N</strong></div>
        ${events.map(e => `<a class="planet" href="${eventLink(e[0])}" style="--x:${e[7]}%;--y:${e[8]}%" aria-label="${e[1]}, ${e[4]} of ${e[5]} sign-offs for sample target ${e[6]}">${planet(e)}<span>${e[2]}</span><small>${e[4]}/${e[5]} · ${e[6]}</small></a>`).join('')}
      </div></div>
      <p class="chart-note">Rings count sample checklist sign-offs, not readiness or all-around level.</p>
    </section>
    <aside class="notes" aria-label="Alex’s focus and recent achievement">
      <section class="panel"><p class="kicker">From your coach</p><h2>In focus</h2><p class="subtle">Roundoff · Floor exercise</p><p>Open your coach’s shared observation.</p><a class="control primary" href="${focusLink}">Open focus skill <span aria-hidden="true">↗</span></a></section>
      <section class="panel"><p class="kicker">Recent sign-off · 12 Nov</p><h2>Roundoff rebound</h2><p class="subtle">A sample coach-approved Competing skill, not a new level.</p><a class="control" href="${skillLink('floor','roundoff-arc','rebound')}">See sign-off</a></section>
    </aside>
  </div>
  <h2 class="section-label">Events in a list</h2><ul class="cards list event-list">${events.map(e => `<li><a class="rowlink" href="${eventLink(e[0])}">${planet(e)}<span><strong>${e[1]}</strong><small>${e[4]} of ${e[5]} signed · sample target ${e[6]}</small></span>${arrow}</a></li>`).join('')}</ul>`;
}
function row(event, family, id, stage) {
  const s = skills[id];
  return `<li><a class="rowlink" href="${skillLink(event,family,id)}">${star(stage,s[6])}<span><strong>${s[1]}</strong><small>${stages[stage]}${s[6]?' · With coach':''}${id==='roundoff'?' · Coach focus':''}</small></span>${arrow}</a></li>`;
}
function graph(event, family, state, past) {
  return `<div class="graph"><svg class="graph-lines" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
  <defs><marker id="lead" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0l10 5-10 5z" fill="currentColor"/></marker></defs>
  ${family.edges.map(([a,b]) => {
    const x1=skills[a][3]*10, y1=skills[a][4]*10, x2=skills[b][3]*10, y2=skills[b][4]*10;
    return `<path d="M${x1} ${y1}L${(x1+x2)/2} ${(y1+y2)/2}L${x2} ${y2}" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-dasharray="4 4" marker-mid="url(#lead)"/>`;
  }).join('')}</svg>${family.members.map(id => {
    const s=skills[id], stage=state(id), desc=`${s[1]}, ${stages[stage]}${s[6]?', With coach':''}${id==='roundoff'?', Coach focus':''}`;
    return past
      ? `<span class="node" style="--x:${s[3]}%;--y:${s[4]}%">${star(stage,s[6])}<span class="node-name">${s[1]}</span><span class="state-label">${stages[stage]}${s[6]?' · With coach':''}</span></span>`
      : `<a class="node" href="${skillLink(event,family.id,id)}" style="--x:${s[3]}%;--y:${s[4]}%" aria-label="${desc}">${star(stage,s[6])}<span class="node-name">${s[1]}</span><span class="state-label">${stages[stage]}${s[6]?' · With coach':''}</span>${id==='roundoff'?'<span class="focus-tag">Coach focus</span>':''}</a>`;
  }).join('')}</div>`;
}
function sky(event, family, e) {
  const past = timeByEvent[event] === 'past';
  const state = id => past ? earlierFloor[id] ?? 'none' : skills[id][2];
  const list = modeByEvent[event] === 'list';
  return `${back('#universe','Universe')}${h('Athlete view · Event sky',e[1],'Choose a constellation or find a skill by name. Dashed links are illustrative, never prerequisites.')}
    <div class="workspace">
      <section class="chart" id="sky-chart" aria-labelledby="family-title">
        <div class="chart-head"><h2 id="family-title">${title(family.label)}</h2><div class="actions" aria-label="View mode" role="group">
        <button class="control" type="button" data-view="sky" aria-pressed="${!list}">Sky</button><button class="control" type="button" data-view="list" aria-pressed="${list}">List</button></div></div>
        ${event==='floor'?`<div class="chart-head"><p class="caption">Fictional snapshots</p><div class="actions" role="group" aria-label="Assessment date"><button class="control" type="button" data-time="past" aria-pressed="${past}">18 Sep 2026</button><button class="control" type="button" data-time="now" aria-pressed="${!past}">Now</button></div></div>`:''}
        ${list?`<div class="panel"><ul class="list">${family.members.map(id => past
          ? `<li>${star(state(id),skills[id][6])} ${skills[id][1]} · ${stages[state(id)]}${skills[id][6]?' · With coach':''}</li>`
          : row(event,family.id,id,state(id))).join('')}</ul></div>`:graph(event,family,state,past)}
        <div class="legend" aria-label="Star states">${Object.entries(stages).map(([id,label])=>`<span>${star(id)} ${label}</span>`).join('')}</div>
        <p class="chart-note">${past?'Historical sample: positions stay fixed. Choose Now to open current skill details.':'Explore any star. With coach is a separate supervision marker; no marker does not mean independent practice.'}</p>
      </section>
      <aside class="notes" aria-label="Explore this event">
        <section class="panel"><h2>Constellations</h2><ul class="list">${skies[event].map(f=>`<li><a class="control" ${family.id===f.id?'aria-current="location"':''} href="${eventLink(event,f.id)}">${title(f.label)}${family.id===f.id?' · Viewing':''}</a></li>`).join('')}</ul></section>
        <section class="panel finder"><label for="skill-search">Find a skill in this event</label><input id="skill-search" type="search" placeholder="Type a skill name" autocomplete="off"><p id="search-feedback" class="caption" role="status">Search opens current skill details.</p><ul id="search-list" class="results list"></ul></section>
        ${family.completion&&!past?`<section class="panel"><p class="kicker">Hypothetical milestone</p><h2>Rolls constellation complete</h2><p>${family.completion}</p><button class="control" id="celebrate" type="button">Replay celebration</button><p class="caption" id="celebration-feedback" role="status"></p></section>`:''}
      </aside>
    </div>`;
}
function detail(event, family, id, e) {
  const s = skills[id], previous=family.edges.filter(edge=>edge[1]===id).map(edge=>edge[0]), next=family.edges.filter(edge=>edge[0]===id).map(edge=>edge[1]);
  const linked = (ids, heading) => ids.length ? `<h3>${heading}</h3><ul class="list">${ids.map(r=>row(event,family.id,r,skills[r][2])).join('')}</ul>` : '';
  return `${back(eventLink(event,family.id),`Back to ${family.label}`)}
    ${h('Athlete view · Individual skill',s[1],`${e[1]} / ${title(family.label)}. These sample records are about development, not permission to attempt a skill.`)}
    <div class="workspace">
    <div class="notes">
      <section class="panel"><p class="kicker">Current proficiency</p><h2>${star(s[2],s[6])} ${stages[s[2]]}</h2>
      <div class="meta">${s[2]==='gold'?'<span class="chip gold">Adult sign-off · sample coach</span>':''}${s[6]?'<span class="chip coach-only">With coach · sample marker</span>':''}${id==='roundoff'?'<span class="chip">Coach focus</span>':''}</div>
      <p class="subtle">${s[2]==='gold'?'Athletes cannot grant, change, or remove this approval.':'Competition approval is not editable in Athlete view. This demo does not save stage changes.'}</p></section>
      <section class="panel"><h2>Assessment record</h2><p class="subtle">Fictional entries. No assessed criteria or readiness are inferred.</p>
      ${historyRows[id]?`<ul class="timeline">${historyRows[id].map(([date,label])=>`<li><strong>${date}</strong> · ${label}</li>`).join('')}</ul>`:'<p>No dated example is available for this skill.</p>'}</section>
      <section class="panel"><h2>Curriculum and supervision</h2><p>${s[5]}</p><p>No formal prerequisite is verified here. Ask your coach about training and supervision; a missing marker does not imply independent practice.</p></section>
    </div>
    <aside class="notes" aria-label="Feedback and exploration">
      ${id==='roundoff'?'<section class="panel"><p class="kicker">Shared observation</p><h2>Coach note</h2><p class="feedback">We’ll look at this together at your next coached session.</p></section>':''}
      <section class="panel"><h2>Related skills</h2><p class="subtle">Example developmental links, not instructions or clearance.</p>
      ${linked(previous,'Example incoming links')}${linked(next,'Example outgoing links')}${!previous.length&&!next.length?'<p>No example links. This skill is still available to explore.</p>':''}</section>
      <a class="control" href="#universe">Return to Universe</a>
    </aside></div>`;
}
function parent() {
  return `${h('Parent preview · Fictional child','Alex’s progress','One child’s development at a glance. Stages, practice and adult sign-offs remain separate.')}
    <div class="cards">
      <section class="panel"><p class="kicker">Competitive · sample</p><h2>All-around 2N</h2><p>This value is illustrative, not computed from the event rings.</p></section>
      <section class="panel"><p class="kicker">Recent sign-off · 12 Nov</p><h2>Roundoff rebound</h2><p>Fictional adult approval. Not a level advancement.</p></section>
      <section class="panel"><p class="kicker">Current coach focus</p><h2>Roundoff</h2><p class="feedback">We’ll look at this together at your next coached session.</p></section>
    </div><h2 class="section-label">Event checklists</h2><ul class="cards list event-list">${events.map(e=>`<li class="panel"><h3>${e[1]}</h3><p>${e[4]} of ${e[5]} signed · sample target ${e[6]}</p></li>`).join('')}</ul>
    <h2 class="section-label">Progress over time</h2><section class="panel"><p>Sample assessment: Roundoff was listed as Learning on 18 Sep and Practicing on 2 Nov. No conclusion about readiness.</p><p>Practice recording is a separate workflow and is not simulated here.</p></section>`;
}
function coach() {
  return `${h('Coach preview · Fictional roster','Assess a skill','A conventional assessment workspace. All actions are simulations; switching demo views does not grant real permissions.')}
  <div class="workspace"><section class="panel"><p class="kicker">Sample gymnast · Alex</p><h2>Individual assessment</h2>
    <label for="coach-skill">Skill to review</label>
    <select class="coach-select" id="coach-skill"><option value="roundoff">Roundoff · Practicing</option><option value="rebound">Roundoff rebound · Competing</option></select>
    <p id="coach-context" class="subtle">Sample unsigned stage. Submitting practice never signs off a skill.</p>
    <button class="control primary" type="button" id="review-sign">Preview approval review</button>
    <div id="approval-review" hidden>
      <h3 id="approval-title" tabindex="-1"></h3><p id="review-copy"></p>
      <p>A real change would require an authorized adult with a signing PIN. No PIN is collected here.</p>
      <button class="control" type="button" id="cancel-review">Close preview</button>
    </div>
  </section><aside class="notes"><section class="panel"><h2>Keep separate</h2><p>Assessments, group focus, and practice logs serve different jobs. Existing roster management and group previews remain separate workflows.</p></section><section class="panel"><h2>Supervision review</h2><p>Safety classifications require validation independently of Competing status. No change is made here.</p></section></aside></div>`;
}
function bind(event) {
  main.querySelectorAll('[data-view],[data-time]').forEach(button=>button.addEventListener('click',() => {
    const type=button.dataset.view?'view':'time', value=button.dataset[type];
    if(type==='view') modeByEvent[event]=value;
    else timeByEvent[event]=value;
    render(false);
    main.querySelector(`[data-${type}="${value}"]`)?.focus();
  }));
  const input=document.getElementById('skill-search');
  const updateSearch = () => {
    queryByEvent[event]=input.value;
    const query=input.value.trim().toLocaleLowerCase();
    const seen=new Set();
    const matches=query?skies[event].flatMap(f=>f.members.filter(id=>{
      if(seen.has(id)||!skills[id][1].toLocaleLowerCase().includes(query)) return false;
      seen.add(id);return true;
    }).map(id=>row(event,f.id,id,skills[id][2]))):[];
    document.getElementById('search-list').innerHTML=matches.join('');
    document.getElementById('search-feedback').textContent=query
      ? `${matches.length} ${matches.length===1?'skill':'skills'} found.${matches.length?' Opens current details.':' Try a shorter name.'}`
      : 'Search opens current skill details.';
  };
  if(input) {
    input.value=queryByEvent[event]??'';
    updateSearch();
    input.addEventListener('input',updateSearch);
  }
  document.getElementById('celebrate')?.addEventListener('click',() => {
    const chart=document.getElementById('sky-chart');
    chart.classList.remove('celebrate');
    void chart.offsetWidth;
    chart.classList.add('celebrate');
    const msg=document.getElementById('celebration-feedback');
    msg.textContent='Sample completion: Forward roll and Backward roll were signed off.';
  });
  const select=document.getElementById('coach-skill');
  if(select){
    const review=document.getElementById('approval-review'), open=document.getElementById('review-sign');
    const update=()=>{
      const signed=select.value==='rebound';
      document.getElementById('coach-context').textContent=signed?'Sample signed stage. Any change stays protected.':'Sample unsigned stage. Submitting practice never signs off a skill.';
      open.textContent=signed?'Preview signed-stage review':'Preview approval review';
      review.hidden=true;open.setAttribute('aria-expanded','false');
    };
    open.setAttribute('aria-controls','approval-review');
    update();
    select.addEventListener('change',update);
    open.addEventListener('click',() => {
      const signed=select.value==='rebound';
      document.getElementById('approval-title').textContent=signed?'Review existing sign-off':'Review competition approval';
      document.getElementById('review-copy').textContent=`Alex · ${skills[select.value][1]} · no changes will be saved.`;
      review.hidden=false;open.setAttribute('aria-expanded','true');
      document.getElementById('approval-title').focus();
    });
    document.getElementById('cancel-review').addEventListener('click',() => {update();open.focus();});
  }
}
function render(moveFocus=true) {
  const [view,event,familyId,id]=location.hash.slice(1).split('/');
  if(view==='content') {main.focus();return;}
  const e=events.find(r=>r[0]===event);
  const family=e&&(skies[event].find(f=>f.id===familyId)||skies[event][0]);
  const role=['parent','coach'].includes(view)?view:'student';
  for(const name of ['student','parent','coach']) {
    const link=document.getElementById(`${name}-link`);
    if(name===role) link.setAttribute('aria-current',view==='sky'||view==='skill'?'true':'page');
    else link.removeAttribute('aria-current');
  }
  main.innerHTML=view==='parent'?parent():view==='coach'?coach()
    : view==='sky'&&e?sky(event,family,e)
    : view==='skill'&&e&&family.members.includes(id)?detail(event,family,id,e)
    : !view||view==='universe'?universe()
    : `${h('Prototype navigation','Example not found','This fixture has no matching example. Your own data is not part of this prototype.')}${back('#universe','Return to Universe')}`;
  bind(event);
  if(moveFocus){window.scrollTo(0,0);main.querySelector('h1')?.focus({preventScroll:true});}
}
document.querySelector('.skip').addEventListener('click',event=>{event.preventDefault();main.focus();});
window.addEventListener('hashchange',()=>render());
if(location.hash==='#content') history.replaceState(null,'','#universe');
render(false);
