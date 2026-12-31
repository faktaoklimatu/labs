/* The whole infographic as one live SVG: title, subtitle, legend, chart, source, logo.
 *
 * drawInfographic(parent, { chart, view, format, texts: { title, subtitle, number, sentence, points, source }, styles, moves, colorOf, notes, hidden, logo, page }) → { svg, areas }
 *   logo     the logo as an <svg>, or null for none: two-line in the top right corner, or for the foot 'symbol' only its circle
 *   format   an entry of FORMATS: size, text sizes, spaces, `line` height when it is not the usual one
 *   hidden   names of the parts to leave out; the scales and spaces stay as they are with them
 *   texts    only those the format shows; number and sentence: a big number and what it says, instead of the chart;
 *            points: a column beside the chart, a paragraph from each line, format.space.side wide
 *   page     of a carousel: { chart: false } leaves out the chart and its legend
 *   areas    the spaces as boxes, see space-editor.js; kind: 'padding' | 'gap' | 'chart' | 'inner'
 * Every text carries data-text, the id its styles refer to.
 */
import { annotate } from './note-mover.js';
import { italicFamily, patchText, wholeSize, wordStyles, countWords } from './text-styles.js';

const LINE = 1.25, CAP = 0.73;   // line height and cap height, in em
const LOGO = { height: 30, rise: 6, gap: 24, symbol: 34 };   // it stands a little above the title's capitals
const SIDE = 1.4;                // between the paragraphs of the column, in em
const LEGEND = { gap: 6, item: 18, row: 1.7, around: 6 };   // row in em; around: of its background

export function drawInfographic(parent, { chart, view, format, texts, styles, moves, colorOf, notes, hidden = [], logo, page = {} }) {
  const dv = window.dataviz;
  const { width: W, height: H, text: sizes, space: { padding, gaps, chart: inset } } = format;
  const size = (id, fallback) => wholeSize(styles, id, fallback);
  const theme = dv.theme({ size: { axis: size('axis-y', sizes.axis) } });
  const svg = d3.select(parent).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H)
    .attr('font-family', theme.font.body).attr('role', 'img').attr('aria-label', view.alt);
  const colors = { text: theme.color.text.default, muted: theme.color.text.muted, ...chart.cfg.colors };
  const areas = [];
  const inner = W - padding.left - padding.right;

  // The logo in the top right corner; the title keeps clear of it.
  let corner = null;
  function place(height, y) {
    const mark = document.importNode(logo, true), [, , w, h] = mark.getAttribute('viewBox').split(/[\s,]+/).map(Number), width = height * w / h;
    for (const [k, v] of Object.entries({ x: W - padding.right - width, y, width, height })) mark.setAttribute(k, v);
    svg.node().append(mark);
    return { width: width + LOGO.gap, bottom: y + height };
  }
  if (logo && format.foot !== 'symbol') corner = place(LOGO.height, padding.top - LOGO.rise);

  // Chunks between ordinary spaces (words joined by a no-break space stay together), each with its width and size.
  function chunks(text, id, base) {
    const word = wordStyles(text, id, styles);
    let i = 0;
    return text.split(' ').filter(Boolean).map(chunk => {
      const mine = word.slice(i, i += countWords(chunk)), parts = chunk.split(/([\u00a0\u2009\u202f]+)/);
      let n = 0;
      const width = parts.reduce((sum, part) => {
        const s = mine[Math.min(n, mine.length - 1)] ?? {};
        if (countWords(part)) n++;
        return sum + dv.measure(part, s.size ?? base.size, italicFamily(base.family, s.italic), (s.bold ?? base.weight === 700) ? 700 : 400);
      }, 0);
      return { text: chunk, width, size: Math.max(...mine.map(s => s.size ?? base.size), 0) || base.size };
    });
  }

  function element(id, base, x, anchor, into = svg) {
    return into.append('text').attr('data-text', id).attr('x', x).attr('text-anchor', anchor)
      .attr('font-family', base.family).attr('font-size', base.size).attr('font-weight', base.weight).attr('fill', base.color);
  }

  // A wrapped text from `top` (its capitals' top edge); returns its last baseline.
  function block(id, text, base, top, { x = padding.left, width = inner, into } = {}) {
    const rows = [], room = corner && top < corner.bottom ? width - corner.width : width;
    const space = dv.measure(' ', base.size, base.family, base.weight);
    chunks(dv.typo(text), id, base).forEach(c => {
      const row = rows[rows.length - 1];
      if (row && row.width + space + c.width <= room) { row.text += ' ' + c.text; row.width += space + c.width; row.size = Math.max(row.size, c.size); }
      else rows.push({ ...c });
    });
    const el = element(id, base, x, 'start', into);
    let y = top;
    rows.forEach((row, i) => {
      y += (i ? format.line ?? LINE : CAP) * row.size;
      el.append('tspan').attr('x', x).attr('y', y).text(row.text);
    });
    return y;
  }

  let y = padding.top;
  const gap = (path, h) => { areas.push({ kind: 'gap', path, x: padding.left, y, w: inner, h, axis: 'y', sign: 1 }); y += h; };
  const title = { size: size('title', sizes.title), weight: 700, family: theme.font.title, color: colors.text };
  const subtitle = { size: size('subtitle', sizes.subtitle), weight: 400, family: theme.font.body, color: colors.muted };
  if (texts.title?.trim()) { y = block('title', texts.title, title, y); gap('gaps.title', gaps.title); }
  if (texts.subtitle?.trim()) { y = block('subtitle', texts.subtitle, subtitle, y); gap('gaps.subtitle', gaps.subtitle); }

  // The chart's area: the legend on top, the chart under it.
  const { side } = format.space, aside = W - padding.right - (side?.width ?? 0);   // where the column beside it starts
  const left = padding.left + inset.left, right = aside - (side?.gap ?? 0) - inset.right, areaTop = y;
  const charted = page.chart !== false, items = charted ? chart.legend(view).filter(i => (i.parts ?? [i.part]).some(p => !hidden.includes(p))) : [];
  const { over, column, background, ...moved } = format.space.legend, legend = svg.append('g').attr('data-legend', '');
  let key = null;
  if (items.length) {
    const entries = items.map(item => {
      const id = `legend-${item.id}`, base = { size: size(id, sizes.legend), weight: 400, family: theme.font.body, color: colors.muted };
      const label = dv.typo(item.label), text = chunks(label, id, base).reduce((s, c, i) => s + c.width + (i ? dv.measure(' ', base.size, base.family) : 0), 0);
      return { item, id, base, label, width: base.size + LEGEND.gap + text };
    });
    // In the corner: the longest item up to the right edge. Over the chart: the chart starts at the same height.
    const from = chart.legendAt === 'corner' ? Math.max(left, right - Math.max(...entries.map(e => e.width))) : left, top = y;
    let x = from, row = 0;
    entries.forEach(({ item, id, base, label, width }) => {
      const mark = base.size;
      if (row && (column || x + width > right)) { x = from; y += row * LEGEND.row; row = 0; }
      row = Math.max(row, base.size);
      const entry = legend.append('g').attr('data-part', item.part ?? null);
      dv.legend.mark(entry.append('g').attr('transform', `translate(${x},${y + (CAP * base.size - mark) / 2})`), item.mark, item.color, mark);
      element(id, base, x + mark + LEGEND.gap, 'start', entry).attr('y', y + CAP * base.size).text(label);
      x += width + LEGEND.item;
    });
    y += CAP * row;
    areas.push({ kind: 'gap', path: 'chart.legend', x: from, y, w: right - from, h: inset.legend, axis: 'y', sign: 1 });
    y += inset.legend;
    if (over) { key = { left: from - left, height: y - top }; y = top; }
  }

  // The foot: 'full' as in the A4 infographics (licence and web at the left, source at the right), 'short' with the source,
  // and the credit when there is no logo, 'symbol' with the source at the left and the logo's circle, or the credit, at the right.
  const bottom = H - padding.bottom, faint = theme.color.text.faint;
  const foot = (id, text, x, anchor, { color = faint, weight = 400, fallback = sizes.source, y: at = bottom } = {}) => {
    const base = { size: size(id, fallback), weight, family: theme.font.body, color };
    const el = element(id, base, x, anchor).attr('y', at);
    text.split('**').forEach((run, i) => run && el.append('tspan').attr('font-weight', i % 2 ? 700 : weight).text(dv.typo(run)));
    patchText(el.node(), styles, colorOf);
    return { width: el.node().getComputedTextLength(), size: base.size, height: bottom - at + CAP * base.size };
  };
  let footHeight;
  if (format.foot === 'full') {
    const light = { color: '#5f6875', weight: 300 }, [domain, ...path] = (view.web ?? chart.web).split('/');
    const web = foot('web', `více info na **${domain}**${path.map(p => `/${p}`).join('')}`, padding.left, 'start', light);
    foot('source', `zdroj dat: ${texts.source}`, W - padding.right, 'end', light);
    footHeight = foot('licence', 'LICENCE CC BY 4.0', padding.left, 'start', { color: '#818b98', weight: 300, fallback: sizes.licence, y: bottom - web.size * 1.42 }).height;
  } else if (format.foot === 'symbol') {
    const y = logo ? bottom - (LOGO.symbol - CAP * size('source', sizes.source)) / 2 : bottom;
    footHeight = foot('source', `${dv.t('source')}: ${texts.source}`, padding.left, 'start', { y }).height;
    if (logo) { place(LOGO.symbol, bottom - LOGO.symbol); footHeight = LOGO.symbol; }
    else foot('credit', dv.t('credit'), W - padding.right, 'end');
  } else {
    const source = foot('source', `${dv.t('source')}: ${texts.source}`, W - padding.right, 'end');
    footHeight = source.height;
    if (!logo) foot('credit', dv.t('credit'), W - padding.right - source.width - source.size * 1.2, 'end');
  }

  // The column beside the chart.
  if (side) texts.points.split('\n').filter(line => line.trim()).reduce((top, line, i) => {
    const id = `points-${i}`, base = { size: size(id, sizes.points), weight: 400, family: theme.font.body, color: colors.text };
    return block(id, line, base, top, { x: aside, width: side.width }) + SIDE * base.size;
  }, areaTop);

  // The big number, as wide as it fits, and its sentence: together in the middle, between the top and the foot.
  if (texts.number?.trim()) {
    const g = svg.append('g'), words = dv.typo(texts.number), fits = Math.min(sizes.number, sizes.number * inner / dv.measure(words, sizes.number, theme.font.title, 700));
    const number = { size: size('number', fits), weight: 700, family: theme.font.title, color: colors[view.numberColor] ?? colors.text };
    const sentence = { size: size('sentence', sizes.sentence), weight: 400, family: theme.font.body, color: colors.text };
    // Its first character has some empty space before it, much at this size: without it, the edge is the sentence's.
    const ink = document.createElement('canvas').getContext('2d');
    ink.font = `700 ${number.size}px ${number.family}`;
    const under = block('number', texts.number, number, 0, { into: g, x: padding.left + ink.measureText(words).actualBoundingBoxLeft });
    const end = texts.sentence.trim() ? block('sentence', texts.sentence, sentence, under + gaps.number, { into: g }) : under;
    const top = (padding.top + bottom - footHeight - end) / 2;
    g.attr('transform', `translate(0,${top})`);
    areas.push({ kind: 'gap', path: 'gaps.number', x: padding.left, y: top + under, w: inner, h: gaps.number, axis: 'y', sign: 1 });
  }

  const box = {
    x: left, y,
    w: Math.max(120, right - left), h: Math.max(100, bottom - footHeight - inset.bottom - y),
  };
  const plot = svg.append('g');
  const inside = !charted ? [] : chart.draw(plot.node(), view, {
    width: box.w, height: box.h, theme, space: format.space.inner, notes, size, narrow: format.narrow, sizes, legend: key,
    annotate: (g, list, place) => annotate(g, list, place, moves, theme),
  });
  if (charted) plot.selectChild('svg').attr('x', box.x).attr('y', box.y).attr('width', box.w).attr('height', box.h).attr('overflow', 'visible');
  plot.selectAll('.dv-axis--y text').attr('data-text', 'axis-y');
  plot.selectAll('.dv-axis--x text').attr('data-text', 'axis-x').attr('font-size', size('axis-x', sizes.axis));
  plot.selectAll('.dv-axis text').attr('fill', colors.axis ?? colors.muted).attr('data-part', 'axis');
  plot.selectAll('.dv-axis line').attr('data-part', 'grid');
  hidden.forEach(part => plot.selectAll(`[data-part="${part}"], [data-with="${part}"]`).remove());
  plot.selectAll('[data-dv-annotation]').each(function () {
    d3.select(this).selectAll('text').attr('data-text', `note-${this.getAttribute('data-dv-annotation')}`);
  });
  svg.selectAll('text[data-text]').each(function () { if (!this.__words) patchText(this, styles, colorOf); });
  // The legend goes over the chart, and where the user put it, but not into the margins at the sides.
  const b = legend.raise().node().getBBox(), x = Math.max(padding.left - b.x, Math.min(moved.x, W - padding.right - b.x - b.width));
  if (moved.x || moved.y) legend.attr('transform', `translate(${moved.x && x},${moved.y})`);
  if (background && items.length) {
    const a = LEGEND.around;
    legend.insert('rect', ':first-child').attr('x', b.x - a).attr('y', b.y - a).attr('width', b.width + 2 * a).attr('height', b.height + 2 * a).attr('fill', theme.color.ui.background);
  }
  // dataviz loads export fonts by the families of <text>s, not of the runs in them: an empty one asks for each italic.
  new Set(svg.selectAll('tspan[font-family*=" Italic"]').nodes().map(n => n.getAttribute('font-family')))
    .forEach(family => svg.append('text').attr('font-family', family));

  const whole = { y: areaTop, h: box.y + box.h - areaTop, axis: 'x' }, tall = { y: padding.top, h: bottom - padding.top, axis: 'x' };
  if (charted) areas.push(
    { kind: 'chart', x: left, y: areaTop, w: right - left, h: whole.h },
    { kind: 'gap', path: 'chart.bottom', x: padding.left, y: box.y + box.h, w: inner, h: inset.bottom, axis: 'y', sign: -1 },
    { kind: 'gap', path: 'chart.left', ...whole, x: padding.left, w: inset.left, sign: 1 },
    { kind: 'gap', path: 'chart.right', ...whole, x: right, w: inset.right, sign: -1 },
  );
  if (side) areas.push(
    { kind: 'gap', path: 'side.gap', ...whole, x: aside - side.gap, w: side.gap, sign: -1 },
    { kind: 'gap', path: 'side.width', ...whole, x: aside, w: side.width, sign: -1 },
  );
  areas.push(
    { kind: 'padding', path: 'padding.top', x: 0, y: 0, w: W, h: padding.top, axis: 'y', sign: 1 },
    { kind: 'padding', path: 'padding.bottom', x: 0, y: bottom, w: W, h: padding.bottom, axis: 'y', sign: -1 },
    { kind: 'padding', path: 'padding.left', ...tall, x: 0, w: padding.left, sign: 1 },
    { kind: 'padding', path: 'padding.right', ...tall, x: W - padding.right, w: padding.right, sign: -1 },
    ...inside.map(a => ({ kind: 'inner', ...a, x: box.x + a.x, y: box.y + a.y })),
  );
  return { svg: svg.node(), areas };
}
