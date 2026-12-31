/* What an infographic is for: first where it goes, then which kind of it. A kind sets the size, the layout and the texts.
 *
 * PLACES           [{ label, kinds: { key of FORMATS, or 'carousel': label } }]
 * picture(kind)    a small drawing of the kind, in its real proportions; only for places with more kinds
 */
export const PLACES = [
  { label: 'Prezentace', kinds: { slide: 'Graf', 'slide-text': 'Graf s textem' } },
  { label: 'Tisk', kinds: { a4: 'A4' } },
  { label: 'Sítě', kinds: { social: 'Jeden obrázek', carousel: 'Karusel', 'social-number': 'Velké číslo' } },
  { label: 'Vlastní', kinds: { custom: 'Vlastní rozměr' } },
];

const WIDE = [48, 27], TALL = [27, 36];
const page = ([w, h], x = 0) => `<rect x="${x + 0.5}" y="0.5" width="${w - 1}" height="${h - 1}" rx="1.5" fill="#fff"/>`;
const PICTURES = {
  slide: [WIDE, `${page(WIDE)}<path d="M5 5.5H22M5 21L17 15L25 18L43 9"/>`],
  'slide-text': [WIDE, `${page(WIDE)}<path d="M5 5.5H22M5 21L12 15L17 18L27 10M33 11.5H43M33 15.5H43M33 19.5H40"/>`],
  social: [TALL, `${page(TALL)}<path d="M5 6.5H17M5 29L10 23L14 26L22 15"/>`],
  carousel: [[37, 36], `${page(TALL, 10)}${page(TALL, 5)}${page(TALL)}<path d="M5 6.5H17M5 29L10 23L14 26L22 15"/>`],
  'social-number': [TALL, `${page(TALL)}<text x="13.5" y="20" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor" stroke="none">42</text><path d="M6 25.5H21M6 28.5H16"/>`],
};
export const picture = kind => {
  const [[w, h], drawing] = PICTURES[kind];
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none" stroke="currentColor" aria-hidden="true">${drawing}</svg>`;
};
