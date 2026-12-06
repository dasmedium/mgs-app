# Initial design system

**Proposed · 5 Dec 2026.** Portable intent for discussion. The [existing app guidance](../../DESIGN.md) continues to apply to production. Values below describe the selected prototype direction, not an approved theme or framework.

## Tokens and content

| Category | Token values / contract |
|---|---|
| Background, surface, sky | `canvas #0b1322`, `surface #142239`, `sky #101e36`; sky layers may add restrained gradients/stars behind opaque label plates. |
| Foreground and secondary | `text #f5f2e9`, `text-secondary #bdcadd`, `separator #405474` (decorative only), `control-boundary #7286a4`. Measure contrast on composed gradients and across states; do not use a separator as the only control boundary. |
| Interaction and signed | `action #a3ebd7`, `on-action #102539`, `focus #a6e6ff`, `sign-off #ffd684`; use apparatus tints to distinguish events only, not stage or safety. Error/destructive theme pairs are not yet specified — preserve existing operational styling for pilot. |
| Type | Editorial serif (Georgia prototype) for headings and level numeral only; system sans for operations. Body 16/24, supporting 14/21 ideally, short map labels 12–14 with complete 16px alternatives, heading 36–68 fluid. Test older athletes' preference against existing Nunito. `rem`/semantic text styles on web; scale native text. |
| Space and shape | Steps 4/8/12/16/24/32/48. Group with space, borders when necessary. Row/control radius ~10, cards ~20; rings and star glyphs do not set the tap bounds. Phone gutters 16, wider 32, workspace max ~1136. |
| Motion | Static starfield: no ambient orbit/twinkle required. For state feedback 120–180 ms suggested; once-only completion accent under 1 second, no repeated flicker. Reduced motion replaces glow animation with text + static highlight; no automatic pan, fireworks, or sound. |

Use plain text first: “2 of 6 signed for 3N”; “With coach”; “Coach focus”; “Shared note”; “Assessment date.” Avoid truncating event names (`Mushroom / Pommel Horse`) or statuses, relying on title tooltips, agent-specific slang or emoji as structural icons. Keep localized names and sorted dates as text separate from map coordinates. Allow 30–50% text expansion and RTL review; chronological order and directional edges remain semantic, not inferred from left-to-right layout.

## Reusable pattern contracts

| Pattern | Anatomy and states | Accessible behavior |
|---|---|---|
| Planet / list row | One action, event noun, tonal sphere, track and text count plus target, optional “No verified target.” Visible progress is not a level. | SVG decorative when a text equivalent exists. Action name includes full event and target if meaningful; link, not button, for navigation. |
| Star / skill row | Outline, outline + sparkle, filled glow, filled check; all states labeled. Dashed **outer** ring for separately validated “With coach.” Focus marker is a text label, not a brighter approval. | Link name includes skill, stage and relevant tags. A keyboard focus outline must not be mistaken for safety. Provide same reachable content and tags in a non-spatial list. |
| Relationship | Directed arrow for proposed `leads_to`; dashed in demo specifically to signal unverified. Future rendered validated links need a distinct stroke/legend; reserve dash around a **node** for safety. Avoid drawing all edges at once. | Shape/direction plus text (“Incoming” / “Outgoing” with linked names) on detail; SVG edges decorative and not a keyboard maze. No edge alone describes a prerequisite. |
| Skill status / sign-off | Stage control, prior stage/date, confirmation, role mask, version error, verified success. Signed, Rec child and legacy have read-only states as appropriate. | Text and program-specific labels; one labeled group per legitimate vault scope. Tell users why actions are unavailable. Focus safe cancel or the prompt; restore focus following close. |
| Date comparison and celebration | Clearly dated current/past, selected press state, stable map, read-only past; textual summary before optional animation. | Announce meaningful outcomes once (polite status), no announcement of decoration. Don't require hover, motion, sound or timing. |
| Practice / audit record | Existing search, date, selected skills, append/preview and recorded result separate from stage. | Real labels and errors, keyboard direct add/remove, preserve input when retry is permitted, don't disclose other children's records. |

## Accessibility acceptance for Review

- Target **WCAG 2.2 AA**. Contrast reference: 4.5:1 for normal text, 3:1 for large text and meaningful non-text boundaries/icons. Test all theme/state pairings, forced colors, focus and graphic labels; screenshots do not constitute measurement.
- Target ≥44×44 CSS px for primary touch; iOS ≥44 pt, Android ≥48 dp. Test hit boxes between adjacent targets and landscape safe areas; no hover-only, drag-only, or pinch-only features.
- At 320 CSS px / zoom and large platform text, reflow primary content without horizontal page scroll, clip or overlap. Provide the list as an immediately available fallback for any bounded map. Test long terms, composing search input and error copy.
- Use native links/controls, headings, landmark and skip link. Verify tab order (navigation → screen heading/context → next task), focus visible/unobscured, focus restored on Back and modal close, route and state changes announced, and list parity for screen readers. Test reduced motion, toggling snapshot/list, high contrast, and control labels. See [review record](reviews/2026-12-05-initial-review.md) for what has actually been checked.

## Use of UI/UX Pro Max

The design-system search for “youth sports progress education dashboard” returned a hero-centric, vibrant block pattern. Kept a strong visual entry point and clear blocks; rejected the marketing/fan conversion model, high-arousal team red, sticky CTA and ambient motion as wrong for a personal development tool. The UX search for “dragging movements accessible controls” returned a directly relevant all-platform result on pointer alternatives; list parity and explicit controls take precedence over a canvas-only graph. No raw output was persisted.
