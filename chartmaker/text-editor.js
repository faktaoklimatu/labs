/* Styling texts straight in the infographic: click a text (all of it), drag over words or double-click one,
 * and a toolbar opens next to it.
 *
 * Without a text under the mouse it picks a part of the chart (data-part): a line, the axes.
 *
 * textEditor(canvas, { colors, change, reset, selected }) → { refresh(), pick(part or null), enable(on) }
 *   canvas   the positioned element holding the infographic's SVG
 *   colors   () → [{ name, label, value }], the chart's colours
 *   change   (selection: { id, from?, to?, words? }, { size | color | bold | italic }) → void, then the SVG is redrawn
 *   reset    (id) → void
 *   selected ({ id, part } or null) → void, on every refresh; id is a text's, part goes with it or stands alone
 *   refresh  to call after every redraw
 */
const AXIS = /^axis-/;

export function textEditor(canvas, { colors, change, reset, selected }) {
  const layer = canvas.appendChild(Object.assign(document.createElement('div'), { className: 'cm-selection' }));
  const bar = canvas.appendChild(Object.assign(document.createElement('div'), { className: 'cm-toolbar ui', hidden: true }));
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Styl textu');
  bar.innerHTML = `
    <div class="cm-swatches"></div>
    <div class="cm-tools">
      <button type="button" data-step="-1" aria-label="Zmenšit">−</button><input type="number" min="4" max="200" step="0.5" aria-label="Velikost textu"><button type="button" data-step="1" aria-label="Zvětšit">+</button>
      <button type="button" data-toggle="bold" aria-label="Tučně"><b>B</b></button><button type="button" data-toggle="italic" aria-label="Kurzíva"><i>I</i></button>
      <input type="color" aria-label="Vlastní barva" title="Vlastní barva"><button type="button" data-reset-text title="Zrušit styl i posun tohoto textu">Reset</button>
    </div>`;
  const sizeInput = bar.querySelector('[type=number]'), colorInput = bar.querySelector('[type=color]');
  let on = false;
  let selection = null;   // { id, index, from, to, words } or { part }; index: which of the elements with this id was clicked

  const texts = id => [...canvas.querySelectorAll('text[data-text]')].filter(t => t.dataset.text === id);
  const current = () => selection?.id && texts(selection.id)[Math.min(selection.index, texts(selection.id).length - 1)];

  // Boxes of the words in px of the canvas, one per row and run.
  function boxes(el, from, to) {
    const origin = canvas.getBoundingClientRect(), out = [];
    const start = from == null ? 0 : el.__words[from][0], end = from == null ? Infinity : el.__words[to][1];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let at = 0, node; (node = walker.nextNode()); at += node.length) {
      const a = Math.max(start - at, 0), b = Math.min(end - at, node.length);
      if (a >= b) continue;
      const range = document.createRange();
      range.setStart(node, a);
      range.setEnd(node, b);
      for (const r of range.getClientRects()) out.push({ x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height });
    }
    return out;
  }

  function wordAt(el, x, y) {
    const origin = canvas.getBoundingClientRect();
    const distance = b => Math.hypot(Math.max(b.x - x + origin.left, 0, x - origin.left - b.x - b.w), Math.max(b.y - y + origin.top, 0, y - origin.top - b.y - b.h));
    return d3.leastIndex(el.__words, (p, q) => distanceOf(p) - distanceOf(q));
    function distanceOf(word) { return d3.min(boxes(el, el.__words.indexOf(word), el.__words.indexOf(word)), distance) ?? Infinity; }
  }

  // The computed style where the selection starts.
  function styleAt(el) {
    const start = selection.from == null ? 0 : el.__words[selection.from][0];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let at = 0, node;
    while ((node = walker.nextNode()) && at + node.length <= start) at += node.length;
    const cs = getComputedStyle((node ?? el.firstChild).parentNode);
    return { size: parseFloat(cs.fontSize), color: d3.color(cs.fill)?.formatHex() ?? '#000000', bold: +cs.fontWeight >= 600, italic: /italic/i.test(cs.fontFamily) };
  }

  // The nearest part within a few px: lines are thin.
  function partAt({ clientX: x, clientY: y }) {
    for (const [dx, dy] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) {
      const part = document.elementFromPoint(x + dx, y + dy)?.closest('.cm-canvas [data-part]')?.dataset.part;
      if (part) return part;
    }
    return null;
  }

  function showPart(part) {
    const origin = canvas.getBoundingClientRect();
    const all = [...canvas.querySelectorAll(`svg svg [data-part="${part}"]:not([data-dv-annotation])`)].map(n => n.getBoundingClientRect());
    if (!all.length) return;
    const left = d3.min(all, r => r.left), top = d3.min(all, r => r.top), d = Object.assign(document.createElement('div'), { className: 'cm-selection__part' });
    Object.assign(d.style, { left: `${left - origin.left}px`, top: `${top - origin.top}px`, width: `${d3.max(all, r => r.right) - left}px`, height: `${d3.max(all, r => r.bottom) - top}px` });
    layer.append(d);
  }

  function refresh() {
    layer.replaceChildren();
    if (selection?.part) {
      bar.hidden = true;
      showPart(selection.part);
      selected({ id: null, part: selection.part });
      return;
    }
    const el = current();
    if (el && selection.from != null && selection.words !== el.__words.length) selection.from = selection.to = selection.words = undefined;
    bar.hidden = !el;
    selected(el ? { id: selection.id, part: el.closest('[data-part]')?.dataset.part ?? null } : null);
    if (!el) { selection = null; return; }
    const marked = selection.from == null ? texts(selection.id).flatMap(t => boxes(t)) : boxes(el, selection.from, selection.to);
    layer.append(...marked.map(b => {
      const d = document.createElement('div');
      Object.assign(d.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
      return d;
    }));

    const style = styleAt(el);
    if (document.activeElement !== sizeInput) sizeInput.value = +style.size.toFixed(1);
    colorInput.value = style.color;
    bar.querySelectorAll('[data-toggle]').forEach(b => b.setAttribute('aria-pressed', style[b.dataset.toggle]));
    bar.querySelector('.cm-swatches').replaceChildren(...colors().map(c => {
      const b = Object.assign(document.createElement('button'), { type: 'button', title: c.label });
      b.setAttribute('aria-label', c.label);
      b.setAttribute('aria-pressed', c.value.toLowerCase() === style.color);
      b.style.background = c.value;
      b.onclick = () => change(selection, { color: c.name });
      return b;
    }));

    // Next to the text: above it, or below when there is no room.
    const own = boxes(el, selection.from, selection.to), top = d3.min(own, b => b.y), left = d3.min(own, b => b.x), low = d3.max(own, b => b.y + b.h);
    // A zoomed infographic scrolls in its parent: the toolbar stays in the part that shows.
    const view = canvas.parentNode.getBoundingClientRect(), at = canvas.getBoundingClientRect();
    const minX = Math.max(0, view.left - at.left), maxX = Math.min(canvas.clientWidth, view.right - at.left) - bar.offsetWidth;
    const roof = getComputedStyle(canvas.parentNode).overflowY === 'visible' ? 0 : view.top;
    bar.style.left = `${Math.max(minX, Math.min(left, maxX))}px`;
    bar.style.top = `${top - bar.offsetHeight - 8 + at.top > roof ? top - bar.offsetHeight - 8 : low + 8}px`;
  }

  // On the whole page: a click anywhere beside the infographic ends the selection, only one in the panel does not.
  document.addEventListener('mousedown', e => {
    if (!on || bar.contains(e.target) || e.target.closest('.cm-handles, .cm-panel')) return;
    const el = e.target.closest('text[data-text]') ?? e.target.closest('[data-dv-annotation], .cm-canvas [data-legend]')?.querySelector('text');   // or its arrow, or the legend's marks
    if (!el) { const part = canvas.contains(e.target) && partAt(e); selection = part ? { part } : null; refresh(); return; }
    e.preventDefault();
    document.activeElement?.blur();
    const id = el.dataset.text, index = texts(id).indexOf(el), words = el.__words.length;
    const first = wordAt(el, e.clientX, e.clientY), startX = e.clientX, startY = e.clientY;
    const select = (a, b) => { selection = { id, index, ...(a != null && { from: Math.min(a, b), to: Math.max(a, b), words }) }; refresh(); };
    if (e.detail === 2 && !AXIS.test(id)) { select(first, first); return; }
    if (e.detail < 2) select();
    const move = m => { if (!AXIS.test(id) && Math.hypot(m.clientX - startX, m.clientY - startY) > 4) select(first, wordAt(el, m.clientX, m.clientY)); };
    const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); };
    addEventListener('mousemove', move);
    addEventListener('mouseup', up);
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && selection) { selection = null; refresh(); } });

  const setSize = v => { if (v >= 4 && v <= 200) change(selection, { size: v }); };
  bar.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { sizeInput.value = +sizeInput.value + +b.dataset.step; setSize(+sizeInput.value); });
  sizeInput.oninput = () => setSize(+sizeInput.value);
  bar.querySelectorAll('[data-toggle]').forEach(b => b.onclick = () => change(selection, { [b.dataset.toggle]: b.getAttribute('aria-pressed') !== 'true' }));
  colorInput.oninput = () => change(selection, { color: colorInput.value });
  bar.querySelector('[data-reset-text]').onclick = () => reset(selection.id);

  const pick = part => { selection = part ? { part } : null; refresh(); };
  return { refresh, pick, enable(now) { on = now; if (!on) pick(null); } };
}
