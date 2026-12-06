# Interface conventions

This change extends the existing application identity; it does not replace it.

## Typography and palette

Self-hosted Nunito is the application typeface. Use strong sentence-case
headings and plain action labels.

Existing palette roles:

| Role | Color |
|---|---|
| Navy text and primary actions | `#192c46` |
| Page background | `#faf7f0` |
| White surfaces | `#ffffff` |
| Secondary text | `#536777` |
| Focus background | `#fff1d8` |
| Keyboard focus | `#2760b3` |

Apparatus colors come from the gymnastics catalog and identify apparatuses,
not assessment permissions.

## Child practice board

Operate surface: a gymnast checks focus and recent skill changes, then either
opens the exact skill or logs practice. Keep the header compact; omit profile
editing fields. Do not place the full activity stream or achievement list on
the overview.

Use full-width, left-aligned expandable apparatus rows and separate navigation
rows for Notifications and Celebrations. Avoid nesting decorative cards. Keep
active practice distinct from adult-assessed progress in labels and controls.
Use Lucide icons for new controls.

Skill thumbnails may reuse the existing catalog drawings. Person references use
the local DiceBear Bottts avatar component, with role avatars for intentionally
anonymous references.

Support narrow mobile widths, visible focus, semantic expanded states,
reduced-motion preferences, and at least 44px primary touch targets.

Skill navigation must reveal filtered destinations, focus them after rendering,
and keep them below sticky navigation. Back restores the expanded apparatus
and reading position. Missing or previous-program targets need an explicit,
non-destructive fallback.

## Coach forms

Use Category consistently. Select program type when creating a category;
groups show the inherited program as information. Group previews show
checkboxes, exclusion reasons, a selected count and per-gymnast outcomes.
Stage updates and practice logging are separate actions.
