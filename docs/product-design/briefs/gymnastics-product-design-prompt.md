# Product Design Initiative — Gymnastics Universe

## 1. Assignment and authority

Act as the Product UX/UI Designer for the existing gymnastics skills tracking application. Load and use the installed UI/UX Pro Max skill as a supporting design resource. Inspect the existing OpenCode configuration and repository conventions before proceeding.

The application currently operates as a PWA for students, parents and coaches. Its existing functionality is considered sound. Future iOS and Android clients are planned using a multiplatform strategy. Modernize the product experience without rewriting the application or compromising existing functionality.

This document consolidates the approved conceptual direction and subsequent refinements. It supersedes conflicting earlier design prompts. It authorizes discovery, design, documentation and isolated prototyping, not production implementation, backend migrations or deployment.

## 2. Product vision and independent identity

Evolve the application from a skills tracking tool into a gymnastics development experience. Draw inspiration from Duolingo's engaging interactions and Lumosity's personal development presentation, without copying their branding or interfaces.

The product is independent of any third-party gym, club or training program. Do not reference or imply affiliation with third-party gym brands in design materials, interfaces, prototypes, examples or marketing. The space metaphor is an independent design direction. Universe, Galaxy, Orbit, Constellation and Star may be used descriptively; do not establish an official product name without stakeholder approval.

Create an engaging, exploratory, encouraging, polished and age-appropriate experience that remains credible for older athletes, parents and professional coaches. Gymnastics development is nonlinear, personal and coach-guided.

## 3. Discovery and functional baseline

- Read repository and workspace instructions, existing design decisions and current work status.
- Inspect frontend framework, routes, styling, components, PWA capabilities, API contracts and relevant data models.
- Run the application locally and inspect representative student, parent and coach workflows at mobile, tablet and desktop sizes.
- Inventory current functionality, assessment states, permissions, skill classifications, curriculum advancement rules, historical records and available media.
- Review the applicable NGA curriculum handbook and record its version where available. Distinguish verified requirements from assumptions; request missing sources rather than inventing rules.
- Capture representative screenshots with synthetic or appropriately authorized data; protect minors' information.
- Identify reusable components, accessibility issues and technical constraints.
- Create a functionality traceability matrix mapping existing capabilities to proposed screens. Classify changes as visual, interaction, information architecture, new functionality or architectural changes. The last two require separate approval.

Preserve authentication, authorization, assessment workflows, proficiency semantics, API contracts, data integrity and operational capabilities. Do not silently remove existing functionality.

## 4. Mandatory experience architecture

The three complementary experience layers are Universe, Constellations and Skill Relationships. The navigation hierarchy is:

```text
Universe (athlete home)
  → Event planet / event sky
    → Named skill constellation
      → Individual skill star / relationships
        → Personal progress and assessment
```

This is a navigation hierarchy, not a mandatory learning sequence. Allow direct exploration, back navigation, revisiting and movement between related skills. Event skies and named families belong to the constellation layer.

## 5. Universe — athlete home

Place the athlete conceptually at the center of their own universe, showing the authoritative current all-around level. For the current boys program, represent six events as planets: floor exercise, pommel horse, still rings, vault, parallel bars and horizontal bar. Verify terminology and supported categories in the existing application. Avoid hardcoding assumptions that prevent future support for other disciplines.

Each planet should have a ring showing progress toward the next applicable event level. Planets become brighter or more visually developed as proficiency increases. Selecting a planet opens its event sky.

Progress must reflect actual curriculum and existing advancement logic, including required skills, alternatives and assessment rules. Do not average event levels to derive all-around level or assume every skill must be mastered for advancement. If a meaningful percentage cannot be derived, propose an honest alternative and document the gap.

Show recent verified achievements and coach-assigned focus where supported. Explore orbital layouts, celestial imagery and progress rings without compromising readability or usability.

## 6. Constellations — nonlinear event exploration

Each event sky contains named skill families represented as constellations. Skills are stars and lines represent validated developmental relationships. Illustrative families include the roundoff arc, handstand family, circles and rolls; validate actual membership with coaches and curriculum specialists.

Allow multiple concurrent development paths, independent skills, overlapping families and cross-family relationships. Do not impose a linear ladder or artificial locking rules. Keep node positions stable enough for athletes to recognize their own sky over time.

Design for realistic skill inventories using progressive disclosure, clustering, focused subgraphs, search, filters, zoom/pan and semantic zoom as appropriate. Provide an accessible list alternative and consider touch targets, small screens and lower-powered devices. Avoid showing every edge simultaneously if it harms clarity.

## 7. Skill Relationships — domain model and individual skill

Distinguish four independent dimensions:

1. Curriculum classification: where a skill counts under the applicable NGA curriculum.
2. Developmental relationships: how skills support or lead to other skills.
3. Individual proficiency: athlete-specific assessment and practice status.
4. Safety classification: applicable supervision requirements.

Use the approved conceptual directed relationship name `leads_to`, not `unlocks`. Example (illustrative, pending coach review): cartwheel → roundoff → roundoff rebound. A skill may have multiple incoming and outgoing relationships. A connection does not establish a mandatory prerequisite, training readiness or permission to attempt another skill.

Start with `leads_to`; consider extensibility for `prerequisite_for`, `supports`, `related_to` and `alternative_to` only where justified. Clearly distinguish their semantics. A conventional relational model may be sufficient; do not mandate a graph database.

Draft relationships from the handbook and coaching references where available. Record source, curriculum version and review status. Distinguish official curriculum requirements from coaching-style-dependent progressions. Require qualified coach validation before treating relationships as authoritative. Document proposal, review, approval and maintenance workflows.

Selecting a star opens its individual skill experience: description, current proficiency, curriculum classification, assessment criteria/history, coach feedback, personal progress, goals, media, related skills, established prerequisites, safety indicators and coach-assigned focus, where supported. Allow navigation to related skills and return to the broader sky.

Connected stars represent related development; highlighted adjacent stars represent exploration opportunities; coach-assigned stars represent explicit training focus. Never infer readiness from adjacency or illumination. Distinguish formal prerequisites from developmental links.

## 8. Star states and safety

Map the following desired visual language to the actual assessment model:

| State | Appearance |
|---|---|
| Not started | Faint outlined star |
| Learning | Dim twinkle |
| Practicing | Steady glow |
| Competition-ready | Gold star |

Learning and practicing may be self-reported only where existing permissions allow. Competition-ready gold remains coach-only, enforced by existing authorization rules. Do not equate mastery and competition readiness if the application distinguishes them. Do not create alternative ways to earn gold.

Use labels, shapes and icons in addition to color or motion. Provide reduced-motion alternatives.

Use a dashed outer ring and explicit “With coach” label for skills requiring appropriate supervision. Safety metadata is independent of proficiency, including gold status. Coaches must validate safety classifications. Absence of a marker must not imply permission to practice independently. Do not infer safety from difficulty or curriculum level.

The platform tracks and communicates development; it is not an autonomous gymnastics instruction system. Do not encourage unsupervised attempts, unsafe progression or training through injury.

## 9. Meaningful rewards and history

Celebrate first coach-approved gold stars on an event, completed constellations, verified event/all-around advancement and meaningful personal milestones. When a defined family is completed, illuminate its shape with a brief animation; optionally use existing animated skill clips where appropriate.

Define family completion with coaches, accounting for optional and alternative skills. Do not assume every associated skill must be competition-ready unless that is the approved criterion. Celebrations must reflect actual achievement, not taps or arbitrary activity.

No leaderboards or public comparisons between children. Athletes see their own sky; authorized parents and coaches retain appropriate access. Respect minors' privacy.

If practice consistency is displayed, prefer non-punitive weekly or longer-term participation summaries (e.g., practiced 8 of the last 10 weeks). Avoid daily streaks, loss mechanics or pressure during rest, injury, holidays and breaks. New practice logging or reward functionality requires separate approval.

Design historical comparisons such as last season versus now, selected assessment dates or a time-based animation of the sky filling in. Use reliable dated assessment records; never fabricate historical states. Keep layouts comparable across time and account for curriculum changes. Document any missing historical data as a separate proposal.

## 10. Role-specific experience

Students: prioritize personal exploration, visual progress, encouragement, skill discovery, age-appropriate interaction and coach feedback. The three-layer experience is the primary initial design focus.

Parents: emphasize understandable development summaries, recent achievements, trends, areas of focus and coach feedback. Reuse underlying visualizations where useful without requiring game-like navigation.

Coaches: prioritize efficient assessments, student/group management, accurate proficiency information, relationship context and established operational workflows. Retain tables, lists, filters and conventional controls where more effective. Preserve role boundaries and authorization.

## 11. Visual design and accessibility

Develop a distinctive, friendly but professional visual identity. Explore cohesive celestial imagery, typography, semantic colors, tactile components, spatial visualization, progress indicators, purposeful transitions and restrained celebrations. Avoid generic administrative aesthetics in the student experience, excessive decoration, clutter and overly childish presentation.

Establish platform-independent design tokens, typography, spacing, component shapes, star anatomy, relationship line styles, iconography, motion, navigation and responsive behavior. Consider light/dark appearance where appropriate. Target WCAG 2.2 AA for web; support keyboard navigation, screen readers, visible focus, contrast, touch interaction, reduced motion and non-spatial alternatives.

## 12. Cross-platform strategy

Design for desktop web, mobile PWA, future iOS and Android. Separate portable design specifications from framework-specific implementation. Identify directly reusable components versus platform-specific components, native interaction conventions and browser limitations. Do not choose a new framework or production visualization dependency without Architecture Agent evaluation and approval.

## 13. Design exploration and prototype

Develop two or three coherent visual directions within the mandatory Universe/Constellations/Relationships architecture. Vary presentation, spatial organization and interactions, not the agreed conceptual hierarchy.

Prioritize an isolated, polished mobile-first interactive browser prototype using synthetic data. Demonstrate:

- Six event planets, event progress rings and central all-around level.
- Navigation into event skies and multiple named constellations.
- Nonlinear exploration, branching relationships and four star appearances.
- Individual skill details, related-skill navigation, assessment history and progress.
- Coach-only gold status, supervision marker and coach-assigned focus (simulated, not actual authorization changes).
- Constellation completion celebration and historical comparison.
- Returning to the broader constellation and universe.
- Representative parent progress and coach assessment views.

Clearly label illustrative curriculum values, unverified relationships and hypothetical features. Do not integrate prototypes into production routes. Validate rendered screens and interactions using available browser tooling. Explain limitations if interactive prototyping is not feasible; do not silently substitute static descriptions.

## 14. Persistent design workspace

Use the existing `docs/product-design/` workspace or its repository-specific equivalent. Read its README and AGENTS instructions first. Reconcile existing documents rather than creating competing sources of truth. Suggested structure:

```text
docs/product-design/
  README.md
  AGENTS.md
  product-vision.md
  user-personas.md
  ux-audit.md
  information-architecture.md
  design-system.md
  interaction-patterns.md
  accessibility.md
  gamification-guidelines.md
  cross-platform-strategy.md
  functionality-traceability.md
  implementation-roadmap.md
  experiences/
    universe.md
    constellation.md
    skill-relationships.md
    student-progress.md
    parent-experience.md
    coach-experience.md
  decisions/
  concepts/
  prototypes/
  reviews/
```

Adapt to existing conventions. Store executable prototypes in an isolated location appropriate to the repository and link them from the workspace. Record approved decisions, proposals, rejected alternatives, open questions, curriculum sources, relationship validation, safety classifications, completion criteria, assessment mappings, data gaps and implementation status. Do not treat proposed designs as approved.

Maintain README as the entry point: current phase, completed work, canonical documents, prototype viewing instructions, outstanding decisions and next assignment. Update it before ending each design session. Preserve continuity across agents and sessions.

## 15. Roadmap and handoff

1. Discovery: audit, inventory, journeys and constraints.
2. Experience design: Universe, Constellations and Relationships specifications.
3. Visual exploration: concepts and stakeholder prototypes.
4. Stakeholder and coach approval: visual direction and domain validation.
5. Architecture Agent: technical feasibility, data requirements, visualization, performance, accessibility and cross-platform implications.
6. Plan Agent: incremental implementation plan.
7. Build Agent: approved design system and limited pilot.
8. Review Agent: visual fidelity, accessibility and functional regression.
9. Incremental PWA modernization and future mobile adaptation.

For this assignment complete phases 1–3 as feasible. Do not proceed to production implementation. Persist partial work and document remaining tasks if the session cannot complete the scope.

## 16. Deliverables and acceptance

Provide an existing UX audit, experience specifications, visual concepts, isolated interactive prototype where feasible, initial design system, functionality traceability matrix, cross-platform considerations, curriculum and data gaps, relationship validation workflow, safety and completion criteria, implementation roadmap, outstanding decisions and prototype viewing instructions.

Identify verified facts versus assumptions and blockers. Recommend the next assignment and responsible agent. Keep production functionality unchanged.

**Guiding principle: Every verified skill makes the athlete's universe brighter. The athlete's journey is personal, nonlinear, coach-guided and grounded in meaningful gymnastics development.**
