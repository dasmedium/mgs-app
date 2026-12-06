# My Gymnastics Skills

## Platform and stack

Mobile-first web application, with desktop support. React/TypeScript and Vite;
Fastify API; PostgreSQL persistence. Docker Compose serves the local application.

## Users and jobs

- Gymnasts view their own focus, shared notes, assessed progress and achievements.
- Competitive gymnasts can log which skills they practiced on a given date.
- Guardians manage family profiles and approve program activation with a PIN.
- Actively linked coaches manage groups, assign focus, record practice, and
  assess skills for authorized gymnasts.
- Guest profiles remain local-only and use the existing local PIN behavior.

## Product boundaries

Assessed progress and dated practice are different records. In Competitive
Child View, a gymnast may update unsigned skills between Not started, Learning,
and Practicing; adults alone can approve, change, or remove Competing
sign-offs. Practice logging never signs skills or changes stages.
Groups inherit Rec/Competitive type from their category, but membership never
changes a gymnast's program. Categories are not a second folder hierarchy.

Only reviewed curricula are available; the current published catalog is the
NGA Men's program. The application is not an official NGA form.

Child sessions remain scoped to one gymnast. They must not expose sibling
records, guardian contact details, private coach context, or classmates'
attendance. Returning to Adult View requires server-verified authorization.

## Navigation and history

The family dashboard leads with children, followed by the inbox. The child
overview is a compact practice board rather than a full catalog. My skills is
activity-driven and expands apparatuses in place. Skill links reach the exact
skill, note, or vault-level progress control. Browser Back restores context.

Recent notifications expire from the overview after 30 days. Active group
focus remains until removed or the connection ends. Practice history and earned
achievements do not expire because dashboard activity becomes stale.

## Initial practice scope

Date and practiced skills; individual and selected-group logging. No timers,
repetition counts, scores, automatic assessments or generalized attendance
system. Sessions are append-only pending an explicit correction-ownership policy.
