/* An image of any size: the layout of 16:9 or 3:4, whichever is nearer in shape, with texts scaled to the area.
 *
 * customSize(width, height) in px of the PNG → { key, width, height, scale, pdf } for FORMATS[key]
 */
export const SIZE_LIMITS = { min: 300, max: 4000 };
const SIDE = 700;                       // what the ready formats have: √(width × height) of their own px
const LEAST = { width: 480, height: 440 };   // under this a title, legend and chart do not fit

export function customSize(width, height) {
  const scale = Math.min(Math.sqrt(width * height) / SIDE, width / LEAST.width, height / LEAST.height);
  const own = { width: width / scale, height: height / scale };
  return {
    key: own.width < 640 ? 'customTall' : 'custom', scale,
    width: own.width + 1e-6, height: own.height + 1e-6,   // the PNG's size is cut to whole px: 1199.9999 must not lose one
    pdf: [own.width, own.height],
  };
}
