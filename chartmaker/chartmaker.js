/* Chartmaker: one chart as an image for a slide, print or social media.
 * The form changes title, subtitle, years and notes; the preview is what the download gives.
 *
 * chartmaker(root, chart)
 *   chart: {
 *     id                    also the file name
 *     source                folder of the data source, with zdroj.json in it
 *     csv, parse            the source's clean file and how to read a row
 *     years(data)           [{ year, label }] to choose from
 *     defaultTo(data)       the last year shown at first
 *     view(data, from, to)  → { title, subtitle, alt, rows (for the CSV), … } everything that depends on the years
 *     legend(view)          → [{ id, label, color, mark }], marks of dataviz.legend.mark
 *     draw(plot, view, { width, height, theme, notes, narrow, size, sizes, annotate })
 *                           appends one <svg> of width × height. sizes: the format's text sizes;
 *                           size(id, px): a text's size after the user's changes; annotate(g, list, place): dataviz.annotations,
 *                           each note with an id and `at`, moved where the user put it
 *     cfg                   look values, tunable with ?dev=1. cfg.colors: the chart's colours by name
 *                           (text: the title, muted: subtitle, legend and axes)
 *     colorNames            what the colours are called in the text toolbar
 *     styles                styles of single texts, see text-styles.js
 *     moves                 { format: { note id: move } }, see note-mover.js
 *   }
 * ?dev=1: sliders for cfg and the spaces, texts styled by clicking them (text-editor.js),
 * notes and arrows moved (note-mover.js), everything copied as JSON.
 */
import { drawInfographic } from './infographic.js';
import { noteMover } from './note-mover.js';
import { textEditor } from './text-editor.js';
import { addPatch, forFormat } from './text-styles.js';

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
  social: { label: '3:4', hint: 'sociální sítě', width: 540, height: 720, scale: 2, logo: true, foot: 'logo', narrow: true, pdf: [540, 720],
    text: { title: 27, subtitle: 17, legend: 13, axis: 13, source: 12 },
    space: { padding: { top: 28, bottom: 24, left: 24, right: 24 }, gaps: { title: 18, subtitle: 20 }, chart: { legend: 24, bottom: 20, left: 0, right: 0 } } },
};
const SPACE_FIELDS = Object.fromEntries([
  ['padding.top', 'okraj nahoře'], ['padding.bottom', 'okraj dole'], ['padding.left', 'okraj vlevo'], ['padding.right', 'okraj vpravo'],
  ['gaps.title', 'pod nadpisem'], ['gaps.subtitle', 'pod podnadpisem'],
  ['chart.legend', 'pod legendou'], ['chart.bottom', 'pod grafem'], ['chart.left', 'vlevo od grafu'], ['chart.right', 'vpravo od grafu'],
].map(([key, label]) => [key, { label, min: 0, max: 200, step: 1 }]));

const scripts = {};
const loadScript = src => scripts[src] ??= new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('script'), {
    src, onload: resolve, onerror: () => { delete scripts[src]; reject(new Error(`Nenačetl se skript ${src}`)); },
  }));
});

const FORM = `
  <form class="cm-form" autocomplete="off">
    <fieldset><legend class="ui">Formát</legend><div class="cm-formats"></div></fieldset>
    <fieldset><legend class="ui">Texty</legend>
      <label>Nadpis <textarea name="title" rows="2"></textarea></label>
      <label>Podnadpis <textarea name="subtitle" rows="2"></textarea></label>
      <p class="cm-hint" data-stale hidden>Podnadpis je upravený ručně a po změně období se nepřepočítá.</p>
      <button type="button" data-reset hidden>Vrátit výchozí texty</button>
    </fieldset>
    <fieldset><legend class="ui">Období</legend>
      <div class="cm-row"><label>Od <select name="from"></select></label><label>Do <select name="to"></select></label></div>
      <p class="cm-hint" data-years-note hidden></p>
    </fieldset>
    <label class="cm-check"><input type="checkbox" name="notes" checked> Poznámky a šipky</label>
    <label class="cm-check"><input type="checkbox" name="logo"> Logo</label>
    <fieldset><legend class="ui">Rozlišení PNG</legend>
      <div class="cm-row cm-resolutions">${RESOLUTIONS.map(r => `<button type="button" data-resolution="${r}">${r}×</button>`).join('')}</div>
      <p class="ui cm-hint" data-size></p>
    </fieldset>
    <fieldset><legend class="ui">Stáhnout</legend>
      <div class="cm-row cm-downloads">${['png', 'svg', 'pdf', 'csv'].map(f => `<button type="button" data-download="${f}">${f.toUpperCase()}</button>`).join('')}</div>
    </fieldset>
  </form>
  <section class="cm-preview">
    <div class="cm-stage"><div class="cm-canvas"></div></div>
    <div class="cm-zoom ui">Zobrazení: <button type="button" data-zoom="-1" aria-label="Oddálit">−</button><span data-zoom-now></span><button type="button" data-zoom="1" aria-label="Přiblížit">+</button><button type="button" data-zoom="0">přizpůsobit</button></div>
    <p class="ui cm-status" role="status">Načítám…</p>
  </section>`;

export async function chartmaker(root, chart) {
  const dv = window.dataviz;
  root.classList.add('cm');
  root.innerHTML = FORM;
  const $ = s => root.querySelector(s);
  const dev = new URLSearchParams(location.search).has('dev'), STORE = `cm-styles:${chart.id}`, MOVES = `cm-moves:${chart.id}`;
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

  let styles = chart.styles, moves = chart.moves;
  if (dev) try {
    styles = JSON.parse(localStorage.getItem(STORE)) ?? styles;
    moves = JSON.parse(localStorage.getItem(MOVES)) ?? moves;
  } catch (e) { /* the chart's own */ }

  // Italics are families of their own: dataviz picks an export font by family and weight only.
  for (const f of ['Roboto', 'Inter']) dv.export.fonts[`${f.toLowerCase()} italic`] = Object.fromEntries([400, 700]
    .map(w => [w, new URL(`../fonts/${f}-Italic-${w}.ttf`, import.meta.url).href]));

  let drawn = null, editor = null, areasShown = false;
  function render() {
    const v = view(), scroll = [stage.scrollLeft, stage.scrollTop];
    try {
      drawn?.svg.remove();
      drawn = drawInfographic(canvas, {
        chart, view: v, format: FORMATS[state.format], notes: state.notes, logo: showsLogo() ? logo.documentElement : null, colorOf, styles: forFormat(styles, state.format), moves: moves[state.format] ?? {},
        texts: { title: state.title ?? v.title, subtitle: state.subtitle ?? v.subtitle, source: source.nazev },
      });
      status.textContent = '';
    } catch (e) {
      status.textContent = 'Graf se nepodařilo vykreslit.';
      throw e;
    }
    showZoom();
    stage.scrollTo(...scroll);
    showAreas();
    editor?.refresh();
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
    editor?.refresh();
  });
  addEventListener('resize', () => drawn && showZoom());

  function showAreas() {
    canvas.querySelector('.cm-areas')?.remove();
    if (!areasShown) return;
    const { width, height } = FORMATS[state.format];
    const layer = canvas.appendChild(Object.assign(document.createElement('div'), { className: 'cm-areas ui' }));
    layer.append(...drawn.areas.map(a => {
      const d = Object.assign(document.createElement('div'), { className: `cm-area cm-area--${a.kind}`, textContent: a.label });
      Object.assign(d.style, { left: `${a.x / width * 100}%`, top: `${a.y / height * 100}%`, width: `${a.w / width * 100}%`, height: `${a.h / height * 100}%` });
      return d;
    }));
  }

  // dataviz composes files around a chart with its own spaces; here the infographic is complete, so it adds none.
  function image(format) {
    const f = FORMATS[state.format];
    return dv.export(drawn.svg, {
      format, save: false, scale: f.scale * state.resolution, parts: { credit: false },
      spec: { svgs: [{ el: drawn.svg, x: 0, y: 0, w: f.width, h: f.height }], plotW: f.width, plotH: f.height, theme: dv.theme({ export: { padding: 0 } }) },
    });
  }

  async function pdf() {
    const [width, height] = FORMATS[state.format].pdf, title = state.title ?? view().title;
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
    $('[data-stale]').hidden = state.subtitle === null;
    $('[data-reset]').hidden = state.title === null && state.subtitle === null;
    $('[data-years-note]').textContent = v.yearsNote ?? '';
    $('[data-years-note]').hidden = !v.yearsNote;
    // The tuner lists the spaces of every format: only this one's are of use.
    document.querySelectorAll('.dv-tuner__group').forEach(h => {
      if (h.textContent.startsWith('Rozestupy')) h.hidden = h.nextElementSibling.hidden = !h.textContent.startsWith(`Rozestupy ${FORMATS[state.format].label} `);
    });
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
  $('[data-reset]').onclick = () => { state.title = state.subtitle = null; update(); };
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

  if (dev) {
    document.body.classList.add('cm-dev');
    const { colors, ...look } = chart.cfg;
    dv.tune('Barvy', colors, render, { fields: Object.fromEntries(Object.entries(chart.colorNames).map(([k, label]) => [k, { label }])) });
    for (const f of Object.values(FORMATS)) dv.tune(`Rozestupy ${f.label}`, f.space, render, { fields: SPACE_FIELDS });
    dv.tune('Graf', look, render);

    const setStyles = next => { styles = next; localStorage.setItem(STORE, JSON.stringify(styles)); render(); };
    const setMoves = next => { moves = next; localStorage.setItem(MOVES, JSON.stringify(moves)); render(); };
    const without = (id, { [id]: gone, ...rest } = {}) => rest;
    const mover = noteMover(canvas, {
      get: id => moves[state.format]?.[id],
      set: (id, move) => setMoves({ ...moves, [state.format]: { ...moves[state.format], [id]: move } }),
    });
    editor = textEditor(canvas, {
      selected: mover.show,
      colors: () => Object.entries(colors).map(([name, value]) => ({ name, value, label: chart.colorNames[name] ?? name })),
      // A size fits one format; colour, bold and italic hold in all of them.
      change: (selection, change) => setStyles(addPatch(styles, { ...selection, format: change.size ? state.format : undefined }, change)),
      reset: id => {
        setMoves({ ...moves, [state.format]: without(id.replace(/^note-/, ''), moves[state.format]) });
        setStyles(styles.filter(p => p.id !== id || (p.format && p.format !== state.format)));
      },
    });

    const tools = Object.assign(document.createElement('div'), { className: 'cm-devbar', innerHTML: `
      <label><input type="checkbox" data-areas> Ukázat rozestupy</label>
      <div class="dv-tuner__actions"><button type="button" data-copy>Kopírovat vše</button><button type="button" data-clear>Zrušit úpravy textů a šipek</button></div>` });
    tools.querySelector('[data-areas]').onchange = e => { areasShown = e.target.checked; showAreas(); };
    tools.querySelector('[data-clear]').onclick = () => { setMoves(chart.moves); setStyles(chart.styles); };
    tools.querySelector('[data-copy]').onclick = async e => {
      const all = { chart: chart.id, cfg: chart.cfg, spaces: Object.fromEntries(Object.entries(FORMATS).map(([k, f]) => [k, f.space])), styles, moves };
      await navigator.clipboard.writeText(JSON.stringify(all, null, 2));
      e.target.textContent = 'Zkopírováno ✓';
      setTimeout(() => { e.target.textContent = 'Kopírovat vše'; }, 1500);
    };
    // The sidebar is dataviz's own script, loaded on its own time.
    const intoSidebar = () => { document.querySelector('.dv-tuner__body').prepend(tools); sync(); };
    if (dv.tune.panel) intoSidebar();
    else document.querySelector('script[src*="dataviz-tuner.js"]').addEventListener('load', intoSidebar);
  }
  update();
}
