import type { Palette } from '../model';

// Shell icons drawn as SVG: the default logo mark, the filter funnel and the pane's close button.
// Each returns markup positioned in a box, so the renderer and the export use the same art.

/** Natural size of the default logo mark (its aspect ratio is kept when placed). */
export const LOGO_SIZE = { w: 220, h: 96 };

/** The built-in logo: three rising bars and a wordmark, in the palette's colours. */
export function defaultLogoSvg(p: Palette): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 96" width="220" height="96"><rect x="4" y="52" width="16" height="34" rx="3" fill="${p.accent}"/><rect x="26" y="34" width="16" height="52" rx="3" fill="${p.accent}"/><rect x="48" y="14" width="16" height="72" rx="3" fill="${p.accent}"/><text x="76" y="70" font-family="Segoe UI, Arial, sans-serif" font-size="48" font-weight="700" fill="${p.ink}">BDA</text></svg>`;
}

export const svgDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

const n = (v: number) => +v.toFixed(2);

/** Filter funnel in a w × h box; `on` draws the selected (pane open) state. */
export function funnelIcon(x: number, y: number, w: number, h: number, p: Palette, on = false): string {
  const k = Math.min(w / 24, h / 24);
  const ox = x + (w - 24 * k) / 2;
  const oy = y + (h - 24 * k) / 2;
  const pt = (px: number, py: number) => `${n(ox + px * k)} ${n(oy + py * k)}`;
  const fill = on ? p.activeFill : 'none';
  const stroke = on ? p.activeBorder : p.ink;
  return `<path d="M${pt(3, 4)} L${pt(21, 4)} L${pt(14, 12.5)} L${pt(14, 19)} L${pt(10, 21)} L${pt(10, 12.5)} Z" fill="${fill}" stroke="${stroke}" stroke-width="${n(1.8 * k)}" stroke-linejoin="round"/>`;
}

/** Close (×) button in a w × h box. */
export function closeIcon(x: number, y: number, w: number, h: number, p: Palette): string {
  const k = Math.min(w, h);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const a = k * 0.22;
  return `<path d="M${n(cx - a)} ${n(cy - a)} L${n(cx + a)} ${n(cy + a)} M${n(cx + a)} ${n(cy - a)} L${n(cx - a)} ${n(cy + a)}" stroke="${p.ink}" stroke-width="${n(k * 0.07)}" stroke-linecap="round"/>`;
}

/** Standalone icon files for the export (registered as report images). */
export const funnelSvgFile = (p: Palette, on = false) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="48" height="48">${funnelIcon(0, 0, 24, 24, p, on)}</svg>`;
