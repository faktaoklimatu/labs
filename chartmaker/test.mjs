// node chartmaker/test.mjs
import assert from 'node:assert/strict';
import { cutLine, pointsOf, timeline } from './animation.js';
import { customSize } from './custom-size.js';
import { openEdits } from './edits.js';
import { fill, hasOwnNumbers, unfilled } from './values.js';
import { addPatch, forFormat, wholeSize, wordStyles } from './text-styles.js';

const words = { id: 'subtitle', from: 5, to: 8, words: 9 };
let p = addPatch([], words, { bold: true });
p = addPatch(p, words, { color: 'average' });
assert.deepEqual(p, [{ ...words, bold: true, color: 'average' }]);

// The number changes, the style stays; with other words it is not used.
const styled = t => wordStyles(t, 'subtitle', p).map(s => !!s.bold);
assert.deepEqual(styled('Teplota se v\u00a0letech 1961–2025 zvýšila o\u00a02,3\u00a0°C').slice(4), [false, true, true, true, true]);
assert.ok(styled('Teplota se v letech 1961–1990 téměř nezměnila').every(b => !b));

// The whole text wins over its words, and a size belongs to its format.
p = addPatch(p, { id: 'subtitle' }, { bold: false });
assert.deepEqual(p, [{ ...words, color: 'average' }, { id: 'subtitle', bold: false }]);
p = addPatch(p, { id: 'subtitle', format: 'a4' }, { size: 30 });
assert.equal(wholeSize(forFormat(p, 'a4'), 'subtitle', 16), 30);
assert.equal(wholeSize(forFormat(p, 'slide'), 'subtitle', 17), 17);

// Values in texts: one without a value stays visible.
const values = [{ key: 'narust', value: '2,3 °C' }, { key: 'dekada', value: null }];
assert.equal(fill('o {narust}, {dekada}, {jine}', values), 'o 2,3 °C, {dekada}, {jine}');
assert.deepEqual(unfilled('o {narust}, {dekada}, {jine} {jine}', values), ['{dekada}', '{jine}']);
assert.ok(hasOwnNumbers('o 2,3 °C') && !hasOwnNumbers('o {co2}'));

// Edits: kept over a reload, only the changed ones, and gone after clear().
const stored = new Map(), storage = { getItem: k => stored.get(k) ?? null, setItem: (k, v) => stored.set(k, v) };
const chart = () => ({ id: 'graf', cfg: { colors: { trend: '#28afb0' }, average: { lineWidth: 4.5 } }, styles: [], moves: {} });
const open = (c = chart(), a4 = { padding: { top: 33 } }) => ({ c, a4, e: openEdits(c, { a4 }, storage) });
let { e } = open();
assert.equal(e.any(), false);
e.set('cfg', 'average.lineWidth', 3);
e.set('a4', 'padding.top', 40);
e.moves = { a4: { note: { text: [1, 2] } }, slide: {} };
let again = open();
assert.equal(again.c.cfg.average.lineWidth, 3);
assert.equal(again.a4.padding.top, 40);
assert.deepEqual(again.e.changes(), { chart: 'graf', cfg: { 'average.lineWidth': 3 }, a4: { 'padding.top': 40 }, moves: { a4: { note: { text: [1, 2] } } } });
again.e.hidden = ['trend', 'grid'];
assert.deepEqual(open().e.changes().hidden, ['grid', 'trend']);
again.e.hidden = [];
assert.equal(again.e.changes().hidden, undefined);
again.e.reset('a4', 'padding.top');
assert.equal(again.a4.padding.top, 33);
again.e.clear();
assert.equal(again.c.cfg.average.lineWidth, 4.5);
assert.equal(open().e.any(), false);

// What was tuned with the first version's sidebar comes along; values the chart no longer has do not.
stored.clear();
globalThis.location ??= { pathname: '/app/' };
stored.set(`dv-tune:${location.pathname}:Barvy:touched`, '{"trend":"#118833","zmizela":"#000000"}');
stored.set(`dv-tune:${location.pathname}:Rozestupy A4:touched`, '{"padding.top":50}');
stored.set('cm-styles:prumerna-rocni-teplota-cr', '[{"id":"title","bold":false}]');
assert.equal(open().e.any(), false);   // another chart on the same page
again = open({ ...chart(), id: 'prumerna-rocni-teplota-cr' });
assert.deepEqual(again.e.changes(), { chart: 'prumerna-rocni-teplota-cr', cfg: { 'colors.trend': '#118833' }, a4: { 'padding.top': 50 }, styles: [{ id: 'title', bold: false }] });

// Any size gives exactly its px, room for the chart, and the layout by its shape.
for (const [w, h] of [[1200, 630], [1080, 1080], [1080, 1920], [3000, 300], [301, 3999], [1999, 1333]]) for (const times of [1, 2, 4]) {
  const c = customSize(w, h);
  assert.deepEqual([c.width, c.height].map(side => Math.floor(side * c.scale * times)), [w * times, h * times]);
  assert.ok(c.width >= 480 && c.height >= 440, `${w}×${h}`);
}
assert.equal(customSize(1200, 630).key, 'custom');
assert.equal(customSize(1080, 1920).key, 'customTall');

// Animation: a line is cut between its points, steps follow one another.
const line = pointsOf('M0,10L10,20L20,0');
assert.deepEqual(line, [[0, 10], [10, 20], [20, 0]]);
assert.deepEqual(cutLine(line, 15), [[0, 10], [10, 20], [15, 10]]);
assert.equal(cutLine(line, 0), null);
assert.deepEqual(cutLine(line, 20), line);
assert.deepEqual(timeline([{ length: 3 }, { length: 1 }]).map(s => [s.from, s.to]), [[0, 0.75], [0.75, 1]]);
console.log('ok');
