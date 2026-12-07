# Orbit Atlas — star and constellation styling

**Approved visual direction · Prototype interaction · 6 Dec 2026.** Based on the uploaded [Style.svg](../../../briefs/architect-brief/Style.svg). The [consolidated prototype](../../../prototypes/floor-sky-v2/index.html) uses this direction by default. This is not authorization to build or release. Browser captures and interaction evidence are pending.

## Approved visual direction

On 6 Dec 2026 the stakeholder (requester) locked the larger, minimalist Atlas treatment after reviewing the prototype. [D14 and D17](../../../decisions/2026-12-05-initial-register.md) govern this treatment and its consolidation as the sole prototype concept: four-point glyphs, solid gold sign-off without a checkmark, subtle star-only glow, non-glowing decorative contours and a spacious hierarchy that retains the existing elements. D17 supersedes the D02 comparison. It does not select a production theme, validate curriculum content, or approve the interaction for production.

## Scope

Refine proficiency symbols and decorative collection outlines inside Orbit Atlas: Event Sky, Catalog, individual Skill, and achievement examples. Use existing synthetic snapshots only where already supported. Preserve the current Universe composition, planets, planet progress and orbital elements, background starfields, surfaces, typography, navigation, layout, and responsive conventions. The study will not select a global theme, change any production files, or modify assessment, curriculum, membership, history, or award logic.

## Reference geometry and tokens

The source viewBox is `0 0 160 115`. Each star is the same path translated to a new center. The first gold star starts at `M25 13` (center `25,20`); normalize about `(0,0)` to `M0 -7 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z`. The tips extend 7 units and the four inner corners sit at `(±2, ±2)`. Keep the reference proportions and sharp joins. The signed star is the larger solid silhouette and has no checkmark; the practicing star is more compact. Stars with supervision rings and miniature region stars scale down to preserve separation. Only the learning spark remains as a proficiency overlay. The earlier checked comparison is removed.

| Component role | Ink | Provenance and use |
|---|---|---|
| `atlas-star-slate` | `#a5b2ce` | Exact outlined and mint-star stroke; also the Learning / Introduced spark and its halo ink. |
| `atlas-star-mint` | `#a5e9d7` | Exact developing fill and halo ink. Keep the slate stroke as in the reference. |
| `atlas-star-gold` | `#ffe19b` | Exact signed-star fill, stroke and halo ink. |
| `atlas-contour-gold` | `#eec978` | Exact source contour ink, distinct from star gold. The proposed treatment uses a 2-unit stroke rather than the source's 1.5 units; the small award mark uses 1.75 units. |
| `atlas-contour-tint` | `#ffe19b08` | Exact source polygon fill, limited to the small earned marker. No tint over existing Sky surfaces. |
| Neutral contour | `#a5b2ce` at reduced opacity | Experiment derived from the reference's slate stroke; decorative only. The SVG itself does not define an incomplete contour. |

### Proficiency and illumination

| Competitive | Recreational | Symbol | Glow |
|---|---|---|---|
| Not started | Not started | Slate outline | None |
| Learning | Introduced | Slate outline + spark | Barely perceptible slate |
| Practicing | Learning | Compact mint fill + slate stroke | Subtle mint |
| Competing | Star Skill | Larger solid gold silhouette; no interior mark | Slightly stronger warm gold |

Render the halo as a static circle behind the crisp path, using one shared radial gradient per ink. It fades within 11 glyph units of center. Keep the approved subtle gain, with no intensity control in the consolidated prototype. Miniature region and award marks omit halos entirely; no filter, runtime blur, twinkle or ambient motion. Keep labels, targets, list and focus behavior. Signed and Rec labels remain distinct; glow is never a sign-off action. The independent supervision ring and “With coach” copy remain unchanged.

### Constellations and evidence

The reference draws `M25 20 L60 10 L85 40 L60 65 L20 60 Z`: a closed, thin, sharp-joined polygon with gold vertices and a nearly transparent fill. The prototype reuses that path for the earned example badge. For region previews it wraps the existing star positions with a padded geometric hull, computed independently of member/rule order. The labeled family view uses a chamfered enclosing contour that keeps clear of responsive labels without moving their staggered positions. Both are neutral when the example is in progress and gold when the current example rule is met; unverified sets get no decorative state contour. The bolder variant emphasizes the gold outline while keeping the slightly stronger neutral outline subordinate to the stars. Never apply a glow to an outline, including an award outline. Keep the source SVG pristine.

**Spacious presentation.** Use a fluid 34–52 px glyph box at default text size in the expanded constellation, with space between the star bands and readable labels. Give the expanded family more width in the existing split view; keep the stacked order at narrower widths. Use a single status divider, bordered set tiles, and simple row separators. Keep the full-name list, legend, list actions, counts, status and rule disclosure.

Treat the contour as decoration of the whole collection, not a path from skill to skill: no arrows, ports, or endpoints. Verify this reading under [D09](../../../decisions/2026-12-05-initial-register.md). If the neutral outline suggests progression or completion, omit it. A retained historical award does not color the *current* Sky as complete; after withdrawal, only the separate award badge remains gold. Historical replay is not part of Study 02.

- **Relationship and data boundary:** keep `leads_to` in Skill detail as an independent relationship. Bind view styling to the existing stage, supervision, completion and award inputs. No changes to canonical skill IDs, scoped vault assessments, rule evaluation, or profile permissions. See [Architecture Contracts A–D](../../../architecture/2026-12-06-constellation-catalog-assessment.md#contract-a--versioned-definitions-and-identity-p1p4-p6).

## Skill star interaction — prototype

- Short labels are display-only aliases keyed by the same canonical skill ID. For example, “RO–BHS rebound” opens **Roundoff – back handspring rebound**. Keep distinguishing variants in the short labels. Use full catalog names in the member list and the detail heading; no new skill codes, IDs or assessment keys. Review recognizability, localization and disambiguation before Plan.
- In the expanded Atlas family, the star and its visible label are one native button. The accessible name starts with the short label and includes the full name (when different), current stage and the separate “With coach” marker, where present. The SVG and decorative contour are hidden from assistive technology; the buttons are not. The full list and a keyboard skip link remain available. The chart keeps its shape in the normal viewports, with a compact reflow for unusually narrow content so targets do not overlap. Verify 44 px target intent, focus visibility and reflow.
- Opening either a star or a list row reveals the same fixture-backed Skill detail and moves focus to the heading. Close returns focus to the originating star, including after an assessment re-render, or to the active heading if that placement is no longer visible. Do not create a separate skill route or change the production app.
- The map, member rows and skill detail read the same effective stage on every render; a skill in more than one family is not assessed twice. Use the existing synthetic **withdraw / re-sign** controls to verify that the Roundoff Arc star changes between the outline and solid gold, and that list and detail match. No new editor, authorization, persistence or live account connection. In a later integration, update from the authoritative, authorized assessment result; never make gold an optimistic decoration.

## Deferred completion connections

No member-to-member connections ship in this prototype. The existing perimeter remains driven by the example rule and responds to withdrawal; the separate dated award is not the current completion state. If approved later, use a separate, optional visual connection layer anchored to stable skill placements, not membership order or `leads_to`. It would be non-directional, decorative and absent when the qualifying current completion is withdrawn or unverified. Confirm whether “all skills” means every member or only the required slots as defined by the approved rule; do not change the meaning of optional skills or alternatives by drawing a line. See [D06, D09 and D16](../../../decisions/2026-12-05-initial-register.md). Assess the reduced-motion static version and ensure it cannot read as training order, permission or prerequisite.

## Prototype and review handoff

The [Universe landing](../../../prototypes/floor-sky-v2/index.html) and all samples use the same styling. Use [Handstand Tower](../../../prototypes/floor-sky-v2/index.html?sample=incomplete) for mixed, incomplete proficiency, [Twister](../../../prototypes/floor-sky-v2/index.html?sample=twister) for nine short labels without inferred completion, and [Roundoff Arc](../../../prototypes/floor-sky-v2/index.html?sample=roundoff) plus Celebrations for the signed/withdrawal comparison. Check proficiency wording and available actions in [Competitive Catalog](../../../prototypes/floor-sky-v2/index.html?sample=catalog) and [Rec Catalog](../../../prototypes/floor-sky-v2/index.html?sample=rec). Vault presentation stays level-scoped; preview-only events show no athlete evidence.

| Review | Check before recommending adoption |
|---|---|
| Visual fidelity and containment | Compare the reference at supporting and display sizes. Check that the selected family reads as the focal point, set/list actions look actionable, and the fixed subtle glow preserves crisp edges and labels. Check that outlines never glow and Universe orbit art and navigation still match the approved structure. |
| Phone, tablet, desktop | Capture 320 and 390 px phones, 768 px tablet, 1440 px desktop at identical routes and states. Check long names, text scaling and no horizontal page overflow. Keep map and Catalog behaviors intact. |
| Accessibility | Check shape plus text in standard and forced colors. Measure meaningful marks at 3:1 against the actual surrounding colors and normal text at 4.5:1. Preserve keyboard order, focus and touch targets; hide decorative geometry from assistive technology and keep the native member list and labels. Verify reduced motion, zoom/reflow and screen-reader output separately from screenshot review. |
| Rendering and portability | Compare an unfiltered SVG with a lightweight static SVG or CSS halo (no live blur in miniature glyphs if it costs legibility or responsiveness). Keep the crisp artwork and contour separate from the halo layer. Use plain SVG paths/polygons, no new dependencies or animation loop. Measure dense view/filter updates against the architecture's proposed low-power checks (p95 next paint ≤200 ms; no view-switch tasks ≥50 ms). Carry normalized paths, stroke and semantic ink roles to future native renderers; choose no native framework here. |
| Meaning and approval | Ask what a star, neutral contour, gold contour and retained award each mean. If they suggest order, readiness, permission, or eligibility, revise before approving implementation. Record visual fidelity, accessibility and performance evidence. |

**Evidence status:** the consolidation and skill opening are implemented in the prototype, not captured evidence. Record route, viewport, browser/device, input and results in the [review record](../../../reviews/2026-12-06-orbit-atlas-stars-prototype.md). Verify that neutral contours read as membership while gold reads as example completion or explicitly dated award, and that short names and status cues are understandable. Architect and Plan follow only after review and the relevant functional and scope approvals.
