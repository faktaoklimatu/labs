/* Average annual temperature in Czechia: single years, 5-year average, linear trend. */

// A trend over fewer years says more about single warm or cold years than about the climate.
const TREND_MIN_YEARS = 30;

// Look: colours and widths of the 2025 Illustrator original (px at A4 width, 842).
const CFG = {
  colors:  { yearly: '#2d2da0', average: '#ff4571', trend: '#60c3c3', rise: '#5f6875', text: '#333333', muted: '#666666', axis: '#657180', grid: '#bdc3cd', riseArea: '#f6f5f6' },
  yearly:  { lineWidth: 1.1, lineOpacity: 0.37, dotRadius: 2.8 },
  average: { lineWidth: 4.5 },
  trend:   { lineWidth: 10, opacity: 0.66 },
  rise:    { lineWidth: 2, bracketDepth: 11 },
  grid:    { lineWidth: 0.6, dash: 4 },
  arrow:   { lineWidth: 0.6, headSize: 6 },
};
// What can be picked in the chart, with its colours and the names of its values.
const PARTS = {
  yearly:  { label: 'Jednotlivé roky', colors: ['yearly'], fields: { lineWidth: 'tloušťka čáry', lineOpacity: 'krytí čáry', dotRadius: 'poloměr bodu' } },
  average: { label: 'Klouzavý průměr', colors: ['average'], fields: { lineWidth: 'tloušťka čáry' } },
  trend:   { label: 'Trend', colors: ['trend'], fields: { lineWidth: 'tloušťka čáry', opacity: 'krytí' } },
  rise:    { label: 'Oteplení', colors: ['rise', 'riseArea'], fields: { lineWidth: 'tloušťka závorky', bracketDepth: 'hloubka závorky' } },
  grid:    { label: 'Osy a mřížka', colors: ['grid', 'axis'], fields: { lineWidth: 'tloušťka linky', dash: 'délka čárky' } },
  arrow:   { label: 'Šipka', colors: ['yearly'], fields: { lineWidth: 'tloušťka čáry', headSize: 'velikost hrotu' } },
};
// Spaces inside the chart, px; `own` in every format that has none of its own.
const SPACES = {
  top:     { label: 'nad grafem', own: 8 },
  ticks:   { label: 'čárky pod mřížkou', own: 0, a4: 11 },
  axis:    { label: 'popisky pod osou X', own: 12, a4: 8 },
  left:    { label: 'popisky od osy Y', own: 12, a4: 5 },
  sides:   { label: 'čáry od krajů', own: 10, a4: 9 },
  bracket: { label: 'závorka od grafu', own: 14, a4: 19 },
  note:    { label: 'poznámky od závorky', own: 12, a4: 13 },
  notes:   { label: 'místo vpravo', own: 158, a4: 152, social: 118 },
};
const COLOR_NAMES = {
  yearly: 'Jednotlivé roky', average: 'Klouzavý průměr', trend: 'Trend', rise: 'Oteplení', text: 'Nadpis', muted: 'Vedlejší text',
  axis: 'Popisky os', grid: 'Mřížka', riseArea: 'Plocha oteplení',
};

// `uzemi` in the CSV; `kde` for texts.
const DATASETS = [
  { id: 'CR', label: 'Česko', kde: 'v ČR' },
  { id: 'JHC', label: 'Jihočeský kraj', kde: 'v Jihočeském kraji' },
  { id: 'JHM', label: 'Jihomoravský kraj', kde: 'v Jihomoravském kraji' },
  { id: 'KVK', label: 'Karlovarský kraj', kde: 'v Karlovarském kraji' },
  { id: 'VYS', label: 'Kraj Vysočina', kde: 'v Kraji Vysočina' },
  { id: 'HKK', label: 'Královéhradecký kraj', kde: 'v Královéhradeckém kraji' },
  { id: 'LBK', label: 'Liberecký kraj', kde: 'v Libereckém kraji' },
  { id: 'MSK', label: 'Moravskoslezský kraj', kde: 'v Moravskoslezském kraji' },
  { id: 'OLK', label: 'Olomoucký kraj', kde: 'v Olomouckém kraji' },
  { id: 'PAK', label: 'Pardubický kraj', kde: 'v Pardubickém kraji' },
  { id: 'PLK', label: 'Plzeňský kraj', kde: 'v Plzeňském kraji' },
  { id: 'PHA+STC', label: 'Praha a Středočeský kraj', kde: 'v Praze a Středočeském kraji' },
  { id: 'ULK', label: 'Ústecký kraj', kde: 'v Ústeckém kraji' },
  { id: 'ZLK', label: 'Zlínský kraj', kde: 've Zlínském kraji' },
];

const mean = values => values.reduce((a, b) => a + b, 0) / values.length;

// Centred 5-year average, from whole measured years only.
export function rollingAverage(data) {
  const measured = new Map(data.filter(d => !d.estimate).map(d => [d.year, d.value]));
  return new Map(data.map(({ year }) => {
    const window = [-2, -1, 0, 1, 2].map(i => measured.get(year + i));
    return [year, window.includes(undefined) ? null : mean(window)];
  }));
}

// Least squares through whole measured years; null under TREND_MIN_YEARS.
export function linearTrend(data) {
  const rows = data.filter(d => !d.estimate);
  if (rows.length < TREND_MIN_YEARS) return null;
  const mx = mean(rows.map(d => d.year)), my = mean(rows.map(d => d.value));
  const slope = rows.reduce((s, d) => s + (d.year - mx) * (d.value - my), 0) / rows.reduce((s, d) => s + (d.year - mx) ** 2, 0);
  const from = rows[0].year, to = rows[rows.length - 1].year;
  return { from, to, slope, at: year => my + slope * (year - mx), change: slope * (to - from) };
}

const fmt = (v, decimals = 1) => window.dataviz.format.number(v, decimals);
const signed = (v, decimals) => (v > 0 ? '+' : '') + fmt(v, decimals);

function view(data, from, to, { kde }) {
  const rows = data.filter(d => d.year >= from && d.year <= to);
  const average = rollingAverage(data), trend = linearTrend(rows), last = rows[rows.length - 1];
  const change = trend && Math.round(trend.change * 10) / 10, whole = rows.filter(d => !d.estimate).pop();
  return {
    data: rows, average, trend, last,
    title: `Průměrná roční teplota ${kde}`,
    subtitle: !trend ? 'Průměrné roční teploty v letech {od}–{do}'
      : !change ? 'Teplota se v letech {od}–{do} téměř nezměnila'
        : `Teplota se v letech {od}–{do} ${change > 0 ? 'zvýšila' : 'změnila'} o {narust-teploty}`,
    values: [
      { key: 'narust-teploty', label: 'Změna teploty podle trendu', value: trend && `${fmt(change)} °C` },
      { key: 'narust-za-dekadu', label: 'Změna teploty za 10 let podle trendu', value: trend && `${fmt(trend.slope * 10, 2)} °C` },
      { key: 'teplota-posledni-rok', label: 'Teplota v posledním celém roce', value: `${fmt(whole.value)} °C` },
      { key: 'od', label: 'První rok', value: `${from}` },
      { key: 'do', label: 'Poslední celý rok', value: `${whole.year}` },
    ],
    alt: `Průměrná roční teplota ${kde} v letech ${from}–${to}.`,
    yearsNote: [
      last.estimate && `Rok ${last.year} je odhad: chybějící měsíce (${12 - last.months}) nahrazuje normál 1991–2020. Do trendu ani klouzavého průměru se nepočítá.`,
      !trend && `Trend se ukazuje jen pro období s alespoň ${TREND_MIN_YEARS} celými roky.`,
    ].filter(Boolean).join(' ') || null,
    rows: rows.map(d => ({
      rok: d.year, teplota_c: d.value, klouzavy_prumer_5_let_c: average.get(d.year)?.toFixed(2) ?? '',
      trend_c: trend && !d.estimate ? trend.at(d.year).toFixed(3) : '', odhad: d.estimate ? 'ano' : '',
    })),
  };
}

const smoothedOf = v => v.data.filter(d => v.average.get(d.year) !== null);

const legend = v => [
  { id: 'roky', label: 'Průměrná teplota v jednotlivých letech', color: CFG.colors.yearly, mark: 'dot', part: 'yearly' },
  smoothedOf(v).length && { id: 'prumer', label: 'Klouzavý průměr přes 5 let', color: CFG.colors.average, mark: 'line', part: 'average' },
  v.trend && { id: 'trend', label: `Trend za období ${v.trend.from}–${v.trend.to}`, color: CFG.colors.trend, mark: 'box', part: 'trend' },
  v.last.estimate && { id: 'odhad', label: `Odhad pro rok ${v.last.year}`, color: CFG.colors.yearly, mark: 'ring', part: 'yearly' },
].filter(Boolean);

function draw(plot, v, { width, height, theme: base, space, notes, narrow, size, sizes, annotate }) {
  const theme = { ...base, axis: { ...base.axis, tickPadding: space.left } };
  const dv = window.dataviz, { data, average, trend, last } = v, { colors } = CFG;
  const smoothed = smoothedOf(v);

  const values = [...data.map(d => d.value), ...(trend ? [trend.at(trend.from), trend.at(trend.to)] : [])];
  const y = d3.scaleLinear([Math.floor(d3.min(values)), d3.max(values) + 0.15], [0, 1]);
  const margin = { top: space.top, bottom: Math.round(space.ticks + theme.axis.tickSize + space.axis + size('axis-x', sizes.axis)), right: notes ? space.notes : 8 };
  const { g, W, H, m, xAxis } = dv.plot(plot, {
    width, height: height - margin.top - margin.bottom, y, margin,
    yAxis: { tickValues: d3.range(y.domain()[0], Math.floor(y.domain()[1]) + 1), tickFormat: d => `${d} °C` },
  }, theme);
  const x = d3.scaleLinear([data[0].year, last.year], [space.sides, W - space.sides]);
  xAxis(x, { tickValues: dv.axis.years(x, W, narrow ? 48 : 60), tickFormat: String });
  d3.select(plot).selectAll('.dv-axis--x .tick line').attr('y1', space.ticks).attr('y2', space.ticks + theme.axis.tickSize);
  d3.select(plot).selectAll('.dv-axis--x .tick text').attr('y', space.ticks + theme.axis.tickSize + space.axis);
  d3.select(plot).selectAll('.dv-axis').attr('data-part', 'grid');
  d3.select(plot).selectAll('.dv-axis--y .tick line')
    .attr('stroke', colors.grid).attr('stroke-width', CFG.grid.lineWidth).attr('stroke-dasharray', CFG.grid.dash);

  const line = value => d3.line().x(d => x(d.year)).y(d => y(value(d)));
  const path = (part, rows, value, w) => g.append('path').attr('data-part', part).attr('d', line(value)(rows)).attr('fill', 'none')
    .attr('stroke', colors[part]).attr('stroke-width', w).attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round');

  const edge = W + space.bracket;
  if (trend) {
    const top = y(Math.max(trend.at(trend.from), trend.at(trend.to))), bottom = y(Math.min(trend.at(trend.from), trend.at(trend.to)));
    if (notes) {
      d3.select(plot).select('.dv-axes').insert('rect', ':first-child')
        .attr('data-with', 'rise').attr('width', edge).attr('y', top).attr('height', bottom - top).attr('fill', colors.riseArea);
      g.append('path').attr('data-part', 'rise').attr('d', `M${edge - CFG.rise.bracketDepth},${top}H${edge}V${bottom}H${edge - CFG.rise.bracketDepth}`)
        .attr('fill', 'none').attr('stroke', colors.rise).attr('stroke-width', CFG.rise.lineWidth);
    }
    path('trend', [{ year: trend.from }, { year: trend.to }], d => trend.at(d.year), CFG.trend.lineWidth).attr('stroke-opacity', CFG.trend.opacity);
  }

  const measured = data.filter(d => !d.estimate);
  path('yearly', measured, d => d.value, CFG.yearly.lineWidth).attr('stroke-opacity', CFG.yearly.lineOpacity);
  if (last.estimate) path('yearly', data.slice(-2), d => d.value, CFG.yearly.lineWidth)
    .attr('stroke-opacity', CFG.yearly.lineOpacity).attr('stroke-linecap', 'butt').attr('stroke-dasharray', '3 3');
  // A 5-year average is known two years later.
  path('average', smoothed, d => average.get(d.year), CFG.average.lineWidth).attr('data-delay', x(2) - x(0));
  g.selectAll('circle').data(data).join('circle').attr('data-part', 'yearly')
    .attr('cx', d => x(d.year)).attr('cy', d => y(d.value)).attr('r', CFG.yearly.dotRadius)
    .attr('fill', d => d.estimate ? theme.color.ui.background : colors.yearly)
    .attr('stroke', colors.yearly).attr('stroke-width', d => d.estimate ? 1.5 : 0);

  const under = m.top + H + space.ticks + theme.axis.tickSize, right = m.left + W, beside = { y: m.top, h: H, axis: 'x' };
  const areas = [
    { path: 'inner.top', x: m.left, y: 0, w: W, h: m.top, axis: 'y', sign: 1 },
    { path: 'inner.ticks', x: m.left, y: m.top + H, w: W, h: space.ticks, axis: 'y', sign: -1 },
    { ...beside, path: 'inner.left', x: m.left - space.left, w: space.left, sign: 1 },
    { path: 'inner.axis', x: m.left, y: under, w: W, h: space.axis, axis: 'y', sign: -1 },
    { ...beside, path: 'inner.sides', x: m.left, w: space.sides, sign: 1 },
    { ...beside, path: 'inner.sides', x: right - space.sides, w: space.sides, sign: -1 },
  ];
  if (!notes) return areas;
  areas.push(
    { ...beside, path: 'inner.bracket', x: right, w: space.bracket, sign: 1 },
    { ...beside, path: 'inner.note', x: right + space.bracket, w: space.note, sign: 1 },
    { ...beside, path: 'inner.notes', x: right + space.bracket + space.note, w: Math.max(0, space.notes - space.bracket - space.note), sign: -1 },
  );
  const px = (left, top) => ({ x: `${left}px`, y: `${top}px` });
  const left = edge + space.note, list = [], number = size('note-zmena', sizes.number ?? 28), small = size('note-zmena-popis', sizes.note ?? 13);
  let lastY = y(last.value);
  if (trend) {
    const top = y(trend.at(trend.to)), middle = (top + y(trend.at(trend.from))) / 2;
    const lines = ['za období', `${trend.from}–${trend.to}`, `(**${signed(trend.slope * 10, 2)} °C**`, 'za dekádu)'];
    // The number and the lines under it, centred on the bracket; from here on their baselines.
    const step = 0.36 * number + 0.95 * small, first = middle + (0.73 * number - step - (lines.length - 1) * 1.2 * small) / 2;
    list.push(
      { id: 'zmena', part: 'rise', lines: [`**${signed(trend.change)} °C**`], at: px(left, first), fontSize: number, color: colors.rise },
      { id: 'zmena-popis', part: 'rise', lines, at: px(left, first + step), fontSize: small, color: colors.rise },
    );
    lastY = Math.max(10, Math.min(top, y(last.value)) - 44);
  }
  list.push({
    id: 'posledni-rok', part: 'arrow', lines: [last.estimate ? `${last.year} (odhad)` : `${last.year}`, `**${fmt(last.value)} °C**`],
    target: { x: last.year, y: last.value }, at: px(left - 4, lastY), side: 'right', color: colors.yearly,
    fontSize: size('note-posledni-rok', sizes.axis), strokeWidth: CFG.arrow.lineWidth, headSize: CFG.arrow.headSize, background: false,
  });
  annotate(g, list, { xScale: x, yScale: y, inner: { w: W, h: H } });
  return areas;
}

export default {
  id: 'prumerna-rocni-teplota-cr',
  source: '../data/chmi-teplota',
  csv: 'teplota.csv',
  datasets: DATASETS,
  web: 'faktaoklimatu.cz/teplota-cr',
  parse: d => ({ dataset: d.uzemi, year: +d.rok, value: +d.teplota, months: +d.mesicu, estimate: +d.mesicu < 12 }),
  years: data => data.map(d => ({ year: d.year, label: d.estimate ? `${d.year} (odhad)` : `${d.year}` })),
  defaultTo: data => data.filter(d => !d.estimate).pop().year,
  view, legend, draw, cfg: CFG, parts: PARTS, spaces: SPACES, colorNames: COLOR_NAMES,
  carousel: [{}, { chart: false }],
  animation: [
    { draw: ['yearly', 'average'], length: 6 },
    { show: ['trend'], length: 0.8 },
    { show: ['rise'], notes: ['zmena', 'zmena-popis'], length: 0.8 },
    { notes: ['posledni-rok'], length: 0.8 },
  ],
  styles: [{ id: 'note-posledni-rok', from: 0, to: 0, words: 3, format: 'a4', size: 9 }],
  moves: {},
};
