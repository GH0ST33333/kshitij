/** How bright a photo is at each letter position, 0 to 1. */
export interface Picture {
  cols: number;
  rows: number;
  /** Light, for letters on black. */
  light: Float32Array;
  /** Shade, for letters on paper. */
  shade: Float32Array;
}

/** Reads a photo as a grid of letters. Returns null if it cannot be loaded, and the page simply goes without. */
export async function readPicture(src: string, cols = 84): Promise<Picture | null> {
  const img = new Image();
  img.src = src;
  try {
    await img.decode();
  } catch {
    console.warn(`The photo at "${src}" could not be loaded, so the Hello page is shown without it.`);
    return null;
  }
  // Letters are about twice as tall as they are wide.
  const rows = Math.round(((cols * img.naturalHeight) / img.naturalWidth) * 0.58);
  const c = document.createElement('canvas');
  c.width = cols;
  c.height = rows;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, cols, rows);
  const px = g.getImageData(0, 0, cols, rows).data;
  const n = cols * rows;
  const lum = new Float32Array(n);
  const seen: number[] = [];
  let cut = false;
  for (let i = 0; i < n; i++) {
    lum[i] = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
    if (px[i * 4 + 3] > 200) seen.push(lum[i]);
    else cut = true;
  }
  seen.sort((a, b) => a - b);
  const low = seen[Math.floor(seen.length * 0.04)] ?? 0;
  const high = Math.max(low + 0.15, seen[Math.floor(seen.length * 0.96)] ?? 1);
  const level = lum.map((v) => Math.min(1, Math.max(0, (v - low) / (high - low))));
  // Compare every spot with its surroundings: that is what makes eyes and a mouth stand out.
  const around = new Float32Array(n);
  const rx = Math.round(cols * 0.06);
  const ry = Math.round(rx * 0.58);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let sum = 0;
      let count = 0;
      for (let j = Math.max(0, y - ry); j <= Math.min(rows - 1, y + ry); j++) {
        for (let i = Math.max(0, x - rx); i <= Math.min(cols - 1, x + rx); i++) {
          if (px[(j * cols + i) * 4 + 3] < 100) continue;
          sum += level[j * cols + i];
          count++;
        }
      }
      around[y * cols + x] = count ? sum / count : 0;
    }
  }
  const light = new Float32Array(n);
  const shade = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = ((i % cols) + 0.5) / cols;
    const y = (Math.floor(i / cols) + 0.5) / rows;
    const v = Math.min(1, Math.max(0, level[i] ** 0.8 + (level[i] - around[i]) * 1.5));
    // A photo with its background fades out at the edges, so no frame shows.
    const edge = cut ? 1 : Math.max(0, Math.min(1, (1.05 - Math.hypot((x - 0.5) / 0.5, (y - 0.46) / 0.56)) * 3));
    const solid = (px[i * 4 + 3] / 255) * edge * Math.min(1, (1 - y) * 6);
    // A little light in the darkest parts keeps hair and shoulders visible.
    light[i] = solid * (0.1 + 0.9 * v ** 1.2);
    shade[i] = solid * (0.05 + 0.95 * (1 - v) ** 1.05);
  }
  return { cols, rows, light, shade };
}
