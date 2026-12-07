/* Floor Sky · Study 02 — static, self-contained fixtures.
 *
 * Provenance (authoring time, commit a6e8a0e):
 * - catalog names, numbers, categories and role ranges: packages/gymnastics/src/data.ts
 * - draft set membership: docs/product-design/briefs/architect-brief/draft-constellations.json
 * - Rec allowlist: packages/gymnastics/src/rec.ts
 *
 * The athlete, assessments, dates, completion rules, awards, coach notes and
 * supervision markers are synthetic. Set membership is the unreviewed draft.
 * No production imports, network calls or persistence.
 */
window.STUDY_DATA = (() => {
  'use strict';

  const FLOOR_CATEGORIES = [
    'Balances, holds & jumps',
    'Rolls',
    'Handstands, cartwheels & walkovers',
    'Roundoffs & handsprings',
    'Saltos & rebound turns',
  ];

  /** Read every "3N", "4N–9N" range in a catalog role string. */
  function parseLevels(counts) {
    const levels = new Set();
    for (const match of counts.matchAll(/(\d+)N(?:\s*[–-]\s*(\d+)N)?/g)) {
      const first = Number(match[1]);
      const last = match[2] ? Number(match[2]) : first;
      for (let level = first; level <= last; level++) levels.add(level);
    }
    return [...levels].sort((a, b) => a - b);
  }

  const skill = (id, number, category, name, counts, extra = {}) => ({
    id, number, category, name, counts, levels: parseLevels(counts), ...extra,
  });

  const floorSkills = [
    skill('fx-arabesque-hold', 1, FLOOR_CATEGORIES[0], 'Arabesque hold', '1N SR · 4N–9N Super Skill'),
    skill('fx-headstand-hold', 2, FLOOR_CATEGORIES[0], 'Headstand hold', '2N SR'),
    skill('fx-candlestick', 3, FLOOR_CATEGORIES[0], 'Candlestick', '4N–9N Super Skill'),
    skill('fx-l-hold-straddle-or-pike', 4, FLOOR_CATEGORIES[0], 'L-hold, straddle or pike', '4N–9N Super Skill'),
    skill('fx-straddle-pancake', 5, FLOOR_CATEGORIES[0], 'Straddle pancake', '4N–9N Super Skill'),
    skill('fx-swedish-fall', 6, FLOOR_CATEGORIES[0], 'Swedish fall', '4N–9N Super Skill'),
    skill('fx-straight-jump-1-2-or-1-1-turn', 7, FLOOR_CATEGORIES[0], 'Straight jump ½ or 1/1 turn', '4N–9N Super Skill'),
    skill('fx-tuck-jump', 8, FLOOR_CATEGORIES[0], 'Tuck jump', '4N–9N Super Skill'),
    skill('fx-straddle-jump', 9, FLOOR_CATEGORIES[0], 'Straddle jump', '4N–9N Super Skill'),
    skill('fx-pike-jump', 10, FLOOR_CATEGORIES[0], 'Pike jump', '4N–9N Super Skill'),
    skill('fx-sissone', 11, FLOOR_CATEGORIES[0], 'Sissone', '4N–9N Super Skill'),
    skill('fx-press-headstand', 12, FLOOR_CATEGORIES[0], 'Press headstand', '4N–9N Super Skill'),
    skill('fx-bridge-2-seconds', 13, FLOOR_CATEGORIES[0], 'Bridge, 2 seconds', '4N–9N Super Skill'),
    skill('fx-handstand-no-hold', 14, FLOOR_CATEGORIES[0], 'Handstand, no hold', '4N–9N Super Skill'),
    skill('fx-blank-1', 15, FLOOR_CATEGORIES[0], 'Another non-acrobatic element', '4N–5N SR · 6N–10N EG I', {
      writeIn: true,
      note: 'Write-in: another non-acrobatic element (Element Group I) from the WG Jr. Code of Points.',
    }),
    skill('fx-blank-2', 16, FLOOR_CATEGORIES[0], 'Another non-acrobatic element', '4N–5N SR · 6N–10N EG I', {
      writeIn: true,
      note: 'Second write-in card. Write-ins stay outside constellation sets.',
    }),

    skill('fx-forward-roll', 17, FLOOR_CATEGORIES[1], 'Forward roll', '1N SR · 6N–9N Super Skill'),
    skill('fx-backward-roll', 18, FLOOR_CATEGORIES[1], 'Backward roll', '1N SR · 6N–9N Super Skill'),
    skill('fx-handstand-forward-roll', 19, FLOOR_CATEGORIES[1], 'Handstand forward roll', '2N SR'),
    skill('fx-back-extension-roll-to-prone', 20, FLOOR_CATEGORIES[1], 'Back extension roll to prone', '3N SR'),
    skill('fx-pike-forward-roll', 21, FLOOR_CATEGORIES[1], 'Pike forward roll', '6N–9N Super Skill'),
    skill('fx-straddle-forward-roll', 22, FLOOR_CATEGORIES[1], 'Straddle forward roll', '6N–9N Super Skill'),

    skill('fx-cartwheel-step-in-backward', 23, FLOOR_CATEGORIES[2], 'Cartwheel step-in backward', '2N SR · 6N–9N Super Skill'),
    skill('fx-kick-handstand-1-2-turn', 24, FLOOR_CATEGORIES[2], 'Kick handstand ½ turn', '3N SR'),
    skill('fx-cartwheel-step-out-forward', 25, FLOOR_CATEGORIES[2], 'Cartwheel step-out forward', '3N SR · 6N–9N Super Skill'),
    skill('fx-cartwheel-sideways', 26, FLOOR_CATEGORIES[2], 'Cartwheel sideways', '6N–9N Super Skill'),
    skill('fx-backward-walkover', 27, FLOOR_CATEGORIES[2], 'Backward walkover', '6N–9N Super Skill'),

    skill('fx-roundoff-rebound', 28, FLOOR_CATEGORIES[3], 'Roundoff rebound', '1N–2N SR'),
    skill('fx-roundoff-back-handspring-rebound', 29, FLOOR_CATEGORIES[3], 'Roundoff – back handspring rebound', '3N SR'),
    skill('fx-front-handspring', 30, FLOOR_CATEGORIES[3], 'Front handspring', '4N SR'),
    skill('fx-roundoff-two-back-handsprings', 31, FLOOR_CATEGORIES[3], 'Roundoff – two back handsprings', '4N SR'),
    skill('fx-front-handspring-step-out-front-handspring', 32, FLOOR_CATEGORIES[3], 'Front handspring step-out – front handspring', '5N SR'),
    skill('fx-roundoff', 33, FLOOR_CATEGORIES[3], 'Roundoff', '6N–9N Super Skill'),
    skill('fx-headspring', 34, FLOOR_CATEGORIES[3], 'Headspring', '6N–9N Super Skill'),

    skill('fx-salto-tuck-pike-or-straight', 35, FLOOR_CATEGORIES[4], 'Salto: tuck, pike or straight', '4N SR'),
    skill('fx-roundoff-back-handspring-back-salto-t-p-s', 36, FLOOR_CATEGORIES[4], 'Roundoff – back handspring – back salto (T/P/S)', '5N SR'),
    skill('fx-salto-with-1-2-twist-t-p-s', 37, FLOOR_CATEGORIES[4], 'Salto with ½ twist (T/P/S)', '5N SR'),
    skill('fx-single-salto-with-full-twist-or-more', 38, FLOOR_CATEGORIES[4], 'Single salto with full twist (or more)', '6N–10N EG IV'),
    skill('fx-roundoff-rebound-1-1-turn', 39, FLOOR_CATEGORIES[4], 'Roundoff, rebound 1/1 turn', '6N–9N Super Skill'),
    skill('fx-back-handspring-rebound-1-1-turn', 40, FLOOR_CATEGORIES[4], 'Back handspring, rebound 1/1 turn', '6N–9N Super Skill'),
    skill('fx-front-handspring-or-headspring-rebound-1-1-turn', 41, FLOOR_CATEGORIES[4], 'Front handspring or headspring, rebound 1/1 turn', '6N–9N Super Skill'),
    skill('fx-front-salto-t-p-s-rebound-1-1-turn', 42, FLOOR_CATEGORIES[4], 'Front salto (T/P/S), rebound 1/1 turn', '6N–9N Super Skill'),
    skill('fx-back-salto-t-p-s-rebound-1-1-turn', 43, FLOOR_CATEGORIES[4], 'Back salto (T/P/S), rebound 1/1 turn', '6N–9N Super Skill'),
  ];

  const floorSets = [
    {
      id: 'fx-roundoff-arc', name: 'The Roundoff Arc', plainName: 'Backward tumbling',
      theme: 'From cartwheel to roundoff to back handsprings and a back salto.',
      members: ['fx-cartwheel-step-out-forward', 'fx-roundoff', 'fx-roundoff-rebound', 'fx-roundoff-rebound-1-1-turn', 'fx-roundoff-back-handspring-rebound', 'fx-back-handspring-rebound-1-1-turn', 'fx-roundoff-two-back-handsprings', 'fx-roundoff-back-handspring-back-salto-t-p-s'],
    },
    {
      id: 'fx-front-springs', name: 'Front Springs', plainName: 'Forward tumbling',
      theme: 'Forward roll to headspring to front handsprings and a front salto.',
      members: ['fx-forward-roll', 'fx-headspring', 'fx-front-handspring', 'fx-front-handspring-or-headspring-rebound-1-1-turn', 'fx-front-handspring-step-out-front-handspring', 'fx-front-salto-t-p-s-rebound-1-1-turn'],
    },
    {
      id: 'fx-rolling-stones', name: 'Rolling Stones', plainName: 'Rolls',
      theme: 'Every way to roll: forward, backward, piked, straddled, from handstand.',
      members: ['fx-forward-roll', 'fx-backward-roll', 'fx-pike-forward-roll', 'fx-straddle-forward-roll', 'fx-back-extension-roll-to-prone', 'fx-handstand-forward-roll'],
    },
    {
      id: 'fx-handstand-tower', name: 'Handstand Tower', plainName: 'Handstands',
      theme: 'Headstand up to a held handstand, then turning and rolling out of it.',
      members: ['fx-headstand-hold', 'fx-press-headstand', 'fx-handstand-no-hold', 'fx-kick-handstand-1-2-turn', 'fx-handstand-forward-roll'],
    },
    {
      id: 'fx-cartwheel-wheel', name: 'Cartwheel Wheel', plainName: 'Cartwheels',
      theme: 'All the cartwheel finishes, ending in the roundoff.',
      members: ['fx-cartwheel-step-out-forward', 'fx-cartwheel-step-in-backward', 'fx-cartwheel-sideways', 'fx-roundoff'],
    },
    {
      id: 'fx-the-bridge', name: 'The Bridge', plainName: 'Back flexibility',
      theme: 'Back roll and bridge to walkover and back extension roll.',
      members: ['fx-backward-roll', 'fx-bridge-2-seconds', 'fx-backward-walkover', 'fx-back-extension-roll-to-prone'],
    },
    {
      id: 'fx-jump-stars', name: 'Jump Stars', plainName: 'Jumps',
      theme: 'Straight, tuck, pike, straddle and split jumps.',
      members: ['fx-straight-jump-1-2-or-1-1-turn', 'fx-tuck-jump', 'fx-pike-jump', 'fx-straddle-jump', 'fx-sissone'],
    },
    {
      id: 'fx-statue-garden', name: 'Statue Garden', plainName: 'Balances and holds',
      theme: 'Hold-it-still positions: scale, headstand, candlestick, L, Swedish fall, bridge.',
      members: ['fx-arabesque-hold', 'fx-headstand-hold', 'fx-bridge-2-seconds', 'fx-candlestick', 'fx-l-hold-straddle-or-pike', 'fx-swedish-fall'],
    },
    {
      id: 'fx-stretch-nebula', name: 'Stretch Nebula', plainName: 'Flexibility',
      theme: 'Skills that need open hips and hamstrings.',
      members: ['fx-straddle-pancake', 'fx-l-hold-straddle-or-pike', 'fx-straddle-forward-roll', 'fx-straddle-jump', 'fx-sissone'],
    },
    {
      id: 'fx-flip-flight', name: 'Flip Flight', plainName: 'Saltos',
      theme: 'Front and back saltos, then adding twists.',
      members: ['fx-salto-tuck-pike-or-straight', 'fx-front-salto-t-p-s-rebound-1-1-turn', 'fx-back-salto-t-p-s-rebound-1-1-turn', 'fx-roundoff-back-handspring-back-salto-t-p-s', 'fx-salto-with-1-2-twist-t-p-s', 'fx-single-salto-with-full-twist-or-more'],
    },
    {
      id: 'fx-twister', name: 'The Twister', plainName: 'Turns and twists',
      theme: 'Turning jumps and rebound turns building to twisting saltos.',
      members: ['fx-straight-jump-1-2-or-1-1-turn', 'fx-kick-handstand-1-2-turn', 'fx-roundoff-rebound-1-1-turn', 'fx-back-handspring-rebound-1-1-turn', 'fx-front-handspring-or-headspring-rebound-1-1-turn', 'fx-front-salto-t-p-s-rebound-1-1-turn', 'fx-back-salto-t-p-s-rebound-1-1-turn', 'fx-salto-with-1-2-twist-t-p-s', 'fx-single-salto-with-full-twist-or-more'],
    },
  ];

  /* Example rules only. They are deliberately not presented as coaching or curriculum guidance. */
  const rules = {
    'fx-roundoff-arc': {
      id: 'fx-ra-example',
      version: 'example-1',
      required: [
        { id: 'entry', label: 'Entry', anyOf: ['fx-cartwheel-step-out-forward', 'fx-roundoff'] },
        { id: 'rebound', label: 'Rebound', anyOf: ['fx-roundoff-rebound'] },
        { id: 'back-handspring', label: 'Back handspring', anyOf: ['fx-roundoff-back-handspring-rebound'] },
        { id: 'salto', label: 'Salto', anyOf: ['fx-roundoff-back-handspring-back-salto-t-p-s'] },
      ],
      optional: ['fx-roundoff-rebound-1-1-turn', 'fx-back-handspring-rebound-1-1-turn', 'fx-roundoff-two-back-handsprings'],
    },
    'fx-jump-stars': {
      id: 'fx-js-example',
      version: 'example-1',
      required: [
        { id: 'straight', label: 'Straight jump', anyOf: ['fx-straight-jump-1-2-or-1-1-turn'] },
        { id: 'tuck', label: 'Tuck jump', anyOf: ['fx-tuck-jump'] },
        { id: 'pike', label: 'Pike jump', anyOf: ['fx-pike-jump'] },
      ],
      optional: ['fx-straddle-jump', 'fx-sissone'],
    },
    'fx-handstand-tower': {
      id: 'fx-ht-example',
      version: 'example-1',
      required: [
        { id: 'headstand', label: 'Headstand', anyOf: ['fx-headstand-hold'] },
        { id: 'turn', label: 'Turning handstand', anyOf: ['fx-kick-handstand-1-2-turn'] },
      ],
      optional: ['fx-press-headstand', 'fx-handstand-no-hold', 'fx-handstand-forward-roll'],
    },
  };

  const floorAssessments = {
    'fx-arabesque-hold': { stage: 'comp', date: '2026-10-02' },
    'fx-headstand-hold': { stage: 'comp', date: '2026-11-02' },
    'fx-candlestick': { stage: 'learn', date: '2026-11-20' },
    'fx-l-hold-straddle-or-pike': { stage: 'learn', date: '2026-11-20' },
    'fx-straight-jump-1-2-or-1-1-turn': { stage: 'comp', date: '2026-11-14' },
    'fx-tuck-jump': { stage: 'comp', date: '2026-11-14' },
    'fx-straddle-jump': { stage: 'prac', date: '2026-11-21' },
    'fx-pike-jump': { stage: 'comp', date: '2026-11-14' },
    'fx-sissone': { stage: 'learn', date: '2026-11-21' },
    'fx-press-headstand': { stage: 'learn', date: '2026-11-22' },
    'fx-forward-roll': { stage: 'comp', date: '2026-10-05' },
    'fx-backward-roll': { stage: 'comp', date: '2026-10-19' },
    'fx-handstand-forward-roll': { stage: 'comp', date: '2026-11-02' },
    'fx-back-extension-roll-to-prone': { stage: 'learn', date: '2026-11-25' },
    'fx-cartwheel-step-in-backward': { stage: 'learn', date: '2026-11-23' },
    'fx-kick-handstand-1-2-turn': { stage: 'prac', date: '2026-11-25' },
    'fx-cartwheel-step-out-forward': { stage: 'comp', date: '2026-10-12' },
    'fx-roundoff-rebound': { stage: 'comp', date: '2026-11-05' },
    'fx-roundoff-back-handspring-rebound': { stage: 'comp', date: '2026-11-20' },
    'fx-front-handspring': { stage: 'comp', date: '2026-11-08' },
    'fx-roundoff-two-back-handsprings': { stage: 'comp', date: '2026-11-28' },
    'fx-roundoff': { stage: 'prac', date: '2026-11-12' },
    'fx-salto-tuck-pike-or-straight': { stage: 'learn', date: '2026-11-27' },
    'fx-roundoff-back-handspring-back-salto-t-p-s': { stage: 'comp', date: '2026-11-20' },
    'fx-roundoff-rebound-1-1-turn': { stage: 'learn', date: '2026-11-26' },
    'fx-back-handspring-rebound-1-1-turn': { stage: 'prac', date: '2026-11-26' },
  };

  const coachFocus = {
    'fx-roundoff-rebound': 'Focus this week: rebound before the back handspring. (Synthetic coach note.)',
    'fx-back-extension-roll-to-prone': 'Focus this week: finish tight in the push-up position. (Synthetic coach note.)',
  };

  const supervision = {
    'fx-roundoff-back-handspring-back-salto-t-p-s': 'Sample only — not validated safety guidance.',
    'fx-salto-tuck-pike-or-straight': 'Sample only — not validated safety guidance.',
  };

  const links = {
    'fx-cartwheel-step-out-forward': { out: ['fx-roundoff'] },
    'fx-roundoff': { in: ['fx-cartwheel-step-out-forward'], out: ['fx-roundoff-rebound'] },
    'fx-roundoff-rebound': { in: ['fx-roundoff'] },
  };

  const awards = {
    'fx-roundoff-arc': { earned: '2026-11-20' },
    'fx-jump-stars': { earned: '2026-11-14' },
  };

  /* Synthetic six-slot event checklist: four required-shaped slots plus two extras. */
  const eventChecklist = {
    target: '3N',
    note: 'Synthetic six-slot fixture shaped like four required skills plus two extras. Not the curriculum solver.',
    slots: [
      'fx-cartwheel-step-out-forward',
      'fx-roundoff-back-handspring-rebound',
      'fx-back-extension-roll-to-prone',
      'fx-kick-handstand-1-2-turn',
      'fx-arabesque-hold',
      'fx-forward-roll',
    ],
  };

  const vaultSkills = [
    skill('vt-stretch-jump-underarm-reach-kick-handstand-flat-back-to-resi', 1, 'Prescribed vaults (1N–6N)', 'Stretch jump – underarm reach – kick handstand – flat back to resi', '1N Vault', { roles: { 1: 'Vault' } }),
    skill('vt-handspring-flat-back-to-resi', 2, 'Prescribed vaults (1N–6N)', 'Handspring flat back to resi', '2N Vault', { roles: { 2: 'Vault' } }),
    skill('vt-front-handspring-vault', 3, 'Prescribed vaults (1N–6N)', 'Front handspring vault', '3N–4N Vault · 5N–6N Choice', { roles: { 3: 'Vault', 4: 'Vault', 5: 'Choice', 6: 'Choice' } }),
    skill('vt-handspring-sideways-1-4-turn', 4, 'Prescribed vaults (1N–6N)', 'Handspring sideways ¼ turn', '4N Vault · 5N–6N Choice', { roles: { 4: 'Vault', 5: 'Choice', 6: 'Choice' } }),
    skill('vt-roundoff-back-handspring-vault', 5, 'Prescribed vaults (1N–6N)', 'Roundoff – back handspring vault', '5N–6N Choice', { roles: { 5: 'Choice', 6: 'Choice' } }),
    skill('vt-207-handspring-front-tuck', 0, 'Chart vaults (7N–10N)', '207 · Handspring front tuck', '7N–10N Chart', { chart: true, roles: { 7: 'Chart', 8: 'Chart', 9: 'Chart', 10: 'Chart' } }),
  ];

  /* Prescribed vaults use level keys. Chart cards use one shared key (0). */
  const vaultAssessments = {
    'vt-stretch-jump-underarm-reach-kick-handstand-flat-back-to-resi': { 1: { stage: 'comp', date: '2026-09-14' } },
    'vt-handspring-flat-back-to-resi': { 2: { stage: 'comp', date: '2026-09-28' } },
    'vt-front-handspring-vault': {
      3: { stage: 'comp', date: '2026-10-18' },
      4: { stage: 'comp', date: '2026-11-02' },
      5: { stage: 'prac', date: '2026-11-09' },
    },
    'vt-handspring-sideways-1-4-turn': {
      4: { stage: 'prac', date: '2026-11-16' },
      5: { stage: 'learn', date: '2026-11-16' },
    },
    'vt-roundoff-back-handspring-vault': { 5: { stage: 'learn', date: '2026-11-23' } },
    'vt-207-handspring-front-tuck': { 0: { stage: 'comp', date: '2026-10-12' } },
  };

  /* Draft set summaries for the Universe previews. No member rows or athlete evidence. */
  const previewEvents = {
    ph: {
      cards: 33,
      sets: [
        { id: 'ph-circle-orbit', name: 'Circle Orbit', plainName: 'Circles', members: 6 },
        { id: 'ph-scissor-swing', name: 'Scissor Swing', plainName: 'Leg swings and scissors', members: 8 },
        { id: 'ph-flair-comet', name: 'Flair Comet', plainName: 'Flairs', members: 4 },
        { id: 'ph-spindle-spin', name: 'Spindle Spin', plainName: 'Spindles and Kehrs', members: 6 },
        { id: 'ph-travelers', name: 'Travelers', plainName: 'Travels', members: 9 },
        { id: 'ph-russian-whirl', name: 'Russian Whirl', plainName: 'Russians', members: 3 },
        { id: 'ph-dismount-gate', name: 'Dismount Gate', plainName: 'Dismounts', members: 6 },
      ],
    },
    sr: {
      cards: 31,
      sets: [
        { id: 'sr-pendulum', name: 'The Pendulum', plainName: 'Swings', members: 7 },
        { id: 'sr-hang-tight', name: 'Hang Tight', plainName: 'Hangs', members: 7 },
        { id: 'sr-rising', name: 'Rising Up', plainName: 'Kips and uprises', members: 7 },
        { id: 'sr-upside-down', name: 'Upside Down', plainName: 'Inversions', members: 8 },
        { id: 'sr-iron-support', name: 'Iron Support', plainName: 'Support strength', members: 7 },
        { id: 'sr-dismounts', name: 'Ring Exits', plainName: 'Dismounts', members: 3 },
      ],
    },
    vt: {
      cards: 41,
      sets: [
        { id: 'vt-handspring-runway', name: 'Handspring Runway', plainName: 'Front handspring vaults', members: 9 },
        { id: 'vt-sideways', name: 'Sideways Rocket', plainName: 'Tsukahara and sideways vaults', members: 10 },
        { id: 'vt-yurchenko', name: 'Yurchenko Launch', plainName: 'Roundoff entry vaults', members: 10 },
        { id: 'vt-half-on', name: 'Half-On', plainName: 'Roundoff ½ on vaults', members: 7 },
        { id: 'vt-front-flips', name: 'Front Flip Vaults', plainName: 'Handspring salto vaults', members: 6 },
        { id: 'vt-twist', name: 'Vault Twister', plainName: 'Twisting vaults', members: 22 },
      ],
    },
    pb: {
      cards: 40,
      sets: [
        { id: 'pb-upper-arm', name: 'Upper-Arm Base', plainName: 'Upper-arm skills', members: 8 },
        { id: 'pb-support-swing', name: 'Support Swing', plainName: 'Support and swings', members: 7 },
        { id: 'pb-long-hang', name: 'Long-Hang Kips', plainName: 'Kips', members: 8 },
        { id: 'pb-uprises', name: 'Uprise Ladder', plainName: 'Uprises', members: 7 },
        { id: 'pb-rolls', name: 'Bar Rolls', plainName: 'Rolls on bars', members: 5 },
        { id: 'pb-exits', name: 'Bar Exits', plainName: 'Dismounts', members: 10 },
      ],
    },
    hb: {
      cards: 35,
      sets: [
        { id: 'hb-swing-turn', name: 'Swing and Turn', plainName: 'Hangs, swings and turns', members: 7 },
        { id: 'hb-circle-up', name: 'Circle Up', plainName: 'Mounts, casts and circles', members: 9 },
        { id: 'hb-hop-flight', name: 'Hop and Flight', plainName: 'Hops and releases', members: 5 },
        { id: 'hb-giants', name: 'Giant Galaxy', plainName: 'Giants, Stalders and Endos', members: 8 },
        { id: 'hb-exits', name: 'High Bar Exits', plainName: 'Dismounts', members: 6 },
      ],
    },
  };

  const recIds = [
    'fx-arabesque-hold', 'fx-headstand-hold', 'fx-forward-roll', 'fx-backward-roll',
    'fx-handstand-forward-roll', 'fx-back-extension-roll-to-prone', 'fx-cartwheel-step-in-backward',
    'fx-kick-handstand-1-2-turn', 'fx-cartwheel-step-out-forward', 'fx-roundoff-rebound',
    'fx-roundoff-back-handspring-rebound',
  ];
  const recSkills = recIds.map(id => floorSkills.find(s => s.id === id)).filter(Boolean);
  const recAssessments = {
    'fx-arabesque-hold': { stage: 'comp', date: '2026-09-20' },
    'fx-headstand-hold': { stage: 'comp', date: '2026-10-04' },
    'fx-forward-roll': { stage: 'comp', date: '2026-09-20' },
    'fx-backward-roll': { stage: 'comp', date: '2026-10-11' },
    'fx-handstand-forward-roll': { stage: 'prac', date: '2026-11-01' },
    'fx-back-extension-roll-to-prone': { stage: 'learn', date: '2026-11-15' },
    'fx-cartwheel-step-in-backward': { stage: 'learn', date: '2026-11-15' },
    'fx-kick-handstand-1-2-turn': { stage: 'learn', date: '2026-11-15' },
    'fx-cartwheel-step-out-forward': { stage: 'comp', date: '2026-10-25' },
  };

  return {
    floorCategories: FLOOR_CATEGORIES,
    floorSkills,
    floorSets,
    rules,
    floorAssessments,
    coachFocus,
    supervision,
    links,
    awards,
    eventChecklist,
    vaultSkills,
    vaultAssessments,
    previewEvents,
    recSkills,
    recAssessments,
    withdrawnSkillId: 'fx-roundoff-back-handspring-rebound',
  };
})();
