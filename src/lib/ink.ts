import { BRAND } from "@/lib/brand";

export const INK_STYLES = {
  engraving: "Engraving",
  line: "Pen lines",
  halftone: "Halftone",
} as const;
export type InkStyle = keyof typeof INK_STYLES;
export type InkInput = { width: number; height: number; pixels: Uint8ClampedArray };
export type InkRequest = { id: number; original?: InkInput; style: InkStyle; weight: number; taper: boolean };
export type InkResponse = { id: number; pixels: Uint8ClampedArray<ArrayBuffer> };

const unit = (x: number) => Math.max(0, Math.min(1, x));
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.substring(i, i + 2), 16));
const [red, green, blue] = rgb(BRAND.ink);

// Sliding windows make both small and large local averages linear in the
// number of pixels. Extended tone at the frame's edge avoids a black border.
function smooth(input: Uint8Array, w: number, h: number, r: number) {
  const temp = new Uint8Array(input.length);
  const result = new Uint8Array(input.length);
  const side = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let x = -r; x <= r; x++) sum += input[row + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      temp[row + x] = Math.round(sum / side);
      sum += input[row + Math.min(w - 1, x + r + 1)] - input[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) sum += temp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      result[y * w + x] = Math.round(sum / side);
      sum += temp[Math.min(h - 1, y + r + 1) * w + x] - temp[Math.max(0, y - r) * w + x];
    }
  }
  return result;
}

// The source is analysed once per photo. Values are screen-space luminance,
// not colour channels: this keeps a single, predictable ink separation.
export function prepareInk({ width: w, height: h, pixels }: InkInput) {
  const grey = new Uint8Array(w * h);
  const histogram = new Uint32Array(256);
  for (let i = 0, p = 0; i < grey.length; i++, p += 4) {
    const luma = (pixels[p] * 54 + pixels[p + 1] * 183 + pixels[p + 2] * 19) >> 8;
    grey[i] = luma;
    histogram[luma]++;
  }
  function percentile(p: number) {
    let n = 0;
    for (let i = 0; i < histogram.length; i++) { n += histogram[i]; if (n >= grey.length * p) return i; }
    return 255;
  }
  const black = Math.min(90, percentile(0.012));
  const white = Math.max(155, percentile(0.989));
  const scale = Math.max(w, h) / 1536;
  const near = smooth(grey, w, h, Math.max(1, Math.round(scale)));
  const mid = smooth(grey, w, h, Math.max(2, Math.round(5 * scale)));
  const far = smooth(mid, w, h, Math.max(4, Math.round(20 * scale)));
  const tone = new Uint8Array(grey.length), edge = new Uint8Array(grey.length);
  const margin = new Uint8Array(grey.length);
  const spacing = Math.max(0.3, scale);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      // Lighten the outer strokes as they approach the paper. Vary pressure
      // along the perimeter to avoid an obvious geometric mask on the print.
      const u = 2 * x / w - 1, v = 2 * y / h - 1;
      const rim = u ** 4 + v ** 4;
      const pressure = rim < 0.30 ? 1 : unit((0.93 - rim +
        0.036 * Math.sin((x * 0.034 + y * 0.041) / spacing) +
        0.054 * Math.sin((x + 2 * y) * 0.015 / spacing) +
        0.02 * Math.sin((y * 0.4 - x * 0.154) / spacing)) / 0.51);
      margin[i] = Math.round(pressure * 255);
      const horizontal = Math.abs(near[x ? i - 1 : i] - near[x + 1 < w ? i + 1 : i]);
      const vertical = Math.abs(near[y ? i - w : i] - near[y + 1 < h ? i + w : i]);
      const value = (white - (grey[i] * 0.4 + near[i] * 0.6)) / (white - black);
      const contour = (horizontal + vertical) * 1.4 + (mid[i] - grey[i]) * 3.7 + (far[i] - mid[i]) * 0.54;
      edge[i] = Math.max(0, Math.min(255, contour - 9));
      tone[i] = 255 * unit(value + (far[i] - near[i]) / 350);
    }
  }
  return { w, h, edge, tone, far, margin, pitch: Math.max(3.3, 6.6 * scale) };
}

// Variable-width rules and a second crossing family of strokes in shadows.
// No random noise: the same source and controls always make the same print.
function rule(phase: number, width: number, softness: number) {
  if (width <= 0) return 0;
  const distance = Math.abs(phase - Math.floor(phase) - 0.5) * 2;
  return unit((width - distance) * softness + 0.5) * unit(width * 9);
}

export function printInk(film: ReturnType<typeof prepareInk>, style: InkStyle, weight: number, taper: boolean) {
  const { w, h, edge, tone, far, pitch } = film;
  const pixels = new Uint8ClampedArray(w * h * 4);
  const strength = (weight - 50) / 50;
  const inkWeight = 1 + strength * 0.64;
  const parallel = new Float32Array(w);
  for (let x = 0; x < w; x++) parallel[x] = Math.sin(x / (pitch * 5)) * 0.38 + Math.sin(x / (pitch * 19)) * 1.4;
  for (let y = 0; y < h; y++) {
    const curve = Math.sin(y / (pitch * 16)) * 1.2;
    for (let x = 0; x < w; x++) {
      const i = y * w + x, p = i * 4;
      const pressure = taper ? film.margin[i] / 255 : 1;
      const toneValue = tone[i] / 255 * (0.1 + 0.9 * pressure);
      const contour = edge[i] / 255 * pressure;
      const d = unit((toneValue - 0.15) * 1.15 + strength * 0.26);
      let alpha: number;
      if (style === "halftone") {
        // A rotated round-dot screen, inverted near solid blacks.
        const cell = pitch * 1.38;
        const a = (0.866 * x + 0.5 * y) / cell, b = (0.866 * y - 0.5 * x) / cell;
        const u = Math.abs(a - Math.floor(a) - 0.5), v = Math.abs(b - Math.floor(b) - 0.5);
        const coverage = unit(toneValue * 0.99 - 0.04 + strength * 0.22);
        const dots = coverage < 0.5
          ? unit((Math.sqrt(coverage / Math.PI) - Math.sqrt(u * u + v * v)) * cell + 0.5)
          : unit((Math.sqrt((0.5 - u) ** 2 + (0.5 - v) ** 2) - Math.sqrt((1 - coverage) / Math.PI)) * cell + 0.5);
        alpha = Math.max(dots * unit(coverage * 32), contour * 0.78);
      } else if (style === "line") {
        const pen = unit((contour * 2.9 + 0.08 * d) * inkWeight - 0.13);
        const stroke = rule((0.73 * x + y) / pitch + far[i] / 128, (d - 0.52) * 1.78, pitch / 2.5);
        alpha = Math.max(pen, stroke * 0.82, unit((d - 0.83) * 6));
      } else {
        const warp = far[i] / 92;
        const line1 = rule((y * 0.93 + x * 0.37) / pitch + parallel[x] - warp, d * 0.88, pitch / 2.5);
        const line2 = rule((x - y * 0.59) / pitch + curve + warp, (d - 0.43) * 1.4, pitch / 2.6);
        const cut = unit(contour * 1.95 * inkWeight - 0.046);
        alpha = 1 - (1 - cut) * (1 - line1) * (1 - line2) * (1 - d * 0.065);
      }
      pixels[p] = red; pixels[p + 1] = green; pixels[p + 2] = blue; pixels[p + 3] = alpha * pressure * 255;
    }
  }
  return pixels;
}
