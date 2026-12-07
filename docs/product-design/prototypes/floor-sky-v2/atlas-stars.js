/* Orbit Atlas component study. Geometry and inks: briefs/architect-brief/Style.svg. */
window.ATLAS_STARS = (() => {
  'use strict';

  // The reference path translated from (25, 20) to its centre at (0, 0).
  const point = 'M0 -7l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z';
  const referenceContour = 'M25 20L60 10L85 40L60 65L20 60Z';

  function starParts(stage) {
    const mark = stage === 'learn' ? '<circle class="atlas-star-spark" cx="7" cy="-5" r="1.45"/>' : '';
    return `<path class="atlas-star-point" d="${point}"/>${mark}`;
  }

  function glyph(stage = 'none', { supervision = false } = {}) {
    const ring = supervision ? '<circle class="glyph-ring" cx="12" cy="12" r="11"/>' : '';
    const halo = stage === 'none' ? ''
      : `<circle class="atlas-star-halo" r="11" fill="url(#atlas-halo-${stage})"/>`;
    // The signed star is the larger solid silhouette. Keep the halo and box
    // fixed, and retain clearance when the independent supervision ring is shown.
    const scale = stage === 'comp' ? (supervision ? 1.12 : 1.26)
      : stage === 'prac' ? (supervision ? 1.03 : 1.14)
      : (supervision ? 1.14 : 1.22);
    return `<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ring}<g class="atlas-star atlas-star--${stage}" transform="translate(12 12)">${halo}<g transform="scale(${scale})">${starParts(stage)}</g></g></svg>`;
  }

  // Perimeter order is geometric (the convex hull), never the member/rule order.
  function hull(points) {
    const sorted = [...points].sort(([ax, ay], [bx, by]) => ax - bx || ay - by);
    const half = list => {
      const edge = [];
      for (const point of list) {
        while (edge.length > 1) {
          const [ax, ay] = edge[edge.length - 2];
          const [bx, by] = edge[edge.length - 1];
          if ((bx - ax) * (point[1] - ay) - (by - ay) * (point[0] - ax) > 0) break;
          edge.pop();
        }
        edge.push(point);
      }
      return edge.slice(0, -1);
    };
    return [...half(sorted), ...half(sorted.reverse())];
  }

  function region(points, stages, status) {
    let outline = '';
    if (status && points.length >= 3) {
      const edge = hull(points);
      const centre = edge.reduce(([sx, sy], [x, y]) => [sx + x / edge.length, sy + y / edge.length], [0, 0]);
      const padded = edge.map(p => p.map((value, axis) => (value + (value - centre[axis]) * .13).toFixed(1)).join(','));
      outline = `<polygon class="atlas-contour atlas-contour--${status}" points="${padded.join(' ')}"/>`;
    }
    const stars = points.map(([x, y], index) => {
      const stage = stages[index];
      const scale = stage === 'comp' ? .61 : stage === 'prac' ? .54 : .59;
      return `<g class="atlas-star atlas-star--${stage}" transform="translate(${x} ${y}) scale(${scale})">${starParts(stage)}</g>`;
    }).join('');
    return `<svg viewBox="0 0 96 36" aria-hidden="true" focusable="false">${outline}${stars}</svg>`;
  }

  function frame(status) {
    // Chamfer the enclosing contour rather than crossing responsive skill labels.
    return `<svg class="atlas-family-frame" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path class="atlas-contour atlas-contour--${status}" d="M4 1H96L99 4V96L96 99H4L1 96V4Z" vector-effect="non-scaling-stroke"/>
    </svg>`;
  }

  function award() {
    return `<svg class="glyph atlas-award-icon" viewBox="14 5 77 66" aria-hidden="true" focusable="false">
      <path class="atlas-contour atlas-contour--gold" d="${referenceContour}" vector-effect="non-scaling-stroke"/>
      <g class="atlas-star atlas-star--comp" transform="translate(54 38) scale(2.3)">${starParts('comp')}</g>
    </svg>`;
  }

  return { glyph, region, frame, award };
})();
