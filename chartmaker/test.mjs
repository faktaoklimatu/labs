// node chartmaker/test.mjs
import assert from 'node:assert/strict';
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
console.log('ok');
