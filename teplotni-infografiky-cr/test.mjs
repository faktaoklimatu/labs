// node teplotni-infografiky-cr/test.mjs
// Expected values: the FoK spreadsheet behind faktaoklimatu.cz/infografiky/teplota-cr (1961–2025).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import chart from './prumerna-rocni-teplota.js';
import { linearTrend, rollingAverage } from './trend.js';
import days, { days as daysOf } from './tropicke-a-ledove-dny.js';

function rows({ source, csv, parse }) {
  const [head, ...lines] = readFileSync(new URL(`${source}/${csv}`, import.meta.url), 'utf8').trim().split('\n').map(l => l.split(','));
  return lines.map(l => parse(Object.fromEntries(head.map((h, i) => [h, l[i]]))));
}
const all = rows(chart);
const data = all.filter(d => d.dataset === 'CR' && d.year <= 2025);
for (const { id } of chart.datasets) assert.equal(all.filter(d => d.dataset === id).length, all.filter(d => d.dataset === 'CR').length);
assert.equal(new Set(all.map(d => d.dataset)).size, chart.datasets.length);
const close = (a, b, e) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

const trend = linearTrend(data);
close(trend.slope, 0.03631993, 1e-7);
close(trend.change, 2.3245, 1e-3);

const average = rollingAverage(data);
assert.equal(average.get(1962), null);
close(average.get(1963), 6.80, 0.005);
close(average.get(2023), 9.20, 0.005);
assert.equal(average.get(2024), null);

const estimated = [...data, { year: 2026, value: 20, estimate: true }];
assert.equal(linearTrend(estimated).slope, trend.slope);
assert.equal(rollingAverage(estimated).get(2024), null);
assert.equal(linearTrend(data.filter(d => d.year > 1996)), null);
assert.ok(linearTrend(data.filter(d => d.year >= 1996)));

// Tropical and ice days: the FoK spreadsheet behind /infografiky/tropicke-dny-brno and -praha (1961–2020).
for (const [id, ice, tropical, average1963] of [['brno-turany', -0.2394554043, 0.2564879133, 43.8], ['praha-ruzyne', -0.2383161989, 0.1131703251, 45.2]]) {
  const mine = rows(days).filter(d => d.dataset === id && d.year <= 2020), of = kind => mine.map(d => ({ year: d.year, value: d[kind] }));
  assert.equal(mine.length, 60);
  close(linearTrend(of('ice')).slope, ice, 1e-9);
  close(linearTrend(of('tropical')).slope, tropical, 1e-9);
  close(rollingAverage(of('ice')).get(1963), average1963, 1e-9);
}
assert.deepEqual([1, 3, 5, 0].map(n => daysOf(n, 'ice')), ['1 ledový den', '3 ledové dny', '5 ledových dní', '0 ledových dní']);
console.log('ok');
