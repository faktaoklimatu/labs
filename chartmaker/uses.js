/* What an infographic is for: first where it goes, then which kind of it. A kind sets the size, the layout and the texts.
 *
 * PLACES           [{ label, kinds: { key of FORMATS, or 'carousel': label } }]
 * picture(kind)    a small drawing of the kind, in its real proportions; only for places with more kinds
 */
export const PLACES = [
  { label: 'Prezentace', kinds: { slide: 'Graf' } },
  { label: 'Tisk', kinds: { a4: 'A4' } },
  { label: 'Sítě', kinds: { social: 'Jeden obrázek', carousel: 'Karusel' } },
  { label: 'Vlastní', kinds: { custom: 'Vlastní rozměr' } },
];

const WIDE = [48, 27], TALL = [27, 36];
const page = ([w, h], x = 0) => `<rect x="${x + 0.5}" y="0.5" width="${w - 1}" height="${h - 1}" rx="1.5" fill="#fff"/>`;
const PICTURES = {
  social: [TALL, `${page(TALL)}<path d="M5 6.5H17M5 29L10 23L14 26L22 15"/>`],
  carousel: [[37, 36], `${page(TALL, 10)}${page(TALL, 5)}${page(TALL)}<path d="M5 6.5H17M5 29L10 23L14 26L22 15"/>`],
};
export const picture = kind => {
  const [[w, h], drawing] = PICTURES[kind];
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none" stroke="currentColor" aria-hidden="true">${drawing}</svg>`;
};
