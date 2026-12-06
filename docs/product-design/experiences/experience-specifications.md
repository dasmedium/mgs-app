# Experience specifications

**Proposed · 5 Dec 2026.** The brief establishes the hierarchy and constraints; this document proposes the detailed flows. [Progress and source rules](../curriculum-and-evidence.md) govern what data can appear; [traceability](../functionality-traceability.md) governs preservation. The sandbox illustrates only a subset.

## Navigation and information architecture

```text
Athlete Home: Universe → Event sky → Named constellation → Skill → Personal progress / assessment
             ├─ My skills / current focus ─────────────────────↗
             ├─ All skills / search / event lists ───────────────↗
             ├─ Practice → Log practice (Competitive) / dated session
             └─ Notifications (existing activity route) / Celebrations / coaches & groups
```

The route through a family is optional. Search, focus and exact notifications may enter at the skill, shared note, or exact vault-level control. Related links can cross a family or event; use the chosen family as the breadcrumb, not duplicate skill progress. Breadcrumbs express hierarchy; Back restores the origin, selected family, view style, filter, search, scroll and focused item, including across skill-to-skill jumps. On deep links without history, offer a named parent and Universe. Adopt these rules without breaking established URLs, refresh, `/join/` and `/invite/` links or `activity` targets. Permission checks are unchanged. Prototype demonstrates hash links, direct entry and explicit hierarchy return, **not** production route compatibility or scroll restoration.

## Athlete experience

| Screen | Hierarchy and interactions | Adapts / edge cases |
|---|---|---|
| **Universe** | Athlete at center, identity and verified current all-around if sourced. Put the current focus and Log practice within easy reach; retain quick access to My skills, Notifications, and Celebrations. Six event planets for this curriculum via catalog identity. Each planet is one named destination with an event target/checklist count and recent verified achievement where available. Brightness is decoration tied to the same sourced indicator, not a second metric. | Phone: compact map plus direct list path; for large text, prefer list over clipped labels. Tablet/desktop: map next to focus and recent achievement, with list parity. Rec center shows program rather than level; unknown/all-around or target use the [fallback](../curriculum-and-evidence.md#ring-gate) text (“All-around level not verified” / “View requirements”) rather than emptiness or 0%. |
| **Event sky → named family** | Event title and checklist access, event search, families, then one focused graph at a time. List switch retains view context and content parity. Search across the event with matching labels, event and family breadcrumbs, status and safety indicators, and write-in/vault-level identity where relevant. Keep optional current-focus and status filters; no locked nodes. | At real 31–43 cards/event, start with named clusters and one bounded family; reveal cross-family links on focus/selection in the skill page. Stable layout IDs/anchors per version; never reshuffle based on progress or date. Show uncategorized skills under “More skills.” Use bounded detail level and optional zoom/pan only if tested at scale, with explicit zoom/reset and no mandatory drag. On low power or high text scale use native list. Unreviewed families/edges can be absent without hiding catalog skills. |
| **Individual skill & progress** | Header: skill title, event/family, stage + dated sign-off summary if verified; clearly separate “With coach” and “Coach focus.” Then: catalog description/media, “Where it counts,” requirements/criteria only when supported, personal stage actions, dated evidence, shared note/goals as appropriate, and related skill links in both directions. `leads_to` is descriptive; “Formal prerequisites” only for validated policy, never extrapolated. | Phone: single column, actual progress controls before supplemental details; tablet/desktop second column for related skills/shared notes. Prescribed vaults list distinct level actions, no single gold badge if it conflates multiple levels; default deep link focuses correct level. Deleted shared note → announce note unavailable and focus skill; former curriculum → read-only history and “Browse current skills.” |
| **History and celebrations** | Current state first. Optional past date or two comparable points, same graph coordinates, date and curriculum displayed; only use reliable scoped evidence. Always provide list/text comparison. Keep the existing milestones page. Approved future achievements may trigger one short, opt-out-friendly animation plus durable text. | No known snapshot → “No verified record for this date,” not a sea of unstarted stars. Different curriculum versions → separate summaries, no synthetic difference. Never replay a celebration on page load. Revoked approval must never display as current; any historic record must be labeled. |

### Assessment and encouragement

| Competitive record | Rec equivalent (not competition) | Proposed mark and wording |
|---|---|---|
| No saved stage: Not started | Not started | Static outlined star; a missing historical record uses “Unknown,” not the same glyph. |
| `learn`: Learning | Introduced | Outline with small internal sparkle, optionally a single soft twinkle; text always visible. |
| `prac`: Practicing | Learning | Filled star with restrained glow; not evidence of a dated practice or readiness. |
| Verified current `comp`: Competing | Star Skill | Gold with check and the existing, mode-specific signed label. Request copy approval for “Competition-ready”; keep it out until stakeholders resolve the distinction. Protected guardians and linked coaches already sign with PIN, so only demonstrate coach-issued examples in the prototype and do not misdescribe production as coach-exclusive. Legacy Rec approvals remain read-only and do not turn into Competitive gold. |

Supervision uses dashed **outer** ring plus “With coach”; training focus uses text/flag; neighbor/exploration emphasis is neither. Do not make gold available through self-report, reward taps, or practice entries. Never use rank, public comparisons, streaks, punitive losses, or urgency tied to injury/rest. A participation recap, if separately approved, can say “Practiced in 8 of the last 10 weeks”; no judgment for missing weeks. Celebrations may eventually recognize first verified event sign-off, family completion and verified advancement, each requiring an approved rule and dated evidence. See [criteria and gates](../curriculum-and-evidence.md).

## Parent and coach surfaces

| Role | Proposed primary reading order | Preservation and exclusions |
|---|---|---|
| Parent | Family → child selector/cards and Inbox → one child summary (program, documented checklist progress, recent confirmed achievement, current focus, notes, dated practice/history if available) → optional child sky. | Existing profile controls, PIN, approvals, access/invites and managed practice stay available in conventional sections. No comparison between children. If insufficient dated evidence, show current progress and dates, not computed trend. |
| Coach | Roster / category / group → choose gymnast → searchable assessment list or adaptive table with variant, stage and date → review individual sign-off → existing PIN/action and explicit outcome. Separately: group Work → preview eligible members, exclude absences, verify selections, get per-gymnast results. | Keep stage/approval, shared notes, private coach context, group focus and practice distinct. No coach-only access to child dashboard/activity by proxy; preserve active-link scope. Show relationships in optional context, never force graph for assessment. Tablet/desktop keep roster/filter adjacent when space permits; phone stack filters → list → individual controls. |

## Operational and recovery states

- **Loading/partial:** label chosen athlete and surface; skeleton for shape, `role=status` for wait or partial completion. Keep independently loaded current facts; show what failed and “Try again.” No sample fallback in live screens.
- **Empty:** “No coach focus yet,” “No assessments recorded,” or “No results” with a plain next option; absence is not a failure or prompt to train. Never use guest state in place of a failed signed-in fetch.
- **Editing/success:** keep selected skill, curriculum and vault level in the action summary. Use “Practice recorded,” “Stage saved,” or “Adult sign-off added” only on confirmed response. Draft only the existing scope; leave child stage unavailable for signed, legacy, or Rec entries with explicit reason. No optimistic gold.
- **Conflicts/denial:** re-read permission on submit; stale versions show current record and preserve safe input if allowed. On 401 or expired child session return to auth or the existing handoff safely; on 403 or revoked link show no personal content. Never show a coach-private note in a guardian/child fallback or change roles via a demo-like switch.
- **Offline:** shell may load; say account data requires a connection. Offer Retry; no private cache or queued sign-off implied. Guest mode keeps its existing local behavior and is labeled separately.
