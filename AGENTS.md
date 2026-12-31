# AGENTS.md

- One app = one folder in the root, with its own `index.html`. The folder name is the URL: `/labs/<app>/`.
- Plain HTML, CSS and JavaScript, no build step. Relative paths only.
- Add a link to each new app in the root `index.html`.
- Every page has `<meta name="robots" content="noindex">` and a visible note that it is an experiment and may contain errors.
- UI elements use Paper Mono: link `../labs.css`. It covers form controls, `label` and `nav`; add class `ui` to anything else. Body text and charts keep their own fonts.
- State the source of all data, and the assumptions behind calculations.
- The repository and site are public: no API keys, passwords or unpublished data.

## Chart apps

- `chartmaker/` is shared: form, preview, formats, downloads. It knows nothing about any one chart.
- A chart is one file in its app (example: `teplotni-infografiky-cr/prumerna-rocni-teplota.js`). What it must export is described at the top of `chartmaker/chartmaker.js`.
- Every note in a chart has an `id` and an `at`, and is drawn with `annotate`, so it can be moved by hand.
- A chart names its colours once, in `cfg.colors`; everything else refers to them by name.
- `?dev=1`: sliders for `cfg` and the spaces, texts styled by clicking them, notes and arrows moved. "Kopírovat vše" gives JSON: `cfg`, `styles` and `moves` belong in the chart's file, `spaces` in `FORMATS`.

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
