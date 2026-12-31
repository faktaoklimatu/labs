/* Styles of single texts in an infographic: size, colour, bold, italic, for a whole text or some of its words.
 *
 * A patch: { id, format?, from?, to?, words?, size?, color?, bold?, italic? }
 *   id        the text's data-text
 *   format    only in this format (sizes); without it in all of them
 *   from, to  the first and last word (counted from 0); without them the whole text
 *   words     how many words the text had: with another count the patch is skipped, its words are not there any more
 *   color     a name from the chart's colours, or a hex
 * Later patches win. Words are counted, not letters, so "o 2,3 °C" stays bold when the number changes.
 */
const WORD = /[^\s\u00a0\u2009\u202f]+/g;
const PROPS = ['size', 'color', 'bold', 'italic'];

export const forFormat = (patches, format) => patches.filter(p => !p.format || p.format === format);
export const wholeSize = (patches, id, size) => patches.reduce((s, p) => (p.id === id && p.from == null && p.size) || s, size);

const fits = (p, id, count) => p.id === id && (p.from == null || (p.words === count && p.to < count));
const merge = patches => Object.assign({}, ...patches.map(p => Object.fromEntries(PROPS.filter(k => p[k] != null).map(k => [k, p[k]]))));

// The style of every word of a plain string, before it is drawn (for wrapping).
export function wordStyles(text, id, patches) {
  const count = (text.match(WORD) ?? []).length;
  const mine = patches.filter(p => fits(p, id, count));
  return Array.from({ length: count }, (_, i) => merge(mine.filter(p => p.from == null || (i >= p.from && i <= p.to))));
}
export const countWords = text => (text.match(WORD) ?? []).length;

export const italicFamily = (family, italic) => {
  const name = /inter/i.test(family) ? 'Inter' : 'Roboto';
  return `"${name}${italic ? ' Italic' : ''}", system-ui, sans-serif`;
};

const leavesOf = el => el.querySelector('tspan') ? [...el.querySelectorAll('tspan')].filter(t => !t.querySelector('tspan')) : [el];

// Words of a drawn text as [start, end) in its textContent. A row (a tspan with its own x) ends a word.
export function wordsOf(el) {
  const words = [];
  let row = '', start = 0, at = 0;
  const flush = () => { for (const m of row.matchAll(WORD)) words.push([start + m.index, start + m.index + m[0].length]); row = ''; start = at; };
  leavesOf(el).forEach(leaf => {
    if (leaf !== el && (leaf.hasAttribute('x') || (leaf.parentNode.hasAttribute('x') && leaf.parentNode !== el && !leaf.previousSibling))) flush();
    row += leaf.textContent;
    at += leaf.textContent.length;
  });
  flush();
  return words;
}

export function patchText(el, patches, colorOf) {
  const words = el.__words = wordsOf(el);
  const mine = patches.filter(p => fits(p, el.dataset.text, words.length));
  if (!mine.length) return;
  const covers = (p, i) => p.from == null || (i >= words[p.from][0] && i < words[p.to][1]);
  const size = wholeSize(mine, el.dataset.text, null);
  if (size) el.setAttribute('font-size', size);   // the rows' line height is in em
  const base = getComputedStyle(el).fontFamily;
  let at = 0;
  leavesOf(el).forEach(leaf => {
    const text = leaf.textContent, runs = [];
    for (const ch of text) {
      const style = merge(mine.filter(p => covers(p, at))), key = JSON.stringify(style), last = runs[runs.length - 1];
      if (last?.key === key) last.text += ch; else runs.push({ key, style, text: ch });
      at += ch.length;
    }
    leaf.replaceChildren(...runs.map(({ style, text: t }) => {
      const run = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
      run.textContent = t;
      if (style.size) run.setAttribute('font-size', style.size);
      if (style.color) run.setAttribute('fill', colorOf(style.color));
      if (style.bold != null) run.setAttribute('font-weight', style.bold ? 700 : 400);
      if (style.italic != null) run.setAttribute('font-family', italicFamily(base, style.italic));
      return run;
    }));
  });
}

// Adds a change to the list: merged into the patch for the same words, if there is one.
export function addPatch(patches, { id, format, from, to, words }, change) {
  const same = patches.findIndex(p => p.id === id && p.format === format && p.from === from && p.to === to && p.words === words);
  const patch = { ...(same >= 0 ? patches[same] : { id, format, from, to, words }), ...change };
  // A change to the whole text also replaces what single words had.
  const rest = patches.filter((p, i) => i !== same).map(p => {
    if (from != null || p.id !== id || p.from == null || (format && p.format !== format)) return p;
    const left = { ...p };
    Object.keys(change).forEach(k => delete left[k]);
    return PROPS.some(k => left[k] != null) ? left : null;
  }).filter(Boolean);
  return [...rest, JSON.parse(JSON.stringify(patch))];
}
