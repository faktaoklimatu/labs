/* Average annual temperature in Czechia: single years, 5-year average, linear trend. */

// A trend over fewer years says more about single warm or cold years than about the climate.
const TREND_MIN_YEARS = 30;

// Look: colours and widths of the 2023 Illustrator original (px at A4 width, 842).
const CFG = {
  colors:  { yearly: '#000080', average: '#ff4446', trend: '#28afb0', rise: '#5f6875', text: '#3a3a45', muted: '#53616e', grid: '#bdc3cd', riseArea: '#f4f4f4' },
  yearly:  { lineWidth: 1.1, lineOpacity: 0.35, dotRadius: 2.8 },
  average: { lineWidth: 4.5 },
  trend:   { lineWidth: 10, opacity: 0.42 },
  rise:    { lineWidth: 2.25, bracketDepth: 12 },
  grid:    { lineWidth: 0.6, dash: 4 },
  arrow:   { lineWidth: 1, headSize: 6 },
  notes:   { width: 158, widthNarrow: 118 },   // px kept free for them right of the plot
};
const COLOR_NAMES = {
  yearly: 'Jednotlivé roky', average: 'Klouzavý průměr', trend: 'Trend', rise: 'Oteplení', text: 'Text', muted: 'Vedlejší text',
  grid: 'Mřížka', riseArea: 'Plocha oteplení',
};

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

function view(data, from, to) {
  const rows = data.filter(d => d.year >= from && d.year <= to);
  const average = rollingAverage(data), trend = linearTrend(rows), last = rows[rows.length - 1];
  const change = trend && Math.round(trend.change * 10) / 10;
  const subtitle = !trend ? `Průměrné roční teploty v letech ${from}–${to}`
    : !change ? `Teplota se v letech ${trend.from}–${trend.to} téměř nezměnila`
      : `Teplota se v letech ${trend.from}–${trend.to} ${change > 0 ? 'zvýšila' : 'snížila'} o ${fmt(Math.abs(change))} °C`;
  return {
    data: rows, average, trend, last,
    title: 'Průměrná roční teplota v ČR',
    subtitle,
    alt: `Průměrná roční teplota v ČR v letech ${from}–${to}. ${subtitle}.`,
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
  { id: 'roky', label: 'Průměrná teplota v jednotlivých letech', color: CFG.colors.yearly, mark: 'dot' },
  smoothedOf(v).length && { id: 'prumer', label: 'Klouzavý průměr přes 5 let', color: CFG.colors.average, mark: 'line' },
  v.trend && { id: 'trend', label: `Trend za období ${v.trend.from}–${v.trend.to}`, color: CFG.colors.trend, mark: 'band' },
  v.last.estimate && { id: 'odhad', label: `Odhad pro rok ${v.last.year}`, color: CFG.colors.yearly, mark: 'ring' },
].filter(Boolean);

function draw(plot, v, { width, height, theme, notes, narrow, size, sizes, annotate }) {
  const dv = window.dataviz, { data, average, trend, last } = v, { colors } = CFG;
  const smoothed = smoothedOf(v);

  const values = [...data.map(d => d.value), ...(trend ? [trend.at(trend.from), trend.at(trend.to)] : [])];
  const y = d3.scaleLinear([Math.floor(d3.min(values)), d3.max(values) + 0.15], [0, 1]);
  const margin = { top: 8, bottom: Math.round(theme.axis.tickSize + theme.axis.tickPadding + size('axis-x', sizes.axis)), right: !notes ? 8 : narrow ? CFG.notes.widthNarrow : CFG.notes.width };
  const { g, W, H, xAxis } = dv.plot(plot, {
    width, height: height - margin.top - margin.bottom, y, margin,
    yAxis: { tickValues: d3.range(y.domain()[0], Math.floor(y.domain()[1]) + 1), tickFormat: d => `${d} °C` },
  }, theme);
  const x = d3.scaleLinear([data[0].year, last.year], [10, W - 10]);
  xAxis(x, { tickValues: dv.axis.years(x, W, narrow ? 48 : 60), tickFormat: String });
  d3.select(plot).selectAll('.dv-axis--y .tick line')
    .attr('stroke', colors.grid).attr('stroke-width', CFG.grid.lineWidth).attr('stroke-dasharray', CFG.grid.dash);

  const line = value => d3.line().x(d => x(d.year)).y(d => y(value(d)));
  const path = (rows, value, color, w) => g.append('path').attr('d', line(value)(rows)).attr('fill', 'none')
    .attr('stroke', color).attr('stroke-width', w).attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round');

  if (trend) {
    const top = y(Math.max(trend.at(trend.from), trend.at(trend.to))), bottom = y(Math.min(trend.at(trend.from), trend.at(trend.to)));
    if (notes) {
      d3.select(plot).select('.dv-axes').insert('rect', ':first-child')
        .attr('width', W + 14).attr('y', top).attr('height', bottom - top).attr('fill', colors.riseArea);
      g.append('path').attr('d', `M${W + 14 - CFG.rise.bracketDepth},${top}H${W + 14}V${bottom}H${W + 14 - CFG.rise.bracketDepth}`)
        .attr('fill', 'none').attr('stroke', colors.rise).attr('stroke-width', CFG.rise.lineWidth);
    }
    path([{ year: trend.from }, { year: trend.to }], d => trend.at(d.year), colors.trend, CFG.trend.lineWidth).attr('stroke-opacity', CFG.trend.opacity);
  }

  const measured = data.filter(d => !d.estimate);
  path(measured, d => d.value, colors.yearly, CFG.yearly.lineWidth).attr('stroke-opacity', CFG.yearly.lineOpacity);
  if (last.estimate) path(data.slice(-2), d => d.value, colors.yearly, CFG.yearly.lineWidth)
    .attr('stroke-opacity', CFG.yearly.lineOpacity).attr('stroke-linecap', 'butt').attr('stroke-dasharray', '3 3');
  path(smoothed, d => average.get(d.year), colors.average, CFG.average.lineWidth);
  g.selectAll('circle').data(data).join('circle')
    .attr('cx', d => x(d.year)).attr('cy', d => y(d.value)).attr('r', CFG.yearly.dotRadius)
    .attr('fill', d => d.estimate ? theme.color.ui.background : colors.yearly)
    .attr('stroke', colors.yearly).attr('stroke-width', d => d.estimate ? 1.5 : 0);

  if (!notes) return;
  const px = (left, top) => ({ x: `${left}px`, y: `${top}px` });
  const left = W + 26, list = [], number = size('note-zmena', 28), small = size('note-zmena-popis', 13);
  let lastY = y(last.value);
  if (trend) {
    const top = y(trend.at(trend.to)), middle = (top + y(trend.at(trend.from))) / 2;
    list.push(
      { id: 'zmena', lines: [`**${signed(trend.change)} °C**`], at: px(left, middle - number * 0.45), fontSize: number, color: colors.rise },
      { id: 'zmena-popis', lines: ['za období', `${trend.from}–${trend.to}`, `(**${signed(trend.slope * 10, 2)} °C**`, 'za dekádu)'],
        at: px(left, middle + number * 0.2 + small * 0.75), fontSize: small, color: colors.rise },
    );
    lastY = Math.max(10, Math.min(top, y(last.value)) - 44);
  }
  list.push({
    id: 'posledni-rok', lines: [last.estimate ? `${last.year} (odhad)` : `${last.year}`, `**${fmt(last.value)} °C**`],
    target: { x: last.year, y: last.value }, at: px(left - 4, lastY), side: 'right', color: colors.yearly,
    fontSize: size('note-posledni-rok', sizes.axis), strokeWidth: CFG.arrow.lineWidth, headSize: CFG.arrow.headSize, background: false,
  });
  annotate(g, list, { xScale: x, yScale: y, inner: { w: W, h: H } });
}

export default {
  id: 'prumerna-rocni-teplota-cr',
  source: '../data/chmi-teplota',
  csv: 'teplota-cr.csv',
  web: 'faktaoklimatu.cz/teplota-cr',
  parse: d => ({ year: +d.rok, value: +d.teplota, months: +d.mesicu, estimate: +d.mesicu < 12 }),
  years: data => data.map(d => ({ year: d.year, label: d.estimate ? `${d.year} (odhad)` : `${d.year}` })),
  defaultTo: data => data.filter(d => !d.estimate).pop().year,
  view, legend, draw, cfg: CFG, colorNames: COLOR_NAMES,
  styles: [],
  moves: {},
};
