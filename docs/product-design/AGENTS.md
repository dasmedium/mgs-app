# Product design workspace instructions

Start with [README.md](README.md), the [brief](briefs/gymnastics-product-design-prompt.md), the repository's [existing product behavior](../../PRODUCT.md) and [interface conventions](../../DESIGN.md). Link to the source of truth rather than updating it here. The root app, production routes, API, schemas, tooling, dependencies, release, and remote Git state are out of scope.

- Keep filenames lowercase and hyphenated; date decisions and review records `YYYY-MM-DD`. Group related specs rather than creating empty directories. Update the README before ending each session.
- Use **Draft**, **Proposed**, **Approved**, **Superseded**, or **Prototype**. Record approver, date, precise approved scope, canonical specification, evidence and any superseded decision only after explicit approval. A working demo is not permission to build.
- Distinguish **rendered observation**, **source-verified app behavior**, **externally verified curriculum**, and **assumption/proposal**. Record route, viewport, input/test mode and reproduction limits. Don't convert actor flows or hypotheses into research findings.
- Capture only synthetic or explicitly authorized material; omit minors' identities, private notes, contact details, invitation tokens, credentials and live account data. Use isolated static demos under `prototypes/`, no production imports, writes, or deployment. Prefer local assets and no outbound requests.
- Keep taxonomy, relationship proposals, proficiency and supervision separate. A coach/curriculum specialist validates domain semantics before release; stakeholder approves scope; Architect and Plan follow before Build. Review checks fidelity, regressions and accessibility with dedicated fixtures.
