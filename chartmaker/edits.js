/* The advanced edits of one chart, kept in this browser on top of the chart's own values.
 *
 * openEdits(chart, spaces, storage) → {
 *   get(target, path), set(target, path, value), changed(target, path), reset(target, path), changedIn(target, which), resetAll(target, which)
 *                      which: (path) → is it one of those meant
 *                      target 'cfg' (chart.cfg) or a format (its spaces); path 'average.lineWidth'.
 *                      The values are written straight into those objects, where the drawing reads them
 *   styles, moves      as in text-styles.js and note-mover.js; assign to change
 *   hidden             names of the parts that are not drawn; assign to change
 *   any()              is anything changed?
 *   clear()            back to the chart's own
 *   changes()          only what is changed, for the chart's file
 * }
 */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const at = (object, path) => path.split('.').reduce((o, k) => o?.[k], object);
const filled = object => Object.fromEntries(Object.entries(object).filter(([, v]) => Object.keys(v).length));

// What was tuned in the first version of the app, with dataviz's sidebar. There was only this chart then.
const FIRST_CHART = 'prumerna-rocni-teplota-cr';
function fromSidebar(chart, storage) {
  if (chart.id !== FIRST_CHART) return {};
  const read = key => JSON.parse(storage.getItem(key)) ?? undefined;
  const tuned = name => read(`dv-tune:${globalThis.location?.pathname}:${name}:touched`) ?? {};
  const colors = Object.fromEntries(Object.entries(tuned('Barvy')).map(([k, v]) => [`colors.${k}`, v]));
  return {
    values: { cfg: { ...tuned('Graf'), ...colors }, slide: tuned('Rozestupy 16:9'), a4: tuned('Rozestupy A4'), social: tuned('Rozestupy 3:4') },
    styles: read(`cm-styles:${chart.id}`), moves: read(`cm-moves:${chart.id}`),
  };
}

export function openEdits(chart, spaces, storage) {
  const STORE = `cm-edits:${chart.id}`, targets = { cfg: chart.cfg, ...spaces }, own = structuredClone(targets);
  const ownHidden = chart.hidden ?? [];
  let values = {}, styles = chart.styles, moves = chart.moves, hidden = ownHidden;

  const write = (target, path, value) => {
    const keys = path.split('.'), last = keys.pop();
    keys.reduce((o, k) => o[k], targets[target])[last] = value;
    if (same(value, at(own[target], path))) delete values[target]?.[path];
    else (values[target] ??= {})[path] = value;
  };
  const save = () => {
    try { storage.setItem(STORE, JSON.stringify({ values, styles: same(styles, chart.styles) ? undefined : styles, moves: same(moves, chart.moves) ? undefined : moves, hidden: same(hidden, ownHidden) ? undefined : hidden })); }
    catch (e) { /* no storage: the edits last until the page is closed */ }
  };

  try {
    const kept = JSON.parse(storage.getItem(STORE)) ?? fromSidebar(chart, storage);
    for (const [target, all] of Object.entries(kept.values ?? {})) for (const [path, value] of Object.entries(all)) {
      if (own[target] && typeof at(own[target], path) === typeof value) write(target, path, value);
    }
    styles = kept.styles ?? styles;
    moves = filled(kept.moves ?? moves);
    hidden = kept.hidden ?? hidden;
  } catch (e) { /* the chart's own */ }

  return {
    get: (target, path) => at(targets[target], path),
    set(target, path, value) { write(target, path, value); save(); },
    changed: (target, path) => values[target]?.[path] !== undefined,
    reset(target, path) { write(target, path, at(own[target], path)); save(); },
    changedIn: (target, which) => Object.keys(values[target] ?? {}).some(which),
    resetAll(target, which) { for (const path of Object.keys(values[target] ?? {}).filter(which)) write(target, path, at(own[target], path)); save(); },
    get styles() { return styles; },
    set styles(next) { styles = next; save(); },
    get moves() { return moves; },
    set moves(next) { moves = filled(next); save(); },
    get hidden() { return hidden; },
    set hidden(next) { hidden = [...next].sort(); save(); },
    any: () => Object.keys(filled(values)).length > 0 || !same(styles, chart.styles) || !same(moves, chart.moves) || !same(hidden, ownHidden),
    clear() {
      for (const [target, all] of Object.entries(values)) for (const path of Object.keys(all)) write(target, path, at(own[target], path));
      styles = chart.styles;
      moves = chart.moves;
      hidden = ownHidden;
      save();
    },
    changes: () => ({ chart: chart.id, ...filled(values), ...(!same(styles, chart.styles) && { styles }), ...(!same(moves, chart.moves) && { moves }), ...(!same(hidden, ownHidden) && { hidden }) }),
  };
}
