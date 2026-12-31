/* Average and trend of yearly values, the same for every chart: data is [{ year, value, estimate? }]. */

// A trend over fewer years says more about single warm or cold years than about the climate.
export const TREND_MIN_YEARS = 30;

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
