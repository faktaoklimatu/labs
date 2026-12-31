/* The animation as an MP4 (H.264), made in the browser.
 *
 * video(svg, steps, { width, height, duration, hold, progress, signal }) → Blob
 *   svg      the exported infographic as text: its letters are outlines, so it needs no fonts
 *   width, height   px, even; duration, hold in seconds; progress(0–1); signal of an AbortController
 */
import { animator } from './animation.js';

const LIBRARY = 'https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/dist/bundles/mediabunny.min.mjs';
const FPS = 30;

export async function video(svg, steps, { width, height, duration, hold, progress, signal }) {
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_HIGH, canEncodeVideo } = await import(LIBRARY);
  if (!await canEncodeVideo('avc', { width, height })) throw new Error('no-mp4');
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
  doc.setAttribute('width', width);
  doc.setAttribute('height', height);
  const movie = animator(doc, steps), canvas = Object.assign(document.createElement('canvas'), { width, height }), context = canvas.getContext('2d', { alpha: false });
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: 'avc', quality: QUALITY_HIGH });
  output.addVideoTrack(source, { frameRate: FPS });

  async function paint(t) {
    movie.at(t);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' })), image = new Image();
    try {
      image.src = url;
      await image.decode();
      context.drawImage(image, 0, 0, width, height);
    } finally { URL.revokeObjectURL(url); }
  }

  const moving = Math.round(duration * FPS), frames = moving + Math.round(hold * FPS) + 1;
  try {
    await output.start();
    for (let i = 0; i < frames; i++) {
      signal?.throwIfAborted();
      if (i <= moving) await paint(i / moving);
      await source.add(i / FPS, 1 / FPS);
      progress?.((i + 1) / frames);
    }
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  }
  return new Blob([output.target.buffer], { type: 'video/mp4' });
}
