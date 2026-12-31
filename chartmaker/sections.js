/* Collapsible sections of both sidebars; which ones the user opened or closed is kept in the browser.
 *
 * isOpen(name, byDefault)   for building a <details data-section="name">
 * rememberSections(root)    keeps the user's clicks in it
 */
const STORE = 'cm-sections';
let chosen = {};
try { chosen = JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch (e) { /* the defaults */ }

export const isOpen = (name, byDefault = true) => chosen[name] ?? byDefault;

export function rememberSections(root) {
  root.addEventListener('click', e => {
    const details = e.target.closest('summary')?.parentNode;
    if (!details) return;
    chosen[details.dataset.section] = !details.open;   // the click comes before the change
    try { localStorage.setItem(STORE, JSON.stringify(chosen)); } catch (error) { /* until the page is closed */ }
  });
}
