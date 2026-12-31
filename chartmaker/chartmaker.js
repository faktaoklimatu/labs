/* Chartmaker: one chart as an image for a slide, print or social media. Two layers of use:
 *   always there       texts, years, logo and notes, for this one download
 *   "Pokročilé úpravy" the look of the chart: colours, text styles, spaces, moved notes. Kept in the browser (edits.js),
 *                      for everybody once copied into the chart's file and FORMATS
 *
 * chartmaker(root, chart, { name })   name of the app, for the bar on top
 *   chart: {
 *     id                    also the file name
 *     source                folder of the data source, with zdroj.json in it
 *     csv, parse            the source's clean file and how to read a row
 *     years(data)           [{ year, label }] to choose from
 *     defaultTo(data)       the last year shown at first
 *     view(data, from, to)  → { title, subtitle, values, alt, rows (for the CSV), … } everything that depends on the years.
 *                           title and subtitle may hold values, see values.js
 *     legend(view)          → [{ id, label, color, mark, part }], marks of dataviz.legend.mark
 *     draw(plot, view, { width, height, theme, space, notes, narrow, size, sizes, annotate }) → areas
 *                           appends one <svg> of width × height, returns its spaces as boxes (space-editor.js, in its own px).
 *                           space: { key of spaces: px }; sizes: the format's text sizes;
 *                           size(id, px): a text's size after the user's changes; annotate(g, list, place): dataviz.annotations,
 *                           each note with an id and `at`, moved where the user put it. Marks carry data-part
 *     cfg                   look values. cfg.colors: the chart's colours by name (text: the title, muted: subtitle, legend and axes)
 *     colorNames            what the colours are called
 *     parts                 { name: { label, colors, fields: { key of cfg[name]: label } } } what can be picked in the chart
 *     spaces                { key: { label, own, [format] } } spaces inside the chart, px: own, or the format's
 *     styles                styles of single texts, see text-styles.js
 *     moves                 { format: { note id: move } }, see note-mover.js
 *   }
 */
import { openEdits } from './edits.js';
import { drawInfographic } from './infographic.js';
import { noteMover } from './note-mover.js';
import { SPACES, editPanel } from './panel.js';
import { isOpen, rememberSections } from './sections.js';
import { spaceEditor } from './space-editor.js';
import { textEditor } from './text-editor.js';
import { addPatch, forFormat } from './text-styles.js';
import { fill, hasOwnNumbers, unfilled } from './values.js';

const JSPDF = 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js';
const SVG2PDF = 'https://cdn.jsdelivr.net/npm/svg2pdf.js@2.10.0/dist/svg2pdf.umd.min.js';
const MIN_YEARS = 5;
const ZOOMS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];   // of the preview only, 1 = the format's own px
const RESOLUTIONS = [1, 2, 4];   // times the format's own PNG size

// px of the image, scale of the PNG, text sizes, spaces, and the PDF page in pt.
// Spaces: from the edge (padding), under the title and subtitle (gaps), and the chart's area:
// under its legend, below and beside it (chart).
export const FORMATS = {
  slide:  { label: '16:9', hint: 'prezentace', width: 960, height: 540, scale: 2, logo: false, foot: 'short', narrow: false, pdf: [960, 540],
    text: { title: 28, subtitle: 17, legend: 14, axis: 14, source: 12 },
    space: { padding: { top: 28, bottom: 24, left: 28, right: 28 }, gaps: { title: 18, subtitle: 20 }, chart: { legend: 24, bottom: 16, left: 0, right: 0 } } },
  a4:     { label: 'A4', hint: 'tisk', width: 842, height: 595.3, scale: 3508 / 842, logo: true, foot: 'full', narrow: false, pdf: [841.89, 595.28],
    text: { title: 26, subtitle: 16, legend: 12, axis: 12, source: 10, licence: 7 },
    space: { padding: { top: 33, bottom: 24, left: 37, right: 37 }, gaps: { title: 28, subtitle: 47 }, chart: { legend: 12, bottom: 50, left: 0, right: 0 } } },
  social: { label: '3:4', hint: 'sociální sítě', width: 540, height: 720, scale: 2, logo: true, foot: 'short', narrow: true, pdf: [540, 720],
    text: { title: 27, subtitle: 17, legend: 13, axis: 13, source: 12 },
    space: { padding: { top: 28, bottom: 24, left: 24, right: 24 }, gaps: { title: 18, subtitle: 20 }, chart: { legend: 24, bottom: 20, left: 0, right: 0 } } },
};
const scripts = {};
const loadScript = src => scripts[src] ??= new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('script'), {
    src, onload: resolve, onerror: () => { delete scripts[src]; reject(new Error(`Nenačetl se skript ${src}`)); },
  }));
});

const section = (title, content, open) => `<details class="cm-section" data-section="${title}"${isOpen(title, open) ? ' open' : ''}><summary>${title}</summary>${content}</details>`;
const page = () => `
  <header class="cm-bar ui">
    <div class="cm-name"><a href="../">Labs</a><h1></h1></div>
    <div class="cm-actions">
      <span class="cm-changed" hidden>Upraveno <button type="button" data-revert>vrátit</button></span>
      <button type="button" class="cm-switch" role="switch" aria-checked="false" data-advanced>Pokročilé úpravy</button>
    </div>
  </header>
  <form class="cm-form ui" autocomplete="off">
    ${section('Formát', '<div class="cm-formats" role="group" aria-label="Formát"></div>')}
    ${section('Stáhnout', `
      <button type="button" class="cm-primary" data-download="png">PNG <small data-size></small></button>
      <div class="cm-segments" role="group" aria-label="Rozlišení PNG">${RESOLUTIONS.map(r => `<button type="button" data-resolution="${r}">${r}×</button>`).join('')}</div>
      <div class="cm-row cm-downloads">${['svg', 'pdf', 'csv'].map(f => `<button type="button" data-download="${f}">${f.toUpperCase()}</button>`).join('')}</div>`)}
    ${section('Texty', `
      <label>Nadpis <textarea name="title" rows="2"></textarea></label>
      <label>Podnadpis <textarea name="subtitle" rows="3"></textarea></label>
      <p class="cm-hint" data-text-hint hidden></p>
      <button type="button" class="cm-link" data-reset hidden>Vrátit výchozí texty</button>`)}
    ${section('Hodnoty do textu', `
      <div class="cm-values"></div>
      <p class="cm-hint">Kliknutím hodnotu zkopírujete, pak ji vložte do textu. Při změně období se sama přepočítá.</p>`, false)}
    ${section('Období', `
      <div class="cm-row"><label>Od <select name="from"></select></label><label>Do <select name="to"></select></label></div>
      <p class="cm-hint" data-years-note hidden></p>`)}
    ${section('Zobrazit', `
      <label class="cm-check"><input type="checkbox" name="logo"> Logo</label>
      <label class="cm-check"><input type="checkbox" name="notes" checked> Poznámky a šipky</label>`)}
    <p class="cm-hint cm-warning">Experiment, může obsahovat chyby. Před zveřejněním grafu zkontrolujte čísla.</p>
  </form>
  <section class="cm-preview">
    <div class="cm-stage"><div class="cm-canvas"></div></div>
    <div class="cm-zoom ui">Zobrazení: <button type="button" data-zoom="-1" aria-label="Oddálit">−</button><span data-zoom-now></span><button type="button" data-zoom="1" aria-label="Přiblížit">+</button><button type="button" data-zoom="0">přizpůsobit</button></div>
    <p class="ui cm-status" role="status">Načítám…</p>
  </section>
  <aside class="cm-panel ui" aria-label="Pokročilé úpravy" hidden></aside>`;

export async function chartmaker(root, chart, { name }) {
  const dv = window.dataviz;
  root.classList.add('cm');
  root.innerHTML = page();
  rememberSections(root);
  const $ = s => root.querySelector(s);
  $('h1').textContent = name;
  const form = $('form'), field = form.elements, canvas = $('.cm-canvas'), stage = $('.cm-stage'), status = $('.cm-status');

  let source, data, logo;
  try {
    [source, data, logo] = await Promise.all([
      d3.json(`${chart.source}/zdroj.json`), d3.csv(`${chart.source}/${chart.csv}`, chart.parse),
      d3.svg(new URL('logo.svg', import.meta.url).href), document.fonts.load('300 16px Roboto', 'aě'),
      ...['Roboto', 'Inter', '"Roboto Italic"', '"Inter Italic"'].flatMap(f => [`400 16px ${f}`, `700 16px ${f}`]).map(f => document.fonts.load(f, 'aě')),
    ]);
  } catch (e) {
    status.textContent = 'Data se nenačetla.';
    throw e;
  }

  const years = chart.years(data);
  const state = { format: 'slide', from: years[0].year, to: chart.defaultTo(data), title: null, subtitle: null, notes: true, logo: {}, resolution: 1 };
  const showsLogo = () => state.logo[state.format] ?? FORMATS[state.format].logo;
  const view = () => chart.view(data, state.from, state.to);
  const colorOf = c => chart.cfg.colors[c] ?? c;

  for (const [key, f] of Object.entries(FORMATS)) f.space.inner = Object.fromEntries(Object.entries(chart.spaces).map(([k, s]) => [k, s[key] ?? s.own]));
  const edits = openEdits(chart, Object.fromEntries(Object.entries(FORMATS).map(([k, f]) => [k, f.space])), localStorage);
  const text = (k, v) => fill(state[k] ?? v[k], v.values);

  // Italics are families of their own: dataviz picks an export font by family and weight only.
  for (const f of ['Roboto', 'Inter']) dv.export.fonts[`${f.toLowerCase()} italic`] = Object.fromEntries([400, 700]
    .map(w => [w, new URL(`../fonts/${f}-Italic-${w}.ttf`, import.meta.url).href]));

  let drawn = null, areasShown = false, advanced = false;
  function render() {
    const v = view(), scroll = [stage.scrollLeft, stage.scrollTop];
    try {
      drawn?.svg.remove();
      drawn = drawInfographic(canvas, {
        chart, view: { ...v, alt: `${v.alt} ${text('subtitle', v)}` }, format: FORMATS[state.format], notes: state.notes, logo: showsLogo() ? logo.documentElement : null,
        colorOf, styles: forFormat(edits.styles, state.format), moves: edits.moves[state.format] ?? {},
        texts: { title: text('title', v), subtitle: text('subtitle', v), source: source.nazev },
      });
      status.textContent = '';
    } catch (e) {
      status.textContent = 'Graf se nepodařilo vykreslit.';
      throw e;
    }
    showZoom();
    stage.scrollTo(...scroll);
    showAreas();
    $('.cm-changed').hidden = !edits.any();
    editor.refresh();
  }

  let zoom = null;   // null: as large as fits
  const zoomNow = () => drawn.svg.getBoundingClientRect().width / FORMATS[state.format].width;
  function showZoom() {
    // The width sits on the canvas, not on the SVG: that one is exported as it is.
    stage.classList.toggle('cm-stage--zoomed', zoom !== null);
    canvas.style.width = zoom === null ? '' : `${FORMATS[state.format].width * zoom}px`;
    // Scrolls only when it has to: a scrolling stage would cut off the text toolbar.
    stage.style.overflow = '';
    if (canvas.offsetWidth <= stage.clientWidth && canvas.offsetHeight <= stage.clientHeight) stage.style.overflow = 'visible';
    stage.parentNode.style.setProperty('--chart-left', `${Math.max(0, canvas.getBoundingClientRect().left - stage.getBoundingClientRect().left)}px`);
    $('[data-zoom-now]').textContent = `${Math.round(zoomNow() * 100)} %`;
    $('[data-zoom="0"]').disabled = zoom === null;
  }
  root.querySelectorAll('[data-zoom]').forEach(b => b.onclick = () => {
    const step = +b.dataset.zoom, now = zoomNow();
    zoom = step === 0 ? null : step > 0 ? ZOOMS.find(z => z > now + 0.01) ?? zoom : ZOOMS.findLast(z => z < now - 0.01) ?? zoom;
    showZoom();
    showAreas();
    editor.refresh();
  });
  new ResizeObserver(() => { if (drawn) { showZoom(); showAreas(); editor.refresh(); } }).observe($('.cm-preview'));

  const labels = Object.assign({}, ...Object.entries(SPACES).map(([group, all]) => Object.fromEntries(Object.entries(all).map(([path, label]) => [path, { Okraje: `okraj ${label}`, 'Odsazení grafu': `odsazení ${label}` }[group] ?? label]))), Object.fromEntries(Object.entries(chart.spaces).map(([k, v]) => [`inner.${k}`, v.label])));
  const spaces = spaceEditor(canvas, {
    get: path => edits.get(state.format, path),
    set: (path, value) => { edits.set(state.format, path, value); render(); },
    reset: path => { edits.reset(state.format, path); render(); },
  });
  const showAreas = () => spaces.show(areasShown && advanced ? drawn.areas.map(a => ({ ...a, label: labels[a.path] })) : null, FORMATS[state.format]);

  // dataviz composes files around a chart with its own spaces; here the infographic is complete, so it adds none.
  function image(format) {
    const f = FORMATS[state.format];
    return dv.export(drawn.svg, {
      format, save: false, scale: f.scale * state.resolution, parts: { credit: false },
      spec: { svgs: [{ el: drawn.svg, x: 0, y: 0, w: f.width, h: f.height }], plotW: f.width, plotH: f.height, theme: dv.theme({ export: { padding: 0 } }) },
    });
  }

  async function pdf() {
    const [width, height] = FORMATS[state.format].pdf, title = text('title', view());
    const [svg] = await Promise.all([image('svg').then(b => b.text()), loadScript(JSPDF).then(() => loadScript(SVG2PDF))]);
    const doc = new window.jspdf.jsPDF({ unit: 'pt', format: [width, height], orientation: width > height ? 'landscape' : 'portrait', compress: true });
    doc.setProperties({ title, author: 'Fakta o klimatu' });
    const el = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
    await window.svg2pdf.svg2pdf(el, doc, { width, height });
    return doc.output('blob');
  }

  const files = {
    png: () => image('png'), svg: () => image('svg'), pdf,
    csv: () => new Blob(['\ufeff' + d3.csvFormat(view().rows)], { type: 'text/csv;charset=utf-8' }),
  };

  function sync() {
    const v = view(), option = y => new Option(y.label, y.year);
    const f = FORMATS[state.format], px = side => Math.floor(side * f.scale * state.resolution);
    $('[data-size]').textContent = `${px(f.width)} × ${px(f.height)} px`;
    root.querySelectorAll('[data-resolution]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.resolution === state.resolution));
    root.querySelectorAll('[data-format]').forEach(b => b.setAttribute('aria-pressed', b.dataset.format === state.format));
    field.from.replaceChildren(...years.filter(y => y.year <= state.to - MIN_YEARS + 1).map(option));
    field.to.replaceChildren(...years.filter(y => y.year >= state.from + MIN_YEARS - 1).map(option));
    field.logo.checked = showsLogo();
    field.from.value = state.from;
    field.to.value = state.to;
    for (const k of ['title', 'subtitle']) if (document.activeElement !== field[k]) field[k].value = state[k] ?? v[k];
    const texts = ['title', 'subtitle'].map(k => state[k] ?? v[k]), lost = [...new Set(texts.flatMap(t => unfilled(t, v.values)))];
    const hint = lost.length ? `Pro toto období není hodnota ${lost.join(', ')}. V obrázku zůstane takto napsaná.`
      : [state.title, state.subtitle].some(t => t && hasOwnNumbers(t)) ? 'Čísla napsaná ručně se po změně období nepřepočítají.' : '';
    $('[data-text-hint]').textContent = hint;
    $('[data-text-hint]').hidden = !hint;
    $('.cm-values').replaceChildren(...v.values.map(({ key, label, value }) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', title: label, disabled: value == null });
      b.dataset.value = key;
      b.append(`{${key}}`, Object.assign(document.createElement('b'), { textContent: value ?? '–' }));
      return b;
    }));
    $('[data-reset]').hidden = state.title === null && state.subtitle === null;
    $('[data-years-note]').textContent = v.yearsNote ?? '';
    $('[data-years-note]').hidden = !v.yearsNote;
  }
  const update = () => { sync(); render(); };

  $('.cm-formats').append(...Object.entries(FORMATS).map(([key, f]) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', innerHTML: `${f.label}<small>${f.hint}</small>` });
    b.dataset.format = key;
    b.onclick = () => { state.format = key; update(); };
    return b;
  }));
  root.querySelectorAll('[data-resolution]').forEach(b => b.onclick = () => { state.resolution = +b.dataset.resolution; sync(); });
  let typing;
  for (const k of ['title', 'subtitle']) field[k].oninput = () => {
    state[k] = field[k].value === view()[k] ? null : field[k].value;
    clearTimeout(typing);
    typing = setTimeout(update, 200);
  };
  for (const k of ['from', 'to']) field[k].onchange = () => { state[k] = +field[k].value; update(); };
  field.notes.onchange = () => { state.notes = field.notes.checked; update(); };
  field.logo.onchange = () => { state.logo[state.format] = field.logo.checked; update(); };
  $('.cm-values').onclick = async e => {
    const button = e.target.closest('[data-value]'), shown = button?.querySelector('b');
    if (!button) return;
    await navigator.clipboard.writeText(`{${button.dataset.value}}`);
    const value = shown.textContent;
    shown.textContent = 'zkopírováno ✓';
    setTimeout(() => { shown.textContent = value; }, 1200);
  };
  $('[data-reset]').onclick = () => { document.activeElement?.blur(); state.title = state.subtitle = null; update(); };
  form.onsubmit = e => e.preventDefault();

  root.querySelectorAll('[data-download]').forEach(b => b.onclick = async () => {
    const type = b.dataset.download;
    b.disabled = true;
    try {
      const blob = await files[type]();
      const href = URL.createObjectURL(blob);
      const years = `${state.from}-${state.to}`;
      Object.assign(document.createElement('a'), { href, download: `${[chart.id, years, type !== 'csv' && state.format, type === 'png' && state.resolution > 1 && `${state.resolution}x`].filter(Boolean).join('-')}.${type}` }).click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (e) {
      status.textContent = 'Stažení se nepovedlo.';
      console.error(e);
    } finally { b.disabled = false; }
  });

  // The advanced layer.
  const setStyles = next => { edits.styles = next; render(); };
  const setMoves = next => { edits.moves = next; render(); };
  const revert = () => {
    if (!confirm('Vrátit původní vzhled grafu? Všechny pokročilé úpravy se smažou, ve všech formátech.')) return;
    edits.clear();
    render();
  };
  const panel = editPanel($('.cm-panel'), {
    chart, edits, redraw: render, revert,
    pick: part => editor.pick(part),
    areas: on => { areasShown = on; showAreas(); },
    async copy(button) {
      const texts = Object.fromEntries(['title', 'subtitle'].filter(k => state[k] !== null).map(k => [k, state[k]]));
      await navigator.clipboard.writeText(JSON.stringify({ ...edits.changes(), ...texts }, null, 2));
      const label = button.textContent;
      button.textContent = 'Zkopírováno ✓';
      setTimeout(() => { button.textContent = label; }, 1500);
    },
  });
  const mover = noteMover(canvas, {
    get: id => edits.moves[state.format]?.[id],
    set: (id, move) => setMoves({ ...edits.moves, [state.format]: { ...edits.moves[state.format], [id]: move } }),
  });
  const { colors } = chart.cfg;
  const editor = textEditor(canvas, {
    selected: selection => { mover.show(selection?.id); if (advanced) panel.show(selection, state.format); },
    colors: () => Object.entries(colors).map(([key, value]) => ({ name: key, value, label: chart.colorNames[key] ?? key })),
    // A size fits one format; colour, bold and italic hold in all of them.
    change: (selection, change) => setStyles(addPatch(edits.styles, { ...selection, format: change.size ? state.format : undefined }, change)),
    reset: id => {
      const { [id.replace(/^note-/, '')]: gone, ...rest } = edits.moves[state.format] ?? {};
      edits.moves = { ...edits.moves, [state.format]: rest };
      setStyles(edits.styles.filter(p => p.id !== id || (p.format && p.format !== state.format)));
    },
  });
  $('[data-revert]').onclick = revert;

  const setAdvanced = on => {
    advanced = on;
    root.classList.toggle('cm--advanced', on);
    $('[data-advanced]').setAttribute('aria-checked', on);
    $('.cm-panel').hidden = !on;
    editor.enable(on);
    showAreas();
    if (on) editor.refresh();
  };
  $('[data-advanced]').onclick = () => {
    setAdvanced(!advanced);
    try { localStorage.setItem('cm-advanced', advanced ? '1' : ''); } catch (e) { /* closed again next time */ }
  };
  update();
  setAdvanced(localStorage.getItem('cm-advanced') === '1');
}
