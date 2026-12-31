/* A chart appearing step by step.
 *
 * steps (chart.animation): [{ length, draw?: [part], show?: [part], notes?: [note id] }], one after another
 *   draw    lines of the part grow from the left, its dots appear as the line reaches them, the rest of it fades in
 *           A line with data-delay runs that many px behind: an average that has to wait for the years after it
 *   show, notes   fade in
 *   length  relative to the others. A step with nothing in the chart (no trend, notes off) is left out
 *   A part is everything with its data-part, and what comes along with it: data-with
 *
 * animator(svg, steps) → { at(t) }   t from 0 to 1; 1 puts everything back exactly as it was.
 *                                    Works on the live infographic and on the exported one
 */
export function timeline(steps) {
  const total = steps.reduce((sum, s) => sum + s.length, 0);
  let at = 0;
  return steps.map(s => ({ ...s, from: at / total, to: (at += s.length) / total }));
}

export const pointsOf = d => [...d.matchAll(/[ML]\s*(-?[\d.]+)[ ,](-?[\d.]+)/g)].map(m => [+m[1], +m[2]]);

// The part of a line up to x, null when it has not started.
export function cutLine(points, x) {
  if (x <= points[0][0]) return null;
  const next = points.findIndex(p => p[0] > x);
  if (next < 0) return points;
  const [a, b] = [points[next - 1], points[next]], k = (x - a[0]) / (b[0] - a[0]);
  return [...points.slice(0, next), [x, a[1] + (b[1] - a[1]) * k]];
}

const ATTRIBUTES = ['d', 'display', 'opacity'];
const ease = p => p * p * (3 - 2 * p);
const put = (el, name, value) => { if (value === null) el.removeAttribute(name); else el.setAttribute(name, value); };

export function animator(svg, steps) {
  const all = selector => [...svg.querySelectorAll(selector)];
  const ofPart = part => all(`[data-part="${part}"], [data-with="${part}"]`).filter(el => !el.closest('[data-dv-annotation]'));
  const found = steps.map(s => {
    const drawn = (s.draw ?? []).flatMap(ofPart), lines = drawn.filter(el => el.localName === 'path').map(el => ({ el, points: pointsOf(el.getAttribute('d')), delay: +el.getAttribute('data-delay') }));
    const dots = drawn.filter(el => el.localName === 'circle').map(el => ({ el, x: +el.getAttribute('cx') }));
    const xs = [...lines.flatMap(l => l.points.map(p => p[0])), ...dots.map(d => d.x)];
    return {
      length: s.length, lines, dots, first: Math.min(...xs), last: Math.max(...xs),
      along: drawn.filter(el => !['path', 'circle'].includes(el.localName)),
      fading: [...(s.show ?? []).flatMap(ofPart), ...(s.notes ?? []).flatMap(id => all(`[data-dv-annotation="${id}"]`))],
    };
  }).filter(s => s.lines.length + s.dots.length + s.along.length + s.fading.length);
  const own = found.flatMap(s => [...s.lines.map(l => l.el), ...s.dots.map(d => d.el), ...s.along, ...s.fading])
    .map(el => [el, ATTRIBUTES.map(name => el.getAttribute(name))]);
  const timed = timeline(found);

  return {
    at(t) {
      own.forEach(([el, values]) => ATTRIBUTES.forEach((name, i) => put(el, name, values[i])));
      if (t >= 1) return;
      for (const s of timed) {
        const p = Math.max(0, Math.min(1, (t - s.from) / (s.to - s.from)));
        if (p === 1) continue;
        const x = s.first + (s.last - s.first) * p;
        s.lines.forEach(({ el, points, delay }) => {
          const cut = p > 0 && cutLine(points, x - delay);
          if (cut) el.setAttribute('d', `M${cut.map(q => q.join(',')).join('L')}`); else el.setAttribute('display', 'none');
        });
        s.dots.forEach(d => { if (p === 0 || d.x > x) d.el.setAttribute('display', 'none'); });
        s.along.forEach(el => el.setAttribute('opacity', ease(Math.min(1, p * 6))));
        s.fading.forEach(el => el.setAttribute('opacity', ease(p)));
      }
    },
  };
}
