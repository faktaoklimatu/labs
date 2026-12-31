/* The whole infographic as one live SVG: title, subtitle, legend, chart, source, logo.
 *
 * drawInfographic(parent, { chart, view, format, texts: { title, subtitle, source }, styles, moves, colorOf, notes, logo }) → { svg, areas }
 *   logo     the two-line logo as an <svg>, or null for none
 *   format   an entry of FORMATS: size, text sizes, spaces
 *   areas    the spaces as boxes [{ kind: 'padding' | 'gap' | 'chart', label, x, y, w, h }], for showing them
 * Every text carries data-text, the id its styles refer to.
 */
import { annotate } from './note-mover.js';
import { italicFamily, patchText, wholeSize, wordStyles, countWords } from './text-styles.js';

const LINE = 1.25, CAP = 0.73;   // line height and cap height, in em
const FOOT_LOGO = 27, TOP_LOGO = { height: 30, rise: 6, gap: 24 };   // the top one stands a little above the title's capitals
const LEGEND = { gap: 6, item: 18, row: 1.7 };

export function drawInfographic(parent, { chart, view, format, texts, styles, moves, colorOf, notes, logo }) {
  const dv = window.dataviz;
  const { width: W, height: H, text: sizes, space: { padding, gaps, chart: inset } } = format;
  const size = (id, fallback) => wholeSize(styles, id, fallback);
  const theme = dv.theme({ size: { axis: size('axis-y', sizes.axis) } });
  const svg = d3.select(parent).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H)
    .attr('font-family', theme.font.body).attr('role', 'img').attr('aria-label', view.alt);
  const colors = { text: theme.color.text.default, muted: theme.color.text.muted, ...chart.cfg.colors };
  const areas = [];
  const inner = W - padding.left - padding.right;

  function placeLogo(source, x, y, height) {
    const mark = document.importNode(source, true), [, , w, h] = mark.getAttribute('viewBox').split(/[\s,]+/).map(Number), width = height * w / h;
    for (const [k, v] of Object.entries({ x: x ?? W - padding.right - width, y, width, height })) mark.setAttribute(k, v);
    svg.node().append(mark);
    return width;
  }
  const logoTop = padding.top - TOP_LOGO.rise;
  const corner = logo && format.foot !== 'logo' ? { width: placeLogo(logo, null, logoTop, TOP_LOGO.height) + TOP_LOGO.gap, bottom: logoTop + TOP_LOGO.height } : null;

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

  function element(id, base, x, anchor) {
    return svg.append('text').attr('data-text', id).attr('x', x).attr('text-anchor', anchor)
      .attr('font-family', base.family).attr('font-size', base.size).attr('font-weight', base.weight).attr('fill', base.color);
  }

  // A wrapped text from `top` (its capitals' top edge); returns its last baseline.
  function block(id, text, base, top) {
    const rows = [], room = corner && top < corner.bottom ? inner - corner.width : inner;
    const space = dv.measure(' ', base.size, base.family, base.weight);
    chunks(dv.typo(text), id, base).forEach(c => {
      const row = rows[rows.length - 1];
      if (row && row.width + space + c.width <= room) { row.text += ' ' + c.text; row.width += space + c.width; row.size = Math.max(row.size, c.size); }
      else rows.push({ ...c });
    });
    const el = element(id, base, padding.left, 'start');
    let y = top;
    rows.forEach((row, i) => {
      y += (i ? LINE : CAP) * row.size;
      el.append('tspan').attr('x', padding.left).attr('y', y).text(row.text);
    });
    return y;
  }

  let y = padding.top;
  const gap = (kind, label, h) => { areas.push({ kind, label, x: padding.left, y, w: inner, h }); y += h; };
  const title = { size: size('title', sizes.title), weight: 700, family: theme.font.title, color: colors.text };
  const subtitle = { size: size('subtitle', sizes.subtitle), weight: 400, family: theme.font.body, color: colors.muted };
  if (texts.title.trim()) { y = block('title', texts.title, title, y); gap('gap', 'pod nadpisem', gaps.title); }
  if (texts.subtitle.trim()) { y = block('subtitle', texts.subtitle, subtitle, y); gap('gap', 'pod podnadpisem', gaps.subtitle); }

  // The chart's area: the legend on top, the chart under it.
  const left = padding.left + inset.left, right = W - padding.right - inset.right, areaTop = y;
  const items = chart.legend(view);
  if (items.length) {
    let x = left, row = 0;
    items.forEach(item => {
      const id = `legend-${item.id}`, base = { size: size(id, sizes.legend), weight: 400, family: theme.font.body, color: colors.muted };
      const mark = base.size, label = dv.typo(item.label);
      const w = mark + LEGEND.gap + chunks(label, id, base).reduce((s, c, i) => s + c.width + (i ? dv.measure(' ', base.size, base.family) : 0), 0);
      if (x > left && x + w > right) { x = left; y += row * LEGEND.row; row = 0; }
      row = Math.max(row, base.size);
      dv.legend.mark(svg.append('g').attr('data-part', item.part ?? null).attr('transform', `translate(${x},${y + (CAP * base.size - mark) / 2})`), item.mark, item.color, mark);
      element(id, base, x + mark + LEGEND.gap, 'start').attr('y', y + CAP * base.size).attr('data-part', item.part ?? null).text(label);
      x += w + LEGEND.item;
    });
    y += CAP * row;
    areas.push({ kind: 'gap', label: 'pod legendou', x: left, y, w: right - left, h: inset.legend });
    y += inset.legend;
  }

  // The foot: 'full' as in the A4 infographics (licence and web at the left, source at the right), 'logo' with the logo
  // at the left, 'short' with credit and source only.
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
    const light = { color: colors.muted, weight: 300 }, [domain, ...path] = chart.web.split('/');
    const web = foot('web', `více info na **${domain}**${path.map(p => `/${p}`).join('')}`, padding.left, 'start', light);
    foot('source', `zdroj dat: ${texts.source}`, W - padding.right, 'end', light);
    footHeight = foot('licence', 'LICENCE CC BY 4.0', padding.left, 'start', { color: '#818b98', weight: 300, fallback: sizes.licence, y: bottom - web.size * 1.42 }).height;
  } else {
    const source = foot('source', `${dv.t('source')}: ${texts.source}`, W - padding.right, 'end');
    footHeight = source.height;
    if (logo && format.foot === 'logo') {
      const wide = new DOMParser().parseFromString(dv.tokens.logo, 'image/svg+xml').documentElement;
      placeLogo(wide, padding.left, bottom - FOOT_LOGO, FOOT_LOGO);
      footHeight = Math.max(footHeight, FOOT_LOGO);
    } else if (!logo) foot('credit', dv.t('credit'), W - padding.right - source.width - source.size * 1.2, 'end');
  }

  const box = {
    x: left, y,
    w: Math.max(120, right - left), h: Math.max(100, bottom - footHeight - inset.bottom - y),
  };
  const plot = svg.append('g');
  chart.draw(plot.node(), view, {
    width: box.w, height: box.h, theme, notes, size, narrow: format.narrow, sizes,
    annotate: (g, list, place) => annotate(g, list, place, moves, theme),
  });
  plot.selectChild('svg').attr('x', box.x).attr('y', box.y).attr('width', box.w).attr('height', box.h).attr('overflow', 'visible');
  plot.selectAll('.dv-axis--y text').attr('data-text', 'axis-y');
  plot.selectAll('.dv-axis--x text').attr('data-text', 'axis-x').attr('font-size', size('axis-x', sizes.axis));
  plot.selectAll('.dv-axis text').attr('fill', colors.muted);
  plot.selectAll('[data-dv-annotation]').each(function () {
    d3.select(this).selectAll('text').attr('data-text', `note-${this.getAttribute('data-dv-annotation')}`);
  });
  svg.selectAll('text[data-text]').each(function () { if (!this.__words) patchText(this, styles, colorOf); });
  // dataviz loads export fonts by the families of <text>s, not of the runs in them: an empty one asks for each italic.
  new Set(svg.selectAll('tspan[font-family*=" Italic"]').nodes().map(n => n.getAttribute('font-family')))
    .forEach(family => svg.append('text').attr('font-family', family));

  areas.push(
    { kind: 'gap', label: 'pod grafem', x: padding.left, y: box.y + box.h, w: inner, h: inset.bottom },
    { kind: 'gap', label: '', x: padding.left, y: areaTop, w: inset.left, h: box.y + box.h - areaTop },
    { kind: 'gap', label: '', x: right, y: areaTop, w: inset.right, h: box.y + box.h - areaTop },
    { kind: 'padding', label: '', x: 0, y: 0, w: W, h: padding.top },
    { kind: 'padding', label: '', x: 0, y: bottom, w: W, h: padding.bottom },
    { kind: 'padding', label: '', x: 0, y: padding.top, w: padding.left, h: bottom - padding.top },
    { kind: 'padding', label: '', x: W - padding.right, y: padding.top, w: padding.right, h: bottom - padding.top },
    { kind: 'chart', label: 'plocha grafu', x: left, y: areaTop, w: right - left, h: box.y + box.h - areaTop },
  );
  return { svg: svg.node(), areas: areas.filter(a => a.w > 0 && a.h > 0) };
}
