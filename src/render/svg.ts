import { dropdownBox, frame, zoneRect, type Frame, type Rect, type Slot } from '../layout';
import { textScale, type LayoutConfig, type Palette, type Zone } from '../model';
import { closeIcon, defaultLogoSvg, funnelIcon, LOGO_SIZE, svgDataUrl } from './icons';

/**
 * 'background' — only what is baked into the page image (panels, frame lines, logo, optional card shells).
 * 'mockup'     — the full picture with sample content, for the canvas and previews.
 */
export type RenderMode = 'background' | 'mockup';

export interface RenderOptions {
  /** Draw the hidden filter pane as if it were open (mockup only). */
  paneOpen?: boolean;
}

/** Corner radius of navigation and option-group buttons (px at 1920 wide). */
export const NAV_RADIUS = 8;

export const FONT = "'Segoe UI', 'Segoe UI Web', system-ui, sans-serif";
export const SEMI = "'Segoe UI Semibold', 'Segoe UI', system-ui, sans-serif";
/** Power BI sizes text in points; the canvas is 96 dpi. */
const PT = 4 / 3;
const ts = (s: number) => textScale(s * 1920);

export const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v: number) => +v.toFixed(2);

function rect(r: Rect, fill: string, rx = 0, extra = '') {
  return `<rect x="${n(r.x)}" y="${n(r.y)}" width="${n(Math.max(0, r.w))}" height="${n(Math.max(0, r.h))}" rx="${n(rx)}" fill="${fill}" ${extra}/>`;
}

interface TextOpts {
  anchor?: 'start' | 'middle' | 'end';
  semi?: boolean;
  bold?: boolean;
  maxW?: number;
}

function text(t: string, x: number, y: number, size: number, fill: string, o: TextOpts = {}) {
  const fit = o.maxW && t.length * size * 0.55 > o.maxW ? ` textLength="${n(o.maxW)}" lengthAdjust="spacingAndGlyphs"` : '';
  return `<text x="${n(x)}" y="${n(y)}" font-family="${o.semi ? SEMI : FONT}" font-size="${n(size)}"${o.bold ? ' font-weight="700"' : ''} fill="${fill}" text-anchor="${o.anchor ?? 'start'}" dominant-baseline="middle"${fit}>${esc(t)}</text>`;
}

/** Deterministic pseudo-random sequence per zone, so sample art doesn't jump on re-render. */
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Logo placement inside its slot, preserving the image's aspect ratio. */
export function logoRect(c: LayoutConfig, slot: Rect): Rect {
  if (c.logo) return slot;
  const k = Math.min(slot.w / LOGO_SIZE.w, slot.h / LOGO_SIZE.h);
  const w = LOGO_SIZE.w * k;
  const h = LOGO_SIZE.h * k;
  return { x: slot.x + (slot.w - w) / 2, y: slot.y + (slot.h - h) / 2, w, h };
}

export const logoHref = (c: LayoutConfig) => c.logo ?? svgDataUrl(defaultLogoSvg(c.palette));

const image = (href: string, r: Rect) => `<image href="${esc(href)}" x="${n(r.x)}" y="${n(r.y)}" width="${n(r.w)}" height="${n(r.h)}" preserveAspectRatio="xMidYMid meet"/>`;

/** Rounded card with the standard drop shadow. */
function shell(c: LayoutConfig, r: Rect, s: number, radius = c.cards.radius) {
  return rect(r, c.palette.panel, radius * s, `stroke="${c.palette.cardBorder}" stroke-width="${n(s)}"${c.cards.shadow ? ' filter="url(#card-shadow)"' : ''}`);
}

/** Rounded-top tab outline (folder tabs). */
function tabPath(r: Rect, rad: number) {
  const { x, y, w, h } = r;
  return `M${n(x)} ${n(y + h)} V${n(y + rad)} Q${n(x)} ${n(y)} ${n(x + rad)} ${n(y)} H${n(x + w - rad)} Q${n(x + w)} ${n(y)} ${n(x + w)} ${n(y + rad)} V${n(y + h)}`;
}

function navButtons(slot: Slot, p: Palette, s: number) {
  const out: string[] = [];
  const style = slot.style ?? 'buttons';
  if (slot.kind === 'navigator' && slot.titleH && slot.label) out.push(text(slot.label, slot.x + slot.w / 2, slot.y + slot.titleH / 2, 12 * PT * ts(s), p.ink, { anchor: 'middle', semi: true }));
  if (style === 'capsule') out.push(rect(slot, p.panel, slot.h / 2, `stroke="${p.border}" stroke-width="${n(s)}" filter="url(#card-shadow)"`));
  for (const it of slot.items ?? []) {
    let ink = p.ink;
    if (style === 'capsule') {
      if (it.active) {
        out.push(rect(it, p.activeFill, it.h / 2, `stroke="${p.activeBorder}" stroke-width="${n(2 * s)}"`));
        ink = p.activeInk;
      } else ink = p.kpiInk;
    } else if (style === 'notch') {
      if (it.active) out.push(rect(it, p.panel, it.h / 2, `stroke="${p.activeBorder}" stroke-width="${n(2 * s)}"`));
      else ink = p.kpiInk;
    } else if (style === 'folder') {
      const rad = 10 * s;
      if (it.active) {
        out.push(`<path d="${tabPath({ ...it, h: it.h + 2 * s }, rad)} Z" fill="${p.panel}"/>`);
        out.push(`<path d="${tabPath(it, rad)}" fill="none" stroke="${p.border}" stroke-width="${n(s)}"/>`);
        out.push(rect({ x: it.x + rad, y: it.y, w: it.w - rad * 2, h: 3 * s }, p.accent, 1.5 * s));
      } else {
        out.push(`<path d="${tabPath({ x: it.x, y: it.y + 6 * s, w: it.w, h: it.h - 6 * s }, rad)} Z" fill="${p.tabFill}" stroke="${p.border}" stroke-width="${n(s)}"/>`);
        ink = p.kpiInk;
      }
    } else {
      out.push(rect(it, it.active ? p.activeFill : p.panel, NAV_RADIUS * s, `stroke="${it.active ? p.activeBorder : p.navBorder}" stroke-width="${n(s)}"`));
      if (it.active) ink = p.activeInk;
    }
    const size = (style === 'icons' ? 15 : slot.kind === 'optionGroup' ? (it.active ? 13 : 12) : 12) * PT * ts(s) * (slot.horizontal ? 0.85 : 1);
    const words = it.label.split(' ');
    const wrap = slot.kind === 'navigator' && !slot.horizontal && style === 'buttons' && it.label.length > 16 && words.length > 1;
    const lines = wrap ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [it.label];
    const cy = style === 'folder' && !it.active ? it.y + 3 * s + it.h / 2 : it.y + it.h / 2;
    lines.forEach((l, i) => out.push(text(l, it.x + it.w / 2, cy + (i - (lines.length - 1) / 2) * size * 1.2, size, ink, { anchor: 'middle', semi: true, bold: it.active, maxW: it.w - 14 * s })));
  }
  if (slot.kind === 'optionGroup' && slot.label) out.push(text(slot.label, slot.x + slot.w / 2, slot.y + slot.titleH! / 2, 12 * PT * ts(s) * (slot.horizontal ? 0.8 : 1), p.inkMuted, { anchor: 'middle', semi: true }));
  return out.join('');
}

function slicerBox(label: string, r: Rect, p: Palette, s: number, pt: number, headerBg?: string) {
  const size = pt * PT * ts(s);
  const headH = Math.max(26 * s, size * 1.6);
  const box = dropdownBox(r, pt, s);
  return [
    headerBg ? rect({ x: r.x, y: r.y, w: r.w, h: headH }, headerBg) : '',
    text(label, r.x + 6 * s, r.y + headH / 2, size, p.ink, { semi: true, maxW: r.w - 12 * s }),
    rect(box, p.panel, 2 * s, `stroke="${p.border}" stroke-width="${n(s)}"`),
    text('All', box.x + 10 * s, box.y + box.h / 2, size * 0.75, p.inkMuted),
    `<path d="M${n(box.x + box.w - 22 * s)} ${n(box.y + box.h / 2 - 3 * s)} l${n(6 * s)} ${n(6 * s)} l${n(6 * s)} ${n(-6 * s)}" stroke="${p.ink}" stroke-width="${n(1.5 * s)}" fill="none"/>`,
  ].join('');
}

/** Obviously-sample values. */
const KPI_VALUES = ['1,234,567', '$2,345,678', '345,678', '$45.6M', '56.7%', '6,789', '$7.8M', '89.0%'];

function kpiMock(c: LayoutConfig, z: Zone, r: Rect, s: number, rnd: () => number) {
  const p = c.palette;
  const T = c.text;
  const needH = (20 + (T.kpiTitle * 1.25 + T.kpiValue * 1.3 + T.kpiRef * 3.2) * PT) * s;
  const needW = (T.kpiRef * 16 * PT + 24) * s;
  const fit = Math.max(0.45, Math.min(1, r.h / needH, r.w / needW));
  const px = (pt: number) => pt * PT * ts(s) * fit;
  const cx = r.x + r.w / 2;
  const maxW = r.w - 24 * s;
  const pad = 10 * s;
  const ref = (y: number, label: string, base: string, delta: string, fill: string) =>
    `<text x="${n(cx)}" y="${n(y)}" font-family="${FONT}" font-size="${n(px(T.kpiRef))}" text-anchor="middle" dominant-baseline="middle" fill="${p.ink}"${
      (label.length + base.length + delta.length + 3) * px(T.kpiRef) * 0.52 > maxW ? ` textLength="${n(maxW)}" lengthAdjust="spacingAndGlyphs"` : ''
    }><tspan font-family="${SEMI}">${esc(label)}</tspan> ${esc(base)}  <tspan font-weight="700" font-size="${n(px(T.kpiRef - 1))}" fill="${fill}">${esc(delta)}</tspan></text>`;
  const up = rnd() > 0.35;
  const titleY = r.y + pad + px(T.kpiTitle) * 0.65;
  const line2 = r.y + r.h - pad - px(T.kpiRef) * 0.7;
  const line1 = line2 - px(T.kpiRef) * 1.5;
  const valueY = (titleY + px(T.kpiTitle) * 0.55 + line1 - px(T.kpiRef) * 0.8) / 2;
  return [
    text(z.title, cx, titleY, px(T.kpiTitle), p.kpiInk, { anchor: 'middle', bold: true, maxW }),
    text(KPI_VALUES[Math.floor(rnd() * KPI_VALUES.length)], cx, valueY, px(T.kpiValue), p.kpiInk, { anchor: 'middle', semi: true, maxW }),
    ref(line1, 'PY:', '1,111,111', up ? '+0.1M | +11.1% ▲' : '-0.1M | -9.9% ▼', up ? p.good : p.bad),
    ref(line2, 'Target:', '1,350,000', '-0.1M | -8.6% ▼', p.bad),
  ].join('');
}

function simpleKpiMock(c: LayoutConfig, z: Zone, r: Rect, s: number, rnd: () => number) {
  const p = c.palette;
  const fit = Math.max(0.5, Math.min(1, r.h / ((c.text.kpiRef + c.text.kpiTitle) * PT * 2.2 * s)));
  const label = c.text.kpiRef * PT * ts(s) * fit;
  const value = c.text.kpiTitle * PT * ts(s) * fit;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  return [
    text(z.title, cx, cy - value * 0.55, label, p.inkMuted, { anchor: 'middle', maxW: r.w - 24 * s }),
    text(KPI_VALUES[Math.floor(rnd() * KPI_VALUES.length)], cx, cy + label * 0.6, value, p.kpiInk, { anchor: 'middle', semi: true, maxW: r.w - 24 * s }),
  ].join('');
}

export function zoneMock(c: LayoutConfig, z: Zone, r: Rect, s: number): string {
  const p = c.palette;
  const rnd = seeded(z.id);
  const pad = 14 * s;
  const out: string[] = [];
  const inner = { x: r.x + pad, y: r.y + pad + 24 * s, w: r.w - pad * 2, h: r.h - pad * 2 - 24 * s };
  if (z.kind === 'kpi') return z.kpiStyle === 'simple' ? simpleKpiMock(c, z, r, s, rnd) : kpiMock(c, z, r, s, rnd);
  out.push(text(z.title, r.x + pad, r.y + pad + 8 * s, c.text.visualTitle * PT * ts(s), p.ink, { semi: true, maxW: r.w - pad * 2 }));
  if (inner.w <= 0 || inner.h <= 0) return out.join('');

  if (z.kind === 'chart') {
    const ch = z.chart ?? 'columnChart';
    const base = inner.y + inner.h - 16 * s;
    if (ch === 'donutChart') {
      const R = Math.min(inner.w, inner.h) / 2.5;
      const cx = inner.x + inner.w / 2;
      const cy = inner.y + inner.h / 2;
      let a0 = -Math.PI / 2;
      [0.42, 0.28, 0.18, 0.12].forEach((f, i) => {
        const a1 = a0 + f * Math.PI * 2;
        out.push(`<path d="M${n(cx + R * Math.cos(a0))} ${n(cy + R * Math.sin(a0))} A${n(R)} ${n(R)} 0 ${f > 0.5 ? 1 : 0} 1 ${n(cx + R * Math.cos(a1))} ${n(cy + R * Math.sin(a1))}" stroke="${p.data[i % p.data.length]}" stroke-width="${n(R * 0.42)}" fill="none"/>`);
        a0 = a1;
      });
    } else if (ch === 'clusteredBarChart') {
      const bars = Math.max(3, Math.min(14, Math.floor(inner.h / (22 * s))));
      const bh = (inner.h - 8 * s) / bars;
      const lx = inner.x + inner.w * 0.32;
      for (let i = 0; i < bars; i++) {
        const w = inner.w * 0.62 * (1 - i / (bars + 2)) * (0.85 + rnd() * 0.15);
        out.push(rect({ x: inner.x, y: inner.y + i * bh + bh * 0.34, w: inner.w * 0.27, h: bh * 0.3 }, p.page, 2 * s));
        out.push(rect({ x: lx, y: inner.y + i * bh + bh * 0.18, w, h: bh * 0.64 }, p.data[0]));
      }
    } else if (ch === 'waterfallChart') {
      const bars = 7;
      const bw = inner.w / (bars * 1.5);
      let level = inner.h * 0.15;
      for (let i = 0; i < bars; i++) {
        const last = i === bars - 1;
        const d = last ? 0 : (rnd() - (i === 0 ? -0.2 : 0.55)) * inner.h * 0.3;
        const y0 = base - (last ? 0 : level);
        const top = last ? base - level : Math.min(y0, y0 - d);
        const h = last ? level : Math.abs(d);
        out.push(rect({ x: inner.x + i * bw * 1.5 + bw * 0.25, y: top, w: bw, h: Math.max(2 * s, h) }, last ? p.data[0] : i === 0 || d > 0 ? p.good : p.bad));
        if (!last) level += d;
      }
    } else {
      const pts = 12;
      const bw = inner.w / (pts * 1.4);
      const ys = Array.from({ length: pts }, () => 0.25 + rnd() * 0.55);
      if (ch !== 'lineChart') ys.forEach((v, i) => out.push(rect({ x: inner.x + i * bw * 1.4 + bw * 0.2, y: base - v * inner.h * 0.8, w: bw, h: v * inner.h * 0.8 }, p.data[0])));
      if (ch === 'lineChart' || ch === 'lineClusteredColumnComboChart') {
        const color = ch === 'lineChart' ? p.data[0] : p.data[1];
        const line = ys.map((v, i) => `${i ? 'L' : 'M'}${n(inner.x + i * bw * 1.4 + bw * 0.7)} ${n(base - (ch === 'lineChart' ? v : Math.min(0.95, v + 0.12)) * inner.h * 0.8)}`).join(' ');
        out.push(`<path d="${line}" stroke="${color}" stroke-width="${n(2.5 * s)}" fill="none" stroke-linejoin="round"/>`);
      }
    }
  } else if (z.kind === 'table' || z.kind === 'matrix') {
    const rowH = 24 * s;
    const head = { x: inner.x, y: inner.y, w: inner.w, h: rowH * 1.3 };
    out.push(rect(head, p.tableHeader));
    out.push(rect({ x: head.x, y: head.y + head.h - 2 * s, w: head.w, h: 2 * s }, p.accent));
    const cols = Math.max(3, Math.min(8, Math.floor(inner.w / (110 * s))));
    const first = inner.w * (z.kind === 'matrix' ? 0.3 : 0.4);
    const cw = (inner.w - first) / (cols - 1);
    for (let j = 1; j < cols; j++) out.push(rect({ x: inner.x + first + (j - 1) * cw + cw * 0.3, y: head.y + head.h * 0.38, w: cw * 0.5, h: head.h * 0.24 }, p.tableHeaderInk, 2 * s, 'opacity="0.7"'));
    const rows = Math.floor((inner.h - head.h) / rowH);
    for (let i = 0; i < rows; i++) {
      const y = head.y + head.h + i * rowH;
      const bold = z.kind === 'matrix' && i % 5 === 0;
      if (i % 2) out.push(rect({ x: inner.x, y, w: inner.w, h: rowH }, p.band));
      const indent = z.kind === 'matrix' && !bold ? 16 * s : 4 * s;
      out.push(rect({ x: inner.x + indent, y: y + rowH * 0.35, w: first * (0.4 + rnd() * 0.4), h: rowH * 0.3 }, bold ? p.ink : p.inkMuted, 2 * s, 'opacity="0.55"'));
      for (let j = 1; j < cols; j++) out.push(rect({ x: inner.x + first + (j - 1) * cw + cw * 0.25, y: y + rowH * 0.35, w: cw * 0.6, h: rowH * 0.3 }, p.inkMuted, 2 * s, 'opacity="0.3"'));
    }
  } else if (z.kind === 'slicer') {
    const box = { x: inner.x, y: inner.y, w: inner.w, h: Math.min(32 * s, inner.h) };
    out.push(rect(box, p.panel, 2 * s, `stroke="${p.border}" stroke-width="${n(s)}"`));
    out.push(text('All', box.x + 10 * s, box.y + box.h / 2, 12 * s, p.inkMuted));
  } else if (z.kind === 'map') {
    out.push(rect(inner, p.band, 4 * s));
    for (let i = 0; i < 5; i++) {
      const pts = Array.from({ length: 6 }, (_, j) => `${n(inner.x + inner.w * (0.1 + rnd() * 0.8))},${n(inner.y + inner.h * (0.1 + rnd() * 0.8) + j)}`).join(' ');
      out.push(`<polygon points="${pts}" fill="${p.gridline}" opacity="0.8"/>`);
    }
    for (let i = 0; i < 9; i++) out.push(`<circle cx="${n(inner.x + inner.w * (0.1 + rnd() * 0.8))}" cy="${n(inner.y + inner.h * (0.1 + rnd() * 0.8))}" r="${n((5 + rnd() * 12) * s)}" fill="${p.data[0]}" opacity="0.75"/>`);
  } else {
    for (let i = 0; i < Math.min(6, Math.floor(inner.h / (18 * s))); i++) out.push(rect({ x: inner.x, y: inner.y + i * 18 * s, w: inner.w * (i % 3 === 2 ? 0.6 : 0.95), h: 8 * s }, p.inkMuted, 3 * s, 'opacity="0.25"'));
  }
  return out.join('');
}

function filterPaneMock(c: LayoutConfig, f: Frame, s: number) {
  const fp = f.filterPane!;
  const p = c.palette;
  return [
    rect(fp, p.panel, 12 * s, `stroke="${p.border}" stroke-width="${n(2 * s)}" filter="url(#card-shadow)"`),
    text('Filters', fp.x + 20 * s, fp.y + 30 * s, 15 * PT * ts(s), p.ink, { semi: true }),
    closeIcon(fp.close.x, fp.close.y, fp.close.w, fp.close.h, p),
    ...fp.slots.map((sl) => slicerBox(sl.label, sl, p, s, c.text.slicer, p.page)),
  ].join('');
}

export function renderPageSvg(c: LayoutConfig, pageIndex: number, mode: RenderMode, f: Frame = frame(c, pageIndex), opts: RenderOptions = {}): string {
  const p = c.palette;
  const s = f.s;
  const page = c.pages[pageIndex];
  const parts: string[] = [];

  parts.push(
    `<defs>` +
      `<filter id="card-shadow" x="-5%" y="-5%" width="110%" height="120%"><feDropShadow dx="0" dy="${n(5 * s)}" stdDeviation="${n(2.5 * s)}" flood-color="${p.shadow}" flood-opacity="${c.scheme === 'light' ? 0.4 : 0.6}"/></filter>` +
      `<filter id="line-shadow" filterUnits="userSpaceOnUse" x="0" y="0" width="${c.width}" height="${c.height}"><feDropShadow dx="0" dy="${n(3 * s)}" stdDeviation="${n(2 * s)}" flood-color="${p.shadow}" flood-opacity="0.4"/></filter>` +
      `</defs>`,
  );
  parts.push(rect({ x: 0, y: 0, w: c.width, h: c.height }, p.page));
  if (f.nav) parts.push(rect(f.nav, p.panel, 10 * s, `stroke="${p.cardBorder}" stroke-width="${n(s)}" filter="url(#card-shadow)"`));
  if (f.backdrop) parts.push(rect(f.backdrop, p.panel, 12 * s, `stroke="${p.cardBorder}" stroke-width="${n(s)}" filter="url(#card-shadow)"`));
  if (f.notch) parts.push(rect({ ...f.notch, y: f.notch.y - 12 * s, h: f.notch.h + 12 * s }, p.page, 14 * s));
  // Frame lines as thin rects (a zero-height box would switch the shadow filter off), square at the corner.
  const lw = 1.5 * s;
  if (f.hLine) parts.push(rect({ x: f.hLine.x1 - (f.vLine ? lw / 2 : 0), y: f.hLine.y - lw / 2, w: f.hLine.x2 - f.hLine.x1 + (f.vLine ? lw / 2 : 0), h: lw }, p.divider, 0, 'filter="url(#line-shadow)"'));
  if (f.vLine) parts.push(rect({ x: f.vLine.x - lw / 2, y: f.vLine.y1 - lw / 2, w: lw, h: f.vLine.y2 - f.vLine.y1 + lw / 2 }, p.divider, 0, 'filter="url(#line-shadow)"'));
  // The logo is baked into the background so the export needs no separate image visual.
  parts.push(image(logoHref(c), logoRect(c, f.logo)));

  const zones = page?.zones ?? [];
  if (c.cards.bakeShells || mode === 'mockup') for (const z of zones) if (z.kind !== 'text' && z.kind !== 'slicer') parts.push(shell(c, zoneRect(c, f, z), s));

  if (mode === 'mockup' && page) {
    const headerLeft = Math.min(...f.slots.filter((sl) => sl.kind === 'headerSlicer' || sl.kind === 'filterButton' || sl.kind === 'modeToggle').map((sl) => sl.x), c.width);
    const titleW = Math.min(f.title.w, headerLeft - f.title.x - 20 * s);
    parts.push(text(page.title || c.reportName, f.title.x, f.title.y + f.title.h / 2, c.text.pageTitle * PT * ts(s), p.ink, { maxW: titleW }));
    if (c.subtitle) parts.push(text(c.subtitle, f.subtitle.x, f.subtitle.y + f.subtitle.h / 2, c.text.subtitle * PT * ts(s), p.ink, { maxW: titleW }));
    for (const slot of f.slots) {
      if (slot.kind === 'headerSlicer') parts.push(slicerBox(slot.label, slot, p, s, c.text.slicer));
      else if (slot.kind === 'panelSlicer') parts.push(slicerBox(slot.label, slot, p, s, c.text.slicer, p.page));
      else if (slot.kind === 'filterButton') parts.push(funnelIcon(slot.x, slot.y, slot.w, slot.h, p, !!opts.paneOpen));
      else if (slot.kind === 'modeToggle') {
        parts.push(rect(slot, p.panel, slot.h / 2, `stroke="${p.border}" stroke-width="${n(s)}"`));
        parts.push(text(c.scheme === 'dark' ? '☀' : '☾', slot.x + slot.w / 2, slot.y + slot.h / 2, 22 * s, p.ink, { anchor: 'middle' }));
      } else if (slot.kind === 'clearButton') {
        parts.push(rect(slot, p.panel, 8 * s, `stroke="${p.border}" stroke-width="${n(s)}"`));
        parts.push(text(slot.label, slot.x + slot.w / 2, slot.y + slot.h / 2, 11 * PT * ts(s), p.ink, { anchor: 'middle', maxW: slot.w - 12 * s }));
      } else parts.push(navButtons(slot, p, s));
    }
    for (const z of zones) parts.push(zoneMock(c, z, zoneRect(c, f, z), s));
    if (f.footer) parts.push(text(c.footer.text, f.footer.x + 10 * s, f.footer.y + f.footer.h / 2, 12 * PT * ts(s), p.ink, { maxW: f.footer.w - 20 * s }));
    if (opts.paneOpen && f.filterPane) parts.push(filterPaneMock(c, f, s));
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${c.width}" height="${c.height}" viewBox="0 0 ${c.width} ${c.height}">${parts.join('')}</svg>`;
}
