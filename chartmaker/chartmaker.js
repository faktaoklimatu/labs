/* Chartmaker: one chart as an image for a slide, print or social media.
 * The form changes title, subtitle, years and notes; the preview is the file the download gives.
 *
 * chartmaker(root, chart)
 *   chart: {
 *     id                    also the file name
 *     source                folder of the data source, with zdroj.json in it
 *     csv, parse            the source's clean file and how to read a row
 *     years(data)           [{ year, label }] to choose from
 *     defaultTo(data)       the last year shown at first
 *     view(data, from, to)  → { title, subtitle, alt, rows (for the CSV), … } everything that depends on the years
 *     draw(plot, view, { width, height, legendTarget, layout, variant, theme, notes })
 *     cfg                   look values, tunable with ?dev=1
 *   }
 */
const JSPDF = 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js';
const SVG2PDF = 'https://cdn.jsdelivr.net/npm/svg2pdf.js@2.10.0/dist/svg2pdf.umd.min.js';
const MIN_YEARS = 5;
const RESOLUTIONS = [1, 2, 4];   // times the format's own PNG size
const LOGO_SIZE = 18;   // dataviz takes the logo's height from the theme's title size; the title's own is in the CSS

// px of the image, scale of the PNG, text sizes, and the PDF page in pt.
export const FORMATS = {
  slide:  { label: '16:9', hint: 'prezentace', width: 960, height: 540, scale: 2, logo: false, pdf: [960, 540],
    text: { title: 28, subtitle: 17, axis: 14, source: 12 } },
  a4:     { label: 'A4', hint: 'tisk', width: 842, height: 595.3, scale: 3508 / 842, logo: false, pdf: [841.89, 595.28],
    text: { title: 26, subtitle: 16, axis: 12, source: 10 } },
  social: { label: '3:4', hint: 'sociální sítě', width: 540, height: 720, scale: 2, logo: true, pdf: [540, 720],
    text: { title: 27, subtitle: 17, axis: 13, source: 12 } },
};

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
    <fieldset><legend class="ui">Rozlišení PNG</legend>
      <div class="cm-row cm-resolutions">${RESOLUTIONS.map(r => `<button type="button" data-resolution="${r}">${r}×</button>`).join('')}</div>
      <p class="ui cm-hint" data-size></p>
    </fieldset>
    <fieldset><legend class="ui">Stáhnout</legend>
      <div class="cm-row cm-downloads">${['png', 'svg', 'pdf', 'csv'].map(f => `<button type="button" data-download="${f}">${f.toUpperCase()}</button>`).join('')}</div>
    </fieldset>
  </form>
  <section class="cm-preview"><img alt=""><p class="ui cm-status" role="status">Načítám…</p></section>`;

export async function chartmaker(root, chart) {
  const dv = window.dataviz;
  root.classList.add('cm');
  root.innerHTML = FORM;
  const $ = s => root.querySelector(s);
  const form = $('form'), field = form.elements, img = $('img'), status = $('.cm-status');

  let source, data;
  try {
    [source, data] = await Promise.all([
      d3.json(`${chart.source}/zdroj.json`), d3.csv(`${chart.source}/${chart.csv}`, chart.parse),
      ...['400 16px Roboto', '700 16px Roboto', '700 16px Inter'].map(f => document.fonts.load(f, 'aě')),
    ]);
  } catch (e) {
    status.textContent = 'Data se nenačetla.';
    throw e;
  }

  const years = chart.years(data);
  const state = { format: 'slide', from: years[0].year, to: chart.defaultTo(data), title: null, subtitle: null, notes: true, resolution: 1 };
  const layout = {};
  const view = () => chart.view(data, state.from, state.to);

  // Drawn as a library chart, so dataviz.export.output can stretch it to the format's height.
  dv.chartmakerPlot = (plot, v, o) => chart.draw(plot, v, { ...o, notes: state.notes });

  async function file(format) {
    const f = FORMATS[state.format], v = view();
    document.documentElement.style.setProperty('--cm-title', `${f.text.title}px`);
    document.documentElement.style.setProperty('--cm-subtitle', `${f.text.subtitle}px`);
    document.documentElement.style.setProperty('--cm-source', `${f.text.source}px`);
    const host = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'cm-host' }));
    host.style.width = `${f.width}px`;
    const frame = dv.frame(host, {
      title: state.title ?? v.title, subtitle: state.subtitle ?? v.subtitle, source: source.nazev, alt: v.alt,
      chart: 'chartmakerPlot', data: v, options: { height: 400 }, layout, rows: () => v.rows,
      download: false, outputs: false, filename: chart.id,
      theme: { size: { ...f.text, title: LOGO_SIZE }, outputs: { [state.format]: f } },
    });
    try {
      if (format === 'csv') return await dv.export(frame, { format, save: false });
      return await dv.export.output(frame, state.format, { format, save: false, scale: f.scale * state.resolution });
    } finally {
      frame.remove();
      host.remove();
    }
  }

  async function pdf() {
    const [svg] = await Promise.all([file('svg').then(b => b.text()), loadScript(JSPDF).then(() => loadScript(SVG2PDF))]);
    const [width, height] = FORMATS[state.format].pdf;
    const doc = new window.jspdf.jsPDF({ unit: 'pt', format: [width, height], orientation: width > height ? 'landscape' : 'portrait', compress: true });
    doc.setProperties({ title: state.title ?? view().title, author: 'Fakta o klimatu' });
    const el = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
    await window.svg2pdf.svg2pdf(el, doc, { width, height });
    return doc.output('blob');
  }

  // One drawing at a time: the text sizes sit on the page, two would mix them.
  let queue = Promise.resolve(), latest = 0, url = null;
  const exclusive = job => (queue = queue.catch(() => {}).then(job));

  function render() {
    const mine = ++latest;
    return exclusive(async () => {
      if (mine !== latest) return;
      const blob = await file('svg');
      if (url) URL.revokeObjectURL(url);
      img.src = url = URL.createObjectURL(blob);
      img.alt = view().alt;
      status.textContent = '';
    }).catch(e => { status.textContent = 'Graf se nepodařilo vykreslit.'; console.error(e); });
  }

  function sync() {
    const v = view(), option = y => new Option(y.label, y.year);
    const f = FORMATS[state.format], px = side => Math.floor(side * f.scale * state.resolution);
    $('[data-size]').textContent = `${px(f.width)} × ${px(f.height)} px`;
    root.querySelectorAll('[data-resolution]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.resolution === state.resolution));
    root.querySelectorAll('[data-format]').forEach(b => b.setAttribute('aria-pressed', b.dataset.format === state.format));
    field.from.replaceChildren(...years.filter(y => y.year <= state.to - MIN_YEARS + 1).map(option));
    field.to.replaceChildren(...years.filter(y => y.year >= state.from + MIN_YEARS - 1).map(option));
    field.from.value = state.from;
    field.to.value = state.to;
    for (const k of ['title', 'subtitle']) if (document.activeElement !== field[k]) field[k].value = state[k] ?? v[k];
    $('[data-stale]').hidden = state.subtitle === null;
    $('[data-reset]').hidden = state.title === null && state.subtitle === null;
    $('[data-years-note]').textContent = v.yearsNote ?? '';
    $('[data-years-note]').hidden = !v.yearsNote;
  }
  const update = () => { sync(); return render(); };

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
  $('[data-reset]').onclick = () => { state.title = state.subtitle = null; update(); };
  form.onsubmit = e => e.preventDefault();

  root.querySelectorAll('[data-download]').forEach(b => b.onclick = async () => {
    const type = b.dataset.download;
    b.disabled = true;
    try {
      const blob = await exclusive(() => type === 'pdf' ? pdf() : file(type));
      const href = URL.createObjectURL(blob);
      const years = `${state.from}-${state.to}`;
      Object.assign(document.createElement('a'), { href, download: `${[chart.id, years, type !== 'csv' && state.format, type === 'png' && state.resolution > 1 && `${state.resolution}x`].filter(Boolean).join('-')}.${type}` }).click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (e) {
      status.textContent = 'Stažení se nepovedlo.';
      console.error(e);
    } finally { b.disabled = false; }
  });

  if (new URLSearchParams(location.search).has('dev')) {
    document.body.classList.add('cm-dev');
    dv.tune(chart.id, chart.cfg, render);
    for (const f of Object.values(FORMATS)) dv.tune(`Text ${f.label}`, f.text, render);
  }
  await update();
}
