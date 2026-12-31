/* What a chart needs before it can be drawn: its data, the source and the fonts texts are measured with. */
const FONTS = ['300 16px Roboto', ...['Roboto', 'Inter', '"Roboto Italic"', '"Inter Italic"'].flatMap(f => [`400 16px ${f}`, `700 16px ${f}`])];

// → { source: zdroj.json, all: rows of every dataset }
export async function load(chart) {
  const [source, all] = await Promise.all([
    d3.json(`${chart.source}/zdroj.json`), d3.csv(`${chart.source}/${chart.csv}`, chart.parse), ...FONTS.map(f => document.fonts.load(f, 'aě')),
  ]);
  return { source, all };
}

// One of the chart's datasets, the first by default → { dataset, data, years }
export function pick(chart, all, id = chart.datasets?.[0].id) {
  const dataset = chart.datasets?.find(d => d.id === id), data = dataset ? all.filter(d => d.dataset === id) : all;
  return { dataset, data, years: chart.years(data) };
}

// All spaces of one format for this chart: the format's, with the chart's own over them (chart.space), those inside
// the chart (inner), and where its legend is. A format like another one takes the chart's values for that one.
export function spacesOf(chart, key, { space, like = key }) {
  const inner = Object.fromEntries(Object.entries(chart.spaces).map(([name, s]) => [name, s[like] ?? s.own])), corner = chart.legendAt === 'corner';
  const all = { ...structuredClone(space), inner, legend: { x: 0, y: 0, over: corner, column: corner, background: false } };
  for (const [path, value] of Object.entries(chart.space?.[like] ?? {})) {
    const [group, name] = path.split('.');
    all[group][name] = value;
  }
  return all;
}
