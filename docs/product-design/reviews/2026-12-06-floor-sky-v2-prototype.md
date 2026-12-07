# Gymnastics Universe Study 02 — prototype evidence record

**Draft QA · 6 Dec 2026 · render and interaction evidence pending.** Covers the isolated sandbox at [prototypes/floor-sky-v2](../prototypes/floor-sky-v2/index.html), including the Universe landing, Floor pilot sky, Vault preview and level fixture, and the four draft event previews. This is not a production review, a WCAG conformance claim, or an approval of the design.

## Method and limits

- **Source inspection:** read the HTML, CSS, JavaScript and fixture data; cross-checked the Floor set members, rule references, event-checklist slots, vault fixture keys, Rec allowlist, the Universe planet statuses and the five non-Floor preview set summaries by inspection against the draft and catalog sources at `a6e8a0e`.
- **Not executed:** no rendered capture, keyboard run, screen-reader run or device measurement is recorded here. The files are static and can be opened directly or served as described in the [prototype notes](../prototypes/floor-sky-v2/README.md#open-it).
- **No production data:** synthetic athlete, assessments, dates, rules, awards, coach notes and supervision markers. No external network requests, storage or application imports.
- **No pass/fail below** is based on rendering. Items marked “source” are inspection findings; items marked “pending” require Review.

## Capture inventory (to fill)

Use a fresh anonymous browser and a local static origin. Record route, viewport, input mode, theme, scenario and state. Do not capture a real account.

| Viewport | Theme | Scenario / state | PNG | Observation |
|---|---|---|---|---|
| 320×568 | Atlas | Universe orbit chart + event list | Pending | Fixed planet positions; label collisions; core clearance; list fallback |
| 390×844 | Atlas | Universe orbit chart + event list | Pending | Planet labels, side notes, evidence boundary |
| 1440×900 | Atlas | Universe orbit chart + side notes | Pending | Central core, six planets, event list; hierarchy |
| 390×844 | Atlas | Vault preview + 4N level fixture | Pending | Six set cards; Twister density case; level link |
| 390×844 | Atlas | Pommel draft preview | Pending | Set cards; no athlete evidence; Back to Universe |
| 320×568 | Atlas | Floor, Sky, Roundoff Arc and Twister | Pending | Both maps visible; 8 and 9 labeled stars respectively; check wrapping, overlap and horizontal scroll |
| 390×844 | Atlas | Floor, Sky, Twister | Pending | All 9 short labels and the full-name list visible |
| 390×844 | Atlas | Floor, Sky, member detail open | Pending | Default phone; member list; detail focus and return |
| 768×1024 | Atlas | Floor, Sky, Roundoff Arc and a four-member family | Pending | Dense and sparse silhouettes; names under stars; no stage words |
| 390×844 | Atlas | Floor, List, search “handspring” | Pending | Results and focus |
| 390×844 | Atlas | Vault, 4N detail open | Pending | Target row focus; 3N/4N separation |
| 390×844 | Atlas | Floor, after withdrawal | Pending | Ring 3/6; set 3/4; retained award |
| 390×844 | Atlas | Rec, Sky notice | Pending | Refusal to reuse Competitive sets |
| 390×844 | Atlas | No verified target, Sky | Pending | Withheld ring; requirements fallback |
| 768×1024 | Atlas | Floor, List, coach-focus filter | Pending | Tablet grouping and tag readability |
| 1440×900 | Atlas | Floor, Sky, Roundoff Arc and Twister | Pending | Side-by-side Sky layout; balanced spacing in the family panel; legend and member list still present |
| 1440×900 | Atlas | Floor, detail + celebrations | Pending | Detail and award states |

## Route and test matrix

| Route | Expected | Evidence | Status |
|---|---|---|---|
| Universe → Floor | Floor planet opens the pilot sky; all-around stays “not verified”; evidence boundary is visible | Source | Pending render |
| Universe → Vault | Vault preview and 4N level fixture load; Twister is a density card, not an interactive map | Source | Pending render |
| Universe → Pommel / Rings / P-Bars / High Bar | Draft set cards load with “no athlete evidence”; Back to Universe returns | Source | Pending render |
| Universe return from any event | Universe heading focused; re-entry resets to the Floor pilot, with the local withdrawal state retained | Source | Pending keyboard |
| Universe planet names and statuses | Six native planet buttons around the all-around core; event list repeats the six actions; no map-only path | Source | Pending screen reader |
| Universe orbit + list | Skip map to event list works; the orbit is decorative; fixed positions stay stable | Source | Pending keyboard |
| Universe planet labels at 320/390 | Planet labels, status lines and the central core do not collide; the event list remains usable | Source | Pending render |
| Vault preview → Open Front handspring 4N | Vault event, 4N row focused; Back returns to the preview button | Source | Pending keyboard |
| Sky: select each of 11 sets | Family heading receives focus; status describes completion; selected region stays marked | Source | Pending render |
| Sky: expanded family at 320/390/768/1440 | Every member has one tappable star with a short name; no stage words below names, label collisions, clipping or horizontal scroll; full-name member list still opens skills | Source | Pending render |
| Sky: “Skip map to family detail” | Focus moves to family heading without traversing 11 buttons | Source | Pending keyboard |
| Member → detail → Close | Detail heading or 4N row receives focus; Close returns to the originating member when visible | Source | Pending keyboard |
| Overlap: Roundoff in two sets | Same stage in both member lists; “Part of” lists both; no duplicate assessment | Source | Pending render |
| List: search “handspring” | Matching rows update; no unrelated rows; count reflects results | Source | Pending render |
| List: Open in List from detail | List view, all filters cleared, exact row focused | Source | Pending keyboard |
| Vault: Open 4N | 4N row focused and visibly targeted; 3N/4N/5N/6N labels correct; 5N–6N show Choice | Source | Pending render |
| Vault: Back to Vault list | List restored; originating Open 4N button focused | Source | Pending keyboard |
| Withdrawal | Ring 4/6 → 3/6; Roundoff Arc 4/4 → 3/4 and no gold perimeter; 20 Nov award remains “Previously earned” | Source | Pending render |
| Re-sign | Current completion 4/4; award date unchanged; no second award or celebration | Source | Pending render |
| Rec scenario | Sky notice, no Competitive set reuse; List shows Rec labels and no levels | Source | Pending render |
| No target scenario | “View requirements”; no numeric ring; target filter disabled | Source | Pending render |
| No-rule set (Front Springs) | “Count not verified”; no gold perimeter; no inferred count | Source | Pending render |
| Consolidated visual path | Normal Universe → Floor and direct samples use the same Atlas stars; no theme or comparison selector | Source | Pending render |
| Reduced motion | No transition or animation dependence; outcomes remain textual | Source | Pending |
| Forced colors | Stage, tags and boundaries remain distinguishable; text not lost | Source | Pending |
| 200%/400% text, 320 px | No horizontal page scroll, clipping or overlap; list remains usable | Source | Pending |
| Screen reader | Landmarks, headings, button names, `aria-current`, descriptions and live announcements are coherent; no duplicate focus announcement | Source | Pending |
| Low-power device | View/select/search remain responsive; no long tasks from map rendering | Source | Pending |

## Source-inspection findings

- **Universe:** an orbit chart with a central “All-around / Not verified” core, six native planet buttons at the earlier fixed coordinates, a decorative starfield/ellipse SVG, and an event list below. Floor shows the example 3N count and completed sets; Vault shows the 4N fixture count; Pommel, Rings, P-Bars and High Bar show draft previews with no athlete evidence. The athlete card says “All-around level not verified”; no average or zero is shown.
- **Planet art:** the earlier Orbit Atlas planet language is reused: soft apparatus tints, outer ring, progress arc only for Floor/Vault, inner disc, gleam and fixed label. Preview planets use a dotted ring with no arc. The orbit/list are native HTML; the SVG is decorative.
- **Orbit/list parity:** the orbit planets and the event-list rows are both native buttons with the same six actions; a skip link jumps from the map to the list. There are 12 event focus stops plus the pilot CTA; test the redundancy and the skip path.
- **Universe previews:** 30 draft set summaries across the five non-Floor events, with names, plain names and member counts only. No member IDs, member rows, assessments, rules, awards or counts are included. The Vault Twister’s 22-member card is labelled a density-stress case.
- **Event routing:** `state.event` is the Universe/event boundary. Entering Floor resets to the pilot scenario and Sky while retaining the local withdrawal state; Vault is fixed to the 4N fixture; preview events do not call the Floor map, catalog detail or awards.
- **Density:** 43 Floor cards, 11 sets, 64 placements; largest Floor set 9 members; 41 non-write-in cards covered; 2 write-ins excluded from sets. The event map exposes 11 region selectors and one expanded family, not 64 interactive stars. Short names wrap in staggered positions at typical widths; a very narrow chart reflows to a compact grid.
- **Stage guide:** expanded family controls show the same four-point treatment as the legend and member rows. Accessible button names, legend and the full-name list carry stage text.
- **Fixture references:** all set members, rule `anyOf`/optional ids, event-checklist slots and vault/Rec keys resolve by inspection. This is not an executed validation; Review should confirm in the browser console or a fixture test.
- **Assessment identity:** the same skill id is used in every set and in the detail; no per-set copy of stage. The vault fixture uses level keys for prescribed vaults and one shared key for the chart card.
- **Completion semantics:** unfinished families draw no gold perimeter; completed families add a gold border around the constellation map, and the event tiles draw a gold perimeter. The outline is decorative and labelled as example completion, not a relationship. No arrows appear in Sky.
- **Withdrawal semantics:** current completion is recomputed from the fixture; the award is a separate dated record. The UI distinguishes “Current” from “Previously earned” and says the award is retained.
- **Fallbacks:** no-target, Rec and no-rule states are explicit. Front Springs remains complete-by-stage but unverified because no rule exists.
- **Accessibility intent:** skip links, native controls, text plus shape for stage, `aria-current`, `aria-describedby` on the family heading, focus transfer to the detail/level row, focus return to origin or active view heading, polite live region, reduced-motion and forced-colors rules. Star SVGs are decorative; star buttons and the full-name list remain available.
- **No network/storage:** no `fetch`, `XMLHttpRequest`, storage, cookies or external asset/font requests in the sandbox.

## Risks and open questions

1. **Unrendered code.** The CSS and JavaScript have not been executed here. A syntax or layout error may exist; the first Review pass must open the page before treating any behaviour as observed.
2. **Map metaphor.** The event overview is a stable grid of constellation regions, not a literal sky map; the expanded family is a freeform star map with names. Stakeholders may find it board-like; test whether the stars, names and gold perimeters carry the intended meaning without implying order.
3. **Density and text growth.** Instead of packing six labels into one row and hiding the map on phones, the family map uses shorter, staggered bands with content-driven height. Check 320/390/768/1440 and 200%/400% zoom for awkward wrapping, star-to-label association and how far the member list is pushed down.
4. **Contrast.** Atlas star states, sky surfaces, focus, disabled states, tags and forced colors need measurements against the composed backgrounds. No ratios are claimed.
5. **Announcement load.** Opening a set moves focus to the heading (described by the status); opening a skill focuses the heading/level row; filter/view changes use the live region. Test for duplicate or missed announcements.
6. **Withdrawal simulation.** The control is local and unpinned. It must never be copied as production semantics; real withdrawal needs authorization, provenance and a recorded event.
7. **Vault, Rec and thumbnails.** Vault is a focused six-card fixture; Rec has no reviewed sets. Neither supports conclusions about full Vault density or Rec membership. Thumbnails are numbered tiles, not the existing code-generated drawings.
8. **Synthetic checklist.** The 4/6 ring is not the real 3N checklist. The gate disclosure lists the six slots, but stakeholders must not treat the number as curriculum evidence.
9. **Universe evidence parity.** Six planets can look equally actionable. The pilot, level-fixture and preview tags plus the evidence-boundary paragraph are doing a lot of work; test whether users understand that only Floor has athlete evidence and rewards.
10. **Preview cards vs. level fixture.** The Vault preview sets and the 4N level cards are different things on one page. Test whether “Open Front handspring 4N” and the catalog below are read as the actionable path, not the set cards.
11. **All-around line.** “All-around level not verified” must not read as level 0, a missing data error or an average. Test the wording with the athlete card and the event planets together.
12. **Second navigation layer.** Universe → event → Sky/List adds a level. Test Back, the Universe button and focus return from detail and Vault preview.
13. **Orbit density and duplication.** Fixed planet positions and labels may collide at 320/390; the orbit and event list duplicate the same six actions, adding focus stops. The list and the “Skip map to event list” link are the fallback; keep both only if the orbit remains legible.
14. **Planet art vs. state.** Progress arcs appear only on Floor and Vault; preview planets use a dotted ring. Test whether the arc is read as readiness or a level, and the dotted ring as missing data.
15. **Repeated skill actions.** The expanded stars and member rows open the same skills. Check that users recognize the star buttons and can bypass them with “Skip stars to skill list”.

## Failure thresholds for the next decision

Treat the rich Sky as failed for the tested context if any of these occurs; default to Catalog with the accessible family chooser rather than shrinking targets or hiding tasks:

- a required label or control collides or clips at 320 px, 200% text or the tested locale;
- a primary target is below the workspace 44 CSS px intent or cannot be spaced safely;
- a keyboard or screen-reader user cannot reach a skill, set, rule or exact vault level without a spatial workaround;
- the map’s completion outline is read as order, prerequisite, readiness or permission by more than isolated participants;
- the expanded constellation disappears on a phone, a name collides, truncates or becomes unreadable, or the chart introduces horizontal scrolling; the member list must remain usable;
- the Universe planets are read as equal evidence, progress or readiness, or the evidence boundary is missed;
- a planet label, the central core or the planet art collides or clips at 320/390; the event list must remain usable;
- the orbit duplicates the event list without a usable skip path, or the extra focus stops make the landing tedious;
- the planet progress arc is read as readiness or a level, or the dotted preview ring as missing data;
- “All-around level not verified” is read as level 0, a missing-data error or an average;
- the Vault preview set cards are mistaken for the 4N level fixture;
- the budget device cannot keep view/select/search interactions responsive under the proposed screening thresholds;
- the no-target, no-rule or Rec states are mistaken for zero progress or missing data.

## Next

- **Review:** capture the matrix, run keyboard/screen-reader/reduced-motion/forced-colors/zoom and low-power checks, and record pass/fail with route and viewport. Do not infer conformance from screenshots.
- **Product UX/UI Designer:** iterate on failures in the locked Atlas direction; test the evidence-boundary wording, orbit/list density, star label clarity and preview/level-fixture split; bring the failure log to stakeholder/coach review.
- **Stakeholder + qualified coach/curriculum specialist:** review the Universe evidence parity, Sky-line interpretation, sign-off language, ring fallback, membership/rules/safety and the current-vs-historical award distinction.

No Build assignment follows from this record.

Related: [prototype notes](../prototypes/floor-sky-v2/README.md) · [assessment](../architecture/2026-12-06-constellation-catalog-assessment.md) · [decision register](../decisions/2026-12-05-initial-register.md).
