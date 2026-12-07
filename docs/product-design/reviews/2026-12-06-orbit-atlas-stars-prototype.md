# Orbit Atlas stars — prototype review record

**Draft QA · 6 Dec 2026.** [Component specification](../concepts/orbit-atlas/refinements/star-and-constellation-styling.md) · [uploaded reference](../briefs/architect-brief/Style.svg) · [Floor sample](../prototypes/floor-sky-v2/index.html?sample=roundoff). Synthetic data only; no app accounts. Source inspection is not a rendered observation. No new captures, full interaction runs, contrast measurements or device performance results are recorded yet.

The stakeholder locked the visual direction only on 6 Dec 2026 ([D14](../decisions/2026-12-05-initial-register.md)). Do not treat that opinion as a browser, accessibility or comprehension test. Clickable stars and their abbreviated labels are a separate prototype follow-up.

## Capture and review matrix

Serve the isolated prototype with the [local preview instructions](../prototypes/floor-sky-v2/README.md#open-it). Use the routes below on that origin. Record browser, viewport, input and result. The alternate theme and comparison UI are retired.

| Viewport | Initial route | Inspect | Result |
|---|---|---|---|
| 320×568 | `?sample=twister` | Nine tappable stars with distinct short names, readable full names in the list, and no clipping or horizontal scroll. Check target bounds and that neither star nor label activates a neighbor. No completion inferred. | Pending |
| 390×844 | `?sample=incomplete` | Neutral perimeter, mixed stages, no direction, no outline glow. Open and return from a skill with touch and keyboard. | Pending |
| 768×1024 | `?sample=roundoff` | Check that signed stars have no check, the filled silhouettes differ in size, and the fixed subtle glow preserves crisp edges. Old `sample=compare` opens this view without comparison controls. | Pending |
| 1440×900 | `?sample=twister` | 11 regions and 64 placements. Check that the wider selected family leads visually and set selection, legend, rule disclosure, and row actions remain clear. | Pending |
| 390×844 and 1440×900 | `?sample=catalog`, `?sample=rec` | Preserve program labels, row dates, open/close focus and existing hierarchy; check size distinction and learning spark at 22 px, and ring clearance in Skill detail. | Pending |
| 390×844 | `/` → Floor, then Vault | Universe stays the landing; no alternate styling controls. Floor shows the locked design by default. Vault preserves exact scoped assessments and returns. | Pending |
| 390×844 | `?sample=roundoff` → **RO–BHS rebound** | Compare full name and stage with the member row and Catalog. Tap, Enter and Space open the same detail; Close returns to the star, including after a re-render. | Pending |
| 390×844 | `?sample=roundoff` → Celebrations → withdraw/re-sign | Star, row and open detail share one state: gold/Competing → outline/Not started → gold/Competing. The current contour becomes neutral on withdrawal; prior award badge and date remain, with no connecting lines. | Pending |

## Accessibility and performance

- Check keyboard order, “Skip stars to skill list”, visible focus and origin restoration. Test native button and disclosure/select names with a screen reader. Verify that star-button names begin with the visible short label and include the full name, stage and applicable supervision. The SVGs add no focus stops. With glow off and forced colors on, verify that the full list and accessible names communicate status without color.
- Check 200% and 400% zoom, 320 CSS px reflow, expanded text, long names and landscape. Measure meaningful non-text contrasts against the composed Atlas backgrounds and text at the usual 4.5:1 target. No claim of conformance.
- Source applies three shared static radial gradients only to full-size individual stars. No glow in the dense mini-map or contour, no new motion, and no dependency. Budget Android / Safari review still needed: measure cold/warm layout and p95 view/select/search next paint, with the existing ≤200 ms and no ≥50 ms view-switch long-task screening thresholds.

Ask reviewers what a neutral outline, a gold outline, a skill's gold star and a retained award mean before explaining the legend. If the design suggests a required sequence, permission, eligibility, or an award that persists as current completion, revise the outline or omit the neutral contour. Record any contrast or density failures; visual approval does not authorize production implementation.
