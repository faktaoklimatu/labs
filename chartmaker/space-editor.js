/* The spaces of the infographic, shown in it and changed by dragging.
 *
 * spaceEditor(canvas, { get, set, reset }) → { show(areas or null, { width, height }) }
 *   get(path), set(path, value) and reset(path) a space of the current format; set and reset redraw
 *   areas   [{ kind, path, x, y, w, h, axis: 'x' | 'y', sign }] in px of the format.
 *           sign: 1 when dragging right or down makes the space bigger, -1 when smaller.
 *           Without a path it is only shown
 * With Alt the opposite side changes too; a double click puts the generated value back.
 */
const OPPOSITE = [['padding.top', 'padding.bottom'], ['padding.left', 'padding.right'], ['chart.left', 'chart.right'], ['gaps.subtitle', 'chart.bottom']];
const oppositeOf = path => OPPOSITE.filter(pair => pair.includes(path)).map(([a, b]) => a === path ? b : a)[0];
const MIN = 8;   // px on the screen: a space of 0 can still be grabbed

export function spaceEditor(canvas, { get, set, reset }) {
  const layer = canvas.appendChild(Object.assign(document.createElement('div'), { className: 'cm-areas ui' }));
  const tag = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'cm-tag ui', hidden: true }));
  let shown = [], dragging = false;

  function point(e, area) {
    const pair = e.altKey && oppositeOf(area.path), other = pair && shown.find(a => a.path === pair);
    tag.textContent = [area, other].filter(Boolean).map(a => `${a.label} ${get(a.path)}`).join(', ');
    Object.assign(tag.style, { left: `${e.clientX + 14}px`, top: `${e.clientY + 14}px` });
    tag.hidden = false;
  }

  function show(areas, { width, height } = {}) {
    shown = areas ?? [];
    if (!areas && !dragging) tag.hidden = true;
    const scale = canvas.clientWidth / width;
    layer.replaceChildren(...shown.map(a => {
      const d = Object.assign(document.createElement('div'), { className: `cm-area cm-area--${a.kind}` });
      const size = a.axis === 'x' ? 'w' : 'h', thin = a.path ? Math.max(0, MIN - a[size] * scale) : 0;
      Object.assign(d.style, {
        left: `${a.x / width * 100}%`, top: `${a.y / height * 100}%`,
        width: `calc(${a.w / width * 100}% + ${a.axis === 'x' ? thin : 0}px)`, height: `calc(${a.h / height * 100}% + ${a.axis === 'y' ? thin : 0}px)`,
        ...(thin && a.sign < 0 && { [a.axis === 'x' ? 'marginLeft' : 'marginTop']: `${-thin}px` }),
      });
      if (!a.path) return d;
      d.dataset.space = a.path;
      if (a.w * scale > 18 && a.h * scale > 11) d.textContent = get(a.path);
      d.classList.add(`cm-area--${a.axis}`);
      d.onmousemove = e => { if (!dragging) point(e, a); };
      d.onmouseleave = () => { if (!dragging) tag.hidden = true; };
      d.ondblclick = () => reset(a.path);
      d.onmousedown = e => start(e, a, scale);
      return d;
    }));
  }

  function start(e, area, scale) {
    if (e.button) return;
    e.preventDefault();
    const pair = oppositeOf(area.path), was = get(area.path), wasPair = pair && get(pair);
    const at = m => (area.axis === 'x' ? m.clientX : m.clientY), from = at(e);
    const cursor = document.body.classList;
    dragging = true;
    const move = m => {
      const d = Math.round((at(m) - from) / scale) * area.sign, next = v => Math.max(0, Math.min(1000, v + d));
      if (get(area.path) !== next(was)) set(area.path, next(was));
      if (pair && get(pair) !== (m.altKey ? next(wasPair) : wasPair)) set(pair, m.altKey ? next(wasPair) : wasPair);
      point(m, area);
    };
    const up = () => {
      removeEventListener('mousemove', move);
      removeEventListener('mouseup', up);
      cursor.remove('cm-resizing-x', 'cm-resizing-y');
      dragging = false;
      tag.hidden = true;
    };
    cursor.add(`cm-resizing-${area.axis}`);
    addEventListener('mousemove', move);
    addEventListener('mouseup', up);
  }

  return { show };
}
