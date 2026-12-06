# Curriculum, review and data gaps

**Draft facts / Proposed review process · 5 Dec 2026.** “Verified” here means verified in repository code unless explicitly marked externally verified. No primary handbook is available in the accessible repository and no coaching references were supplied; no rule or relationship was verified externally.

## Source register

| Source | Version/status | What it establishes |
|---|---|---|
| NGA Men's Technical Handbook | **Aug 2026** attribution in [app README](../../README.md); primary document not inspected | Request the official edition/PDF or publisher link, revision date, errata and applicable WG Junior Code of Points references from the product owner/curriculum specialist. |
| [Catalog and flags](../../packages/gymnastics/src/data.ts), [vault chart](../../packages/gymnastics/src/vault-chart.ts), [policy](../../packages/gymnastics/src/policy.ts), [tests](../../packages/gymnastics/test/data.test.ts) | Published app keys `competitive-boys-nga-2026.08` / `rec-boys-nga-2026.08` | Competitive 1N–10N, 229 skill cards by event: Floor Exercise 43, Mushroom / Pommel Horse 37, Still Rings 31, Vault 43, Parallel Bars 40, High Bar 35 (Horizontal bar in prototype); 71 chart rows in the reference are not interchangeable with 43 vault cards. Rec is a level-free allowlist of 43 skills (11 / 4 / 7 / 3 / 9 / 9). Girls and all-gender listings are unavailable, not empty versions of Boys. |
| [Checklist algorithm](../../packages/gymnastics/src/progress.ts), `progressForMode` / `EventView` in [App.tsx](../../src/App.tsx) | Existing calculation, not certification | Shows readiness as **signed checklist slots**; an unsigned stage can affect Practicing level but not sign-off coverage. Event focus need not equal the next competition-eligible level. Rec counts Star Skills against its own catalog, not NGA advancement. Dashboard contract has no authoritative all-around field. The local Competing level picker is a focus fallback, not a certified value. |

Existing checklist details to preserve, not promote as freshly verified curriculum: prescribed pommel items at 1N–3N; otherwise lower-level required slots (including write-ins/substitutions and some alternative dismounts) plus extras where applicable. Vault requires two distinct entries at 4N–6N and one otherwise; chart `a`/`b` variants dedupe and prescribed Competitive vault progress keys include `@level`. High-level logic selects up to six eligible stage-ranked skills with a Super Skill cap; its label says “4 element groups + 2–4 more,” but the solver does not explicitly enforce four distinct groups. App distinguishes highest full practicing checklist, highest full signed checklist, and the age-capped competing level (first meet date or today, no birthday means no age check). See catalog flags for conflicting 4N Floor Super Skill caps, 10N Floor difficulty, and Pommel stick bonus. Request page-by-page verification; do not fix rules in a design pass.

### Ring gate

Offer “4 of 6 signed for [explicit target]” only when an approved denominator and assessment source exist; keep age eligibility and actual program rules separate. Otherwise use “View requirements” or “No verified target” with an unfilled outline that is not 0%. Rec uses “Star Skills: N of M” only, optionally without rings. Show “All-around level not verified” when no accepted source is available. Never average events or use charts, overall selection, adjacency, or indicator brightness to grant advancement.

## Conceptual relationship and safety review

These are separate: **classification** (catalog roles keyed by version/difficulty/level), **relationships** (coach-validated links), **proficiency** (one athlete + progress key + source), **safety** (versioned supervision guidance). Neither a group nor a family moves the athlete's program.

| Candidate (prototype) | Current evidence | Review status |
|---|---|---|
| Cartwheel → Roundoff | Brief's illustration; “Cartwheel” is ambiguous against several catalog IDs | Draft; reject publication until exact variant and qualified coaching rationale exist |
| Roundoff → Roundoff rebound | Illustration from brief; catalog classifications differ, not proof of a progression | Draft; record version, rationale, direct source and reviewer |
| Roundoff → Roundoff connection; Forward roll → Handstand forward roll | Synthetic exploration examples | Draft; no known source supporting these as product links |
| Rolls completion; dashboard supervision badges | Fictional criterion and safety examples; prototype uses fixed snapshots | Draft only; no rule or supervision review |

`leads_to`: directional suggestion of a developmental relationship, many-to-many, no training permission, no unlock. **Not planned initially:** `prerequisite_for` requires formally established applicability, `supports` aids without implying sequence, `related_to` is associative, and `alternative_to` means interchangeable only in a specific verified context (not general curriculum equivalence). Only expose a relationship type once its reading and policy are validated. A plain relational model may suffice; this document does not select storage or schema.

1. Designer/coaching contributor drafts family membership and placements separately from edges. For each edge capture stable from/to skill IDs, curriculum key/version, relation type, jurisdiction/context, source (edition/page or documented coaching rationale), attribution, limitations and status. Record overlap without duplicating a skill's assessment.
2. Qualified coach reviews exact skills/variants, terminology, direction, suitability, and misconception risk. Curriculum specialist separately checks any official claims or formal requirements against a primary source. A coaching progression must never be labeled a curriculum rule. Hold disputed or unsourced items out of the athlete graph; use the list fallback.
3. Have a qualified coach approve safety independently: capture skill/variant, supervision scope, applicable context, provenance, reviewer/date/version, recheck date and what to show when unknown. An absent label is not clearance. “With coach” + dashed ring and text can coexist with any stage. Don't infer safety from level, sign-off or difficulty.
4. Stakeholder signs off the exact content and UI scope. Record approved source and effective version; preserve the original version for historic views. Changes to curriculum, applicability, or positions trigger impact review and regression. Withdraw an invalid edge/marker without changing athlete assessment records.
5. For completion, agree on a rule ID/version, required and alternative slots, which verified assessment statuses count, optional nodes, evidence date, reversal/legacy treatment, and refresh/migration behavior. Prototype Rolls uses two required fictional sign-offs and one optional node; not “all stars are gold.”

## Data decisions before Architecture

| Gap | Existing signal | Safe behavior until resolved |
|---|---|---|
| All-around / next applicable event target | App checklists, separate age/meet context, no certified all-around field in current child contract | Omit numeric center or use text fallback; require a defined authoritative source with a clearly labeled target/denominator. |
| Athlete history | Current entries include stage, signer/time, provenance and version. `progress_events` has dated from/to/method data; `/activity` is 30-day activity, not a complete history interface. Legacy imports and curriculum changes may prevent reconstructing full snapshots. | Show known dated facts only; validate completeness, user-visible actor masking, delete/revoke, legacy lineage, time boundaries and stable versions before comparison. Unknown is not Not started. |
| Reward rules | [Milestones v1](../../apps/api/src/milestones.ts) evaluates First Star Skill and First Competitive Sign-off; not an event/family/level reward ledger. | Keep current celebrations; no new durable rewards, first-per-event triggers or advancement confetti until explicitly approved. |
| Media / context | Code-generated SVG drawings/thumbnails, descriptors and notes; no reviewed clips found | Label illustration; no how-to playback until relevance, rights, accessibility and coach safety review are documented. |
| Longer-term practice | Append-only dated history separate from assessments; UTC validation, date and recording timestamp are separate | Optional participation summary only after policy: date boundaries, late logs, actor scope and non-punitive wording. No new scoring, attendance or correction rules. |
