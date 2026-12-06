# Initial decision register · 5 Dec 2026

**Draft.** No design decisions were approved in this session. “Brief constraint” quotes the existing approved conceptual scope in the [brief](../briefs/gymnastics-product-design-prompt.md); it does not extend production authorization.

| ID | Status | Scope/decision needed | Owner / evidence |
|---|---|---|---|
| D01 | Brief constraint | Keep the three-layer hierarchy and independent, coach-guided, personal identity. Navigation is not a curriculum sequence. | [Brief §§2–4](../briefs/gymnastics-product-design-prompt.md#2-product-vision-and-independent-identity). |
| D02 | Proposed | Compare Orbit Atlas with Daylight Observatory. No official name chosen. | Stakeholder / Product Design: [concepts](../concepts/visual-directions.md). |
| D03 | Open | Determine authoritative all-around source and valid target/denominator by event and mode; confirm any external rule conflicts. If not available, use “All-around level not verified” and “View requirements.” | Curriculum specialist / stakeholder: [evidence and gates](../curriculum-and-evidence.md). |
| D04 | Open | Gold label “Competing” vs “Competition-ready”. Brief calls gold coach-only; production permits guardian and linked coach PIN approval. Proposed resolution: show verified authorized-adult sign-off (coach-issued example only); never change current policy by design. A coach-exclusive change needs separate approval. | Stakeholder / qualified coach: [assessment mapping](../experiences/experience-specifications.md#assessment-and-encouragement), [progress route](../../../apps/api/src/routes/progress.ts). |
| D05 | Open | Stage-independent supervision label and unknown-state wording; validate family membership, directed links and variations. Unvalidated annotations must not reach live UI. | Qualified coaches + curriculum specialist: [review workflow](../curriculum-and-evidence.md#conceptual-relationship-and-safety-review). |
| D06 | Open | Validate event/family/advancement rewards, completion with optional/alternative slots and after revocation, and reliable dated comparisons. | Stakeholder + coach + Architect after domain review: [data decisions](../curriculum-and-evidence.md#data-decisions-before-architecture). |
| D07 | Deferred | Advanced graph engine, native stack selection, detailed historical read model, new media and practice summaries need separate approval. | Architect after phase 4, then stakeholder / Plan. |
| D08 | Ruled out by brief or production constraints | Averaging levels, inferring permission/readiness, linear locks/`unlocks`, public comparisons, daily streaks/loss, club affiliation and unapproved production changes. | Keep as design guardrails. |

For a later approval, append approver, date, exact material approved and exceptions, then link the canonical artifact from the workspace README. No superseded decisions in this register.
