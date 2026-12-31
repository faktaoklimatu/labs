/* Collapsible sections of both sidebars; how the user left them is kept in the browser.
 * A section can hold .cm-more, shown only when it is open in full: closed, open, open in full.
 *
 * isOpen(name, byDefault)   for building a <details data-section="name">
 * isFull(name)              the same, for its class cm-section--full
 * rememberSections(root)    keeps the user's clicks in it
 */
const STORE = 'cm-sections';
let chosen = {};
try { chosen = JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch (e) { /* the defaults */ }

export const isOpen = (name, byDefault = true) => chosen[name] ?? byDefault;

export const isFull = name => chosen[`${name}+`] ?? false;

export function rememberSections(root) {
  root.addEventListener('click', e => {
    const more = e.target.closest('[data-more]'), details = (more ?? e.target.closest('summary'))?.parentNode;
    if (!details) return;
    if (more) {
      const full = chosen[`${details.dataset.section}+`] = details.classList.toggle('cm-section--full');
      more.textContent = full ? 'Méně' : 'Více';
      more.setAttribute('aria-expanded', full);
    } else chosen[details.dataset.section] = !details.open;   // the click comes before the change
    try { localStorage.setItem(STORE, JSON.stringify(chosen)); } catch (error) { /* until the page is closed */ }
  });
}
