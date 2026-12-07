# Unified Architect brief: gymnastics constellations and event catalog

You are acting as the **Architect** (roadmap phase 5) for the gymnastics skills tracking app. You have no prior context. This brief says what has already been designed in the repository, what a new set of product-owner proposals changes, and what you are asked to produce. Treat everything here as **Proposed**, not approved. Nothing in this brief authorizes production changes.

## 1. Where to start

- **Repository:** `github.com/dasmedium/mgs-app`, branch `feature/gymnastics-product-design`. This brief was written against commit `a6e8a0e` ("Document gymnastics product design initiative", 5 Dec 2026). Check whether the branch has moved since.
- **Read first, in this order:**
  1. `docs/product-design/AGENTS.md`: workspace rules (statuses, file naming, synthetic data only, no production imports or writes).
  2. `docs/product-design/README.md`: current phase and the next recommended assignment.
  3. `docs/product-design/briefs/gymnastics-product-design-prompt.md`: the approved initiative brief. This is the scope authority.
  4. `docs/product-design/experiences/experience-specifications.md`, `design-system.md`, `curriculum-and-evidence.md`, `decisions/2026-12-05-initial-register.md` (D01–D08), `implementation-roadmap.md`.
  5. The prototype at `docs/product-design/prototypes/orbit-atlas/`: open `index.html` directly. It makes no network calls.
  6. Production baseline: root `PRODUCT.md`, `DESIGN.md`, `README.md`, `packages/gymnastics/src/` (catalog `data.ts`, `vault-chart.ts`, `progress.ts`, `policy.ts`, `rec.ts`), `apps/api/src/milestones.ts`, `src/App.tsx`.
- **Attachments with this brief:**
  - `mockups/catalog-list-view.html` and `.png`: proposed event List view.
  - `mockups/sky-view.html` and `.png`: proposed event Sky view.
  - `draft-constellations.json`: 48 draft constellations as unordered skill sets, keyed to catalog IDs in `competitive-boys-nga-2026.08`.

  All attachments are static and use synthetic data. Every `catalogId` in the JSON resolves against `packages/gymnastics` at the commit above: 221 non-write-in cards, with vault chart cards using the `vt-<number>-<slug>` IDs from `vault-chart.ts`. Write-in cards (`<event>-blank-N`) are excluded.

## 2. What the repository already defines (baseline, abbreviated)

- **Hierarchy (brief §4, D01):** Universe → event planet/sky → named constellation (skill family) → skill star → personal progress. This is navigation, not a learning sequence.
- **Universe:** the athlete at the center, with the all-around level shown only if an authoritative source exists (otherwise "All-around level not verified"). Six event planets, each with one progress ring for "N of M signed for [target]", gated by the ring gate in `curriculum-and-evidence.md`. Coach focus and recent verified sign-off cards. A list equivalent of every map.
- **Constellations (brief §6):** named families per event sky. In the brief, **lines represent validated developmental relationships**: the `leads_to` edge, many-to-many, directional, never a prerequisite or unlock. The prototype shows one focused family at a time, with dashed (unverified) arrows, a Sky/List switch, a family chooser and event search.
- **Completion (brief §9, D06):** family completion rules must be defined with coaches, with required, optional and alternative slots. The prototype's "Rolls" completion is two required sign-offs plus one optional skill. The rule is not "every star gold". Reward rules beyond `milestones.ts` v1 (First Star Skill, First Competitive Sign-off) are unapproved.
- **Stage symbols (design-system.md):** outline (Not started), outline + sparkle (Learning), filled mint (Practicing), gold + check (Competing). Text is always shown beside the symbol. A dashed **outer** ring plus the text "With coach" marks supervision, which is independent of stage and must be coach-validated (D05). The "Competing" versus "Competition-ready" wording is open (D04). Production lets guardians and linked coaches sign with a PIN, so the UI must not claim gold is coach-only.
- **Two visual directions (D02):** A, Orbit Atlas (dark, prototyped), and B, Daylight Observatory (warm ivory field guide, concept only). Not yet selected.
- **Guardrails (D08 and the brief):** no averaging of levels, no locks or `unlocks`, no leaderboards, no daily streaks, no gym or club affiliation, synthetic data only, minors' privacy.

## 3. What the new proposals change

The product owner reviewed the prototype and proposed the changes below. Each row says how it differs from the baseline and what it would need.

| # | Proposal | Baseline it differs from | What it implies |
|---|---|---|---|
| P1 | **Constellations are unordered achievement sets.** A constellation is a named set of skills earned in any order. Unfinished constellations show **no lines at all**. When a set completes, its shape is outlined in gold with the date earned. The motivation: arrows or ordered paths read as "do these in this order". | Brief §6 says lines represent validated `leads_to` relationships, and the prototype draws dashed arrows within a family. | Needs an explicit stakeholder decision that amends or interprets brief §6. Suggested reconciliation for review: keep `leads_to` as data and show it only on the skill page ("Incoming" and "Outgoing" text links), never in the sky. The decorative completion outline is not a relationship and must not be readable as one. |
| P2 | **Full membership draft.** 48 constellations cover all 221 non-write-in cards: 41 event-scoped constellations and **7 cross-event "All-around" constellations** (Handstand Everywhere, Salto Sky, The Kip Family, L-Shape, Shoulder Stand, Back Uprise, Pull Power). Skills may belong to several constellations: 109 skills are in more than one. Each constellation has a kid-facing name and a plain name. | The baseline has illustrative families only (Roundoff arc, Rolls), all inside one event sky. It has no cross-event constellation concept, and all membership is unvalidated. | A constellation scope above the event level, and a decision on where cross-event constellations appear (Universe view? achievements screen?). A skill has one catalog identity and may have several placements; qualifying assessment keys may be level-specific (see §5.1). The whole draft needs qualified coach review before any athlete UI (D05). Write-ins stay outside constellations, or go in the baseline's "More skills" bucket. |
| P3 | **Completion criterion placeholder: "all members Competing."** The mockup copy says "Earn all eight stars, in any order". | The baseline forbids assuming every star must be gold, and requires per-family rules with optional and alternative slots. | Treat this as a default to be replaced by coach-approved, versioned completion rules (rule ID and version, required, optional and alternative slots, which verified statuses count, what happens on revocation). The copy must come from the approved rule, not be hardcoded. |
| P4 | **Whole-event sky with fixed regions.** The Sky view shows every constellation of the event as a fixed region. The selected one is outlined, its stars labeled (with "Coach focus" and "With coach" tags), and it has a summary card ("2 of 8 competing") plus constellation chips. Unselected ones are dimmed, showing only their name and count. Completed ones show the gold outline and the date earned. Header: "4 of 6 signed for 3N · 2 constellations earned". | The baseline shows one bounded family graph at a time. Event-level aggregation of constellations isn't specified. | Needs stable layout coordinates for constellation regions and member stars, per curriculum version, and never reshuffled by progress. Needs density testing: Floor has 43 cards and 11 draft constellations. New derived counts per constellation and per event must follow the ring gate: honest denominators, no implied readiness. |
| P5 | **The List view becomes a full event catalog**, grouped by the existing catalog **categories** (not constellations). It has filters ("Counts at [next target]", "All skills", "Coach focus", "Not started"), per-category counts ("1 of 3 signed for 4N"), drawing thumbnails, a "where it counts" line, signed date, and tags. | The baseline List view is a parity list of the sky or family plus event search. | "Counts at [target]" and per-category counts must come from the existing checklist logic in `progress.ts` (signed checklist slots, vault `@level` keys, Super Skill caps), not from raw level text. Define what a per-category count means when checklist slots cross categories. Thumbnails reuse the existing code-generated drawings. |
| P6 | **Catalog display codes** such as `FX-30`, for referring to skills in conversation ("work on FX-28"). | Not in the baseline. IDs are slugs, and `Skill.number` is a per-event running index. | Decide whether codes are stable across curriculum versions. An index-derived code shifts when cards are inserted, so it may need a stored, versioned code. Codes are display only and never replace IDs in routes or storage. |
| P7 | **Earned constellations are durable achievements**: dated, with a gallery or "star chart" screen. Unearned ones show as faint stars with their names visible. Constellations also appear as small badges on the skill page ("part of Handstand Everywhere"). | Rewards beyond milestones v1 are unapproved (D06). The baseline has no reward ledger. | A durable, versioned achievement record, or a computed one, with handling for revocation, curriculum changes and legacy Rec approvals. Celebrate once and never replay on page load. This is probably new backend capability: assess it. |
| P8 | **Visual direction for these screens: Orbit Atlas tokens**, as in the attachments. Stage symbols, the dashed "With coach" ring and the plain progress text all follow `design-system.md`. An earlier moon-phase status idea was dropped: **do not implement it**. | Matches the baseline. D02 (Atlas versus Daylight) is still open. | None beyond D02. The proposals are meant to be style-independent and should also work in Daylight. |

**Other product-owner ideas, lower priority.** These were raised in discussion but don't appear in the attachments. Assess them only for feasibility and record them as deferred:
- Show the number of event levels earned as rings on the planet, Saturn-style.
- Planet size grows with skills lit.
- Next-level skills orbit the planet as moons and merge into a ring when signed.
- Earned constellations appear in the Universe background sky.
- A "pro" display mode for older athletes, alongside the younger default.
- Breadth achievements, such as "a skill on every apparatus".
- Men's, women's and all-gender Rec programs. The baseline notes that Girls and all-gender catalogs don't exist yet.
- An external package of teen/young-adult-proportion skill drawings, which would replace the current figure proportions in code-generated thumbnails.

**Rejected:** any tie-in to a specific gym's branding (brief §2, independence).

## 4. Constraints you must keep

- All baseline invariants: `functionality-traceability.md`, the ring gate, D04 signing semantics, D05 safety validation, D08 guardrails, list parity and the WCAG 2.2 AA targets in `design-system.md`.
- Taxonomy, relationships, proficiency and safety stay separate dimensions. Constellation membership never changes an athlete's program, level or permissions.
- Synthetic data only. Use no real athlete names or records in any artifact, example or fixture.
- No production code, schema, dependency, route or deployment changes. Write your output as documents in the design workspace.

## 5. Repository-informed architectural requirements

Apply these requirements when assessing P1–P8. They refine the proposals, not approve them. Where a proposal conflicts with the approved initiative brief, document the required decision rather than silently changing policy.

### 5.1 Existing architecture and identity
Preserve the React/TypeScript/Vite PWA, shared `packages/gymnastics` domain, `packages/contracts`, `apps/api`, PostgreSQL persistence and design workspace. Favor incremental extensions; justify any new service, graph database, framework or visualization dependency. Verify repository evidence against the current checkout.

Review `core.ts`, `policy.ts`, `data.ts` and `vault-chart.ts` in the gymnastics package. Distinguish catalog ID, curriculum identity/version, assessment progress key, membership, qualifying completion criterion and visual placement. Competitive prescribed vaults can use level-scoped `@level` keys; Rec uses level-free keys. Do not count an arbitrary matching assessment as completion. Compare level-specific, any-applicable-level and other coach-approved qualification policies. Reuse one authoritative assessment across overlapping collections without duplication.

### 5.2 Independent progress measures
Review `progress.ts` and frontend adapters. Keep curriculum checklist advancement, catalog development, constellation completion and historical achievement distinct. Preserve alternatives, write-ins, extra slots, vault deduplication, Super Skill caps and age eligibility. Distinguish eligibility at a level from actual contribution to a calculated checklist. Verify the reported discrepancy between the 6N+ four-element-group checklist description and implementation; record a separate curriculum verification issue without changing rules. Preserve ring gate and all-around fallback. Define honest per-category counts when checklist slots cross categories; omit or label unavailable measures rather than invent denominators.

### 5.3 Curriculum-aware definitions and relationships
Compare version-controlled definitions in the shared domain package (preferred initial candidate) with database-managed definitions; explain when the latter is justified. Include stable identity, curriculum/version, event or cross-event scope, names, unordered membership, required/optional/alternative criteria, rule version, review provenance and publication status. Keep layout independent of completion semantics. Validate the supplied draft against the current catalog; do not publish unreviewed content. Do not derive Rec collections by filtering Competitive ones. Support future curricula with different apparatus and stage labels; unavailable curricula remain unavailable. Evaluate a Universe-level location for cross-event collections.

Keep directed many-to-many `leads_to` relationships independent of achievement sets, subject to coach validation. Evaluate incoming/outgoing links on skill details and removal of developmental edges from Sky. Decorative completed outlines must not imply prerequisites, order, readiness or permission. Preserve stable skill IDs; display codes are optional metadata, never mutable catalog positions used as persistent references.

### 5.4 Authorization and provenance
Review `apps/api/src/routes/progress.ts`, `signing.ts`, `authorization.ts` and authorization regression tests (verify paths). Existing guardian and linked-coach PIN signing and revocation must be preserved unless separately approved. Resolve D04 explicitly: the original coach-only wording conflicts with reported production behavior. Evaluate accurate Rec and Competitive gold-star terminology, signer identity/method/date, source mode, legacy status, assessment version and revocation. Never equate sign-off or achievements with independent-practice safety or current competition eligibility.

### 5.5 Achievement lifecycle
Review `apps/api/src/milestones.ts`, dashboard routes, milestone tests, contracts and migrations. Evaluate extension of existing milestone capabilities rather than a parallel reward system. Compare derived completion, persisted achievements and a hybrid of current derivation with durable historical events. Address first completion, concurrency, transaction boundaries, idempotency, duplicate prevention, celebration delivery/replay, withdrawal, explicit invalidation of erroneous awards, curriculum/membership/rule changes, Rec-to-Competitive transitions, legacy assessments and athletes already eligible when rules publish. Preserve legitimate historical accomplishments separately from current proficiency. Do not invent historical award dates or introduce full event sourcing without justification.

### 5.6 Historical feasibility
Review `progress_events`, `apps/api/src/skill-activity.ts`, `competitive.ts`, mode-transition snapshots and activity contracts. Determine reconstructable historical states and missing curriculum versions, provenance, imported records and rule changes. Evaluate future snapshots or additional versioned events if needed. Unknown historical state is not an unearned skill.

### 5.7 Rendering and navigation
Evaluate lightweight SVG and accessible HTML against alternatives only where density or performance justifies them. Test realistic full event inventories and overlapping memberships, especially Floor. Assess stable positions, repeated visual placements of one skill, semantic zoom/progressive disclosure, selected-region emphasis, touch targets, keyboard access, screen readers, reduced motion, low-power phones and native portability. Keep Sky and Catalog complementary views of the same authoritative inventory and assessment state. Both lead to the same skill record and authorized actions. Reuse thumbnails, search, filters, focus indicators and assessment components where feasible; preserve relevant selection/filter context across views. Provide accessible equivalents for meaningful Sky interactions without requiring spatial reproduction in Catalog.

### 5.8 Incremental pilot and validation
Separate design/prototype revision, reviewed content, read-only derivation, production navigation, persistent achievements, historical comparison, cross-event collections and additional curricula. Identify existing contract reuse versus extensions. Evaluate Floor as a candidate pilot, not an approved scope. Recommend a second isolated prototype iteration and stakeholder review before production planning. Do not make deferred features prerequisites for the pilot.

Specify automated validation for catalog/progress-key resolution, curriculum applicability, duplicate and overlapping membership, vault qualification, optional/alternative rules, legacy Rec, withdrawal, rule versions, concurrent achievement evaluation, authorization preservation, checklist regression and Sky/Catalog functional parity. Use synthetic data only. Do not implement production changes or run tests against real athlete data.

## 6. What to produce

Write `docs/product-design/architecture/2026-12-XX-constellation-catalog-assessment.md`, with status **Draft** and file naming per `AGENTS.md`, and link it from the workspace README. Cover:

1. **Fit with the existing system:** for each of P1–P8, what the current state and contracts already support, and what would need new backend capability. Name the specific modules or contracts.
2. **Data model options**, without choosing storage technology unless needed. Cover:
   - constellations: ID, curriculum key and version, scope (event or cross-event), names, member set
   - optional and alternative slots
   - completion rule reference and version
   - placement and layout coordinates
   - review provenance: reviewer, source, date, status
   - display codes (P6)
   - achievement records, durable or computed (P7)

   For each option, show how withdrawals, curriculum version changes and historical views behave.
3. **Derivations:** how per-constellation, per-category and per-event counts (P4, P5) are computed from existing checklist and assessment data, including vault level-scoped keys and Rec mode, and when the ring-gate fallback text applies.
4. **Rendering and performance:** density limits for a whole-event sky on a low-power phone, keeping layouts stable, and the list-first fallback.
5. **Decisions needed:** add or amend register entries for P1 (brief §6 lines), P2 (cross-event scope), P3/P7 (completion and rewards) and P6 (codes), with recommended options and the owner (stakeholder, qualified coach, curriculum specialist).
6. **Risks and open questions**, plus what Plan (phase 6) would need from you.

Use the attached JSON as draft input only. It was authored without coach review, and the order of skills within each set has no meaning. Update the workspace README before you finish.

For each recommendation, include repository evidence, alternatives, data/contract impact, dependencies, risks, preserved functionality, required approvals, cross-platform implications, implementation boundaries and validation requirements. Mark unresolved matters Proposed, Open or Deferred according to workspace conventions. The assessment is for stakeholder decisions and subsequent Product Design revision before Plan handoff, not production implementation.
