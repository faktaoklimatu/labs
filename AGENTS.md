# AGENTS.md

- One app = one folder in the root, with its own `index.html`. The folder name is the URL: `/labs/<app>/`.
- Plain HTML, CSS and JavaScript, no build step. Relative paths only.
- Add a link to each new app in the root `index.html`.
- Every page has `<meta name="robots" content="noindex">` and a visible note that it is an experiment and may contain errors.
- UI elements use Paper Mono: link `../labs.css`. It covers form controls, `label` and `nav`; add class `ui` to anything else. Body text and charts keep their own fonts.
- State the source of all data, and the assumptions behind calculations.
- The repository and site are public: no API keys, passwords or unpublished data.

## Charts

Use dataviz, don't write charts from scratch. Read `dataviz/AGENTS.md` first.

```html
<link rel="stylesheet" href="../dataviz/dist/dataviz.css">
<script src="https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js"></script>
<script src="../dataviz/dist/dataviz.js"></script>
```

- Colours are dataviz roles (`'sectors.energetika'`), not hex values.
- `dataviz/` is a submodule: never edit it here. Changes go to the dataviz repository.
