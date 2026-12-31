/* Chartmaker: one chart as an image for a slide, print or social media. Two layers of use:
 *   always there       texts, years, logo and notes, for this one download
 *   "Pokročilé úpravy" the look of the chart: colours, text styles, spaces, moved notes. Kept in the browser (edits.js),
 *                      for everybody once copied into the chart's file and FORMATS
 *
 * What it is made for, a slide, print, a post: uses.js.
 *
 * chartmaker(root, chart, { name })   name of the app, for the bar on top. Its start page with all charts: gallery.js
 *   chart: {
 *     id, name              id: also the file name and the address
 *     source                folder of the data source, with zdroj.json in it
 *     csv, parse            the source's clean file and how to read a row
 *     datasets              optional: [{ id, label, … }] to choose from, the first one is the default; rows carry its id as `dataset`
 *     years(data)           [{ year, label }] to choose from
 *     defaultTo(data)       the last year shown at first
 *     view(data, from, to, dataset)  → { title, subtitle, number, sentence, numberColor, points, values, alt, rows (for the CSV), … } everything that depends on the years.
 *                           The texts may hold values, see values.js. number, sentence: for a post with one big number, in the
 *                           chart's colour numberColor; points: for the column beside the chart, a paragraph on each line. Its web, if any, wins over the chart's
 *     web                   the page about it, for the foot of A4
 *     legend(view)          → [{ id, label, color, mark, part, parts }], marks of dataviz.legend.mark. parts: all it explains, when it is
 *                           more than its part; an item goes when all of them are hidden
 *     legendAt              optional: 'corner', the top right one: one item under another, over the chart (see space.legend)
 *     draw(plot, view, { width, height, theme, space, notes, narrow, size, sizes, legend, annotate }) → areas
 *                           appends one <svg> of width × height, returns its spaces as boxes (space-editor.js, in its own px).
 *                           space: { key of spaces: px }; sizes: the format's text sizes;
 *                           legend: { left, height } when it stands over the chart, before the user moves it; else null.
 *                           The marks should stay clear of it;
 *                           size(id, px): a text's size after the user's changes; annotate(g, list, place): dataviz.annotations,
 *                           each note with an id and `at`, moved where the user put it.
 *                           Marks carry data-part; `with` of a note, the part it goes away with
 *     cfg                   look values. cfg.colors: the chart's colours by name (text: the title, muted: subtitle and legend, axis: the axes' labels, else muted)
 *     colorNames            what the chart's own colours are called; the names of the others are in panel.js
 *     parts                 { name: { label, colors, fields: { key of cfg[name]: label } } } what can be picked in the chart and hidden.
 *                           grid: the axes' lines; their labels are a part of every chart, axis
 *     spaces                { key: { label, own, [format] } } spaces inside the chart, px: own, or the format's
 *     space                 optional: { format: { path: px } }, the format's spaces this chart has its own of, 'chart.right';
 *                           also of its legend: legend.x, legend.y (moved by), legend.over (it takes no room above the chart),
 *                           legend.column (one item under another), legend.background
 *     animation             steps in which the chart appears, see animation.js
 *     carousel              optional: pages of the 3:4 carousel, [{ chart: false }] for one without the chart
 *     styles                styles of single texts, see text-styles.js
 *     hidden                optional: parts hidden at first
 *     moves                 { format: { note id: move } }, see note-mover.js
 *   }
 */
import { animator } from './animation.js';
import { SIZE_LIMITS, customSize } from './custom-size.js';
import { openEdits } from './edits.js';
import { drawInfographic } from './infographic.js';
import { load, pick, spacesOf } from './load.js';
import { noteMover } from './note-mover.js';
import { SPACES, UNIVERSAL, editPanel } from './panel.js';
import { isFull, isOpen, moreLabel, rememberSections } from './sections.js';
import { spaceEditor } from './space-editor.js';
import { textEditor } from './text-editor.js';
import { addPatch, forFormat } from './text-styles.js';
import { PLACES, picture } from './uses.js';
import { fill, hasOwnNumbers, unfilled } from './values.js';
import { video } from './video.js';

const JSPDF = 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js';
const SVG2PDF = 'https://cdn.jsdelivr.net/npm/svg2pdf.js@2.10.0/dist/svg2pdf.umd.min.js';
const FFLATE = 'https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js';
const MIN_YEARS = 5;
const ZOOMS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];   // of the preview only, 1 = the format's own px
const RESOLUTIONS = [1, 2, 4];   // times the format's own PNG size
const MAX_AREA = 140e6;          // px of a PNG a browser still makes
const VIDEO_SIDE = 1920;         // px of a video's longer side at most

// px of the image, scale of the PNG, text sizes, spaces, and the PDF page in pt.
// Spaces: from the edge (padding), under the title and subtitle (gaps), and the chart's area:
// under its legend, below and beside it (chart).
export const FORMATS = {
  slide:  { label: '16:9', width: 960, height: 540, scale: 2, logo: false, foot: 'short', narrow: false, pdf: [960, 540],
    text: { title: 28, subtitle: 17, legend: 14, axis: 14, source: 12 },
    space: { padding: { top: 28, bottom: 24, left: 28, right: 28 }, gaps: { title: 18, subtitle: 20 }, chart: { legend: 24, bottom: 16, left: 0, right: 0 } } },
  a4:     { label: 'A4 na šířku', width: 842, height: 595.3, scale: 3508 / 842, logo: true, foot: 'full', narrow: false, pdf: [841.89, 595.28],
    text: { title: 26, subtitle: 18, legend: 12, axis: 12, source: 10, licence: 7, note: 12, number: 25 },
    space: { padding: { top: 33, bottom: 24, left: 37, right: 37 }, gaps: { title: 28, subtitle: 25 }, chart: { legend: 6, bottom: 36, left: 0, right: 0 } } },
  // Text sizes, margins and gaps of the FoK Instagram template in Canva (1080 px wide, here halved).
  social: { label: '3:4', width: 540, height: 720, scale: 2, logo: true, foot: 'symbol', narrow: true, pdf: [540, 720], line: 1.11,
    text: { title: 31.5, subtitle: 18.5, legend: 12, axis: 12, source: 8, note: 14 },
    space: { padding: { top: 43, bottom: 16, left: 45, right: 45 }, gaps: { title: 26, subtitle: 49 }, chart: { legend: 24, bottom: 20, left: 0, right: 0 } } },
};
// Any size, laid out as the format of the nearer shape; its px come from custom-size.js.
FORMATS.custom = { ...structuredClone(FORMATS.slide), label: null, logo: true, like: 'slide' };
FORMATS.customTall = { ...structuredClone(FORMATS.social), label: null, like: 'social' };
const ROW = { gap: 16, least: 200 };   // px between the pages of a carousel in a row, and of the narrowest page
const HINTS = { svg: 'k dalším úpravám', pdf: 'k tisku', csv: 'data grafu' };
// A slide with a column of text beside the chart, and a post with one big number instead of it.
FORMATS['slide-text'] = structuredClone({ ...FORMATS.slide, texts: ['title', 'subtitle', 'points'],
  text: { ...FORMATS.slide.text, points: 17 }, space: { ...FORMATS.slide.space, side: { width: 240, gap: 32 } } });
FORMATS['social-number'] = structuredClone({ ...FORMATS.social, chart: false, texts: ['number', 'sentence'],
  text: { ...FORMATS.social.text, number: 130, sentence: 25 }, space: { ...FORMATS.social.space, gaps: { number: 48 } } });
const TEXTS = ['title', 'subtitle', 'number', 'sentence', 'points'];   // what the user can write, each format has some of them
const textsOf = format => FORMATS[format].texts ?? ['title', 'subtitle'];
const charted = format => FORMATS[format].chart !== false;
const isCustom = format => format.startsWith('custom');

const scripts = {};
const loadScript = src => scripts[src] ??= new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('script'), {
    src, onload: resolve, onerror: () => { delete scripts[src]; reject(new Error(`Nenačetl se skript ${src}`)); },
  }));
});

const section = (title, content, more) => `<details class="cm-section${isFull(title) ? ' cm-section--full' : ''}" data-section="${title}"${isOpen(title) ? ' open' : ''}><summary>${title}</summary>
  ${more ? `<button type="button" class="cm-dots" data-more aria-expanded="${isFull(title)}" aria-label="Další možnosti: ${title}" title="${moreLabel(isFull(title))}"><svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><circle cx="3" cy="8" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="13" cy="8" r="1.4"/></svg></button>` : ''}
  ${content}${more ? `<div class="cm-more">${more}</div>` : ''}</details>`;
const page = chart => `
  <header class="cm-bar ui">
    <div class="cm-name"><a href="../"><img src="${new URL('symbol.svg', import.meta.url).href}" width="20" height="20" alt="">Labs</a><a href="./" data-app></a><h1></h1></div>
    <div class="cm-actions">
      <span class="cm-changed" hidden>Upraveno <button type="button" data-revert>vrátit</button></span>
      <button type="button" class="cm-switch" role="switch" aria-checked="false" data-advanced>Pokročilé úpravy</button>
    </div>
  </header>
  <form class="cm-form ui" autocomplete="off">
    ${section('Zobrazení', `
      <div class="cm-places" role="group" aria-label="Kam"></div>
      <div class="cm-kinds" role="group" aria-label="Druh"></div>
      <div class="cm-size" hidden>
        <input type="number" name="width" min="${SIZE_LIMITS.min}" max="${SIZE_LIMITS.max}" aria-label="Šířka v px"> × <input type="number" name="height" min="${SIZE_LIMITS.min}" max="${SIZE_LIMITS.max}" aria-label="Výška v px"> px
      </div>
      <button type="button" class="cm-primary" data-menu popovertarget="cm-download">Stáhnout</button>`, `
      <p class="cm-hint" data-view-note></p>`)}
    ${section('Data', `
      <div class="cm-row"><label>Od <select name="from"></select></label><label>Do <select name="to"></select></label></div>
      <p class="cm-hint" data-years-note hidden></p>`, chart.datasets && `
      <label>Datová sada <select name="dataset"></select></label>`)}
    ${section('Obsah', `
      <label>Nadpis <textarea name="title" rows="2"></textarea></label>
      <label>Podnadpis <textarea name="subtitle" rows="3"></textarea></label>
      <label>Číslo <input type="text" name="number"></label>
      <label>Věta <textarea name="sentence" rows="3"></textarea></label>
      <label>Text vedle grafu (řádek = odstavec) <textarea name="points" rows="7"></textarea></label>
      <details class="cm-inside" data-section="Hodnoty do textu"${isOpen('Hodnoty do textu', false) ? ' open' : ''}><summary>Hodnoty do textu</summary>
        <div class="cm-values"></div>
        <p class="cm-hint">Kliknutím hodnotu zkopírujete, pak ji vložte do textu. Při změně období se sama přepočítá.</p></details>
      <p class="cm-hint" data-text-hint hidden></p>
      <button type="button" class="cm-link" data-reset hidden>Vrátit výchozí texty</button>
      <label class="cm-check"><input type="checkbox" name="logo"> Logo</label>
      <label class="cm-check"><input type="checkbox" name="notes" checked> Poznámky a šipky</label>`)}
    <div id="cm-download" class="cm-download" popover>
      <button type="button" data-download="png">PNG <small data-size></small></button>
      <div class="cm-segments" role="group" aria-label="Rozlišení PNG">${RESOLUTIONS.map(r => `<button type="button" data-resolution="${r}">${r}×</button>`).join('')}</div>
      ${Object.entries(HINTS).map(([type, hint]) => `<button type="button" data-download="${type}">${type.toUpperCase()} <small data-hint="${type}">${hint}</small></button>`).join('')}
    </div>
    <div class="cm-animation">
      <button type="button" class="cm-switch" role="switch" aria-checked="false" data-animate>Animace</button>
      <div class="cm-animation-settings" data-animated hidden>
        <div class="cm-row"><label>Délka (s) <input type="number" name="duration" min="2" max="60" step="1"></label><label>Závěr (s) <input type="number" name="hold" min="0" max="30" step="1"></label></div>
        <p class="cm-hint">Závěr: jak dlouho na konci zůstane hotový graf.</p>
        <button type="button" data-video>Stáhnout MP4</button>
      </div>
    </div>
    <p class="cm-hint cm-warning">Experiment, může obsahovat chyby. Před zveřejněním grafu zkontrolujte čísla.</p>
  </form>
  <section class="cm-preview">
    <div class="cm-stage"><div class="cm-canvas"></div></div>
    <div class="cm-player ui" data-animated hidden><button type="button" data-play></button><input type="range" min="0" max="1" step="any" aria-label="Místo v animaci"><span data-time></span></div>
    <div class="cm-pages ui" hidden><button type="button" data-page="-1" aria-label="Předchozí strana">←</button><span></span><button type="button" data-page="1" aria-label="Další strana">→</button><button type="button" class="cm-link" data-row></button></div>
    <div class="cm-zoom ui">Lupa: <button type="button" data-zoom="-1" aria-label="Oddálit">−</button><span data-zoom-now></span><button type="button" data-zoom="1" aria-label="Přiblížit">+</button><button type="button" data-zoom="0">přizpůsobit</button></div>
    <p class="ui cm-status" role="status">Načítám…</p>
  </section>
  <aside class="cm-panel ui" aria-label="Pokročilé úpravy" hidden></aside>`;

export async function chartmaker(root, chart, { name }) {
  const dv = window.dataviz;
  root.classList.add('cm');
  root.innerHTML = page(chart);
  rememberSections(root);
  const $ = s => root.querySelector(s);
  $('h1').textContent = chart.name;
  $('[data-app]').textContent = name;
  document.title = `${chart.name} – ${name}`;
  const form = $('form'), field = form.elements, canvas = $('.cm-canvas'), stage = $('.cm-stage'), status = $('.cm-status');

  let source, all, data, logo, symbol;
  try {
    [{ source, all }, logo, symbol] = await Promise.all([load(chart), ...['logo', 'symbol'].map(name => d3.svg(new URL(`${name}.svg`, import.meta.url).href))]);
  } catch (e) {
    status.textContent = 'Data se nenačetla.';
    throw e;
  }

  let dataset, years;
  const useDataset = id => { ({ dataset, data, years } = pick(chart, all, id)); };
  useDataset();
  const state = { format: 'slide', carousel: false, page: 0, row: false, from: years[0].year, to: chart.defaultTo(data), ...Object.fromEntries(TEXTS.map(k => [k, null])), notes: true, logo: {}, resolution: 1, animated: false, size: [1080, 1080], duration: 8, hold: 3 };
  const showsLogo = () => state.logo[state.format] ?? FORMATS[state.format].logo;
  const view = () => chart.view(data, state.from, state.to, dataset);
  const viewNow = () => (isCustom(state.format) ? 'custom' : state.carousel ? 'carousel' : state.format);
  const colorOf = c => chart.cfg.colors[c] ?? c;

  for (const [key, f] of Object.entries(FORMATS)) f.space = spacesOf(chart, key, f);
  const edits = openEdits(chart, Object.fromEntries(Object.entries(FORMATS).map(([k, f]) => [k, f.space])), localStorage);
  const text = (k, v) => fill(state[k] ?? v[k], v.values);

  // Italics are families of their own: dataviz picks an export font by family and weight only.
  for (const f of ['Roboto', 'Inter']) dv.export.fonts[`${f.toLowerCase()} italic`] = Object.fromEntries([400, 700]
    .map(w => [w, new URL(`../fonts/${f}-Italic-${w}.ttf`, import.meta.url).href]));

  let movie = null, position = 1, playing = 0;   // position: 0–1 of the whole video; playing: the frame asked for
  let drawn = null, areasShown = false, advanced = false;
  function render() {
    const v = view(), scroll = [stage.scrollLeft, stage.scrollTop];
    try {
      drawn?.svg.remove();
      const draw = (parent, page) => drawInfographic(parent, {
        chart, view: { ...v, alt: `${v.alt} ${text(charted(state.format) ? 'subtitle' : 'sentence', v)}` }, format: FORMATS[state.format], notes: state.notes, hidden: edits.hidden, page, logo: showsLogo() ? (FORMATS[state.format].foot === 'symbol' ? symbol : logo).documentElement : null,
        colorOf, styles: forFormat(edits.styles, state.format), moves: edits.moves[state.format] ?? {},
        texts: { ...Object.fromEntries(textsOf(state.format).map(k => [k, text(k, v)])), source: source.nazev },
      });
      drawn = draw(canvas, state.carousel ? chart.carousel[state.page] : { chart: charted(state.format) });
      // All pages in a row: the current one is the live infographic, the others are pictures of theirs around it.
      stage.querySelectorAll('.cm-other').forEach(el => el.remove());
      if (inRow()) chart.carousel.forEach((page, i) => {
        if (i === state.page) return;
        const other = Object.assign(document.createElement('button'), { type: 'button', className: 'cm-other', onclick: () => { state.page = i; update(); } });
        other.setAttribute('aria-label', `Strana ${i + 1}`);
        if (i < state.page) canvas.before(other); else stage.append(other);
        draw(other, page);
      });
      status.textContent = '';
    } catch (e) {
      status.textContent = 'Graf se nepodařilo vykreslit.';
      throw e;
    }
    showZoom();
    stage.scrollTo(...scroll);
    showAreas();
    movie = animator(drawn.svg, chart.animation);
    seek(position);
    $('.cm-changed').hidden = !edits.any();
    editor.refresh();
  }

  // The player: the live infographic, animated.
  const total = () => state.duration + state.hold, seconds = v => v.toFixed(1).replace('.', ',');
  function seek(to) {
    position = to;
    movie.at(state.animated ? to * total() / state.duration : 1);
    $('.cm-player input').value = to;
    $('[data-time]').textContent = `${seconds(to * total())} / ${seconds(total())} s`;
    $('[data-play]').textContent = playing ? 'Zastavit' : 'Přehrát';
  }
  function stop(at = position) {
    cancelAnimationFrame(playing);
    playing = 0;
    seek(at);
  }
  function play() {
    let last = null;
    const from = position >= 1 ? 0 : position;
    const frame = now => {
      const next = last === null ? from : position + (now - last) / 1000 / total();
      last = now;
      if (next >= 1) { stop(1); return; }
      playing = requestAnimationFrame(frame);
      seek(next);
    };
    playing = requestAnimationFrame(frame);
  }
  $('[data-play]').onclick = () => (playing ? stop() : play());
  $('.cm-player input').oninput = e => stop(+e.target.value);

  let zoom = null;   // null: as large as fits
  const inRow = () => state.carousel && state.row;
  const zoomNow = () => drawn.svg.getBoundingClientRect().width / FORMATS[state.format].width;
  function showZoom() {
    // The width sits on the canvas, not on the SVG: that one is exported as it is.
    stage.classList.toggle('cm-stage--zoomed', zoom !== null);
    stage.classList.toggle('cm-stage--row', inRow());
    const { width, height } = FORMATS[state.format], count = inRow() ? chart.carousel.length : 1;
    const fits = () => Math.max(ROW.least, Math.min(width, (stage.clientWidth - ROW.gap * (count - 1)) / count, parseFloat(getComputedStyle(drawn.svg).maxHeight) * width / height));
    const wide = zoom !== null ? `${width * zoom}px` : inRow() ? `${fits()}px` : '';
    const pages = [...stage.children];
    pages.forEach(el => { el.style.width = wide; });
    // Scrolls only when it has to: a scrolling stage would cut off the text toolbar.
    stage.style.overflow = '';
    const from = pages[0].getBoundingClientRect().left, all = pages.at(-1).getBoundingClientRect().right - from;
    if (all <= stage.clientWidth + 1 && canvas.offsetHeight <= stage.clientHeight) stage.style.overflow = 'visible';
    stage.parentNode.style.setProperty('--chart-left', `${Math.max(0, from - stage.getBoundingClientRect().left)}px`);
    stage.parentNode.style.setProperty('--chart-width', `${Math.min(all, stage.clientWidth)}px`);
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
    stop(1);   // an image is the complete infographic, wherever the player is
    const f = FORMATS[state.format];
    return dv.export(drawn.svg, {
      format, save: false, scale: f.scale * state.resolution, parts: { credit: false },
      spec: { svgs: [{ el: drawn.svg, x: 0, y: 0, w: f.width, h: f.height }], plotW: f.width, plotH: f.height, theme: dv.theme({ export: { padding: 0 } }) },
    });
  }

  // Of a carousel every page, one after another, as the preview shows them.
  async function eachPage(make) {
    if (!state.carousel) return [await make()];
    const shown = state.page, made = [];
    try {
      for (state.page = 0; state.page < chart.carousel.length; state.page++) { render(); made.push(await make()); }
    } finally { state.page = shown; render(); }
    return made;
  }

  async function pdf() {
    const [width, height] = FORMATS[state.format].pdf, title = text('title', view());
    const [svgs] = await Promise.all([eachPage(() => image('svg').then(b => b.text())), loadScript(JSPDF).then(() => loadScript(SVG2PDF))]);
    const orientation = width > height ? 'landscape' : 'portrait';
    const doc = new window.jspdf.jsPDF({ unit: 'pt', format: [width, height], orientation, compress: true });
    doc.setProperties({ title, author: 'Fakta o klimatu' });
    for (const [i, svg] of svgs.entries()) {
      if (i) doc.addPage([width, height], orientation);
      await window.svg2pdf.svg2pdf(new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement, doc, { width, height });
    }
    return [doc.output('blob')];
  }

  const files = {
    png: () => eachPage(() => image('png')), svg: () => eachPage(() => image('svg')), pdf,
    csv: () => [new Blob(['\ufeff' + d3.csvFormat(view().rows)], { type: 'text/csv;charset=utf-8' })],
  };

  const tooLarge = times => { const f = FORMATS[state.format]; return f.width * f.height * (f.scale * times) ** 2 > MAX_AREA; };

  function sync() {
    const v = view(), option = y => new Option(y.label, y.year);
    if (tooLarge(state.resolution)) state.resolution = 1;
    const f = FORMATS[state.format], px = side => Math.floor(side * f.scale * state.resolution);
    $('[data-size]').textContent = `${px(f.width)} × ${px(f.height)} px${state.carousel ? ', ZIP' : ''}`;
    $('[data-hint="svg"]').textContent = state.carousel ? `${HINTS.svg}, ZIP` : HINTS.svg;
    $('[data-hint="pdf"]').textContent = state.carousel ? `všechny strany (${chart.carousel.length})` : HINTS.pdf;
    root.querySelectorAll('[data-resolution]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.resolution === state.resolution));
    root.querySelectorAll('[data-resolution]').forEach(b => { b.disabled = tooLarge(+b.dataset.resolution); });
    const place = PLACES.find(p => viewNow() in p.kinds), one = Object.keys(place.kinds).length === 1;
    root.querySelectorAll('[data-place]').forEach(b => b.setAttribute('aria-pressed', b.dataset.place === place.label));
    root.querySelectorAll('[data-format]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.format === viewNow()); b.hidden = !(b.dataset.format in place.kinds); });
    $('.cm-kinds').hidden = one;
    $('[data-view-note]').textContent = `${place.label}${one ? '' : `, ${place.kinds[viewNow()].toLowerCase()}`}: ${f.label ? `${f.label}, ` : ''}${px(f.width)} × ${px(f.height)} px`;
    $('.cm-pages').hidden = !state.carousel;
    root.classList.toggle('cm--carousel', state.carousel);
    if (state.carousel) {
      $('[data-row]').textContent = state.row ? 'jen jedna strana' : 'všechny vedle sebe';
      $('.cm-pages span').textContent = `${state.page + 1} / ${chart.carousel.length}`;
      root.querySelectorAll('[data-page]').forEach(b => { b.disabled = !chart.carousel[state.page + +b.dataset.page]; });
    }
    $('[data-animate]').setAttribute('aria-checked', state.animated);
    root.querySelectorAll('[data-animated]').forEach(el => { el.hidden = !state.animated; });
    root.classList.toggle('cm--animation', state.animated);
    $('.cm-size').hidden = !isCustom(state.format);
    ['width', 'height'].forEach((k, i) => { if (document.activeElement !== field[k]) field[k].value = state.size[i]; });
    for (const k of ['duration', 'hold']) if (document.activeElement !== field[k]) field[k].value = state[k];
    field.from.replaceChildren(...years.filter(y => y.year <= state.to - MIN_YEARS + 1).map(option));
    field.to.replaceChildren(...years.filter(y => y.year >= state.from + MIN_YEARS - 1).map(option));
    field.logo.checked = showsLogo();
    field.from.value = state.from;
    field.to.value = state.to;
    const shown = textsOf(state.format);
    for (const k of TEXTS) {
      field[k].closest('label').hidden = !shown.includes(k);
      if (document.activeElement !== field[k]) field[k].value = state[k] ?? v[k];
    }
    field.notes.closest('label').hidden = $('.cm-animation').hidden = !charted(state.format);
    const texts = shown.map(k => state[k] ?? v[k]), lost = [...new Set(texts.flatMap(t => unfilled(t, v.values)))];
    const hint = lost.length ? `Pro toto období není hodnota ${lost.join(', ')}. V obrázku zůstane takto napsaná.`
      : shown.map(k => state[k]).some(t => t && hasOwnNumbers(t)) ? 'Čísla napsaná ručně se po změně období nepřepočítají.' : '';
    $('[data-text-hint]').textContent = hint;
    $('[data-text-hint]').hidden = !hint;
    $('.cm-values').replaceChildren(...v.values.map(({ key, label, value }) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', title: label, disabled: value == null });
      b.dataset.value = key;
      b.append(`{${key}}`, Object.assign(document.createElement('b'), { textContent: value ?? '–' }));
      return b;
    }));
    $('[data-reset]').hidden = shown.every(k => state[k] === null);
    $('[data-years-note]').textContent = v.yearsNote ?? '';
    $('[data-years-note]').hidden = !v.yearsNote;
  }
  const update = () => { sync(); render(); };

  function use(kind) {
    state.carousel = kind === 'carousel';   // its pages are in the 3:4 format, with its edits
    state.page = 0;
    if (kind === 'custom') resize(); else state.format = state.carousel ? 'social' : kind;
    if (state.animated && !charted(state.format)) $('[data-animate]').click(); else update();   // nothing to animate
  }
  const isMissing = kind => kind === 'carousel' && !chart.carousel, lastOf = {};   // the kind last used in each place
  for (const { label, kinds } of PLACES) {
    const all = Object.keys(kinds), place = Object.assign(document.createElement('button'), { type: 'button', textContent: label, onclick: () => use(lastOf[label] ?? all[0]) });
    place.dataset.place = label;
    $('.cm-places').append(place);
    $('.cm-kinds').append(...all.map(kind => {
      const b = Object.assign(document.createElement('button'), { type: 'button', disabled: isMissing(kind), onclick: () => { lastOf[label] = kind; use(kind); } });
      b.dataset.format = kind;
      if (all.length > 1) b.innerHTML = picture(kind);
      if (b.disabled) b.title = 'Tento graf karusel nemá';
      b.append(kinds[kind]);
      return b;
    }));
  }
  root.querySelectorAll('[data-page]').forEach(b => b.onclick = () => { state.page += +b.dataset.page; update(); });
  $('[data-row]').onclick = () => { state.row = !state.row; zoom = null; update(); };
  function resize() {
    const { key, ...px } = customSize(...state.size);
    state.format = key;
    Object.assign(FORMATS[key], px);
  }
  // A field with limits: used while it is within them, and back to the last good value when left.
  let typing;
  const limited = (input, use) => {
    let waiting;
    input.oninput = () => {
      clearTimeout(waiting);
      const value = input.valueAsNumber;
      if (input.value && input.checkValidity()) waiting = setTimeout(() => { use(value); update(); }, 300);
    };
    input.onblur = () => setTimeout(sync, 310);
  };
  limited(field.width, v => { state.size = [v, state.size[1]]; resize(); });
  limited(field.height, v => { state.size = [state.size[0], v]; resize(); });
  limited(field.duration, v => { state.duration = v; });
  limited(field.hold, v => { state.hold = v; });
  $('[data-animate]').onclick = () => {
    making?.abort();
    state.animated = !state.animated;
    stop(1);
    update();
    if (!state.animated) return;
    $('.cm-warning').scrollIntoView({ block: 'nearest' });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) play();
  };
  $('[data-menu]').onclick = () => {
    const at = $('[data-menu]').getBoundingClientRect();
    Object.assign($('.cm-download').style, { left: `${at.left}px`, top: `${at.bottom + 4}px`, width: `${at.width}px` });
  };
  root.querySelectorAll('[data-resolution]').forEach(b => b.onclick = () => { state.resolution = +b.dataset.resolution; sync(); });
  for (const k of TEXTS) field[k].oninput = () => {
    state[k] = field[k].value === view()[k] ? null : field[k].value;
    clearTimeout(typing);
    typing = setTimeout(update, 200);
  };
  if (chart.datasets) {
    field.dataset.append(...chart.datasets.map(d => new Option(d.label, d.id)));
    field.dataset.onchange = () => {
      useDataset(field.dataset.value);
      state.from = Math.max(state.from, years[0].year);
      state.to = Math.min(state.to, years.at(-1).year);
      update();
    };
  }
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
  $('[data-reset]').onclick = () => { document.activeElement?.blur(); textsOf(state.format).forEach(k => { state[k] = null; }); update(); };
  form.onsubmit = e => e.preventDefault();

  function fileName(type, ...details) {
    const format = isCustom(state.format) ? state.size.join('x') : state.carousel ? 'karusel' : state.format;
    const area = dataset && dataset !== chart.datasets[0] && dataset.id.toLowerCase().replace(/\W+/g, '-');
    return `${[chart.id, area, `${state.from}-${state.to}`, type !== 'csv' && format, ...details].filter(Boolean).join('-')}.${type}`;
  }
  function save(blob, name) {
    const href = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  async function zip(blobs, names) {
    const [{ zipSync }, ...files] = await Promise.all([import(FFLATE), ...blobs.map(b => b.arrayBuffer())]);
    return new Blob([zipSync(Object.fromEntries(files.map((file, i) => [names[i], new Uint8Array(file)])))], { type: 'application/zip' });
  }
  root.querySelectorAll('[data-download]').forEach(b => b.onclick = async () => {
    const type = b.dataset.download;
    b.disabled = true;
    try {
      const made = await files[type](), times = type === 'png' && state.resolution > 1 && `${state.resolution}x`;
      if (made.length === 1) save(made[0], fileName(type, times));
      else save(await zip(made, made.map((_, i) => fileName(type, `strana-${i + 1}`, times))), fileName('zip', type, times));
      $('.cm-download').hidePopover();
    } catch (e) {
      status.textContent = 'Stažení se nepovedlo.';
      console.error(e);
    } finally { b.disabled = false; }
  });

  let making = null;   // the AbortController of a video being made
  $('[data-video]').onclick = async e => {
    if (making) { making.abort(); return; }
    const button = e.target, label = button.textContent, f = FORMATS[state.format];
    const times = Math.min(f.scale, VIDEO_SIDE / Math.max(f.width, f.height)), even = side => Math.round(side * times / 2) * 2;
    making = new AbortController();
    status.textContent = '';
    button.textContent = 'Zrušit';
    $('[data-play]').disabled = true;
    try {
      const svg = await (await image('svg')).text();
      $('[data-play]').disabled = false;
      save(await video(svg, chart.animation, {
        width: even(f.width), height: even(f.height), duration: state.duration, hold: state.hold, signal: making.signal,
        progress: p => { button.textContent = `Zrušit (${Math.round(p * 100)} %)`; },
      }), fileName('mp4'));
    } catch (error) {
      if (error.name !== 'AbortError') {
        status.textContent = error.message === 'no-mp4' ? 'Tento prohlížeč neumí vytvořit MP4. Zkuste Chrome nebo Edge.' : 'Video se nepodařilo vytvořit.';
        console.error(error);
      }
    } finally {
      making = null;
      $('[data-play]').disabled = false;
      button.textContent = label;
    }
  };

  // The advanced layer.
  const setStyles = next => { edits.styles = next; render(); };
  const setMoves = next => { edits.moves = next; render(); };
  const revert = () => {
    if (!confirm('Vrátit původní vzhled grafu? Všechny pokročilé úpravy se smažou, ve všech formátech.')) return;
    edits.clear();
    render();
  };
  const panel = editPanel($('.cm-panel'), {
    chart, edits, charted, redraw: render, revert,
    pick: part => editor.pick(part),
    areas: on => { areasShown = on; showAreas(); },
    async copy(button) {
      const texts = Object.fromEntries(TEXTS.filter(k => state[k] !== null).map(k => [k, state[k]]));
      await navigator.clipboard.writeText(JSON.stringify({ ...edits.changes(), ...texts }, null, 2));
      const label = button.textContent;
      button.textContent = 'Zkopírováno ✓';
      setTimeout(() => { button.textContent = label; }, 1500);
    },
  });
  const mover = noteMover(canvas, {
    legend: {
      get: () => ['x', 'y'].map(k => edits.get(state.format, `legend.${k}`)),
      set: at => { ['x', 'y'].forEach((k, i) => edits.set(state.format, `legend.${k}`, Math.round(at[i]))); render(); },
    },
    get: id => edits.moves[state.format]?.[id],
    set: (id, move) => setMoves({ ...edits.moves, [state.format]: { ...edits.moves[state.format], [id]: move } }),
  });
  const { colors } = chart.cfg;
  const editor = textEditor(canvas, {
    selected: selection => { mover.show(selection?.id); if (advanced) panel.show(selection, state.format); },
    colors: () => Object.entries(colors).map(([key, value]) => ({ name: key, value, label: UNIVERSAL[key] ?? chart.colorNames[key] ?? key })),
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
