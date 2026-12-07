# Gymnastics product design workspace

**Status · 6 Dec 2026:** Orbit Atlas is the sole visual concept for the isolated Gymnastics Universe prototype (Study 02). Concept V1, Daylight and the visual comparison controls have been retired. The larger, minimalist stars and short-label Skill buttons are the default. No production implementation is authorized or changed. The draft membership was checked against the executable catalog at `a6e8a0e` and 56 selected baseline regression tests previously passed; the consolidated prototype still needs browser, device and accessibility review.

## Authority

- [Approved initiative brief](briefs/gymnastics-product-design-prompt.md): experience direction and scope for discovery, design, and isolated prototypes; not approval of the concepts below.
- [Existing product behavior](../../PRODUCT.md), [existing interface conventions](../../DESIGN.md), and [application README](../../README.md): production baseline. When prose and code differ, record the discrepancy rather than silently revising policy.
- [Unified Architect brief](briefs/architect-brief/unified-gymnastics-architect-prompt.md): corrected assessment assignment and proposals, not approval; the [older prompt](briefs/architect-brief/ARCHITECT-PROMPT.md) is context only.
- [Workspace instructions](AGENTS.md): artifact handling and handoff.
- [Approved Orbit Atlas direction](concepts/visual-directions.md) and [star specification](concepts/orbit-atlas/refinements/star-and-constellation-styling.md#approved-visual-direction): stakeholder locked this concept for the prototype. D17 supersedes the D02 two-direction comparison; it does not approve a production theme, interaction release, or curriculum scope.

## Working artifacts — not approvals

| Artifact | Status | Purpose |
|---|---|---|
| [UX audit and role journeys](ux-audit.md) | Draft | Evidence, capability inventory, friction and success measures |
| [Experience specifications](experiences/experience-specifications.md) | Proposed | Universe, Constellations, Skills, and parent/coach flows |
| [Curriculum, validation, and data gaps](curriculum-and-evidence.md) | Draft / Proposed | Code-backed facts, source requests, coach review and publication gates |
| [Functionality traceability](functionality-traceability.md) | Draft | Preservation matrix and approval boundaries |
| [Initial design system](design-system.md) | Proposed | Portable tokens, semantics, responsive and accessibility criteria |
| [Atlas skill-star interaction](concepts/orbit-atlas/refinements/star-and-constellation-styling.md#skill-star-interaction--prototype) · [Floor sample](prototypes/floor-sky-v2/index.html?sample=roundoff) · [review](reviews/2026-12-06-orbit-atlas-stars-prototype.md) | Prototype / Draft QA | Abbreviated labels and direct Skill opening with shared synthetic assessment state. Completion connections deferred (D16). |
| [Initial QA record](reviews/2026-12-05-initial-review.md) | Historical evidence | Observations from the retired prototype and the initial anonymous baseline; not current QA |
| [Gymnastics Universe · Study 02](prototypes/floor-sky-v2/index.html), [notes](prototypes/floor-sky-v2/README.md) and [evidence record](reviews/2026-12-06-floor-sky-v2-prototype.md) | Prototype / Draft QA | Universe orbit chart, responsive Floor family constellations and Catalog comparison, Vault preview/level fixture, draft event previews and fallbacks; capture pending |
| [Constellation and catalog assessment](architecture/2026-12-06-constellation-catalog-assessment.md) | Draft | Verified baseline and membership, architecture options, ring/achievement boundaries, validation and Designer handoff |
| [Decision register](decisions/2026-12-05-initial-register.md) and [roadmap](implementation-roadmap.md) | Draft | Open choices, deferred ideas, cross-platform and agent handoffs |

## View the prototype

### Gymnastics Universe · Study 02 (Floor pilot)

Open [index.html](prototypes/floor-sky-v2/index.html) directly in a browser, or serve only its directory:

```sh
python3 -m http.server 8092 --bind 127.0.0.1 --directory docs/product-design/prototypes/floor-sky-v2
```

Go to `http://127.0.0.1:8092/`. Start at the Universe landing, then open Floor, Vault or a draft event preview. The [prototype notes](prototypes/floor-sky-v2/README.md#try-these-routes) list the routes, including exact 4N return, the withdrawal/re-sign simulation and the Rec/no-target fallbacks. No external network requests, persistence or real gymnast data. Render and accessibility evidence is pending in the [record](reviews/2026-12-06-floor-sky-v2-prototype.md).

The consolidated design is on by default. Open [The Roundoff Arc](prototypes/floor-sky-v2/index.html?sample=roundoff) or [The Twister](prototypes/floor-sky-v2/index.html?sample=twister) directly to review the Floor Sky. Legacy comparison bookmarks land on the same Roundoff Arc without the comparison panel.

## Outstanding decisions and next assignment

- **Orbit Atlas follow-up:** The [uploaded SVG](briefs/architect-brief/Style.svg) is the source for the approved treatment. Use the [review matrix](reviews/2026-12-06-orbit-atlas-stars-prototype.md) to check the short labels, star-to-detail and focus return, shared stage changes, and touch/keyboard use in dense Sky. Architect and qualified coach/curriculum specialist review completion connections separately if reopened (D16).
- **Stakeholder / qualified coach / curriculum specialist:** Resolve the proposed Sky-line interpretation, sign-off language and ring target or fallback. Independently review proposed membership, completion and safety metadata. Obtain the exact Aug 2026 handbook/errata and verify the 6N+ element-group discrepancy. See [D03–D13](decisions/2026-12-05-initial-register.md).
- **Review:** Capture Study 02 at 320/390/768/1440 across Universe, Floor, Vault preview/level fixture and the draft event previews. On Floor, prioritize Roundoff Arc and Twister at phone widths: confirm all stars and short labels are visible and the full-name list remains usable. Run keyboard, screen reader, reduced motion, forced colors, 200%/400% zoom and the low-power screen. Use the [evidence record](reviews/2026-12-06-floor-sky-v2-prototype.md); do not infer conformance from screenshots. Complete the signed-in baseline in a dedicated synthetic environment, not the running app's existing database.

**Recommended next assignment: Review + stakeholder and qualified-coach walkthrough, then Plan.** Record Sky-first vs. Catalog-first preference, planet evidence parity, preview/level-fixture split, failures, and exact approved content or copy. The visual direction is settled; completion connections, durable achievements, cross-event collections, and additional curricula are not pilot dependencies. There is no Build assignment.
