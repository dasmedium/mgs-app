# Roadmap and handoff

**Draft · 5 Dec 2026.** This is sequencing, not an implementation plan. No framework, migration, data contract change, or release is authorized.

| Phase / owner | Deliverable and exit gate |
|---|---|
| 1. Product Design discovery | Draft [audit](ux-audit.md), [matrix](functionality-traceability.md) and [curriculum gaps](curriculum-and-evidence.md). Complete synthetic signed-in baseline and primary-source review before claiming discovery is closed. |
| 2–3. Product Design | Proposed [experiences](experiences/experience-specifications.md), [tokens and accessibility](design-system.md), [two concepts](concepts/visual-directions.md) and [prototype](prototypes/orbit-atlas/index.html). Prototype render evidence recorded; Review follows with interaction/accessibility. |
| 4. Consult + stakeholder + coaches / curriculum specialist | Run a bounded Floor walkthrough and compare directions. Approve explicit copy/state mappings, all-around and ring source or fallback, reviewed family members/edges, safety classification and completion decision. Record exact scope/approver, no implied approval for other events or roles. |
| 5. Architect | Validate which parts use existing state/contracts and what would require new backend capability. Review realistic graph density, performance, stable IDs, content versioning, privacy/access, capability fallback, native parity, and independent storage/retention for historical views. No dependency/database choice by Design. |
| 6. Plan | Write a sequenced parity-first plan with fixtures, route compatibility, measurable success criteria, a release boundary, rollback, and separate approvals for any N/A rows. |
| 7–9. Build / Review / stakeholder | If approved, pilot existing data/controls as a list-first athlete surface with optional, coach-approved Floor map and fallback text. Test Rec, account Competitive, guest, parent and staff regression; then consider approved event expansion and mobile adaptation. Do not couple release to proposed history/awards. |

## Cross-platform boundary

| Portable intent | Web PWA now | Future native considerations (not decisions) |
|---|---|---|
| Tokens, naming, role-state language, fixtures, vector art and source semantics | CSS custom properties, semantic React/HTML and existing local design assets; test dark and warm concepts separately | Map tokens to native typography, contrast, appearance and spacing. SVG geometry may be portable; DOM/CSS and HTML ARIA aren't native UI contracts. |
| Route meaning: athlete scoped, stable canonical skill and exact optional note/variant | Keep child hash entries and current web invitation links, app Back and refresh behavior; retain focus under sticky chrome | Use platform navigation and native back/edge gestures; evaluate verified deep links and auth gating with Architect. Don't transfer private query/cache state. |
| Charts and cards with shared text/list alternatives | Consider HTML + bounded SVG with same list, keyboard/full-width fallback before any heavier renderer. No required pinch or pan. Profile on a lower-power mobile device. | Native scroll/gesture policies, target minima (44 pt iOS, 48 dp Android), Dynamic Type or scalable text, VoiceOver/TalkBack, safe areas. Navigation chrome, modal behavior and back are platform-specific. |
| Trust, settings and failure states | Network-only authenticated data; standalone browser shell and offline guest persist separately | Adhere to approved OS session storage and biometric/device semantics only after Architecture and security review. No native offline signing/queue path assumed. |

## Inputs for the next assignment

- **Goal:** help athletes find coach focus and explore independently without misreading indicators as readiness. Parent should understand progress; coach should preserve existing assessment speed.
- **Read:** [brief](briefs/gymnastics-product-design-prompt.md), [decision register D02–D06](decisions/2026-12-05-initial-register.md), [traceability](functionality-traceability.md), and [QA tasks](reviews/2026-12-05-initial-review.md).
- **In:** authorized synthetic participant walkthrough, one bounded Floor graph and a daylight/list alternative, copy/domain review, requested source edition, and recorded evidence. **Out:** coding into routes, modifying roles/signing criteria, exposing or migrating histories, publishing training content.
- **Exit criteria:** preserve all behavior invariants in the matrix; participants can distinguish practice, sign-off, targets, supervision and exploration; both visual and list paths reachable with no need for a gesture or color discrimination. Bring unresolved items to decisions rather than scheduling them as Build work.
