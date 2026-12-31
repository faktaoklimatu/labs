/* Axes and grid, one look for every chart of this app: horizontal lines, years under them. */
export const COLORS = { text: '#333333', muted: '#666666', axis: '#657180', grid: '#bdc3cd' };
export const GRID = { lineWidth: 0.6, dash: 4 };
export const GRID_PART = { label: 'Mřížka', colors: ['grid'], fields: { lineWidth: 'tloušťka linky', dash: 'délka čárky' } };
export const SPACES = {
  ticks: { label: 'čárky pod mřížkou', own: 0, a4: 11 },
  axis:  { label: 'popisky pod osou X', own: 12, a4: 8 },
  left:  { label: 'popisky od osy Y', own: 12, a4: 5 },
  sides: { label: 'čáry od krajů', own: 10, a4: 9 },
};

// px under the plot, for labels of this size.
export const axisHeight = (space, theme, labels) => Math.round(space.ticks + theme.axis.tickSize + space.axis + labels);

// The years, and both axes in the app's look. p: what dataviz.plot returned.
export function drawAxes(plot, p, x, { space, theme, narrow, cfg }) {
  const tick = theme.axis.tickSize, all = d3.select(plot);
  p.xAxis(x, { tickValues: window.dataviz.axis.years(x, p.W, narrow ? 48 : 60), tickFormat: String });
  all.selectAll('.dv-axis--x .tick line').attr('y1', space.ticks).attr('y2', space.ticks + tick);
  all.selectAll('.dv-axis--x .tick text').attr('y', space.ticks + tick + space.axis);
  all.selectAll('.dv-axis--y .tick line').attr('stroke', cfg.colors.grid).attr('stroke-width', cfg.grid.lineWidth).attr('stroke-dasharray', cfg.grid.dash);
}

// Their spaces as boxes, for the space editor.
export function axisAreas({ m, W, H }, space, theme) {
  const right = m.left + W, beside = { y: m.top, h: H, axis: 'x' }, under = { x: m.left, w: W, axis: 'y', sign: -1 };
  return [
    { ...under, path: 'inner.top', y: 0, h: m.top, sign: 1 },
    { ...under, path: 'inner.ticks', y: m.top + H, h: space.ticks },
    { ...beside, path: 'inner.left', x: m.left - space.left, w: space.left, sign: 1 },
    { ...under, path: 'inner.axis', y: m.top + H + space.ticks + theme.axis.tickSize, h: space.axis },
    { ...beside, path: 'inner.sides', x: m.left, w: space.sides, sign: 1 },
    { ...beside, path: 'inner.sides', x: right - space.sides, w: space.sides, sign: -1 },
  ];
}
