/* Moving a chart's notes, their arrows and its legend by hand.
 *
 * A move: { text?: [dx, dy], start?: [dx, dy], target?: [dx, dy], curve? }, px in the format's own size
 *   text    from where the chart puts the note
 *   start   the arrow's start, from the note's position (so it goes along with the note)
 *   target  the arrow's head, from the point it shows
 *   curve   the bend, as in dataviz.arrow
 * All of it is relative: when the years or spaces change, the note still sits by what it is about.
 *
 * annotate(g, list, place, moves, theme)   dataviz.annotations with the moves; every note has an id and `at`
 * noteMover(canvas, { get, set, legend }) → { show(textId) }   handles for the selected note, or the legend
 *   get(id) → its move, set(id, move): keeps it and redraws; legend: { get() → [x, y], set([x, y]) }
 */
export function annotate(g, list, place, moves, theme) {
  const dv = window.dataviz;
  const px = ([x, y], [dx, dy] = [0, 0]) => ({ x: `${x + dx}px`, y: `${y + dy}px` });
  dv.annotations(g, list.map(a => {
    const m = moves[a.id];
    if (!m) return a;
    const [dx, dy] = m.text ?? [0, 0], at = dv.place(place, a.at), moved = [at[0] + dx, at[1] + dy];
    return {
      ...a, at: px(moved),
      ...(a.start && { start: px(dv.place(place, a.start), m.text) }),
      ...(a.target && m.target && { target: px(dv.place(place, a.target), m.target) }),
      ...(a.target && m.start && { from: 'free', start: px(moved, m.start) }),
      ...(m.curve && { curve: m.curve }),
    };
  }), place, {}, theme);
  list.forEach(a => g.select(`[data-dv-annotation="${a.id}"]`).attr('data-part', a.part ?? null).attr('data-with', a.with ?? null));
}

const LABELS = { legend: 'Posunout legendu', text: 'Posunout poznámku', start: 'Začátek šipky', c1: 'Ohyb šipky', c2: 'Ohyb šipky', target: 'Hrot šipky' };
const add = ([x, y], [dx, dy]) => [Math.round((x + dx) * 10) / 10, Math.round((y + dy) * 10) / 10];

export function noteMover(canvas, { get, set, legend }) {
  const layer = canvas.appendChild(Object.assign(document.createElement('div'), { className: 'cm-handles' }));
  let id = null, ofLegend = false;

  const nodeOf = () => (ofLegend ? canvas.querySelector('[data-legend]') : id && canvas.querySelector(`[data-dv-annotation="${CSS.escape(id)}"]`));

  function show(textId) {
    layer.replaceChildren();
    id = textId?.startsWith('note-') ? textId.slice('note-'.length) : null;
    ofLegend = !!textId?.startsWith('legend-');
    const node = nodeOf();
    if (!node) { id = null; return; }
    const m = node.getScreenCTM(), o = canvas.getBoundingClientRect();
    const at = ([x, y]) => [x * m.a + m.e - o.left, y * m.d + m.f - o.top];
    const box = (ofLegend ? node : node.querySelector('text')).getBBox(), arrow = node.querySelector('.dv-arrow')?.__dvArrow;
    const [gx, gy] = at([box.x + box.width / 2, box.y + box.height]);
    const handles = [[ofLegend ? 'legend' : 'text', [gx, gy + 16]]];
    if (arrow) {
      const [start, c1, c2, target] = [arrow.start, arrow.c1, arrow.c2, arrow.target].map(at);
      const line = (p, q) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>`;
      layer.innerHTML = `<svg>${line(start, c1)}${line(target, c2)}</svg>`;
      handles.push(['c1', c1], ['c2', c2], ['start', start], ['target', target]);
    }
    layer.append(...handles.map(([kind, [x, y]]) => {
      const h = Object.assign(document.createElement('div'), { className: `cm-handle cm-handle--${ofLegend ? 'text' : kind}`, title: LABELS[kind], textContent: ['text', 'legend'].includes(kind) ? '✥' : '' });
      Object.assign(h.style, { left: `${x}px`, top: `${y}px` });
      h.dataset.handle = kind;
      return h;
    }));
  }

  layer.addEventListener('mousedown', e => {
    const kind = e.target.dataset?.handle, node = nodeOf();
    if (!kind || !node) return;
    e.preventDefault();
    const scale = node.getScreenCTM().a, was = ofLegend ? legend.get() : get(id) ?? {}, note = id;
    const arrow = node.querySelector('.dv-arrow')?.__dvArrow, text = node.__dvAnnotation?.text;
    canvas.classList.add('cm-dragging');
    const move = m => {
      const d = [(m.clientX - e.clientX) / scale, (m.clientY - e.clientY) / scale];
      if (kind === 'legend') { legend.set(add(was, d)); return; }
      const next = { ...was };
      if (kind === 'text' || kind === 'target') next[kind] = add(was[kind] ?? [0, 0], d);
      else if (kind === 'start') next.start = add([arrow.start[0] - text[0], arrow.start[1] - text[1]], d);
      else next.curve = ['c1', 'c2'].map(c => window.dataviz.arrow.toCurve(arrow.start, arrow.target, c === kind ? add(arrow[c], d) : arrow[c]));
      set(note, next);
    };
    const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); canvas.classList.remove('cm-dragging'); };
    addEventListener('mousemove', move);
    addEventListener('mouseup', up);
  });

  // Arrow keys: 1 px, with Shift 10.
  addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d || !(id || ofLegend) || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(document.activeElement?.tagName)) return;
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    if (ofLegend) { legend.set(add(legend.get(), [d[0] * step, d[1] * step])); return; }
    const was = get(id) ?? {};
    set(id, { ...was, text: add(was.text ?? [0, 0], [d[0] * step, d[1] * step]) });
  });

  return { show };
}
