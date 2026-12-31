/* Tropical and ice days in Brno-Tuřany or Praha-Ruzyně: single years, 5-year averages, linear trends.
 * After faktaoklimatu.cz/infografiky/tropicke-dny-brno. */
import { COLORS, GRID, GRID_PART, SPACES as AXIS_SPACES, axisAreas, axisHeight, drawAxes } from './axes.js';
import { TREND_MIN_YEARS, linearTrend, rollingAverage } from './trend.js';

const NOTED_YEARS = 20;   // the record of each kind is noted from the last ones only

// Look: after the 2021 Illustrator original (px at A4 width, 842), with single years as dots only, and thinner trends.
const CFG = {
  colors:  { ice: '#000080', tropical: '#ff4446', iceTrend: '#9faed1', tropicalTrend: '#fac6c2', ...COLORS },
  yearly:  { lineWidth: 0, lineOpacity: 0.3, dotRadius: 2 },
  average: { lineWidth: 4.5 },
  trend:   { lineWidth: 7, ahead: 5 },
  grid:    { ...GRID },
  note:    { lineWidth: 0.5, dotSize: 2.6 },
};
const PARTS = {
  yearly:  { label: 'Jednotlivé roky', colors: ['ice', 'tropical'], fields: { lineWidth: 'tloušťka čáry', lineOpacity: 'krytí čáry', dotRadius: 'poloměr bodu' } },
  average: { label: 'Klouzavé průměry', colors: ['ice', 'tropical'], fields: { lineWidth: 'tloušťka čáry' } },
  trend:   { label: 'Trendy', colors: ['iceTrend', 'tropicalTrend'], fields: { lineWidth: 'tloušťka čáry', ahead: 'pokračování (roky)' } },
  grid:    GRID_PART,
  note:    { label: 'Poznámky', colors: ['axis'], fields: { lineWidth: 'tloušťka čáry', dotSize: 'velikost bodu' } },
};
const SPACES = {
  top:   { label: 'nad grafem', own: 4 },
  ...AXIS_SPACES,
  right: { label: 'místo vpravo', own: 14 },
};

// This chart's own among the spaces of the formats.
const SPACE = {
  slide:  { 'gaps.subtitle': 37, 'chart.bottom': 38, 'chart.right': 146, 'legend.x': 71, 'legend.y': 2, 'legend.background': true },
  social: { 'legend.x': -159, 'legend.y': -7 },
};

// `stanice` in the CSV; `kde` and `mesto` for texts.
const DATASETS = [
  { id: 'brno-turany', stanice: '11723', label: 'Brno-Tuřany', kde: 'v Brně-Tuřanech', mesto: 'v Brně', web: 'faktaoklimatu.cz/tropicke-dny-brno' },
  { id: 'praha-ruzyne', stanice: '11518', label: 'Praha-Ruzyně', kde: 'v Praze-Ruzyni', mesto: 'v Praze', web: 'faktaoklimatu.cz/tropicke-dny-praha' },
];
const KINDS = ['ice', 'tropical'];
const DAYS = { ice: ['ledový den', 'ledové dny', 'ledových dní'], tropical: ['tropický den', 'tropické dny', 'tropických dní'] };

const fmt = v => window.dataviz.format.number(v, 1);
export const days = (n, kind) => `${n} ${DAYS[kind][n === 1 ? 0 : n > 1 && n < 5 ? 1 : 2]}`;

function view(data, from, to, { kde, mesto, web }) {
  const rows = data.filter(d => d.year >= from && d.year <= to), last = rows[rows.length - 1];
  const of = kind => all => all.map(d => ({ year: d.year, value: d[kind] }));
  const average = Object.fromEntries(KINDS.map(k => [k, rollingAverage(of(k)(data))]));
  const trend = Object.fromEntries(KINDS.map(k => [k, linearTrend(of(k)(rows))]));
  const known = trend.ice, expected = known && trend.ice.slope < 0 && trend.tropical.slope > 0, more = known && trend.tropical.change > 0;
  const plus = kind => (trend[kind].slope > 0 ? '+' : '');
  return {
    data: rows, average, trend: known ? trend : null, last, web,
    title: `Tropické a ledové dny ${kde}`,
    subtitle: expected ? `Klimatická změna se ${mesto} projevuje růstem počtu tropických dní a úbytkem ledových dní.`
      : 'Počty tropických a ledových dní v letech {od}–{do}',
    number: more ? '+{zmena-tropickych}' : '{tropicke-posledni-rok}', numberColor: 'tropical',
    sentence: more ? `O tolik tropických dní za rok přibylo ${kde} mezi lety {od} a {do}.` : `Tolik tropických dní bylo ${kde} v roce {do}.`,
    points: [
      known && `Tropické dny podle trendu: ${plus('tropical')}{tropicke-za-dekadu} za 10 let.`,
      known && `Ledové dny podle trendu: ${plus('ice')}{ledove-za-dekadu} za 10 let.`,
      'V roce {do} bylo tropických dní {tropicke-posledni-rok}, ledových {ledove-posledni-rok}.',
    ].filter(Boolean).join('\n'),
    values: [
      { key: 'zmena-tropickych', label: 'Změna počtu tropických dní podle trendu', value: known && fmt(trend.tropical.change) },
      { key: 'zmena-ledovych', label: 'Změna počtu ledových dní podle trendu', value: known && fmt(trend.ice.change) },
      { key: 'tropicke-za-dekadu', label: 'Změna počtu tropických dní za 10 let podle trendu', value: known && fmt(trend.tropical.slope * 10) },
      { key: 'ledove-za-dekadu', label: 'Změna počtu ledových dní za 10 let podle trendu', value: known && fmt(trend.ice.slope * 10) },
      { key: 'tropicke-posledni-rok', label: 'Tropické dny v posledním roce', value: `${last.tropical}` },
      { key: 'ledove-posledni-rok', label: 'Ledové dny v posledním roce', value: `${last.ice}` },
      { key: 'od', label: 'První rok', value: `${from}` },
      { key: 'do', label: 'Poslední rok', value: `${last.year}` },
    ],
    alt: `Počet tropických a ledových dní ${kde} v letech ${from}–${to}.`,
    yearsNote: known ? null : `Trend se ukazuje jen pro období s alespoň ${TREND_MIN_YEARS} roky.`,
    rows: rows.map(d => ({
      rok: d.year, ledove_dny: d.ice, tropicke_dny: d.tropical,
      ledove_klouzavy_prumer_5_let: average.ice.get(d.year)?.toFixed(1) ?? '', tropicke_klouzavy_prumer_5_let: average.tropical.get(d.year)?.toFixed(1) ?? '',
      ledove_trend: known ? trend.ice.at(d.year).toFixed(2) : '', tropicke_trend: known ? trend.tropical.at(d.year).toFixed(2) : '',
    })),
  };
}

const LINES = ['yearly', 'average'];
const legend = () => [
  { id: 'ledove', label: 'Počet ledových dní (celý den byla teplota pod 0 °C)', color: CFG.colors.ice, mark: 'dot', part: 'yearly', parts: LINES },
  { id: 'tropicke', label: 'Počet tropických dní (teplota vystoupala nad 30 °C)', color: CFG.colors.tropical, mark: 'dot', part: 'yearly', parts: LINES },
];

function draw(plot, v, { width, height, theme: base, space, notes, narrow, size, sizes, legend: key, annotate }) {
  const theme = { ...base, axis: { ...base.axis, tickPadding: space.left } };
  const dv = window.dataviz, { data, average, trend, last } = v, { colors } = CFG;
  const high = d => Math.max(d.ice, d.tropical), most = d3.max(data, high), ticks = d3.ticks(0, most, 4), topTick = ticks[ticks.length - 1];
  const yAxis = { tickValues: ticks, tickFormat: String };
  const margin = {
    top: space.top, right: space.right, bottom: axisHeight(space, theme, size('axis-x', sizes.axis)),
    left: dv.axis.yWidth(d3.scaleLinear([0, most], [0, 1]), yAxis, theme),
  };
  const end = trend ? last.year + CFG.trend.ahead : last.year;
  const x = d3.scaleLinear([data[0].year, end], [space.sides, width - margin.left - margin.right - space.sides]);

  // The notes' widths first: the scale leaves room for the labels above the years under them, and for the legend in the corner.
  const room = height - margin.top - margin.bottom;
  const smoothed = data.filter(d => average.ice.get(d.year) !== null);
  const sizeOf = id => size(`note-${id}`, sizes.note ?? 13), widthOf = (text, id) => dv.measure(text, sizeOf(id), theme.font.body, 700);
  const records = !notes ? [] : KINDS.map(kind => {
    const { year, [kind]: value } = d3.greatest(data.slice(-NOTED_YEARS), d => d[kind]), id = `nejvic-${kind === 'ice' ? 'ledovych' : 'tropickych'}`;
    return { id, kind, year, value, width: widthOf(days(value, kind), id) };
  });
  const taken = [...data.map(d => ({ from: x(d.year - 1), to: x(d.year + 1), value: high(d) })),
    ...records.map(r => ({ from: x(r.year), to: x(r.year) + 18 + r.width, value: r.value, text: true })),
    { from: x(end), to: Infinity, value: topTick }];   // the top grid line too
  const legendAt = key ? key.left - margin.left : Infinity, legendTo = key ? Math.max(0, key.height - margin.top) : 0;
  const labels = !notes ? [] : lineLabels();
  const need = t => Math.max(0, t.to > legendAt && legendTo + (t.text ? sizeOf(records[0].id) : 0), ...labels.filter(l => t.to > l.left && t.from < l.left + l.width).map(l => l.need));
  const reach = d3.max(taken, t => t.value / (1 - Math.min(0.5, need(t) / room)));
  const y = d3.scaleLinear([0, reach], [0, 1]);

  // What the lines are: a label over the years under it, with a line down to what it names. The trend's one is above the average's.
  function lineLabels() {
    const free = share => d3.least(data.filter(d => !records.some(r => d.year >= r.year && x(d.year) < x(r.year) + 18 + r.width)), d => Math.abs(d.year - data[0].year - share * (data.length - 1)))?.year;
    const [trendYear, averageYear] = [free(0.2), free(0.28)], list = [];
    const add = (id, text, year, value, left) => {
      const width = widthOf(text, id), height = 1.9 * sizeOf(id) + CFG.yearly.dotRadius, top = left + width > legendAt - 8 ? legendTo : 0;
      list.push({ id, text, year, value, left, width, height, top, need: top + height });
    };
    if (trend) add('trend', `Trend za období ${trend.ice.from}–${trend.ice.to}`, trendYear, trend.ice.at(trendYear), x(trendYear) - 24);
    if (smoothed.some(d => d.year === averageYear) && smoothed.length > 8) add('prumer', 'Klouzavý průměr přes 5 let', averageYear, average.ice.get(averageYear), trend ? Math.max(x(averageYear) - 34, x(trendYear) + 8) : x(averageYear) - 34);
    if (list.length === 2) list[1].need = Math.max(list[1].need, list[0].need + list[1].height);
    return list;
  }
  const p = dv.plot(plot, { width, height: room, y, margin, yAxis }, theme), { g, W, H, m } = p;

  drawAxes(plot, p, x, { space, theme, narrow, cfg: CFG });

  const path = (part, color, points, w) => g.append('path').attr('data-part', part).attr('d', d3.line()(points)).attr('fill', 'none')
    .attr('stroke', w ? color : 'none').attr('stroke-width', w).attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round');

  if (trend) KINDS.forEach(kind => {
    const { from, to, at } = trend[kind], color = colors[`${kind}Trend`], w = CFG.trend.lineWidth;
    const [a, b, c] = [from, to, end].map(year => [x(year), y(at(year))]);
    path('trend', color, [a, b], w).attr('stroke-linecap', 'butt');
    g.append('circle').attr('data-part', 'trend').attr('fill', color).attr('cx', a[0]).attr('cy', a[1]).attr('r', w / 2);   // a round start
    if (end > to) dv.hatch.polygon(g, [[b[0], b[1] - w / 2], [c[0], c[1] - w / 2], [c[0], c[1] + w / 2], [b[0], b[1] + w / 2]], color).attr('data-part', 'trend');
  });
  KINDS.forEach(kind => path('yearly', colors[kind], data.map(d => [x(d.year), y(d[kind])]), CFG.yearly.lineWidth).attr('stroke-opacity', CFG.yearly.lineOpacity));
  KINDS.forEach(kind => g.append('g').selectAll('circle').data(data).join('circle').attr('data-part', 'yearly')
    .attr('cx', d => x(d.year)).attr('cy', d => y(d[kind])).attr('r', CFG.yearly.dotRadius).attr('fill', colors[kind]));
  // A 5-year average is known two years later.
  if (smoothed.length) KINDS.forEach(kind => path('average', colors[kind], smoothed.map(d => [x(d.year), y(average[kind].get(d.year))]), CFG.average.lineWidth)
    .attr('data-delay', x(2) - x(0)));

  const areas = [...axisAreas(p, space, theme), { path: 'inner.right', x: m.left + W, y: m.top, w: space.right, h: H, axis: 'x', sign: -1 }];
  if (!notes) return areas;

  const px = (left, top) => ({ x: `${left}px`, y: `${top}px` }), list = [];
  const arrow = { textGap: 0, strokeWidth: CFG.note.lineWidth, headSize: CFG.note.dotSize, part: 'note', side: 'right' };
  let below = Infinity;
  [...labels].reverse().forEach(({ id, text, year, value, left, width, height, top }) => {
    const s = sizeOf(id), under = d3.min(taken.filter(t => t.to > left && t.from < left + width), t => y(t.value) - (t.text ? s / 2 : 0)) ?? H;
    const level = Math.max(top - m.top + s / 2, Math.min(under - 0.9 * s - CFG.yearly.dotRadius, below));
    below = level - height;
    list.push({
      ...arrow, id, with: id === 'trend' ? 'trend' : 'average', lines: [`**${text}**`], fontSize: s, color: colors.axis, at: px(left, level),
      from: 'free', start: px(x(year), level + 0.95 * s), target: { x: year, y: value }, bezier: [0, 0, 1, 1], head: 'dot', gap: 0,
    });
  });

  // The record of the last years, beside its point, or above it when there is no room or a trend runs through.
  records.forEach(({ id, kind, year, value, width }) => {
    const s = sizeOf(id), left = x(year), top = y(value), edge = W + m.right, crossed = trend && KINDS.some(k => {
      const at = y(trend[k].at(year + 3));
      return at > top - 1.2 * s && at < top + 2.2 * s;
    });
    const beside = left + 17 + width <= edge && !crossed;
    list.push({
      ...arrow, id, with: 'yearly', lines: [`**${days(value, kind)}**`, `**v roce ${year}**`], fontSize: s, color: colors[kind],
      target: { x: year, y: value }, at: beside ? px(left + 17, top) : px(Math.min(left - 6, edge - width), top - 13 - 1.55 * s),
      from: 'free', start: beside ? px(left + 14, top) : px(left, top - 10), bezier: [0, 0, 1, 1], head: 'none', gap: 4, background: false,
    });
  });
  annotate(g, list, { xScale: x, yScale: y, inner: { w: W, h: H } });
  return areas;
}

export default {
  id: 'tropicke-a-ledove-dny',
  name: 'Tropické a ledové dny',
  source: '../data/chmi-denni-teplota',
  csv: 'dny.csv',
  datasets: DATASETS,
  parse: d => ({ dataset: DATASETS.find(s => s.stanice === d.stanice).id, year: +d.rok, tropical: +d.tropicke_dny, ice: +d.ledove_dny }),
  years: data => data.map(d => ({ year: d.year, label: `${d.year}` })),
  defaultTo: data => data[data.length - 1].year,
  view, legend, legendAt: 'corner', space: SPACE, draw, cfg: CFG, parts: PARTS, spaces: SPACES,
  colorNames: { ice: 'Ledové dny', tropical: 'Tropické dny', iceTrend: 'Trend ledových dní', tropicalTrend: 'Trend tropických dní' },
  animation: [
    { draw: ['yearly', 'average'], length: 6 },
    { show: ['trend'], length: 0.8 },
    { notes: ['trend', 'prumer'], length: 0.8 },
    { notes: ['nejvic-ledovych', 'nejvic-tropickych'], length: 0.8 },
  ],
  styles: [
    { id: 'legend-ledove', from: 0, to: 2, words: 10, bold: true, color: 'ice' },
    { id: 'legend-tropicke', from: 0, to: 2, words: 8, bold: true, color: 'tropical' },
  ],
  moves: {},
};
