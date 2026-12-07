# Gymnastics Universe · Study 02 (Floor pilot)

**Prototype · 6 Dec 2026 · Draft evidence.** The sole executable [Orbit Atlas concept](../../concepts/visual-directions.md). This isolated sandbox opens on a Universe landing with six event planets, then routes into Floor (the evidence-rich pilot), Vault (the 4N level fixture) or a draft event-sky preview. Visual direction is approved for the prototype only; this is not a build order or production code.

## Open it

Open [index.html](index.html) directly in a browser. The page uses classic local scripts and local CSS; it makes no external network requests, stores nothing and imports no application code.

For a consistent local origin, serve only this directory:

```sh
python3 -m http.server 8092 --bind 127.0.0.1 --directory docs/product-design/prototypes/floor-sky-v2
```

Then open `http://127.0.0.1:8092/`.

### Direct samples

The [Universe entry](index.html) and all samples use the same styling. Jump to [Roundoff Arc](index.html?sample=roundoff), [incomplete / mixed](index.html?sample=incomplete), [dense Twister](index.html?sample=twister), [Competitive Catalog](index.html?sample=catalog), or [Rec Catalog](index.html?sample=rec). Old `sample=compare` bookmarks open Roundoff Arc; no alternate styling is loaded. See the [component specification](../../concepts/orbit-atlas/refinements/star-and-constellation-styling.md) and [pending QA](../../reviews/2026-12-06-orbit-atlas-stars-prototype.md).

In the expanded Atlas family, select a star or its short label to open the same Skill detail as the full-name member row. In **The Roundoff Arc**, compare **RO–BHS rebound** before and after **Simulate withdrawal** / **Simulate re-sign** under Celebrations. The stage is shared, not edited at the star. No member-to-member connections have been added.

## What this iteration tests

1. **Universe → event.** The landing is an orbit chart: a central all-around core, six planet buttons at fixed coordinates, a decorative starfield/ellipse field, and an event list below. The six events are Floor, Mushroom / Pommel, Still Rings, Vault, Parallel Bars and High Bar. Floor is the pilot, Vault has the level fixture, and the other four are draft set previews. The evidence boundary is printed on the page, not left to the planet colour.
2. **Fixed whole-event Sky vs. Catalog-first.** The Floor sky is a stable 11-region overview with one expanded family; the List is the complete 43-card catalog. Both lead to the same skill record and assessment state. A view switch preserves search, filter and selected-set context. The expanded constellation stays visible on phones, tablets and desktops; the member list remains the interactive equivalent.
3. **Density.** Floor has **43 cards, 11 sets and 64 placements**; the largest Floor set has 9 members. The Vault preview shows the Vault Twister’s **22 members** only as a density-stress card, never as an interactive map.
4. **Overlapping membership.** A Floor skill can appear in several sets. The member row says “Also in…”, and the skill detail lists every set with the same stage. One card, one assessment.
5. **Vault preview + level fixture.** Universe → Vault shows the six draft Vault sets above the 4N level fixture. “Open Front handspring 4N” returns the exact level row; 5N–6N are Choice roles.
6. **Current completion vs. historical award.** Withdrawal and re-sign are local Floor simulations. Withdrawal lowers current completion and removes the gold perimeter; the dated award remains a separate historical fact. Re-signing restores completion without a duplicate award.
7. **Fallbacks.** The no-target scenario withholds the numeric ring. The Rec scenario refuses to reuse Competitive sets. Front Springs has no approved rule, so it says “Count not verified” rather than inferring completion.
8. **Single Orbit Atlas direction.** Four-point stars, the checkmark-free gold stage, fixed subtle glow, and the existing apparatus tints are the only presentation.

## What is real and what is synthetic

| Source | Use here |
|---|---|
| `packages/gymnastics/src/data.ts` at `a6e8a0e` | Floor catalog names, running numbers, categories and role ranges; the focused Vault names/roles; write-in cards |
| `docs/product-design/briefs/architect-brief/draft-constellations.json` | Floor set membership; names, plain names and member counts for the five other event-sky previews; **unreviewed draft** |
| `packages/gymnastics/src/rec.ts` | The 11 Floor cards in the reviewed Rec allowlist |
| Synthetic | Athlete “Sam K.”, all assessments and dates, the six-slot Floor checklist, completion rules, awards, coach notes, supervision markers, Vault and Rec assessment fixtures |

The fixture file was assembled from the sources above and is not imported at runtime. Set membership remains unapproved; the rules and “With coach” markers are interface examples, not coaching, curriculum or safety guidance. The Universe previews show set names and counts only; they do not include member rows, assessments, rules or awards. The mockup display codes are not reproduced: `FX-30` is Front handspring in the catalog, not Roundoff, and `Skill.number` is a running index.

## Try these routes

1. **Universe → Floor.** Choose the Floor planet. Check the pilot status, the all-around “not verified” line and the evidence boundary, then enter the Floor sky.
2. **Sky → set → skill.** Choose “The Roundoff Arc” and select “RO–BHS rebound”. The star and the full-name member row open the same Skill detail. Check “Part of”; the same stage appears in every set.
3. **List → search → detail → back.** Search “handspring”, open a result, then use “Open in List”. Focus returns to the exact row.
4. **Universe → Vault.** Check the draft six-set preview and the 4N level fixture. Use “Open Front handspring 4N”, then return to the preview.
5. **Universe → Pommel, Rings, P-Bars or High Bar.** Check the draft set cards, the “no athlete evidence” boundary and the Back to Universe action.
6. **Withdrawal.** In the Floor scenario’s “Celebrations”, simulate withdrawal. The ring drops from 4/6 to 3/6, the Roundoff Arc loses its gold perimeter and shows 3 of 4 required, and the 20 Nov award remains “Previously earned”. Re-sign; current completion returns to 4/4 with no new award.
7. **Fallbacks.** Switch to “Rec · Star Skills” and open the Rec list; the Sky refuses to reuse Competitive sets. Switch to “Floor · no verified target” and check “View requirements”. Front Springs shows “Count not verified”.
8. **Input.** Repeat with the keyboard only, reduced motion, forced colors and 200% text. The prototype has no drag, pinch, hover-only or timed interaction.

## Density and rendering notes

- The Universe is a bounded orbit chart: a central all-around core, six native planet buttons at fixed coordinates, and a decorative starfield/ellipse SVG. The event list below is the non-spatial equivalent; the chart is not a free pan/zoom canvas. The all-around value is “not verified”, never an average or a zero.
- The Floor sky has 11 region selectors and one expanded family. Staggered anchors reserve room for abbreviated skill names and wrap vertically. Very narrow content can reflow to a compact grid. Positions don't represent skill relationships or order. The region glyphs are decorative miniatures; only the selected family's stars are individual skill controls.
- The Vault preview is six set cards above the existing level fixture. The 22-member Twister card is explicitly a density-stress case, not an interactive diagram.
- Touch targets are at least 44 CSS px for primary controls. The map has no pan, zoom, drag or pinch requirement. The List is always one action away.
- The 320 px layout uses two Floor region columns and hides the secondary plain name; 380–559 px uses three columns and shows it. The Universe orbit keeps the earlier fixed percentage positions; the event list below is the mobile-friendly equivalent. Test planet-label collisions and core clearance at 320/390. Long names wrap; no horizontal page scroll is intended.
- No animation loop, external font, image request or thumbnail load in Sky. The expanded family uses native buttons with static SVG stars. Reduced motion removes transitions.

## Accessibility intent

- Landmarks, one visible `h1`, ordered headings, a skip link, a “Skip map to family detail” link and a “Skip map to event list” link, native buttons and a visible focus ring. The Universe planets are buttons with names and statuses, with an event list below the orbit; the Universe is the landing, not a map-only screen.
- The selected Floor region uses `aria-current`; the family heading is focused after selection and described by the current completion text. “Back to set list” returns focus to the selected region.
- The family shows outline, outline + spark, compact fill and larger solid gold, with a short name beneath. Each button's accessible name includes the full name and stage; the decorative SVG is hidden from assistive technology. The legend and full-name member list show written stages and applicable “With coach” context. Use “Skip stars to skill list” to avoid duplicate traversal.
- The Floor detail is a labelled region; opening moves focus to its heading, or to the exact vault level row. Closing returns focus to the originating control when it is still visible, otherwise to the active view heading.
- The Vault preview’s “Open Front handspring 4N” focuses the exact 4N row; “Back to Vault” returns to the preview button or the catalog origin.
- Search, filters, planet selection, view changes and the Universe return are native controls. The orbit and event list duplicate the same six event actions; the skip link jumps from the map to the list. A polite live region announces scenario, view, filter and withdrawal outcomes; event and skill opening rely on focus movement rather than a duplicate announcement.
- Forced-colours and reduced-motion rules are present. These are implementation intentions, not test results.

**Not measured here:** contrast ratios, screen-reader output, full keyboard traversal, 200%/400% zoom, 320 px reflow, forced colours, low-power device performance and browser parity. See the [evidence record](../../reviews/2026-12-06-floor-sky-v2-prototype.md). No WCAG conformance is claimed.

## Questions for the walkthrough

- Does the Universe landing make the evidence boundary clear: Floor pilot, Vault level fixture, four draft previews?
- Does a planet invite exploration without implying that every event has the same evidence, progress or readiness? Does the orbit remain legible at 320/390, or should the event list become the default?
- Which view would you reach for first to find “what should I work on”: Floor Sky or List? Why?
- Does the gold perimeter read as “completed” or as “do these in this order”? What would make that clearer without adding arrows?
- Across 320/390/768/1440, do the Roundoff Arc and Twister still read as constellations, with every name readable and clearly associated with its own star?
- Does “With coach” read as a supervision label or as permission? What should the interface say when the label is absent?
- After withdrawal, should the dated award stay visible? What should the child see, and what should an adult see?

## Limits

- No checklist solver, API, persistence, authentication, signing, revocation or history. The withdrawal is a page-local fixture change.
- Only Floor has athlete assessments, completion rules and awards. Vault adds a 4N level fixture. Pommel, Rings, P-Bars and High Bar are draft set previews with no member rows or counts.
- The six-slot event checklist is synthetic and is not the real 3N checklist. The gate disclosure lists its slots.
- The Vault fixture is a focused six-card study, not the 43-card Vault catalog; the Vault sky is a draft set preview, not a completed interactive sky.
- Thumbnails are numbered tiles, not the existing code-generated drawings. Production would reuse the current illustration pipeline after review.
- Rec uses the reviewed Floor allowlist but does not define Rec sets; the Sky notice explains why.
- Cross-event and all-around sets are not shown. No all-around level is implied.
- Set membership, rules, supervision markers and awards are unreviewed examples. Qualified coach and curriculum review, stakeholder scope approval and Review evidence are still required.
- Prototype and QA notes do not approve production implementation.

## Files

| File | Purpose |
|---|---|
| `index.html` | Universe landing, event pages, Floor Sky/List, Vault preview + level fixture, previews, detail, celebrations |
| `styles.css` | Single Atlas palette, Universe planets, preview cards, responsive layout, focus, reduced-motion and forced-colours intent |
| `app.js` | Rendering, state, event routing, focus management, simulations and announcements |
| `atlas-stars.js` / `atlas-stars.css` | Atlas star and outline primitives and component inks |
| `fixtures.js` | Self-contained catalog/draft/synthetic fixture data with provenance comment |
| `README.md` | This note |

Related: [assessment](../../architecture/2026-12-06-constellation-catalog-assessment.md) · [workspace README](../../README.md) · [decision register](../../decisions/2026-12-05-initial-register.md) · [review record](../../reviews/2026-12-06-floor-sky-v2-prototype.md).
