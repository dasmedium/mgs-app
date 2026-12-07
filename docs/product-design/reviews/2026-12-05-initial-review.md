# Initial render and review record · 5 Dec 2026

**Historical record.** V1 has been retired and its URLs below are retained only as capture provenance. Use [Study 02](../prototypes/floor-sky-v2/index.html) and its [current review matrix](2026-12-06-floor-sky-v2-prototype.md) for the consolidated prototype.

**Draft QA.** Approved local preview only. Fresh anonymous Chromium through the preview helper; no clicks, account credentials, live user data, scripted evaluation or form submissions. This checks initial rendering and page width, not task completion or accessibility.

## Capture inventory

PNG names below are references to the local helper cache `~/.cache/opencode/ux-designer-captures/`, not checked-in files. To regenerate, use the URL and viewport in a trusted local preview; captures of real accounts do not belong here. Each render returned HTTP 200 and reported document width equal to viewport width.

| Origin / path | Viewport | PNG | Observation |
|---|---|---|---|
| `127.0.0.1:8080/` | 390×844 | `preview-49tddoby.png` | Anonymous local Rec; first event card starts near fold; horizontal tab strip shows only first items. |
| `127.0.0.1:8080/` | 768×1024 | `preview-v87ud_7h.png` | Anonymous local Rec; wider header still leads with profile fields; part of tab strip out of frame. |
| `127.0.0.1:8080/` | 1440×900 | `preview-xprqvsyx.png` | Anonymous local Rec; all event tabs visible and two-column event list. |
| `127.0.0.1:8091/` | 320×740 | `preview-8kol_957.png` | No page overflow; intro wraps and the lower planets are below the fold. Test a shorter entry path to focus and the list. |
| `127.0.0.1:8091/` | 390×844 | `preview-vvw5e9w6.png` | All six orbit labels and sample level visible; focus panel below map, a tradeoff against immediate focus. |
| `127.0.0.1:8091/` | 768×1024 | `preview-zg712v_w.png` | Map alongside focus and recent evidence; event-list rows below. |
| `127.0.0.1:8091/` | 1440×900 | `preview-nofkujki.png` | Stable central level, separate legend copy and evidence column. |
| `127.0.0.1:8091/#sky/floor/roundoff-arc` | 390×844 | `preview-vh74a2rq.png` | Initial route renders graph, four distinct state marks, dashed supervision ring, directed arrows and a separate coach-focus label. Full graph and family chooser require scrolling. |
| `127.0.0.1:8091/#sky/floor/roundoff-arc` | 740×420 | `preview-ollw6_86.png` | Landscape-width initial frame shows the event name and mode controls but not the graph. The helper rejects heights below 400, so smaller landscape sizes remain untested. |
| `127.0.0.1:8091/#skill/floor/roundoff-arc/roundoff` | 390×844 | `preview-j3dxxrf0.png` | Initial route renders Practicing, separate coach focus and fictional dated assessment entries. |
| `127.0.0.1:8091/#parent` | 768×1024 | `preview-4nddvhab.png` | One-child cards and separate event counts; fictional level qualifier visible. |
| `127.0.0.1:8091/#coach` | 1440×900 | `preview-5ifvbq75.png` | Initial coach review prompt, labeled selector, and visibly separate practice/supervision. |

## Review handoff — not yet run

1. At 320/375/390, tablet portrait/landscape and desktop: select all six events, find a skill through search (including no results), and switch family or list without forcing spatial interaction. Open Roundoff from focus → open incoming Cartwheel and outgoing Roundoff rebound → return by explicit parent and browser Back. Check links, state, scroll and focus. Sandbox focuses the new heading and resets scroll on hash changes; production parity requires restoration.
2. Switch Now → 18 Sep 2026 → Now in Sky and List: verify fixed positions, dated names, no historical edits. Open Rolls and replay the fictional completion under default and reduced-motion settings; confirm text remains when animation is suppressed. No new production history or reward behavior results.
3. Athlete: check gold says Competing and cannot change; inspect sample With coach on signed/hypothetical examples and on other stages. Parent: read progress without assuming a stage equals practice. Coach: choose signed/unsigned review examples; open/close the panel; verify focus and mock-only copy. No synthetic role switch should be interpreted as production authorization.
4. Keyboard/screen reader, text zoom, contrast and touch: verify focus order and visible outline, semantic pressed/current controls, labels, screen reader access to directed links via text, tap bounds, skills at narrow widths and text sizes, and no clipped labels. Compare critical tasks with the list first. Use the [design system checklist](../design-system.md#accessibility-acceptance-for-review).
5. Separate production baseline: use the existing [browser scenario script](../../../scripts/browser-check.mjs) with current dependencies only against a dedicated synthetic env approved for writes. Review individual assessment, Competitive unsigned/reset, sign/revoke, Rec read-only, exact note/vault route, legacy, practice, group preview/outcomes, privacy and permission loss for student/family/coach at the same viewports. Capture only synthetic screenshots. The scenario script creates sample accounts and was **not** run on the existing app.

### Intentional sandbox limits

Static data only, no login, API, write, local persistence, production media or baseline route integration. Demonstrations are representative, not full workflow replicas. Only Floor has multiple graph examples and snapshots. No cross-family edge demo, large graph, filters/zoom, account-backed practice, or actual PIN/sign-off simulation that changes records. No full interaction or WCAG audit yet. Daylight Observatory is a concept specification, not an executable second theme.
