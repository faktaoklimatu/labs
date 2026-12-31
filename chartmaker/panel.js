/* The panel of advanced edits: what is picked in the infographic, or with nothing picked its parts, colours and spaces.
 *
 * editPanel(root, { chart, edits, charted, redraw, pick, areas, copy, revert }) → { show(selection, format) }
 *   charted(format)   does it show the chart? If not, only what is left is offered
 *   selection  { id, part } from text-editor.js, or null
 *   pick(part or null), areas(on), copy(button), revert()   what its buttons do
 * UNIVERSAL: the colours every chart has, with their names; the others are the chart's own (chart.colorNames)
 * SPACES: { group: { path: label } } of the spaces every infographic has; a chart adds its own (chart.spaces) as inner.*
 */
import { isOpen } from './sections.js';

const TEXTS = {
  title: 'Nadpis', subtitle: 'Podnadpis', number: 'Číslo', sentence: 'Věta', points: 'Text vedle grafu', legend: 'Legenda', note: 'Poznámka', 'axis-x': 'Popisky osy X', 'axis-y': 'Popisky osy Y',
  source: 'Zdroj dat', credit: 'Autor grafiky', licence: 'Licence', web: 'Odkaz na web',
};
export const UNIVERSAL = { text: 'Nadpis', muted: 'Vedlejší text', axis: 'Popisky os', grid: 'Mřížka' };
const AXIS = { label: UNIVERSAL.axis, colors: ['axis'], fields: {} };   // a part of every chart
const EYE = `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" aria-hidden="true">
  <path d="M1.5 8C3 5.2 5.3 3.8 8 3.8s5 1.4 6.5 4.2c-1.5 2.8-3.8 4.2-6.5 4.2S3 10.8 1.5 8z"/><circle cx="8" cy="8" r="1.9"/><path class="cm-eye-off" d="M3 13L13 3"/></svg>`;
export const SPACES = {
  'Okraje': { 'padding.top': 'nahoře', 'padding.bottom': 'dole', 'padding.left': 'vlevo', 'padding.right': 'vpravo' },
  'Mezery': { 'gaps.title': 'pod nadpisem', 'gaps.subtitle': 'pod podnadpisem', 'chart.legend': 'pod legendou', 'chart.bottom': 'pod grafem', 'gaps.number': 'pod číslem' },
  'Text vedle grafu': { 'side.width': 'šířka textu', 'side.gap': 'od grafu' },
  'Odsazení grafu': { 'chart.left': 'vlevo', 'chart.right': 'vpravo' },
};
const SPACE_OF = { title: { 'gaps.title': 'pod nadpisem' }, subtitle: { 'gaps.subtitle': 'pod podnadpisem' }, legend: { 'chart.legend': 'pod legendou' },
  number: { 'gaps.number': 'pod číslem' }, points: { 'side.width': 'šířka textu', 'side.gap': 'od grafu' } };
const HEX = /^#?[0-9a-f]{6}$/i;

const html = (tag, className, ...children) => {
  const el = Object.assign(document.createElement(tag), { className });
  el.append(...children);
  return el;
};

export function editPanel(root, { chart, edits, charted, redraw, pick, areas, copy, revert }) {
  let built = null, syncers = [], areasShown = false;
  const parts = { ...chart.parts, axis: AXIS };

  function button(text, onclick, className = '') {
    return Object.assign(html('button', className, text), { type: 'button', onclick });
  }

  // One value with its name; a changed one gets a button back to the chart's own.
  // While it is being changed in the infographic, by dragging, its row is marked.
  function row(label, inputs, { get, sync, changed, reset }) {
    const back = button('↺', () => { reset(); redraw(); }, 'cm-back');
    back.title = 'Vrátit původní hodnotu';
    back.setAttribute('aria-label', `Vrátit původní hodnotu: ${label}`);
    const el = html('div', 'cm-field', html('span', '', label), back, ...inputs);
    let was, fading;
    syncers.push(() => {
      sync();
      back.hidden = !changed();
      if (was !== undefined && was !== get() && !el.contains(document.activeElement)) {
        el.classList.add('cm-field--moving');
        el.scrollIntoView({ block: 'nearest' });
        clearTimeout(fading);
        fading = setTimeout(() => el.classList.remove('cm-field--moving'), 800);
      }
      was = get();
    });
    return el;
  }

  function number(label, { get, set, min = 0, max = 2000, step, ...rest }) {
    const input = Object.assign(document.createElement('input'), { type: 'number', min, max, step });
    input.setAttribute('aria-label', label);
    input.oninput = () => { const v = input.valueAsNumber; if (v >= min && v <= max) { set(v); redraw(); } };
    input.onblur = () => { input.value = get(); };
    return row(label, [input], { ...rest, get, sync: () => { if (document.activeElement !== input || input.valueAsNumber !== get()) input.value = get(); } });
  }

  const setting = (target, path) => ({
    get: () => edits.get(target, path), set: v => edits.set(target, path, v),
    changed: () => edits.changed(target, path), reset: () => edits.reset(target, path),
  });
  const space = (format, path, label) => number(label, { ...setting(format, path), step: 1 });
  const look = (path, label) => {
    const value = edits.get('cfg', path);
    return number(label, { ...setting('cfg', path), step: value < 1 ? 0.05 : value < 6 ? 0.1 : 1, ...(/opacity/i.test(path) && { max: 1 }) });
  };

  function color(name, label = UNIVERSAL[name] ?? chart.colorNames[name] ?? name) {
    const { get, set, ...rest } = setting('cfg', `colors.${name}`);
    const picker = Object.assign(document.createElement('input'), { type: 'color' }), text = Object.assign(document.createElement('input'), { type: 'text', maxLength: 7, spellcheck: false });
    picker.setAttribute('aria-label', label);
    text.setAttribute('aria-label', `${label}, kód barvy`);
    picker.oninput = () => { set(picker.value); redraw(); };
    text.oninput = () => { const v = text.value.trim(); if (HEX.test(v)) { set(`#${v.replace('#', '').toLowerCase()}`); redraw(); } };
    text.onblur = () => { text.value = get(); };
    return row(label, [picker, text], { ...rest, get, sync: () => { picker.value = get(); if (document.activeElement !== text) text.value = get(); } });
  }

  function check(label, { get, set, ...rest }) {
    const input = Object.assign(document.createElement('input'), { type: 'checkbox', onchange: () => { set(input.checked); redraw(); } });
    input.setAttribute('aria-label', label);
    return row(label, [input], { ...rest, get, sync: () => { input.checked = get(); } });
  }
  const legendFields = format => [
    html('div', 'cm-pairs', ...[['x', 'doprava'], ['y', 'dolů']].map(([key, label]) => number(label, { ...setting(format, `legend.${key}`), min: -2000, step: 1 }))),
    ...[['over', 'Přes graf, nezabírá místo'], ['column', 'Položky pod sebou'], ['background', 'Bílé pozadí']].map(([key, label]) => check(label, setting(format, `legend.${key}`))),
  ];
  const isSpace = path => !path.startsWith('legend.');

  function move(format, note, axis, label) {
    const own = () => edits.moves[format]?.[note] ?? {};
    const get = () => own().text?.[axis] ?? 0;
    const set = v => {
      const text = [...(own().text ?? [0, 0])];
      text[axis] = v;
      edits.moves = { ...edits.moves, [format]: { ...edits.moves[format], [note]: { ...own(), text } } };
    };
    return number(label, { get, set, min: -2000, step: 1, changed: () => get() !== 0, reset: () => set(0) });
  }

  function section(title, ...children) {
    const details = Object.assign(html('details', 'cm-section', html('summary', '', title), ...children), { open: isOpen(title) });
    details.dataset.section = title;
    return details;
  }
  const partFields = name => {
    const part = parts[name];
    return [...part.colors.map(c => color(c, part.colors.length === 1 ? 'barva' : undefined)), ...Object.entries(part.fields).map(([key, label]) => look(`${name}.${key}`, label))];
  };

  function overview(format) {
    const shown = Object.assign(document.createElement('input'), { type: 'checkbox', checked: areasShown });
    shown.dataset.areas = '';
    shown.onchange = () => { areasShown = shown.checked; areas(areasShown); };
    const partRow = name => {
      const { label } = parts[name], b = button(label, () => pick(name)), isHidden = () => edits.hidden.includes(name);
      const eye = button('', () => { edits.hidden = isHidden() ? edits.hidden.filter(p => p !== name) : [...edits.hidden, name]; redraw(); }, 'cm-eye');
      b.dataset.pick = eye.dataset.eye = name;
      eye.innerHTML = EYE;
      const el = html('div', 'cm-part', b, eye);
      syncers.push(() => {
        el.classList.toggle('cm-part--hidden', isHidden());
        eye.title = isHidden() ? 'Zobrazit' : 'Skrýt';
        eye.setAttribute('aria-label', `${eye.title}: ${label}`);
      });
      return el;
    };
    // The chart's own ones first, then those every chart has.
    const grouped = (all, make) => [
      html('h3', '', 'Tento graf'), ...all.filter(name => !UNIVERSAL[name]).map(make),
      html('h3', '', 'Texty, osy a mřížka'), ...all.filter(name => UNIVERSAL[name]).map(make),
    ];
    const copyButton = button('Kopírovat úpravy', () => copy(copyButton)), revertButton = button('Vrátit vše', revert);
    copyButton.dataset.copy = revertButton.dataset.revert = '';
    const spacesButton = button('Vrátit rozestupy', () => { edits.resetAll(format, isSpace); redraw(); });
    spacesButton.dataset.resetSpaces = '';
    syncers.push(() => { spacesButton.disabled = !edits.changedIn(format, isSpace); });
    // Only the spaces this format has.
    const inside = Object.fromEntries(Object.entries(chart.spaces).map(([key, s]) => [`inner.${key}`, s.label])), withChart = charted(format);
    const has = path => edits.get(format, path) !== undefined && (withChart || !/^(chart|inner)\./.test(path));
    const groups = Object.entries({ ...SPACES, 'Uvnitř grafu': inside })
      .map(([title, all]) => [title, Object.entries(all).filter(([path]) => has(path))]).filter(([, all]) => all.length);
    syncers.push(() => { copyButton.disabled = revertButton.disabled = !edits.any(); });
    return [
      html('p', 'cm-hint', 'Klikněte v grafu na text, čáru nebo poznámku. Upravíte jen to, co jste vybrali.'),
      ...(withChart ? [section('Prvky grafu', ...grouped(Object.keys(parts), partRow))] : []),
      section('Barvy', ...grouped(Object.keys(chart.cfg.colors), name => color(name))),
      ...(withChart ? [section('Legenda', html('p', 'cm-hint', 'Klikněte na legendu v grafu a táhněte ji za ✥. Platí jen pro tento formát.'), ...legendFields(format))] : []),
      section('Rozestupy', html('label', 'cm-check', shown, 'Upravit myší v grafu'),
        html('p', 'cm-hint', 'Táhněte barevnou plochu. S klávesou Alt změníte i protější stranu, dvojklik vrátí původní hodnotu.'),
        ...groups.flatMap(([title, all]) => [html('h3', '', title), html('div', title === 'Okraje' || title === 'Odsazení grafu' ? 'cm-pairs' : '', ...all.map(([path, label]) => space(format, path, label)))]),
        html('div', 'cm-row', spacesButton)),
      section('Uložit natrvalo', html('p', 'cm-hint', 'Úpravy vidíte jen vy v tomto prohlížeči. Zkopírujte je a předejte AI, zapíše je do grafu pro všechny.'), html('div', 'cm-row', copyButton, revertButton)),
    ];
  }

  function picked({ id, part }, format) {
    const kind = id?.replace(/^(legend|note|points)-.*/, '$1'), out = [];
    if (id) out.push(html('p', 'cm-hint', 'Velikost, barvu a řez změníte v liště u textu.'));
    if (kind === 'note') {
      const note = id.slice('note-'.length);
      out.push(section('Posun poznámky', html('div', 'cm-pairs', move(format, note, 0, 'doprava'), move(format, note, 1, 'dolů'))));
    }
    if (kind === 'legend') out.push(section('Legenda', ...legendFields(format)));
    if (SPACE_OF[kind]) out.push(section('Mezera', ...Object.entries(SPACE_OF[kind]).map(([path, label]) => space(format, path, label))));
    if (part && parts[part]) out.push(section(id ? parts[part].label : 'Vzhled', ...partFields(part)));
    const back = button('←', () => pick(null), 'cm-close');
    back.title = 'Zpět';
    back.setAttribute('aria-label', 'Zpět');
    return [html('div', 'cm-picked', back, html('h2', '', id ? TEXTS[kind] ?? 'Text' : parts[part].label)), ...out];
  }

  return {
    // Built anew only for another selection: a redraw must not take the field from under the cursor.
    show(selection, format) {
      const key = JSON.stringify([selection?.id, selection?.part, format]);
      if (key !== built) {
        built = key;
        syncers = [];
        root.replaceChildren(...(selection ? picked(selection, format) : overview(format)));
        root.scrollTop = 0;
      }
      syncers.forEach(sync => sync());
    },
  };
}
