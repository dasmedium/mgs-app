/* Floor Sky · Study 02 — prototype behaviour. No imports, network calls or persistence. */
(() => {
  'use strict';

  const D = window.STUDY_DATA;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const esc = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const formatDate = iso => {
    if (!iso) return '';
    const [year, month, day] = iso.split('-').map(Number);
    return `${day} ${MONTHS[month - 1]} ${year}`;
  };
  const formatShort = iso => formatDate(iso).replace(/ \d{4}$/, '');

  const STAGE_RANK = { none: 0, learn: 1, prac: 2, comp: 3 };
  const launch = new URLSearchParams(window.location.search);
  const atlasStars = window.ATLAS_STARS;
  const glyph = atlasStars.glyph;
  const LABELS = {
    competitive: { none: 'Not started', learn: 'Learning', prac: 'Practicing', comp: 'Competing' },
    rec: { none: 'Not started', learn: 'Introduced', prac: 'Learning', comp: 'Star Skill' },
  };
  const stageLabel = (stage, mode = 'competitive') => LABELS[mode][stage] || LABELS[mode].none;

  const floorById = new Map(D.floorSkills.map(skill => [skill.id, skill]));
  const vaultById = new Map(D.vaultSkills.map(skill => [skill.id, skill]));
  const setsById = new Map(D.floorSets.map(set => [set.id, set]));

  const scenarios = {
    floor: {
      label: 'Floor · example target',
      kicker: 'Competitive · Boys · NGA Men (Aug 2026) · synthetic',
      title: 'Floor exercise',
      athlete: 'Sam K. · age 8 · fictional profile',
      mode: 'competitive',
      event: 'fx',
      target: '3N',
      view: 'sky',
      gate: 'Example denominator. This sandbox does not run the curriculum solver; production must derive the count from the level checklist.',
      why: '<p>Six synthetic slots shaped like four required skills plus two extras. The live app derives advancement from the checklist in <code>progress.ts</code>; this sandbox does not. <a href="../../curriculum-and-evidence.md#ring-gate">Read the ring gate</a>.</p>',
    },
    notarget: {
      label: 'Floor · no verified target',
      kicker: 'Competitive · Boys · NGA Men (Aug 2026) · synthetic',
      title: 'Floor exercise',
      athlete: 'Sam K. · age 8 · fictional profile',
      mode: 'competitive',
      event: 'fx',
      target: null,
      view: 'sky',
      gate: 'No approved target or denominator. The numeric ring is withheld; “View requirements” is the fallback.',
      why: '<p>A number needs an approved source and denominator. Set and skill evidence can still be shown, but no target fraction is invented. <a href="../../curriculum-and-evidence.md#ring-gate">Read the ring gate</a>.</p>',
    },
    vault: {
      label: 'Vault · level return',
      kicker: 'Competitive · Boys · NGA Men (Aug 2026) · synthetic',
      title: 'Vault',
      athlete: 'Sam K. · age 8 · fictional profile',
      mode: 'competitive',
      event: 'vt',
      target: '4N',
      view: 'catalog',
      gate: 'At 4N–6N, two different vaults are required. The 4N level fixture is below; the draft Vault sky is a membership preview, not athlete evidence. The full Sky study is Floor-only.',
      why: '<p>Prescribed vaults use level-scoped keys. One card can have several assessments; a 3N sign-off does not satisfy 4N. <a href="../../architecture/2026-12-06-constellation-catalog-assessment.md#contract-b--read-only-measures-and-assessment-provenance-p3p5">Assessment: measures</a>.</p>',
    },
    rec: {
      label: 'Rec · Star Skills',
      kicker: 'Rec · Boys · NGA Men (Rec) · synthetic',
      title: 'Floor exercise',
      athlete: 'Sam K. · age 8 · fictional profile',
      mode: 'rec',
      event: 'fx',
      target: null,
      view: 'catalog',
      gate: 'Rec uses Star Skills against its own allowlist. There is no NGA level target, and Competitive sets are not reused.',
      why: '<p>Rec is an explicit allowlist; it is not the Competitive catalog with levels removed. <a href="../../curriculum-and-evidence.md#source-register">Read the evidence notes</a>.</p>',
    },
  };

  const EVENT_META = {
    fx: { title: 'Floor exercise', short: 'Floor', color: '#e4572e' },
    ph: { title: 'Mushroom / Pommel Horse', short: 'Mushroom / Pommel', color: '#2f7dd1' },
    sr: { title: 'Still Rings', short: 'Still Rings', color: '#7a4fd0' },
    vt: { title: 'Vault', short: 'Vault', color: '#c48a00' },
    pb: { title: 'Parallel Bars', short: 'Parallel Bars', color: '#17a37a' },
    hb: { title: 'High bar', short: 'High bar', color: '#d13f7a' },
  };
  const EVENT_ORDER = ['fx', 'ph', 'sr', 'vt', 'pb', 'hb'];

  const state = {
    event: null,
    scenario: 'floor',
    view: 'sky',
    selectedSet: 'fx-roundoff-arc',
    search: '',
    filter: 'all',
    detail: null,
    withdrawn: false,
    resigned: false,
  };

  /* ---------- data helpers ---------- */

  function assessmentFor(id) {
    if (id === D.withdrawnSkillId) {
      if (state.withdrawn) return null;
      if (state.resigned) return { stage: 'comp', date: '2026-12-06' };
    }
    return D.floorAssessments[id] ?? null;
  }

  const effectiveStage = id => assessmentFor(id)?.stage ?? 'none';

  function vaultAssessment(skill, level) {
    const map = D.vaultAssessments[skill.id] ?? {};
    return map[skill.chart ? 0 : level] ?? null;
  }

  const recStage = id => D.recAssessments[id]?.stage ?? 'none';

  function primaryStage(skill, cfg) {
    if (cfg.mode === 'rec') return recStage(skill.id);
    if (cfg.event === 'vt') {
      const entries = Object.values(D.vaultAssessments[skill.id] ?? {});
      if (!entries.length) return 'none';
      return entries.map(entry => entry.stage).sort((a, b) => STAGE_RANK[b] - STAGE_RANK[a])[0];
    }
    return effectiveStage(skill.id);
  }

  const membershipsOf = id => D.floorSets.filter(set => set.members.includes(id));

  function evaluateSet(set) {
    const rule = D.rules[set.id];
    if (!rule) return { unverified: true, complete: false, filled: 0, total: 0, slots: [] };
    const slots = rule.required.map(slot => {
      const metBy = slot.anyOf.filter(id => effectiveStage(id) === 'comp');
      return { ...slot, metBy, met: metBy.length > 0 };
    });
    const filled = slots.filter(slot => slot.met).length;
    return { unverified: false, complete: filled === slots.length, filled, total: slots.length, slots };
  }

  function floorChecklist() {
    const slots = D.eventChecklist.slots;
    return { signed: slots.filter(id => effectiveStage(id) === 'comp').length, total: slots.length };
  }

  function vaultCounts(level) {
    const cards = D.vaultSkills.filter(skill => skill.roles?.[level]);
    return { signed: cards.filter(skill => vaultAssessment(skill, level)?.stage === 'comp').length, total: cards.length };
  }

  function recCounts() {
    return { signed: D.recSkills.filter(skill => recStage(skill.id) === 'comp').length, total: D.recSkills.length };
  }

  const completedSets = () => D.floorSets.filter(set => { const e = evaluateSet(set); return !e.unverified && e.complete; }).length;
  const ruledSets = () => D.floorSets.filter(set => Boolean(D.rules[set.id])).length;

  function setCountText(e) {
    if (e.unverified) return 'count not verified';
    return `${e.filled} of ${e.total} required`;
  }

  /* ---------- glyphs ---------- */

  const REGION_POINTS = [[10, 24], [30, 10], [50, 24], [70, 10], [86, 26], [20, 30], [40, 18], [60, 30], [80, 18]];

  const contourStatus = e => e.unverified ? null : e.complete ? 'gold' : 'neutral';

  function regionGlyph(set, e) {
    const members = set.members.slice(0, REGION_POINTS.length);
    return atlasStars.region(REGION_POINTS.slice(0, members.length), members.map(effectiveStage), contourStatus(e));
  }

  // Layout-only silhouettes for the Floor fixture sizes. Each band contains
  // [start track, label span, star drop]. Position doesn't imply skill order.
  const CONSTELLATION_BANDS = {
    4: [[[8, 10, 0]], [[2, 9, 2], [15, 9, 0]], [[9, 9, 0]]],
    5: [[[3, 9, 1], [14, 9, 0]], [[9, 8, 0]], [[1, 9, 0], [15, 9, 2]]],
    6: [[[4, 9, 2], [15, 9, 0]], [[1, 9, 1], [13, 9, 0]], [[5, 9, 0], [16, 9, 2]]],
    8: [[[4, 9, 2], [14, 9, 0]], [[1, 7, 1], [9, 8, 0], [18, 7, 2]], [[2, 7, 1], [10, 7, 2], [18, 7, 0]]],
    9: [[[2, 9, 2], [13, 9, 0]], [[1, 7, 0], [9, 8, 2], [18, 7, 1]], [[4, 9, 1], [16, 9, 0]], [[1, 9, 0], [12, 9, 2]]],
  };

  // Presentation aliases only. Keep catalog names and identity in the skill record.
  const SKY_LABELS = {
    'fx-l-hold-straddle-or-pike': 'L-hold',
    'fx-straight-jump-1-2-or-1-1-turn': 'Straight jump ½/1',
    'fx-bridge-2-seconds': 'Bridge 2s',
    'fx-handstand-no-hold': 'Handstand (no hold)',
    'fx-handstand-forward-roll': 'Handstand roll',
    'fx-back-extension-roll-to-prone': 'Extension roll',
    'fx-pike-forward-roll': 'Pike roll',
    'fx-straddle-forward-roll': 'Straddle roll',
    'fx-cartwheel-step-in-backward': 'Cartwheel step-in',
    'fx-kick-handstand-1-2-turn': 'Handstand ½ turn',
    'fx-cartwheel-step-out-forward': 'Cartwheel step-out',
    'fx-roundoff-back-handspring-rebound': 'RO–BHS rebound',
    'fx-roundoff-two-back-handsprings': 'RO + 2 BHS',
    'fx-front-handspring-step-out-front-handspring': 'FHS step-out + FHS',
    'fx-salto-tuck-pike-or-straight': 'Salto T/P/S',
    'fx-roundoff-back-handspring-back-salto-t-p-s': 'RO–BHS–back salto',
    'fx-salto-with-1-2-twist-t-p-s': 'Salto ½ twist',
    'fx-single-salto-with-full-twist-or-more': 'Salto full twist+',
    'fx-roundoff-rebound-1-1-turn': 'Roundoff 1/1',
    'fx-back-handspring-rebound-1-1-turn': 'BHS 1/1',
    'fx-front-handspring-or-headspring-rebound-1-1-turn': 'FHS / headspring 1/1',
    'fx-front-salto-t-p-s-rebound-1-1-turn': 'Front salto 1/1',
    'fx-back-salto-t-p-s-rebound-1-1-turn': 'Back salto 1/1',
  };

  function constellationMap(set) {
    const slots = CONSTELLATION_BANDS[set.members.length].flatMap((band, index) =>
      band.map(([start, span, drop]) => ({ band: index + 1, start, span, drop }))
    );
    const nodes = set.members.map((id, index) => {
      const { band, start, span, drop } = slots[index];
      const { name } = floorById.get(id);
      const stage = effectiveStage(id);
      const supervision = Boolean(D.supervision[id]);
      const position = `class="constellation-node" style="--band:${band};--start:${start};--span:${span};--drop:${drop}"`;
      const star = glyph(stage, { supervision });
      const shortName = SKY_LABELS[id] ?? name;
      const fullLabel = shortName === name ? name : `${shortName} — ${name}`;
      const label = `${fullLabel}. ${stageLabel(stage)}${supervision ? '. With coach' : ''}`;
      return `<button ${position} type="button" data-star-skill="${id}" data-star-set="${set.id}" aria-controls="detail" aria-label="${esc(label)}">
        ${star}<span class="constellation-name">${esc(shortName)}</span>
      </button>`;
    }).join('');
    return `<div class="constellation-map" role="group" aria-label="Skill stars">${nodes}</div>`;
  }

  /* ---------- header ---------- */

  function measureHtml(cfg) {
    if (cfg.mode === 'rec') {
      const { signed, total } = recCounts();
      return `<div class="measure measure--rec"><p class="measure-kicker">Star Skills</p><p class="measure-value">${signed} of ${total}</p><p class="measure-label">adult-approved Rec cards</p></div>`;
    }
    if (!cfg.target) {
      return `<div class="measure measure--empty">
        <svg class="ring" viewBox="0 0 72 72" aria-hidden="true" focusable="false"><circle class="ring-track ring-track--dashed" cx="36" cy="36" r="28"/></svg>
        <div class="measure-copy"><p class="measure-value">View requirements</p><p class="measure-label">No verified target or denominator</p></div>
      </div>`;
    }
    const counts = cfg.event === 'vt' ? vaultCounts(Number(cfg.target.replace('N', ''))) : floorChecklist();
    const fraction = counts.total ? counts.signed / counts.total : 0;
    const circumference = 2 * Math.PI * 28;
    const offset = circumference * (1 - fraction);
    return `<div class="measure">
      <svg class="ring" viewBox="0 0 72 72" aria-hidden="true" focusable="false">
        <circle class="ring-track" cx="36" cy="36" r="28"/>
        <circle class="ring-value" cx="36" cy="36" r="28" transform="rotate(-90 36 36)" style="stroke-dasharray:${circumference.toFixed(2)};stroke-dashoffset:${offset.toFixed(2)}"/>
      </svg>
      <div class="measure-copy"><p class="measure-value">${counts.signed} of ${counts.total}</p><p class="measure-label">signed for ${cfg.target}</p></div>
    </div>`;
  }

  function renderHeader() {
    const cfg = scenarios[state.scenario];
    $('#event-kicker').textContent = cfg.kicker;
    $('#event-title').textContent = cfg.title;
    $('#athlete').textContent = cfg.athlete;
    $('#target-line').textContent = cfg.mode === 'rec'
      ? 'No NGA levels in Rec'
      : cfg.target ? `Target ${cfg.target} · example` : 'No verified target';
    $('#event-measure').innerHTML = measureHtml(cfg);

    if (cfg.mode === 'rec') {
      const { signed, total } = recCounts();
      $('#event-sets').textContent = `${signed} of ${total} Star Skills · synthetic`;
    } else if (cfg.event === 'vt') {
      const counts = vaultCounts(4);
      $('#event-sets').textContent = `${counts.signed} of ${counts.total} vaults signed at 4N · synthetic`;
    } else {
      $('#event-sets').textContent = `${completedSets()} example sets completed · ${ruledSets()} with an example rule · draft membership`;
    }

    $('#gate-text').textContent = cfg.gate;
    $('#gate-detail').innerHTML = cfg.why;
    $('.gate-why summary').textContent = cfg.target ? 'Why this number?' : 'Why no number?';

    if (cfg.event === 'fx' && cfg.mode === 'competitive') {
      const { signed, total } = floorChecklist();
      const slots = D.eventChecklist.slots.map((id, index) => {
        const skill = floorById.get(id);
        return `<li><span>${index < 4 ? `Slot ${index + 1}` : 'Extra'} · ${esc(skill.name)}</span><span>${stageLabel(effectiveStage(id))}</span></li>`;
      }).join('');
      $('#gate-detail').insertAdjacentHTML('beforeend', `<p class="gate-list-title">Synthetic checklist: ${signed} of ${total} signed for ${cfg.target ?? D.eventChecklist.target}${cfg.target ? '' : ' (target not verified)'}</p><ul class="gate-list">${slots}</ul>`);
    }
  }

  /* ---------- universe and event previews ---------- */

  const PLANET_TINTS = {
    fx: '#ffa790', ph: '#81b7ff', sr: '#c8b3ff', vt: '#e6c394', pb: '#80d5c1', hb: '#ffabc9',
  };
  const PLANET_POSITIONS = {
    fx: [50, 16], ph: [83, 32], sr: [83, 70], vt: [50, 85], pb: [17, 70], hb: [17, 32],
  };
  const PLANET_GLEAM = {
    fx: 'M9 29Q25 15 51 31M10 38Q27 24 49 39',
    ph: 'M13 37Q30 50 47 31M12 23Q29 32 50 21',
    sr: 'M12 25Q29 11 48 26M14 39Q33 50 48 33',
    vt: 'M16 38Q29 20 45 19M25 47Q37 32 48 32',
    pb: 'M11 34Q30 45 50 30M11 25Q26 35 50 23',
    hb: 'M14 20Q26 37 49 40M10 29Q25 45 39 48',
  };
  const ORBIT_DOTS = Array.from({ length: 44 }, (_, index) => `<circle cx="${(index * 71 + 19) % 620}" cy="${(index * index * 47 + 29) % 414}" r="${index % 7 === 0 ? 1.4 : .65}" opacity="${index % 7 === 0 ? .64 : .38}" fill="currentColor"/>`).join('');

  function planetArt(id, hasProgress, count, total, mini = false) {
    const tint = PLANET_TINTS[id];
    const gleam = PLANET_GLEAM[id];
    const fraction = hasProgress && total ? Math.max(0, Math.min(1, count / total)) : 0;
    const outer = hasProgress
      ? '<circle cx="30" cy="30" r="27" fill="none" stroke="#7890b1" stroke-width="1.2" opacity=".7"/>'
      : `<circle cx="30" cy="30" r="27" fill="none" stroke="${tint}" stroke-width="1.2" stroke-dasharray="2 4" opacity=".55"/>`;
    const arc = hasProgress
      ? `<circle cx="30" cy="30" r="27" pathLength="100" fill="none" stroke="${tint}" stroke-width="3" stroke-linecap="round" stroke-dasharray="${(100 * fraction).toFixed(1)} 100" transform="rotate(-90 30 30)"/>`
      : '';
    const fillOpacity = hasProgress ? .26 + .55 * fraction : .26;
    return `<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false">${outer}${arc}<circle cx="30" cy="30" r="19" fill="${tint}" opacity="${fillOpacity.toFixed(3)}"/><circle cx="30" cy="30" r="19" fill="none" stroke="${tint}" opacity=".65"/><path d="${gleam}" fill="none" stroke="${mini ? tint : '#f5f2e9'}" stroke-width="1" opacity=".7"/></svg>`;
  }

  function renderUniverse() {
    const floor = floorChecklist();
    const completed = completedSets();
    const vault = vaultCounts(4);
    const planetsData = EVENT_ORDER.map(id => {
      const meta = EVENT_META[id];
      const isFloor = id === 'fx';
      const isVault = id === 'vt';
      const hasProgress = isFloor || isVault;
      const count = isFloor ? floor.signed : isVault ? vault.signed : null;
      const total = isFloor ? floor.total : isVault ? vault.total : null;
      const tag = isFloor ? 'Pilot' : isVault ? 'Level fixture' : 'Preview';
      const status = isFloor
        ? `Pilot · ${count}/${total} · 3N example`
        : isVault ? `Level fixture · ${count}/${total} · 4N` : 'Preview · draft sets';
      const fullStatus = isFloor
        ? `Example target 3N, ${count} of ${total} signed. ${completed} ${completed === 1 ? 'set' : 'sets'} completed.`
        : isVault ? `Synthetic target 4N, ${count} of ${total} signed.` : 'No athlete evidence.';
      const inventory = isFloor
        ? '11 sets · 43 cards · 64 placements'
        : isVault ? '6 draft sets · 4N level fixture' : `${D.previewEvents[id].sets.length} draft sets · ${D.previewEvents[id].cards} cards`;
      const listStatus = isFloor
        ? `${status} · 11 sets · 64 placements`
        : isVault ? `${status} · 6 draft sets` : `Preview · ${D.previewEvents[id].sets.length} draft sets · ${D.previewEvents[id].cards} cards · no athlete evidence`;
      const [x, y] = PLANET_POSITIONS[id];
      return { id, meta, count, total, hasProgress, tag, status, fullStatus, inventory, listStatus, x, y };
    });
    const planets = planetsData.map(p => `<button class="planet" type="button" data-planet="${p.id}" style="--x:${p.x}%;--y:${p.y}%" aria-label="${esc(p.meta.title)}. ${p.tag}. ${esc(p.fullStatus)} ${esc(p.inventory)}. Open event.">
      ${planetArt(p.id, p.hasProgress, p.count, p.total)}
      <span>${esc(p.meta.short)}</span>
      <small>${esc(p.status)}</small>
    </button>`).join('');
    const listRows = planetsData.map(p => `<button class="rowlink" type="button" data-planet="${p.id}">
      <span class="planet-mini" aria-hidden="true">${planetArt(p.id, p.hasProgress, p.count, p.total, true)}</span>
      <span><strong>${esc(p.meta.title)}</strong><small>${esc(p.listStatus)}</small></span>
      <span class="arrow" aria-hidden="true">↗</span>
    </button>`).join('');

    $('#universe-view').innerHTML = `<div class="universe-head">
        <p class="kicker">Athlete view · Competitive example</p>
        <h1 id="universe-title" tabindex="-1">Sam’s universe</h1>
        <p class="universe-sub">Explore an event; there is no required path. Floor is the evidence-rich pilot, Vault has a level fixture, and the other four are draft previews.</p>
      </div>
      <div class="universe-workspace">
        <section class="universe-chart" aria-labelledby="universe-map-title">
          <div class="chart-head"><h2 id="universe-map-title">Event map</h2><p class="caption">Six events · pilot, level fixture and draft previews</p></div>
          <a class="skip-inline" href="#universe-list-title">Skip map to event list</a>
          <div class="universe"><div class="universe-layout">
            <svg class="orbit-lines" viewBox="0 0 620 420" preserveAspectRatio="none" aria-hidden="true">${ORBIT_DOTS}<g fill="none" stroke="currentColor" opacity=".5"><ellipse cx="310" cy="210" rx="101" ry="66"/><ellipse cx="310" cy="210" rx="198" ry="139"/><ellipse cx="310" cy="210" rx="249" ry="174" stroke-dasharray="3 7"/><path d="M310 22v376M29 210h562" opacity=".45"/></g></svg>
            <div class="core"><span>All-around</span><strong>Not verified</strong></div>
            ${planets}
          </div></div>
          <p class="chart-note">Floor and Vault show example/synthetic fixture counts; the other four are draft previews with no athlete evidence. A ring count never means readiness or an all-around level.</p>
        </section>
        <aside class="universe-notes" aria-label="Athlete and evidence notes">
          <section class="athlete-card" aria-label="Athlete summary">
            <div class="athlete-orb" aria-hidden="true"><span>SK</span></div>
            <p class="kicker">Athlete</p>
            <h2>Sam K.</h2>
            <p class="athlete-line">Competitive · Boys · age 8 · fictional profile</p>
            <p class="allaround">All-around level not verified</p>
            <p class="fine">No approved all-around source. Event levels are separate; do not average them.</p>
            <dl class="athlete-facts">
              <div><dt>Floor</dt><dd>${completed} example ${completed === 1 ? 'set' : 'sets'} completed</dd></div>
              <div><dt>Focus</dt><dd>Roundoff rebound · synthetic</dd></div>
            </dl>
          </section>
          <section class="panel"><p class="kicker">Evidence boundary</p><h2>What is modelled</h2><p>Only Floor has athlete assessments, completion rules and awards in this study. Vault adds a 4N level fixture. The other skies show draft set names and counts only; no member rows, progress, completion or awards are inferred.</p></section>
          <section class="panel"><p class="kicker">Pilot</p><h2>Floor sky</h2><p>11 sets · 43 cards · 64 placements. Example target 3N; not the curriculum solver.</p><button class="button primary" type="button" data-planet="fx">Open Floor sky</button></section>
        </aside>
      </div>
      <h2 class="section-label" id="universe-list-title" tabindex="-1">Events in a list</h2>
      <div class="event-list" id="universe-list">${listRows}</div>
      <p class="fine">Every event is a text button in both the map and the list; there is no map-only interaction. Draft membership is unreviewed.</p>`;
  }

  function renderPreviewHeader() {
    const meta = EVENT_META[state.event];
    const data = D.previewEvents[state.event];
    $('#event-kicker').textContent = 'Draft preview · no athlete evidence';
    $('#event-title').textContent = meta.title;
    $('#athlete').textContent = 'Sam K. · no event assessment in this study · fictional profile';
    $('#target-line').textContent = 'No verified target';
    $('#event-measure').innerHTML = measureHtml({ mode: 'competitive', event: state.event, target: null });
    $('#event-sets').textContent = `${data.sets.length} draft sets · ${data.cards} cards · no athlete evidence`;
    $('#gate-text').textContent = 'This event sky is a draft membership preview. Member rows, assessments, completion rules and awards are not included; no count is inferred.';
    $('#gate-detail').innerHTML = '<p>The draft membership is unreviewed. Floor is the evidence-rich pilot; this event has no athlete fixture in Study 02. <a href="../../architecture/2026-12-06-constellation-catalog-assessment.md#p1p8-fit-and-boundaries">Read the assessment</a>.</p>';
    $('.gate-why summary').textContent = 'Why no number?';
  }

  function previewSetHtml(set, meta) {
    const density = set.members >= 20;
    return `<article class="preview-set${density ? ' is-density' : ''}" style="--planet-color:${meta.color}">
      <p class="preview-tag">${density ? 'Density stress case' : 'Draft set'}</p>
      <h3>${esc(set.name)}</h3>
      <p class="preview-plain">${esc(set.plainName)}</p>
      <p class="preview-count">${set.members} members · count not verified</p>
    </article>`;
  }

  function renderPreview() {
    const event = state.event;
    const data = D.previewEvents[event];
    if (!data) { $('#preview-view').hidden = true; $('#preview-view').innerHTML = ''; return; }
    const meta = EVENT_META[event];
    const isVault = event === 'vt';
    $('#preview-view').hidden = false;
    $('#preview-view').innerHTML = `<section aria-labelledby="preview-title">
      <div class="preview-head">
        <div><p class="kicker">Draft membership</p><h2 id="preview-title" tabindex="-1">${esc(meta.short)} sky</h2></div>
        <p class="panel-meta">${data.sets.length} sets · no athlete evidence</p>
      </div>
      <p class="panel-help">${isVault ? 'The draft Vault sets, followed by the 4N level fixture below.' : 'The draft sets for this event. Member rows, assessments and completion rules are not included.'}</p>
      <div class="preview-grid">${data.sets.map(set => previewSetHtml(set, meta)).join('')}</div>
      ${isVault
        ? `<div class="preview-callout"><p><strong>Level fixture:</strong> the 4N assessment is a separate, exact record.</p><button class="button primary" type="button" data-action="open-vault-4n">Open Front handspring 4N</button></div>`
        : `<div class="preview-actions"><button class="button secondary" type="button" data-action="go-universe">Back to Universe</button></div>`}
      <p class="fine">Draft membership is unreviewed. ${isVault ? 'The 22-member Twister set is a density stress case, not an interactive map.' : 'No counts, completion or awards are inferred.'}</p>
    </section>`;
  }

  function openEvent(event) {
    if (!EVENT_META[event]) return;
    state.event = event;
    state.detail = null;
    if (event === 'fx') {
      state.scenario = 'floor';
      state.view = 'sky';
      state.search = '';
      state.filter = 'all';
      state.selectedSet = 'fx-roundoff-arc';
      $('#scenario').value = 'floor';
      $('#skill-search').value = '';
      buildMap();
    } else if (event === 'vt') {
      state.scenario = 'vault';
      state.view = 'catalog';
      state.search = '';
      state.filter = 'all';
      $('#skill-search').value = '';
    }
    renderAll();
    $('#event-title')?.focus();
  }

  function goUniverse() {
    state.event = null;
    state.detail = null;
    renderAll();
    $('#universe-title')?.focus();
  }

  function openVault4n(originEl) {
    state.event = 'vt';
    state.scenario = 'vault';
    state.view = 'catalog';
    state.detail = null;
    renderAll();
    const newOrigin = document.querySelector('#preview-view [data-action="open-vault-4n"]') ?? originEl;
    state.detail = { id: 'vt-front-handspring-vault', focusLevel: 4, originEl: newOrigin };
    renderDetail();
  }

  /* ---------- sky map ---------- */

  function buildMap() {
    $('#sky-map').innerHTML = D.floorSets.map(set => {
      const e = evaluateSet(set);
      return `<button class="region" type="button" data-set="${set.id}" aria-controls="family-panel">
        <span class="region-glyph" aria-hidden="true">${regionGlyph(set, e)}</span>
        <span class="region-name">${esc(set.name)}</span>
        <span class="region-plain">${esc(set.plainName)}</span>
        <span class="region-count">${esc(regionCount(set, e))}</span>
      </button>`;
    }).join('');
  }

  function regionCount(set, e) {
    const award = D.awards[set.id];
    if (e.unverified) return 'Count not verified';
    if (e.complete) return award ? `Completed · ${formatShort(award.earned)}` : 'Completed';
    return `${e.filled} of ${e.total} required`;
  }

  function updateMap() {
    $$('#sky-map .region').forEach(button => {
      const set = setsById.get(button.dataset.set);
      const e = evaluateSet(set);
      button.classList.toggle('is-selected', set.id === state.selectedSet);
      button.classList.toggle('is-complete', Boolean(e.complete));
      if (set.id === state.selectedSet) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
      button.querySelector('.region-count').textContent = regionCount(set, e);
      button.querySelector('.region-glyph').innerHTML = regionGlyph(set, e);
    });
  }

  /* ---------- family panel ---------- */

  function familyStatusText(set, e, award) {
    if (e.unverified) return 'Completion not verified — no approved rule. Members are shown for navigation only.';
    const retained = state.withdrawn && set.id === 'fx-roundoff-arc' ? ' The 20 Nov example award is retained.' : '';
    if (e.complete) {
      const earned = award ? ` Earned ${formatDate(award.earned)} (example).` : '';
      return `Completed now · ${e.filled} of ${e.total} required.${earned}${retained}`;
    }
    return `In progress · ${e.filled} of ${e.total} required.${retained}`;
  }

  function memberRow(id, set, e) {
    const skill = floorById.get(id);
    const stage = effectiveStage(id);
    const assessment = assessmentFor(id);
    const required = e.slots?.find(slot => slot.anyOf.includes(id));
    const optional = D.rules[set.id]?.optional?.includes(id);
    const tags = [];
    if (required) tags.push('Required');
    else if (optional) tags.push('Optional');
    if (D.coachFocus[id]) tags.push('Coach focus');
    if (D.supervision[id]) tags.push('With coach');
    const others = membershipsOf(id).length - 1;
    if (others > 0) tags.push(`Also in ${others} other ${others === 1 ? 'set' : 'sets'}`);

    const dateText = stage === 'none' ? '' : stage === 'comp'
      ? `Signed ${formatShort(assessment?.date)}`
      : `since ${formatShort(assessment?.date)}`;

    return `<button class="member" type="button" data-member-skill="${id}">
      ${glyph(stage, { supervision: Boolean(D.supervision[id]) })}
      <span class="member-main">
        <span class="member-name">${esc(skill.name)}</span>
        <span class="member-meta">${esc(skill.counts)}</span>
        ${tags.length ? `<span class="member-tags">${tags.map(tag => `<span class="tag${tag === 'Coach focus' ? ' is-focus' : ''}${tag === 'With coach' ? ' is-supervision' : ''}">${esc(tag)}</span>`).join('')}</span>` : ''}
      </span>
      <span class="member-stage"><span class="stage-label">${stageLabel(stage)}</span>${dateText ? `<span class="member-date">${dateText}</span>` : ''}</span>
    </button>`;
  }

  function ruleHtml(set, e) {
    const rule = D.rules[set.id];
    if (!rule) {
      return `<h3>Completion rule</h3>
        <p>No approved rule. No count, percentage or gold outline is inferred for this set.</p>
        <p class="fine">The draft membership is shown for navigation only. Coach and curriculum review must define required, optional and alternative slots before publication.</p>`;
    }
    const slots = rule.required.map(slot => `<li class="slot ${slot.met ? 'is-met' : ''}">
      <span class="slot-name">${esc(slot.label)}</span>
      <span class="slot-detail">${slot.anyOf.map(id => esc(floorById.get(id).name)).join(' or ')}</span>
      <span class="slot-state">${slot.met ? 'Met' : 'Open'}</span>
    </li>`).join('');
    const optional = rule.optional.map(id => esc(floorById.get(id).name)).join(', ');
    return `<h3>Example completion rule <span class="tag">${esc(rule.version)}</span></h3>
      <p class="fine">Required slots must be met by a Competing assessment. Optional work is listed but does not change the count.</p>
      <ol class="slots">${slots}</ol>
      ${optional ? `<p class="optional-line"><strong>Optional:</strong> ${optional}</p>` : ''}
      <p class="fine">Example only — not coaching guidance, a curriculum rule or a training permission.</p>`;
  }

  function renderFamily() {
    const set = setsById.get(state.selectedSet) ?? D.floorSets[0];
    state.selectedSet = set.id;
    const e = evaluateSet(set);
    const award = D.awards[set.id];
    $('#family-title').textContent = set.name;
    $('#family-plain').textContent = `${set.plainName} · ${set.members.length} skills · draft membership`;
    $('#family-status').textContent = familyStatusText(set, e, award);
    const contour = contourStatus(e);
    const stars = $('#family-stars');
    stars.innerHTML = `${contour ? atlasStars.frame(contour) : ''}${constellationMap(set)}`;
    stars.classList.toggle('atlas-contoured', Boolean(contour));
    $('#family-legend').innerHTML = Object.keys(STAGE_RANK)
      .map(stage => `<li>${glyph(stage)}<span>${stageLabel(stage)}</span></li>`).join('');
    $('#member-list').innerHTML = set.members.map(id => memberRow(id, set, e)).join('');
    $('#rule').innerHTML = ruleHtml(set, e);
  }

  /* ---------- catalog ---------- */

  function updateFilters() {
    const cfg = scenarios[state.scenario];
    const level = cfg.target ? Number(cfg.target.replace('N', '')) : null;
    const focusPool = cfg.mode === 'rec' ? D.recSkills : D.floorSkills;
    const focusEnabled = cfg.event === 'fx' && focusPool.some(skill => D.coachFocus[skill.id]);

    $('#filter-target').textContent = level ? `Counts at ${level}N` : 'Counts at target';
    $('#filter-target').disabled = !level;
    $('#filter-focus').disabled = !focusEnabled;

    if (!level && state.filter === 'target') state.filter = 'all';
    if (!focusEnabled && state.filter === 'focus') state.filter = 'all';

    $$('#filters [data-filter]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.filter === state.filter));
    });

    const notes = [];
    notes.push(level
      ? `“Counts at ${level}N” means a catalog role exists at that level; it is not proof the skill fills a checklist slot. Lower-level skills can still fill an extra slot.`
      : 'No verified target: “Counts at target” is unavailable.');
    if (!focusEnabled) notes.push('No coach focus in this fixture.');
    $('#filter-note').textContent = notes.join(' ');
  }

  function rowTags(skill, cfg) {
    const tags = [];
    if (D.coachFocus[skill.id]) tags.push('Coach focus');
    if (D.supervision[skill.id]) tags.push('With coach');
    if (cfg.mode !== 'rec') {
      const others = membershipsOf(skill.id).length - 1;
      if (others > 0) tags.push(`Also in ${others} other ${others === 1 ? 'set' : 'sets'}`);
    }
    if (cfg.event === 'vt' && skill.chart) tags.push('Shared chart status');
    if (skill.writeIn) tags.push('Write-in');
    return tags;
  }

  function vaultSummary(skill) {
    const entries = Object.entries(D.vaultAssessments[skill.id] ?? {});
    if (!entries.length) return 'Not started';
    const comps = entries.filter(([, assessment]) => assessment.stage === 'comp')
      .map(([level]) => Number(level) === 0 ? 'shared' : `${level}N`);
    if (comps.length) return `Signed ${comps.join(', ')}`;
    const best = entries.map(([level, assessment]) => ({ level: Number(level), ...assessment }))
      .sort((a, b) => STAGE_RANK[b.stage] - STAGE_RANK[a.stage] || b.level - a.level)[0];
    return `${stageLabel(best.stage)} ${best.level === 0 ? 'shared' : `${best.level}N`}`;
  }

  function rowHtml(skill, cfg) {
    const stage = primaryStage(skill, cfg);
    const meta = cfg.mode === 'rec'
      ? `Rec card · ${skill.category} · no levels`
      : cfg.event === 'vt'
        ? `${skill.chart ? 'Chart vault' : `Skill ${skill.number}`} · ${skill.category} · ${skill.counts}`
        : `Skill ${skill.number} · ${skill.category} · ${skill.counts}`;
    const tags = rowTags(skill, cfg);
    const level = cfg.target ? Number(cfg.target.replace('N', '')) : null;

    let status;
    if (cfg.event === 'vt') {
      status = `<span class="stage-label">${esc(vaultSummary(skill))}</span>`;
    } else {
      const assessment = cfg.mode === 'rec' ? D.recAssessments[skill.id] : assessmentFor(skill.id);
      const date = assessment?.date;
      const label = `<span class="stage-label">${stageLabel(stage, cfg.mode)}</span>`;
      status = `<span class="atlas-catalog-stage">${glyph(stage)}${label}</span>${date ? `<span class="row-date">${stage === 'comp' ? 'Signed' : 'since'} ${formatShort(date)}</span>` : ''}`;
    }

    const openLevel = cfg.event === 'vt' && level && skill.roles?.[level]
      ? `<button class="text-button" type="button" data-open-level="${level}" data-skill="${skill.id}" aria-label="Open the ${level}N assessment for ${esc(skill.name)}">Open ${level}N</button>`
      : '';

    return `<article class="row">
      <span class="thumb" aria-hidden="true">${skill.chart ? '207' : skill.number}</span>
      <div class="row-main">
        <h4><button class="row-open" type="button" data-row-skill="${skill.id}">${esc(skill.name)}</button></h4>
        <p class="row-meta">${esc(meta)}</p>
        ${tags.length ? `<p class="row-tags">${tags.map(tag => `<span class="tag${tag === 'Coach focus' ? ' is-focus' : ''}${tag === 'With coach' ? ' is-supervision' : ''}">${esc(tag)}</span>`).join('')}</p>` : ''}
      </div>
      <div class="row-status">${status}${openLevel}</div>
    </article>`;
  }

  function renderCatalog() {
    const cfg = scenarios[state.scenario];
    const all = cfg.event === 'vt' ? D.vaultSkills : cfg.mode === 'rec' ? D.recSkills : D.floorSkills;
    const query = state.search.trim().toLowerCase();
    const level = cfg.target ? Number(cfg.target.replace('N', '')) : null;

    const filtered = all.filter(skill => {
      if (query) {
        const haystack = (cfg.mode === 'rec'
          ? [skill.name, skill.category]
          : [skill.name, skill.category, skill.counts, ...membershipsOf(skill.id).map(set => set.name)]).join(' ').toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      if (state.filter === 'target') {
        if (!level || !skill.levels.includes(level)) return false;
      }
      if (state.filter === 'focus' && !D.coachFocus[skill.id]) return false;
      if (state.filter === 'notstarted' && primaryStage(skill, cfg) !== 'none') return false;
      return true;
    });

    const groups = [];
    for (const skill of filtered) {
      let group = groups.find(item => item.category === skill.category);
      if (!group) { group = { category: skill.category, skills: [] }; groups.push(group); }
      group.skills.push(skill);
    }

    const filteredView = query || state.filter !== 'all';
    $('#catalog-groups').innerHTML = groups.map((group, index) => `<section class="cat-group" aria-labelledby="cat-${index}">
      <div class="cat-head"><h3 id="cat-${index}">${esc(group.category)}</h3><p>${group.skills.length} ${group.skills.length === 1 ? 'skill' : 'skills'}${filteredView ? ' shown' : ''}</p></div>
      <div class="rows">${group.skills.map(skill => rowHtml(skill, cfg)).join('')}</div>
    </section>`).join('');

    $('#catalog-groups').hidden = filtered.length === 0;
    $('#catalog-empty').hidden = filtered.length !== 0;
    $('#search-status').textContent = filtered.length === all.length
      ? `Showing all ${all.length} skills.`
      : `${filtered.length} of ${all.length} skills match.`;

    $('#catalog-note').textContent = cfg.mode === 'rec'
      ? 'The reviewed Rec Floor allowlist. No levels, no target, and no reuse of Competitive sets.'
      : cfg.event === 'vt'
        ? 'Simplified fixture groups. Prescribed vaults use level-scoped assessments; chart vaults use one shared status.'
        : 'Grouped by catalog category, not by constellation. One skill can appear in several sets; progress is not duplicated.';
    $('#catalog-title').textContent = cfg.event === 'vt' ? 'Vault catalog' : cfg.mode === 'rec' ? 'Rec catalog' : 'Floor catalog';
    $('#search-hint').textContent = cfg.mode === 'rec'
      ? 'Name or category. Rec has no level roles.'
      : cfg.event === 'vt'
        ? 'Name, vault number or role. The list is a complete alternative to a spatial view.'
        : 'Name, category or where it counts. The list is a complete, non-spatial alternative to the sky.';
    $('#skill-search').placeholder = cfg.mode === 'rec' ? 'Search Rec skills' : cfg.event === 'vt' ? 'Search Vault skills' : 'Search Floor skills';
  }

  /* ---------- detail ---------- */

  function detailMeta(skill, cfg) {
    if (cfg.mode === 'rec') return `Rec card · ${skill.category} · no levels`;
    if (cfg.event === 'vt') return `${skill.chart ? 'Chart vault' : `Skill ${skill.number}`} · ${skill.category} · ${skill.counts}`;
    return `Skill ${skill.number} · ${skill.category} · ${skill.counts}`;
  }

  function statusCopy(skill, cfg) {
    const stage = cfg.mode === 'rec' ? recStage(skill.id) : effectiveStage(skill.id);
    const assessment = cfg.mode === 'rec' ? D.recAssessments[skill.id] : assessmentFor(skill.id);
    const title = stage === 'comp'
      ? cfg.mode === 'rec' ? 'Star Skill · adult approved' : 'Competing · signed off'
      : stageLabel(stage, cfg.mode);
    let detail;
    if (stage === 'comp') {
      detail = `Signed ${formatDate(assessment?.date)} · by an authorized adult (synthetic).`;
      if (cfg.mode === 'competitive') detail += ' This is a stage, not current competition eligibility.';
    } else if (stage === 'none') {
      detail = state.withdrawn && skill.id === D.withdrawnSkillId
        ? 'Withdrawn in this demo. A real withdrawal needs an adult PIN and records a progress event.'
        : 'No current assessment for this card.';
    } else {
      detail = `Since ${formatDate(assessment?.date)}. Unsigned stage; not an adult sign-off.`;
    }
    return { stage, title, detail };
  }

  function partOfHtml(skill, cfg) {
    if (cfg.event === 'vt') return '<p class="muted">Vault set membership is outside this study’s Sky scope.</p>';
    if (cfg.mode === 'rec') return '<p class="muted">Rec sets are not reviewed. The draft sets are Competitive-only and cannot be filtered for Rec.</p>';
    const sets = membershipsOf(skill.id);
    if (!sets.length) return '<p class="muted">No reviewed set.</p>';
    return `<ul class="link-list">${sets.map(set => {
      const e = evaluateSet(set);
      return `<li><button class="link-button" type="button" data-open-set="${set.id}">${esc(set.name)} <span class="muted">· ${esc(setCountText(e))}</span></button></li>`;
    }).join('')}</ul>${sets.length > 1 ? `<p class="fine">One card, one assessment. This skill appears in ${sets.length} sets; progress is not duplicated.</p>` : ''}`;
  }

  function linksHtml(skill, cfg) {
    if (cfg.mode === 'rec') return '<p class="muted">No Rec-reviewed links. Competitive examples are not reused.</p>';
    const links = D.links[skill.id];
    if (!links) return '<p class="muted">No example links for this card.</p>';
    const row = (label, ids) => ids?.length
      ? `<p><span class="link-label">${label}</span> ${ids.map(id => `<button class="link-button" type="button" data-open-skill="${id}">${esc(floorById.get(id).name)}</button>`).join(', ')}</p>`
      : '';
    return `${row('Incoming', links.in)}${row('Outgoing', links.out)}<p class="fine">Unverified example. Not shown in Sky; no prerequisite, order, unlock or permission.</p>`;
  }

  function vaultLevelsHtml(skill) {
    if (skill.chart) {
      const assessment = vaultAssessment(skill, 0);
      const stage = assessment?.stage ?? 'none';
      return `<h3 id="levels-title">Level assessments</h3>
        <ul class="level-list" aria-labelledby="levels-title">
          <li class="level-row" id="level-shared" tabindex="-1">
            <span class="level-name">Shared</span><span class="level-role">Chart</span>
            ${glyph(stage)}<span class="level-stage">${stageLabel(stage)}</span>
            <span class="level-date">${assessment ? `Signed ${formatDate(assessment.date)}` : 'No assessment'}</span>
          </li>
        </ul>
        <p class="fine">Chart vaults use one shared status across 7N–10N. The chart row is not four separate assessments.</p>`;
    }
    const levels = Object.keys(skill.roles).map(Number).sort((a, b) => a - b);
    const rows = levels.map(level => {
      const assessment = vaultAssessment(skill, level);
      const stage = assessment?.stage ?? 'none';
      const target = state.detail?.focusLevel === level;
      const dateText = !assessment ? 'No assessment' : stage === 'comp' ? `Signed ${formatDate(assessment.date)}` : `Since ${formatDate(assessment.date)}`;
      return `<li class="level-row${target ? ' is-target' : ''}" id="level-${level}" tabindex="-1">
        <span class="level-name">${level}N</span><span class="level-role">${esc(skill.roles[level])}</span>
        ${glyph(stage)}<span class="level-stage">${stageLabel(stage)}</span><span class="level-date">${dateText}</span>
        ${target ? '<span class="sr-only">Opened from the 4N link.</span>' : ''}
      </li>`;
    }).join('');
    return `<h3 id="levels-title">Level assessments</h3>
      ${state.detail?.focusLevel ? `<p class="focus-note">You opened the ${state.detail.focusLevel}N assessment. ${state.detail.focusLevel}N and the other levels are separate records.</p>` : ''}
      <ul class="level-list" aria-labelledby="levels-title">${rows}</ul>
      <p class="fine">One card, level-scoped keys. A 3N sign-off does not satisfy 4N. 5N–6N are Choice roles, not the required Vault slot.</p>`;
  }

  function detailHtml(skill, cfg) {
    const { stage, title, detail } = statusCopy(skill, cfg);
    const isVault = cfg.event === 'vt';
    const supervision = D.supervision[skill.id];
    const focus = D.coachFocus[skill.id];

    return `<div class="detail-head">
      <div>
        <p class="kicker">Skill record · ${isVault ? 'Vault' : cfg.mode === 'rec' ? 'Rec' : 'Floor'}</p>
        <h2 id="detail-title" tabindex="-1">${esc(skill.name)}</h2>
        <p class="detail-meta">${esc(detailMeta(skill, cfg))}</p>
        ${skill.note ? `<p class="detail-note">${esc(skill.note)}</p>` : ''}
      </div>
      <button class="text-button close-detail" type="button" data-action="close-detail" aria-label="Close skill details">Close</button>
    </div>
    <div class="detail-grid">
      <div class="detail-main">
        ${isVault ? vaultLevelsHtml(skill) : `<div class="status-block">
          ${glyph(stage, { supervision: Boolean(supervision) })}
          <div><p class="status-label">${esc(title)}</p><p class="status-detail">${esc(detail)}</p></div>
        </div>`}
        <section class="detail-section" aria-labelledby="part-of-title">
          <h3 id="part-of-title">Part of</h3>
          ${partOfHtml(skill, cfg)}
        </section>
        <section class="detail-section" aria-labelledby="links-title">
          <h3 id="links-title">Developmental links</h3>
          ${linksHtml(skill, cfg)}
        </section>
      </div>
      <aside class="detail-side" aria-label="Evidence notes">
        <section class="detail-section" aria-labelledby="focus-title">
          <h3 id="focus-title">Coach focus</h3>
          ${focus ? `<p class="callout"><strong>Focus</strong> ${esc(focus)}</p>` : '<p class="muted">No active coach focus in this fixture.</p>'}
        </section>
        <section class="detail-section" aria-labelledby="supervision-title">
          <h3 id="supervision-title">Supervision</h3>
          ${supervision ? `<p class="callout callout--dash"><strong>With coach</strong> ${esc(supervision)}</p>` : '<p class="muted">No supervision label in this fixture.</p>'}
          <p class="fine">Independent of stage. An absent label is not clearance.</p>
        </section>
        <p class="fine">Synthetic record. Stage, date, signer, rule and award are examples. No production data or authorization.</p>
      </aside>
    </div>
    <div class="detail-actions">
      <button class="button secondary" type="button" data-action="close-detail">${isVault ? 'Back to Vault' : 'Close'}</button>
      ${isVault ? '' : '<button class="button primary" type="button" data-action="open-list">Open in List</button>'}
    </div>`;
  }

  function renderDetail({ focus = true } = {}) {
    const panel = $('#detail');
    if (!state.detail) {
      panel.hidden = true;
      panel.innerHTML = '';
      return;
    }
    if (state.event !== 'fx' && state.event !== 'vt') {
      state.detail = null;
      panel.hidden = true;
      panel.innerHTML = '';
      return;
    }
    const cfg = scenarios[state.scenario];
    const skill = cfg.event === 'vt' ? vaultById.get(state.detail.id) : floorById.get(state.detail.id);
    if (!skill) {
      state.detail = null;
      panel.hidden = true;
      panel.innerHTML = '';
      return;
    }
    panel.hidden = false;
    panel.innerHTML = detailHtml(skill, cfg);
    if (!focus) return;
    if (state.detail.focusLevel) {
      document.getElementById(`level-${state.detail.focusLevel}`)?.focus();
    } else {
      document.getElementById('detail-title')?.focus();
    }
  }

  function openSkill(id, options = {}) {
    state.detail = { id, focusLevel: options.focusLevel ?? null, originEl: options.originEl ?? null };
    renderDetail();
  }

  function closeDetail() {
    const origin = state.detail?.originEl;
    state.detail = null;
    renderDetail();
    const visible = element => element?.isConnected && element.getClientRects().length;
    const fallback = [state.view === 'catalog' ? $('#catalog-title') : $('#family-title'), $('#catalog-title'), $('#sky-unavailable-title')]
      .find(visible);
    // The status simulator can re-render stars while detail is open. Resolve
    // the same placement again when the selected family is still visible.
    const { starSkill, starSet } = origin?.dataset ?? {};
    const replacement = starSkill && starSet === state.selectedSet &&
      $$('[data-star-skill]', $('#family-stars')).find(button => button.dataset.starSkill === starSkill && visible(button));
    const destination = visible(origin) ? origin : replacement || fallback;
    destination?.focus();
  }

  function openSet(setId) {
    const set = setsById.get(setId);
    if (!set) return;
    state.view = 'sky';
    state.selectedSet = setId;
    state.detail = null;
    renderTabs();
    renderVisibility();
    updateMap();
    renderFamily();
    renderDetail();
    $('#family-title')?.focus();
  }

  function openInList(id) {
    state.view = 'catalog';
    state.detail = null;
    state.search = '';
    state.filter = 'all';
    $('#skill-search').value = '';
    renderTabs();
    renderVisibility();
    updateFilters();
    renderCatalog();
    renderDetail();
    requestAnimationFrame(() => {
      const row = document.querySelector(`[data-row-skill="${id}"]`);
      if (row) { row.focus(); row.scrollIntoView({ block: 'center' }); }
      else $('#catalog-title')?.focus();
    });
    announce('Opened the skill in the list.');
  }

  /* ---------- awards ---------- */

  function awardCard(setId) {
    const set = setsById.get(setId);
    const e = evaluateSet(set);
    const award = D.awards[set.id];
    const complete = !e.unverified && e.complete;
    let stateText;
    if (e.unverified) stateText = 'Count not verified';
    else stateText = complete ? `Current: ${e.filled} of ${e.total} required · completed` : `Current: ${e.filled} of ${e.total} required · in progress`;
    const awardText = award
      ? `${complete ? 'Earned' : 'Previously earned'} ${formatDate(award.earned)} (example)`
      : complete ? 'Not yet awarded (demo)' : 'Not earned';
    const note = e.unverified
      ? 'No approved rule; no count or outline is inferred.'
      : award && !complete
        ? 'Award retained. Current completion recalculated.'
        : award && complete
          ? 'Current completion and the historical award are separate.'
          : '';
    const badge = award ? atlasStars.award() : glyph(complete ? 'comp' : 'none');
    return `<article class="award${award ? ' is-earned' : ''}${award && !complete ? ' is-previous' : ''}">
      <div class="award-head">${badge}<h3>${esc(set.name)}</h3></div>
      <p class="award-state">${esc(stateText)}</p>
      <p class="award-earned">${esc(awardText)}</p>
      ${note ? `<p class="fine">${esc(note)}</p>` : ''}
    </article>`;
  }

  function renderAwards() {
    if (state.event !== 'fx' || state.scenario === 'rec') {
      $('#awards').innerHTML = '';
      return;
    }
    const note = state.withdrawn
      ? 'Simulated withdrawal: current completion fell to 3 of 4. The 20 Nov example award is retained.'
      : state.resigned
        ? 'Simulated re-sign: current completion is 4 of 4 again. The award date is unchanged; no duplicate award or celebration.'
        : 'Withdrawal simulation changes only this page. A real withdrawal needs an adult PIN and records a progress event.';
    $('#awards').innerHTML = `<div class="award-grid">${['fx-roundoff-arc', 'fx-jump-stars', 'fx-handstand-tower', 'fx-front-springs'].map(awardCard).join('')}</div>
      <div class="demo-actions">
        ${state.withdrawn
          ? '<button class="button primary" id="resign" type="button">Simulate re-sign</button>'
          : '<button class="button secondary" id="withdraw" type="button">Simulate withdrawal of the back-handspring sign-off</button>'}
        <button class="text-button" id="reset-demo" type="button">Reset demo</button>
      </div>
      <p class="fine">${esc(note)}</p>`;
  }

  /* ---------- view and scenario ---------- */

  function renderTabs() {
    const universe = !state.event;
    const floor = state.event === 'fx';
    const navUniverse = $('#nav-universe');
    if (universe) navUniverse.setAttribute('aria-current', 'page');
    else navUniverse.removeAttribute('aria-current');
    $('#view-switch').hidden = !floor;
    $('#scenario-wrap').hidden = !floor;
    if (floor) {
      const sky = $('#view-sky');
      sky.disabled = false;
      sky.title = '';
      sky.setAttribute('aria-pressed', String(state.view === 'sky'));
      $('#view-catalog').setAttribute('aria-pressed', String(state.view === 'catalog'));
    }
  }

  function renderVisibility() {
    const event = state.event;
    const universe = !event;
    const floor = event === 'fx';
    const vault = event === 'vt';
    const previewEvent = Boolean(event && !floor && !vault);
    $('#universe-view').hidden = !universe;
    $('#event-page').hidden = universe;
    $('#preview-view').hidden = !(vault || previewEvent);
    $('#sky-view').hidden = !(floor && state.view === 'sky');
    $('#catalog-view').hidden = !((floor && state.view === 'catalog') || vault);
    $('#awards-section').hidden = !(floor && state.scenario !== 'rec');
    const rec = floor && scenarios[state.scenario].mode === 'rec';
    $('#sky-layout').hidden = rec;
    $('#sky-unavailable').hidden = !rec;
  }

  function renderAll() {
    renderUniverse();
    renderTabs();
    renderVisibility();
    if (state.event === 'fx') {
      renderHeader();
      updateMap();
      renderFamily();
      updateFilters();
      renderCatalog();
    } else if (state.event === 'vt') {
      renderHeader();
      renderPreview();
      updateFilters();
      renderCatalog();
    } else if (state.event) {
      renderPreviewHeader();
      renderPreview();
    }
    renderDetail({ focus: false });
    renderAwards();
  }

  function setScenario(key) {
    const cfg = scenarios[key];
    if (!cfg || key === 'vault') return;
    state.event = 'fx';
    state.scenario = key;
    state.view = cfg.view;
    state.detail = null;
    state.withdrawn = false;
    state.resigned = false;
    state.search = '';
    state.filter = 'all';
    state.selectedSet = 'fx-roundoff-arc';
    $('#scenario').value = key;
    $('#skill-search').value = '';
    buildMap();
    renderAll();
    announce(`Scenario: ${cfg.label}. ${cfg.gate}`);
  }

  function setView(view) {
    if (state.event !== 'fx') return;
    state.view = view;
    renderTabs();
    renderVisibility();
    announce(view === 'sky' ? 'Sky view.' : 'List view.');
  }

  function setWithdrawn(withdrawn) {
    state.withdrawn = withdrawn;
    state.resigned = !withdrawn;
    renderHeader();
    updateMap();
    renderFamily();
    renderCatalog();
    renderDetail({ focus: false });
    renderAwards();
    document.getElementById(withdrawn ? 'resign' : 'withdraw')?.focus();
    announce(withdrawn
      ? 'Sign-off withdrawn in this demo. Current completion recalculated. The 20 Nov example award is retained.'
      : 'Sign-off restored. Current completion is complete again. The award date is unchanged; no duplicate celebration.');
  }

  function resetDemo() {
    state.event = null;
    state.scenario = 'floor';
    state.view = 'sky';
    state.withdrawn = false;
    state.resigned = false;
    state.detail = null;
    state.search = '';
    state.filter = 'all';
    state.selectedSet = 'fx-roundoff-arc';
    $('#scenario').value = 'floor';
    $('#skill-search').value = '';
    buildMap();
    renderAll();
    $('#universe-title')?.focus();
    announce('Demo reset. Universe.');
  }

  function clearFilters() {
    state.search = '';
    state.filter = 'all';
    $('#skill-search').value = '';
    updateFilters();
    renderCatalog();
    $('#skill-search').focus();
  }

  /* ---------- live region ---------- */

  let liveTimer;
  function announce(text) {
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      const live = $('#live');
      live.textContent = '';
      requestAnimationFrame(() => { live.textContent = text; });
    }, 60);
  }

  /* ---------- events ---------- */

  function wire() {
    $('#nav-universe').addEventListener('click', goUniverse);

    $('#universe-view').addEventListener('click', event => {
      const planet = event.target.closest('[data-planet]');
      if (planet) openEvent(planet.dataset.planet);
    });

    $('#preview-view').addEventListener('click', event => {
      if (event.target.closest('[data-action="go-universe"]')) { goUniverse(); return; }
      const vault = event.target.closest('[data-action="open-vault-4n"]');
      if (vault) openVault4n(vault);
    });

    $('#sky-map').addEventListener('click', event => {
      const button = event.target.closest('[data-set]');
      if (!button) return;
      const set = setsById.get(button.dataset.set);
      state.selectedSet = set.id;
      updateMap();
      renderFamily();
      $('#family-title')?.focus();
    });

    $('#family-panel').addEventListener('click', event => {
      if (event.target.closest('[data-action="back-to-map"]')) {
        const button = document.querySelector(`#sky-map [data-set="${state.selectedSet}"]`);
        if (button) { button.focus(); button.scrollIntoView({ block: 'center' }); }
        return;
      }
      const skillButton = event.target.closest('[data-star-skill], [data-member-skill]');
      if (skillButton) openSkill(skillButton.dataset.starSkill ?? skillButton.dataset.memberSkill, { originEl: skillButton });
    });

    $('#catalog-groups').addEventListener('click', event => {
      const levelButton = event.target.closest('[data-open-level]');
      if (levelButton) {
        openSkill(levelButton.dataset.skill, { focusLevel: Number(levelButton.dataset.openLevel), originEl: levelButton });
        return;
      }
      const rowButton = event.target.closest('[data-row-skill]');
      if (rowButton) openSkill(rowButton.dataset.rowSkill, { originEl: rowButton });
    });

    $('#detail').addEventListener('click', event => {
      if (event.target.closest('[data-action="close-detail"]')) { closeDetail(); return; }
      if (event.target.closest('[data-action="open-list"]')) { openInList(state.detail.id); return; }
      const setButton = event.target.closest('[data-open-set]');
      if (setButton) { openSet(setButton.dataset.openSet); return; }
      const skillButton = event.target.closest('[data-open-skill]');
      if (skillButton) { openSkill(skillButton.dataset.openSkill, { originEl: skillButton }); }
    });

    $('#awards').addEventListener('click', event => {
      if (event.target.closest('#withdraw')) { setWithdrawn(true); return; }
      if (event.target.closest('#resign')) { setWithdrawn(false); return; }
      if (event.target.closest('#reset-demo')) { resetDemo(); }
    });

    $('#filters').addEventListener('click', event => {
      const button = event.target.closest('[data-filter]');
      if (!button || button.disabled) return;
      state.filter = button.dataset.filter;
      updateFilters();
      renderCatalog();
      announce(`${button.textContent.trim()} filter applied. ${$('#search-status').textContent}`);
    });

    $('#skill-search').addEventListener('input', event => {
      state.search = event.target.value;
      renderCatalog();
    });

    $('#view-sky').addEventListener('click', () => setView('sky'));
    $('#view-catalog').addEventListener('click', () => setView('catalog'));

    $('#scenario').addEventListener('change', event => setScenario(event.target.value));
    $('#reset').addEventListener('click', resetDemo);

    $('#catalog-empty').addEventListener('click', event => {
      if (event.target.closest('[data-action="clear"]')) clearFilters();
    });

    $('#sky-unavailable').addEventListener('click', event => {
      if (event.target.closest('[data-action="go-list"]')) setView('catalog');
    });
  }

  function init() {
    const sample = launch.get('sample');
    // Keep old comparison bookmarks landing on the final Roundoff Arc.
    if (['roundoff', 'compare', 'twister', 'incomplete', 'catalog', 'rec'].includes(sample)) {
      state.event = 'fx';
      if (sample === 'twister') state.selectedSet = 'fx-twister';
      if (sample === 'incomplete') state.selectedSet = 'fx-handstand-tower';
      if (sample === 'rec') state.scenario = 'rec';
      if (sample === 'rec' || sample === 'catalog') state.view = 'catalog';
    }
    $('#scenario').value = state.scenario;
    buildMap();
    renderAll();
    wire();
  }

  init();
})();
