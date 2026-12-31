/* The start page of an app: its charts as small pictures, each a link to ?graf=<id of the chart>.
 *
 * gallery(root, charts, { name })   charts as described in chartmaker.js; they are shown as they come, without edits
 */
import { FORMATS } from './chartmaker.js';
import { drawInfographic } from './infographic.js';
import { load, pick, spacesOf } from './load.js';
import { fill } from './values.js';

async function thumbnail(card, chart) {
  const { source, all } = await load(chart), { dataset, data, years } = pick(chart, all);
  const v = chart.view(data, years[0].year, chart.defaultTo(data), dataset), slide = FORMATS.slide;
  drawInfographic(card, {
    chart, view: v, format: { ...slide, space: spacesOf(chart, 'slide', slide) }, notes: true, hidden: chart.hidden, logo: null,
    texts: { title: fill(v.title, v.values), subtitle: fill(v.subtitle, v.values), source: source.nazev },
    styles: chart.styles.filter(s => !s.format || s.format === 'slide'), moves: chart.moves.slide ?? {}, colorOf: c => chart.cfg.colors[c] ?? c,
  });
}

export function gallery(root, charts, { name }) {
  root.className = 'cm-start ui';
  root.innerHTML = `
    <header class="cm-bar"><div class="cm-name"><a href="../"><img src="${new URL('symbol.svg', import.meta.url).href}" width="20" height="20" alt="">Labs</a><h1></h1></div></header>
    <div class="cm-cards"></div>
    <p class="cm-hint">Experiment, může obsahovat chyby. Před zveřejněním grafu zkontrolujte čísla.</p>`;
  root.querySelector('h1').textContent = name;
  root.querySelector('.cm-cards').append(...charts.map(chart => {
    const card = Object.assign(document.createElement('a'), { className: 'cm-card', href: `?graf=${chart.id}` });
    const picture = card.appendChild(Object.assign(document.createElement('div'), { className: 'cm-thumbnail' }));
    card.append(chart.name);
    thumbnail(picture, chart).catch(e => { picture.textContent = 'Náhled se nepodařilo vykreslit.'; console.error(e); });
    return card;
  }));
}
