/* Values in texts: "zvýšila o {narust-teploty}" → "zvýšila o 2,3 °C".
 * values: [{ key, label, value }], value null when the chart has none for these years.
 * A key without a value stays as it is written, so nobody misses it.
 */
const KEY = /\{([^{}]*)\}/g;
const valueOf = (values, key) => values.find(v => v.key === key.trim())?.value;

export const fill = (text, values) => text.replace(KEY, (whole, key) => valueOf(values, key) ?? whole);
export const unfilled = (text, values) => [...new Set([...text.matchAll(KEY)].filter(m => valueOf(values, m[1]) == null).map(m => m[0]))];
export const hasOwnNumbers = text => /\d/.test(text.replace(KEY, ''));
