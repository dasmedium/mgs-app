# Roadmap and handoff

**Draft · 6 Dec 2026.** This is sequencing, not an implementation plan. No framework, migration, data contract change, or release is authorized.

| Phase / owner | Deliverable and exit gate |
|---|---|
| 1. Product Design discovery | Draft [audit](ux-audit.md), [matrix](functionality-traceability.md) and [curriculum gaps](curriculum-and-evidence.md). Complete synthetic signed-in baseline and primary-source review before claiming discovery is closed. |
| 2–3. Product Design | Proposed [experiences](experiences/experience-specifications.md), [tokens and accessibility](design-system.md), and the sole [Orbit Atlas direction](concepts/visual-directions.md) in [Study 02](prototypes/floor-sky-v2/index.html). Universe, Floor Sky/List, Vault preview + 4N level fixture, and draft event previews remain. [Render/interaction evidence](reviews/2026-12-06-floor-sky-v2-prototype.md) is pending. |
| 4. Review + stakeholder + coaches / curriculum specialist | Capture Study 02 at the target viewports; test keyboard, screen reader, reduced motion, forced colors, zoom and low power. Run a bounded Floor walkthrough; record Sky-first vs Catalog-first preference, planet evidence parity, failures, exact copy/state mappings, ring source or fallback, reviewed content, safety classifications and completion decisions. No new visual concept selection or implied approval for other events or roles. |
| 5. Architect (assessment available) | [Assessment](architecture/2026-12-06-constellation-catalog-assessment.md) separates existing contracts, new capability and deferred scope. Resolve the decision packet before Plan; no dependency/database choice by Design. |
| 6. Plan (after review and decisions) | Write a sequenced parity-first plan with fixtures, route compatibility, measurable success criteria, a release boundary, rollback, and separate approvals for any N/A rows. |
| 7–9. Build / Review / stakeholder | If approved, pilot existing data/controls as a list-first athlete surface with optional, coach-approved Floor map and fallback text. Test Rec, account Competitive, guest, parent and staff regression; then consider approved event expansion and mobile adaptation. Do not couple release to proposed history/awards. |

## Cross-platform boundary

| Portable intent | Web PWA now | Future native considerations (not decisions) |
|---|---|---|
| Tokens, naming, role-state language, fixtures, vector art and source semantics | CSS custom properties, semantic React/HTML and existing local design assets; test the approved Atlas direction | Map tokens to native typography, contrast, appearance and spacing. SVG geometry may be portable; DOM/CSS and HTML ARIA aren't native UI contracts. |
| Route meaning: athlete scoped, stable canonical skill and exact optional note/variant | Keep child hash entries and current web invitation links, app Back and refresh behavior; retain focus under sticky chrome | Use platform navigation and native back/edge gestures; evaluate verified deep links and auth gating with Architect. Don't transfer private query/cache state. |
| Charts and cards with shared text/list alternatives | Consider HTML + bounded SVG with same list, keyboard/full-width fallback before any heavier renderer. No required pinch or pan. Profile on a lower-power mobile device. | Native scroll/gesture policies, target minima (44 pt iOS, 48 dp Android), Dynamic Type or scalable text, VoiceOver/TalkBack, safe areas. Navigation chrome, modal behavior and back are platform-specific. |
| Trust, settings and failure states | Network-only authenticated data; standalone browser shell and offline guest persist separately | Adhere to approved OS session storage and biometric/device semantics only after Architecture and security review. No native offline signing/queue path assumed. |

## Inputs for the next assignment

- **Goal:** help athletes find coach focus and explore independently without misreading indicators as readiness. Parent should understand progress; coach should preserve existing assessment speed.
- **Read:** [brief](briefs/gymnastics-product-design-prompt.md), [decision register](decisions/2026-12-05-initial-register.md), [traceability](functionality-traceability.md), [assessment](architecture/2026-12-06-constellation-catalog-assessment.md), and the [Study 02 evidence record](reviews/2026-12-06-floor-sky-v2-prototype.md).
- **In:** Study 02 capture and walkthrough, one bounded Floor Sky with a Catalog alternative, copy/domain review, requested source edition, and recorded evidence. **Out:** coding into routes, modifying roles/signing criteria, exposing or migrating histories, publishing training content.
- **Exit criteria:** preserve all behavior invariants in the matrix; participants can distinguish practice, sign-off, targets, supervision and exploration; both visual and list paths reachable with no need for a gesture or color discrimination. Record a preference and failure log; bring unresolved items to decisions rather than scheduling them as Build work. No Build assignment follows until the decision packet and Plan are approved.
