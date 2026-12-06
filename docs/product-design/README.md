# Gymnastics product design workspace

**Status · 5 Dec 2026:** Discovery, experience specifications, and visual exploration are available for review (phases 1–3). The app audit is partial: anonymous guest screens were rendered; signed-in journeys were inspected from source and existing test scenarios, not run. The synthetic prototype rendered at phone, tablet, and desktop widths; interaction and accessibility checks are still open. No production implementation is authorized or changed.

## Authority

- [Approved initiative brief](briefs/gymnastics-product-design-prompt.md): experience direction and scope for discovery, design, and isolated prototypes; not approval of the concepts below.
- [Existing product behavior](../../PRODUCT.md), [existing interface conventions](../../DESIGN.md), and [application README](../../README.md): production baseline. When prose and code differ, record the discrepancy rather than silently revising policy.
- [Workspace instructions](AGENTS.md): artifact handling and handoff.

## Completed this session — working artifacts, not approvals

| Artifact | Status | Purpose |
|---|---|---|
| [UX audit and role journeys](ux-audit.md) | Draft | Evidence, capability inventory, friction and success measures |
| [Experience specifications](experiences/experience-specifications.md) | Proposed | Universe, Constellations, Skills, and parent/coach flows |
| [Curriculum, validation, and data gaps](curriculum-and-evidence.md) | Draft / Proposed | Code-backed facts, source requests, coach review and publication gates |
| [Functionality traceability](functionality-traceability.md) | Draft | Preservation matrix and approval boundaries |
| [Initial design system](design-system.md) | Proposed | Portable tokens, semantics, responsive and accessibility criteria |
| [Visual concepts](concepts/visual-directions.md) | Proposed | Orbit Atlas vs. Daylight Observatory |
| [Orbit Atlas prototype](prototypes/orbit-atlas/index.html) and [QA record](reviews/2026-12-05-initial-review.md) | Prototype / Draft QA | Synthetic, static sandbox and rendered evidence |
| [Decision register](decisions/2026-12-05-initial-register.md) and [roadmap](implementation-roadmap.md) | Draft | Open choices, deferred ideas, cross-platform and agent handoffs |

## View the prototype

Open [index.html](prototypes/orbit-atlas/index.html) directly in a browser, or serve only its directory from the repository root:

```sh
python3 -m http.server 8091 --bind 127.0.0.1 --directory docs/product-design/prototypes/orbit-atlas
```

Go to `http://127.0.0.1:8091/`. Try **Floor → Roundoff → Roundoff rebound**, then return to **Roundoff arc**, switch **Sky/List** and **18 Sep 2026/Now**, and replay the sample completion in **Rolls**. Switch to **Parent** and **Coach** via the demo header. No authentication, persisted edits, or real gymnast data.

## Outstanding decisions and next assignment

- **Stakeholder / qualified coach / curriculum specialist:** Choose a direction for further testing, supply the exact Aug 2026 men's handbook edition and cited corrections, and settle the meaning and source of all-around and event target values. Decide how to show skill sign-off without mistaking it for training clearance or implying a change to guardian signing powers.
- **Qualified coaches:** Review a bounded Floor family, proposed links, supervision wording and metadata, and completion criteria independently. Until approval, use no unverified links, safety labels, or completion criteria in a live athlete UI.
- **Review:** Validate pointer/keyboard interaction, list parity, reduced motion, text scaling, screen reader behavior and responsive layouts. Complete the signed-in baseline in a dedicated synthetic environment, not the running app's existing database.

**Recommended next assignment: Consult + Product Design, with qualified coaches and the curriculum specialist.** Run a focused walkthrough of both concepts on the same Floor tasks and return a recorded visual direction, approved copy or fallback for progress numbers, and annotated first-family evidence. Review can run the synthetic walkthrough in parallel. Architect handoff follows those decisions; there is no Build assignment yet.
