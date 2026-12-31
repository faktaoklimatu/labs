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

// The spaces inside the chart in one format: its own values, or those for that format (or the one it is like).
export const innerSpaces = (chart, format) => Object.fromEntries(Object.entries(chart.spaces).map(([key, s]) => [key, s[format] ?? s.own]));
