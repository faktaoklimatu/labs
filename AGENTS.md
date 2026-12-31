# AGENTS.md

- One app = one folder in the root, with its own `index.html`. The folder name is the URL: `/labs/<app>/`.
- Plain HTML, CSS and JavaScript, no build step. Relative paths only.
- Add a link to each new app in the root `index.html`.
- Every page has `<meta name="robots" content="noindex">` and a visible note that it is an experiment and may contain errors.
- UI elements use Paper Mono: link `../labs.css`. It covers form controls, `label` and `nav`; add class `ui` to anything else. Body text and charts keep their own fonts.
- State the source of all data, and the assumptions behind calculations.
- The repository and site are public: no API keys, passwords or unpublished data.

## Chart apps

- `chartmaker/` is shared: texts, preview, formats, downloads, advanced edits. It knows nothing about any one chart.
- Two layers of use. Always there: what colleagues need for one download. "Pokročilé úpravy": the look of the chart. New controls go to the second layer unless most people need them.
- Sections of the left sidebar: Zobrazení (views of the chart and their download), Data, Obsah. Each is closed, open, or open in full: + and − open and close it, the dots next to them add what is needed less often.
- What an infographic is for (`uses.js`): first the place (Prezentace, Tisk, Sítě, Vlastní), then the kind. A kind is an entry of `FORMATS`: size, layout, and which texts it shows (`texts`). A new one: its format, its entry in `PLACES` and its small picture; `draw` of the charts stays as it is.
- A chart app has texts for all of them: `title`, `subtitle`, `number` with `sentence` (Velké číslo) and `points` (Graf s textem, a paragraph on each line), all from `view()`.
- A chart is one file in its app (examples: `teplotni-infografiky-cr/prumerna-rocni-teplota.js`, `tropicke-a-ledove-dny.js`). What it must export is described at the top of `chartmaker/chartmaker.js`. Add it to `charts` in the app's `index.html`: the app's start page shows all of them (`gallery.js`), `?graf=<id>` opens one.
- Every note in a chart has an `id` and an `at`, and is drawn with `annotate`, so it can be moved by hand.
- A chart names its colours once, in `cfg.colors`; everything else refers to them by name. `text`, `muted`, `axis` and `grid` are in every chart (`UNIVERSAL` in `panel.js`), the others need a name in `colorNames`.
- Axes and grid are the same in all charts of an app (example: `teplotni-infografiky-cr/axes.js`).
- Marks carry `data-part`, a name from the chart's `parts`: clicking one opens its colours and `cfg` values, the eye in Prvky grafu hides it with its legend item. A note about a part names it in `with` and goes away with it. The axes' lines and labels are marked for every chart (`grid`, `axis`).
- `data-with` names the part a mark appears with in the animation.
- `data-delay` on a line: how many px it is drawn behind the others, for averages that need the years after.
- `animation` lists the steps in order: `draw` (lines, left to right), `show` (fade in), `notes` (by `id`), `length` relative to the other steps. Every chart needs it.
- Optional: `legendAt: 'corner'`, a legend over the chart's top right corner instead of above it (`draw` gets its size and keeps the marks clear of it), `carousel`, the pages of the 3:4 carousel (without it the view is greyed out), and `datasets`, to choose from in Data.
- Spaces inside the chart are the chart's `spaces`, never numbers in `draw`; `draw` returns them as boxes, so they can be dragged (`space-editor.js`).
- Numbers in the default title and subtitle are values, `{narust-teploty}`, listed in `view().values`; null when the chart has none for the chosen years.
- "Kopírovat úpravy" gives JSON with only what was changed. `cfg`, `styles`, `moves`, `hidden` and the texts belong in the chart's file, `slide`, `slide-text`, `a4`, `social`, `social-number`, `custom` and `customTall` (custom size, portrait) in the chart's `space`, or in the `space` of `FORMATS` when they are meant for all charts, except `inner.*`: those belong in the chart's `spaces`.

## Data

One folder per source in `data/`:

- `raw/`: files as downloaded, never edited by hand
- `zdroj.json`: name, links, licence, download date. Charts take the source line from here
- `update.py`: downloads, checks and writes the clean CSV. No input, standard library only
- the clean CSV, the only file charts read

Averages, trends and other calculations belong in the chart's code, not in the CSV.

## Charts

Use dataviz, don't write charts from scratch. Read `dataviz/AGENTS.md` first.

```html
<link rel="stylesheet" href="../dataviz/dist/dataviz.css">
<script src="https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js"></script>
<script src="../dataviz/dist/dataviz.js"></script>
```

- Colours are dataviz roles (`'sectors.energetika'`), not hex values.
- `dataviz/` is a submodule: never edit it here. Changes go to the dataviz repository.
