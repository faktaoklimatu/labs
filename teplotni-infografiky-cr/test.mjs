// node teplotni-infografiky-cr/test.mjs
// Expected values: the FoK spreadsheet behind faktaoklimatu.cz/infografiky/teplota-cr (1961–2025).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import chart, { linearTrend, rollingAverage } from './prumerna-rocni-teplota.js';

const [head, ...lines] = readFileSync(new URL('../data/chmi-teplota/teplota.csv', import.meta.url), 'utf8').trim().split('\n').map(l => l.split(','));
const all = lines.map(l => chart.parse(Object.fromEntries(head.map((h, i) => [h, l[i]]))));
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
console.log('ok');
