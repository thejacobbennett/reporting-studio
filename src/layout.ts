import { textScale, type LayoutConfig, type NavFrame, type Zone } from './model';

// Page geometry in report pixels. Metrics are set for a 1920 × 1080 page and scale with
// the page width (s = width / 1920), so 1280 × 720 keeps the same proportions.

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type SlotKind = 'navigator' | 'optionGroup' | 'clearButton' | 'filterButton' | 'modeToggle' | 'headerSlicer' | 'panelSlicer';

/** How a navigator's page buttons look. */
export type NavStyle = 'buttons' | 'icons' | 'tabs' | 'capsule' | 'notch' | 'folder';

export interface SlotItem extends Rect {
  label: string;
  active: boolean;
  /** Navigator items: the page this button opens. */
  page?: number;
}

/** A fixed element of the shell that becomes a real visual in the export. */
export interface Slot extends Rect {
  kind: SlotKind;
  label: string;
  /** Title band height inside the visual (navigator and option groups). */
  titleH?: number;
  horizontal?: boolean;
  style?: NavStyle;
  items?: SlotItem[];
  /** optionGroup: index into optionGroups; panelSlicer: slot number. */
  group?: number;
}

export interface FilterPane extends Rect {
  close: Rect;
  slots: (Rect & { label: string })[];
}

export interface Frame {
  s: number;
  logo: Rect;
  title: Rect;
  subtitle: Rect;
  hLine: { x1: number; x2: number; y: number } | null;
  vLine: { x: number; y1: number; y2: number } | null;
  /** Left panel (navigation, rail or filters), if the frame has one. */
  nav: Rect | null;
  /** Panel behind the content (notch and folder frames). */
  backdrop: Rect | null;
  /** Cut-out at the top of the backdrop that holds the notch tabs. */
  notch: Rect | null;
  content: Rect;
  footer: Rect | null;
  slots: Slot[];
  filterPane: FilterPane | null;
}

/** Top margin for the header slicers, funnel and the hidden filter pane (px at 1920 wide). */
export const HEADER_TOP = 18;
export const SLICER_WIDTH = { min: 160, max: 520 };
export const NAV_WIDTH = { min: 170, max: 320 };
const PT = 4 / 3;

/** The dropdown box of a slicer placed in `r`, under its label (`pt` is the slicer text size). */
export function dropdownBox(r: Rect, pt: number, s: number): Rect {
  const size = pt * PT * s;
  const headH = Math.max(26 * s, size * 1.6);
  return { x: r.x, y: r.y + headH + 4 * s, w: r.w, h: Math.min(Math.max(32 * s, size * 2), r.h - headH - 4 * s) };
}

export const filterSlotLabel = (i: number) => `Filter ${i + 1}`;
export const filterLabel = (c: LayoutConfig, i: number) => c.filterPanel.labels?.[i]?.trim() || filterSlotLabel(i);

interface FrameSpec {
  left?: { holds: 'nav' | 'icons' | 'options' | 'filters'; width?: number; floating?: boolean };
  row?: 'tabs' | 'capsule' | 'notch' | 'folder';
}

const SPECS: Record<NavFrame, FrameSpec> = {
  sidebar: { left: { holds: 'nav' } },
  slim: { left: { holds: 'nav', width: 150 } },
  floating: { left: { holds: 'nav', floating: true } },
  slimFloat: { left: { holds: 'nav', width: 150, floating: true } },
  iconRail: { left: { holds: 'icons', width: 84 } },
  topRail: { left: { holds: 'options', width: 190 }, row: 'tabs' },
  top: { row: 'tabs' },
  none: {},
  notch: { row: 'notch' },
  folder: { row: 'folder' },
  filterPanel: { left: { holds: 'filters', width: 250 }, row: 'tabs' },
  capsule: { row: 'capsule' },
};

/** Whether the frame shows the hidden filter pane (the Filter panel frame shows its slicers instead). */
export const frameHasHiddenPane = (c: LayoutConfig) => c.filterPanel.show && SPECS[c.nav.frame]?.left?.holds !== 'filters';

/** Whether the left panel's width follows c.nav.width (slim, rail and panel frames are fixed). */
export const navWidthAdjustable = (c: LayoutConfig) => {
  const left = SPECS[c.nav.frame]?.left;
  return !!left && left.width === undefined;
};

/** Page initials for icon-rail buttons. */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (/^\d+$/.test(w) ? w : w[0]))
    .join('')
    .slice(0, 3)
    .toUpperCase() || '•';

export function frame(c: LayoutConfig, pageIndex: number): Frame {
  const s = c.width / 1920;
  const W = c.width;
  const H = c.height;
  const R = 21 * s;
  const slots: Slot[] = [];
  const spec = SPECS[c.nav.frame] ?? SPECS.sidebar;
  const left = spec.left;
  const leftW = left ? (left.width ?? c.nav.width) * s : 0;
  const floating = !!left?.floating;
  const gap = 10 * s;

  // Left panel and logo: above a docked panel, inside a floating one, at the margin otherwise.
  let nav: Rect | null = null;
  let logo: Rect;
  let navStart = 0;
  if (left && floating) {
    nav = { x: 16 * s, y: 16 * s, w: leftW, h: H - 32 * s };
    const pad = 16 * s;
    logo = { x: nav.x + pad, y: nav.y + 18 * s, w: leftW - pad * 2, h: 90 * s };
    navStart = nav.y + 128 * s;
  } else if (left) {
    nav = { x: 0, y: 143 * s, w: leftW, h: H - 159 * s };
    const pad = leftW >= 200 * s ? 28 * s : 12 * s;
    logo = { x: pad, y: 16 * s, w: leftW - pad * 2, h: Math.min(100 * s, (leftW - pad * 2) * 1.2) };
    navStart = nav.y + 16 * s;
  } else {
    logo = { x: 21 * s, y: 18 * s, w: 110 * s, h: 96 * s };
  }
  const k = c.logoScale / 100;
  if (left && nav) {
    const w = Math.min(logo.w * k, leftW - 16 * s);
    const h = Math.min(logo.h * k, (floating ? 104 : 124) * s);
    logo = { x: nav.x + (leftW - w) / 2, y: logo.y, w, h };
  } else {
    logo = { ...logo, w: logo.w * k, h: Math.min(logo.h * k, 130 * s) };
  }

  const leftEdge = nav ? nav.x + nav.w : 0;
  const titleX = nav ? leftEdge + 24 * s : logo.x + logo.w + 20 * s;
  const tk = textScale(c.width);
  const titleH = Math.max(58 * s, c.text.pageTitle * PT * 1.75 * tk);
  const title = { x: titleX, y: 8 * s, w: 874 * s, h: titleH };
  const subtitle = { x: titleX, y: title.y + titleH, w: 874 * s, h: Math.max(36 * s, c.text.subtitle * PT * 1.9 * tk) };

  // Header, right to left: funnel button, light/dark switch, slicers.
  const hiddenPane = frameHasHiddenPane(c);
  let right = W - R;
  const slicerW = c.slicerWidth * s;
  const slicerH = Math.max(72, c.text.slicer * PT * 4.4) * s;
  const box = dropdownBox({ x: 0, y: HEADER_TOP * s, w: 0, h: slicerH }, c.text.slicer, s);
  const iconY = (h: number) => box.y + box.h / 2 - h / 2;
  if (hiddenPane) {
    const r = { x: right - 51 * s, y: iconY(44 * s), w: 51 * s, h: 44 * s };
    slots.push({ kind: 'filterButton', label: 'Open filters', ...r });
    right = r.x - 16 * s;
  }
  if (c.modeToggle) {
    const r = { x: right - 40 * s, y: iconY(40 * s), w: 40 * s, h: 40 * s };
    slots.push({ kind: 'modeToggle', label: 'Switch light / dark', ...r });
    right = r.x - 12 * s;
  }
  c.headerSlicers.forEach((label, i, all) => {
    slots.push({ kind: 'headerSlicer', label, group: i, x: right - (all.length - i) * (slicerW + 16 * s) + 16 * s, y: HEADER_TOP * s, w: slicerW, h: slicerH });
  });

  // Frame lines: a header line, and a vertical line beside a docked panel, meeting square.
  const lineY = 160 * s;
  const vx = leftEdge + 12 * s;
  const docked = !!nav && !floating;
  const hLine = { x1: docked ? vx : nav ? leftEdge + 12 * s : 18 * s, x2: W - 18 * s, y: lineY };
  const vLine = docked ? { x: vx, y1: lineY, y2: H - 16 * s } : null;

  const contentX = nav ? leftEdge + (floating ? 24 : 34) * s : 21 * s;
  const footer = c.footer.show ? { x: nav ? contentX - 10 * s : 21 * s, y: H - 71 * s, w: W - (nav ? contentX - 10 * s : 21 * s) - R, h: 56 * s } : null;
  const bottom = footer ? footer.y - 10 * s : H - R;

  // ── Left panel contents ──
  const pushGroups = (x: number, w: number, y: number) => {
    c.optionGroups.forEach((g, gi) => {
      const th = 30 * s;
      const oh = (leftW < 180 * s ? 38 : 44) * s;
      const h = th + g.options.length * (oh + gap);
      slots.push({
        kind: 'optionGroup',
        label: g.label,
        group: gi,
        titleH: th,
        items: g.options.map((o, i) => ({ label: o, active: i === g.active, x, y: y + th + i * (oh + gap), w, h: oh })),
        x,
        y,
        w,
        h,
      });
      y += h + 14 * s;
    });
    return y;
  };
  const pushClear = (x: number, w: number, y: number) => {
    const h = 52 * s;
    slots.push({ kind: 'clearButton', label: leftW < 180 * s ? 'Clear Filters' : 'Clear All Slicers/Filters', x, y: Math.max(y, nav!.y + nav!.h - 16 * s - h), w, h });
  };

  const holdsOptions = left?.holds === 'nav' || left?.holds === 'options' || left?.holds === 'filters';
  if (nav && left) {
    const narrow = leftW < 120 * s;
    const bx = nav.x + (narrow ? 12 : 21) * s;
    const bw = nav.w - (narrow ? 24 : 42) * s;
    let y = navStart;
    if (left.holds === 'nav') {
      const btnH = (leftW < 180 * s ? 46 : 58) * s;
      const th = c.nav.label ? 32 * s : 0;
      const items = c.pages.map((p, i) => ({ label: p.name, active: i === pageIndex, page: i, x: bx, y: y + th + i * (btnH + gap), w: bw, h: btnH }));
      const h = th + c.pages.length * (btnH + gap);
      slots.push({ kind: 'navigator', label: c.nav.label, style: 'buttons', titleH: th, items, x: bx, y, w: bw, h });
      y += h + 14 * s;
    } else if (left.holds === 'icons') {
      const size = Math.min(56 * s, bw);
      const x = nav.x + (nav.w - size) / 2;
      const items = c.pages.map((p, i) => ({ label: initials(p.name), active: i === pageIndex, page: i, x, y: y + 8 * s + i * (size + 14 * s), w: size, h: size }));
      slots.push({ kind: 'navigator', label: '', style: 'icons', titleH: 0, items, x, y: y + 8 * s, w: size, h: c.pages.length * (size + 14 * s) - 14 * s });
    } else if (left.holds === 'filters') {
      const sh = 64 * s;
      for (let i = 0; i < c.filterPanel.slots; i++) {
        slots.push({ kind: 'panelSlicer', label: filterLabel(c, i), group: i, x: bx, y, w: bw, h: sh });
        y += sh + 12 * s;
      }
      y += 8 * s;
    }
    if (holdsOptions) {
      y = pushGroups(bx, bw, y);
      if (c.clearButton) pushClear(bx, bw, y);
    }
  }

  // ── Row under the header: page tabs, plus what the left panel doesn't hold ──
  let contentTop = 179 * s;
  let backdrop: Rect | null = null;
  let notch: Rect | null = null;
  const rowY = 174 * s;
  const rowH = spec.row === 'folder' ? 50 * s : 60 * s;

  const tabs = (style: NavStyle, x: number, y: number, h: number, tw: number, tgap: number): Slot => {
    const items = c.pages.map((p, i) => ({ label: p.name, active: i === pageIndex, page: i, x: x + i * (tw + tgap), y, w: tw, h }));
    return { kind: 'navigator', label: '', style, titleH: 0, horizontal: true, items, x, y, w: c.pages.length * (tw + tgap) - tgap, h };
  };

  const rowControls = (yTop: number, h: number, rightEdge: number) => {
    let rx = rightEdge;
    if (c.clearButton && !holdsOptions) {
      const w = 200 * s;
      rx -= w;
      slots.push({ kind: 'clearButton', label: 'Clear All Slicers/Filters', x: rx, y: yTop + 6 * s, w, h: h - 12 * s });
      rx -= 20 * s;
    }
    if (!holdsOptions)
      for (let gi = c.optionGroups.length - 1; gi >= 0; gi--) {
        const g = c.optionGroups[gi];
        const bw = 96 * s;
        const th = 20 * s;
        const w = g.options.length * (bw + 6 * s) - 6 * s;
        rx -= w;
        slots.push({
          kind: 'optionGroup',
          label: g.label,
          group: gi,
          titleH: th,
          horizontal: true,
          items: g.options.map((o, i) => ({ label: o, active: i === g.active, x: rx + i * (bw + 6 * s), y: yTop + th, w: bw, h: h - th })),
          x: rx,
          y: yTop,
          w,
          h,
        });
        rx -= 24 * s;
      }
  };

  const hasPages = c.pages.length > 1;
  if (spec.row === 'notch') {
    backdrop = { x: contentX, y: rowY, w: W - contentX - R, h: bottom - rowY };
    const before = slots.length;
    rowControls(backdrop.y + 2 * s, 56 * s, backdrop.x + backdrop.w - 16 * s);
    if (hasPages) {
      const tw = 150 * s;
      const total = c.pages.length * (tw + 6 * s) - 6 * s;
      // Centred, unless that would run into the option groups on the right.
      const controlsLeft = Math.min(backdrop.x + backdrop.w, ...slots.slice(before).map((sl) => sl.x));
      const x = Math.max(backdrop.x + 16 * s, Math.min(backdrop.x + (backdrop.w - total) / 2 - 12 * s, controlsLeft - 24 * s - (total + 24 * s)));
      notch = { x, y: backdrop.y, w: total + 24 * s, h: 56 * s };
      slots.push(tabs('notch', notch.x + 12 * s, notch.y + 8 * s, 40 * s, tw, 6 * s));
    }
    contentTop = backdrop.y + 72 * s;
  } else if (spec.row === 'folder') {
    if (hasPages) slots.push(tabs('folder', contentX + 16 * s, rowY, rowH, 180 * s, 4 * s));
    rowControls(rowY - 8 * s, rowH, W - R);
    backdrop = { x: contentX, y: rowY + rowH, w: W - contentX - R, h: bottom - rowY - rowH };
    contentTop = backdrop.y + 16 * s;
  } else {
    if (spec.row && hasPages) {
      if (spec.row === 'capsule') {
        const t = tabs('capsule', contentX + 6 * s, rowY + 6 * s, rowH - 12 * s, 170 * s, 0);
        slots.push({ ...t, x: contentX, y: rowY, w: t.w + 12 * s, h: rowH });
      } else slots.push(tabs('tabs', contentX, rowY + 6 * s, rowH - 12 * s, 190 * s, gap));
    }
    rowControls(rowY, rowH, W - R);
    if (slots.some((sl) => sl.y >= rowY - 1 && sl.y < rowY + rowH && (sl.kind === 'navigator' || sl.kind === 'optionGroup' || sl.kind === 'clearButton'))) contentTop = rowY + rowH + 16 * s;
  }

  const inset = backdrop ? 16 * s : 0;
  const content = { x: contentX + inset, y: contentTop, w: W - contentX - R - inset * 2, h: (backdrop ? backdrop.y + backdrop.h - inset : bottom) - contentTop };

  let filterPane: FilterPane | null = null;
  if (hiddenPane) {
    const n = c.filterPanel.slots;
    const sw = 300 * s;
    const fit = Math.max(1, Math.floor((W - R - 40 * s + 16 * s) / (sw + 16 * s)));
    const cols = Math.max(1, Math.min(c.filterPanel.cols ?? 2, n, fit));
    const sh = 64 * s;
    const pad = 20 * s;
    const w = cols * sw + (cols - 1) * 16 * s + pad * 2;
    const rows = Math.ceil(n / cols);
    const h = 58 * s + rows * (sh + 12 * s) + 8 * s;
    const x = W - R - w;
    const y = HEADER_TOP * s;
    filterPane = {
      x,
      y,
      w,
      h,
      close: { x: x + w - 47 * s, y: y + 9 * s, w: 38 * s, h: 39 * s },
      slots: Array.from({ length: n }, (_, i) => ({
        label: filterLabel(c, i),
        x: x + pad + (i % cols) * (sw + 16 * s),
        y: y + 58 * s + Math.floor(i / cols) * (sh + 12 * s),
        w: sw,
        h: sh,
      })),
    };
  }

  return { s, logo, title, subtitle, hLine, vLine, nav, backdrop, notch, content, footer, slots, filterPane };
}

// ── Selectable shell elements ─────────────────────────────────────────────────

export type FrameTargetKind = 'header' | 'filter' | 'navigator' | 'option' | 'clearButton' | 'filterButton' | 'modeToggle';

export interface FrameTarget extends Rect {
  id: string;
  kind: FrameTargetKind;
  label: string;
  index?: number;
  resize?: 'slicerWidth' | 'navWidth';
}

export const SLOT_PREFIX = 'slot:';
export const isSlotId = (id: string | null | undefined): id is string => !!id && id.startsWith(SLOT_PREFIX);
export const slotId = (kind: FrameTargetKind, index?: number) => `${SLOT_PREFIX}${kind}${index === undefined ? '' : `:${index}`}`;
export function parseSlotId(id: string): { kind: FrameTargetKind; index?: number } | null {
  const m = /^slot:([a-zA-Z]+)(?::(\d+))?$/.exec(id);
  return m ? { kind: m[1] as FrameTargetKind, ...(m[2] !== undefined ? { index: Number(m[2]) } : {}) } : null;
}

/** The shell's selectable elements on a page (the open filter pane's slots last). */
export function frameTargets(c: LayoutConfig, f: Frame, paneOpen: boolean): FrameTarget[] {
  const out: FrameTarget[] = [];
  const inNav = (r: Rect) => !!f.nav && r.x >= f.nav.x && r.x < f.nav.x + f.nav.w;
  const navResize = (r: Rect) => (inNav(r) && navWidthAdjustable(c) ? ({ resize: 'navWidth' } as const) : {});
  for (const sl of f.slots) {
    const r = { x: sl.x, y: sl.y, w: sl.w, h: sl.h };
    if (sl.kind === 'headerSlicer') out.push({ id: slotId('header', sl.group), kind: 'header', label: sl.label, index: sl.group, resize: 'slicerWidth', ...r });
    else if (sl.kind === 'panelSlicer') out.push({ id: slotId('filter', sl.group), kind: 'filter', label: sl.label, index: sl.group, ...r, ...navResize(r) });
    else if (sl.kind === 'navigator') out.push({ id: slotId('navigator'), kind: 'navigator', label: sl.label || 'Page navigation', ...r, ...navResize(r) });
    else if (sl.kind === 'optionGroup') out.push({ id: slotId('option', sl.group), kind: 'option', label: sl.label || 'Options', index: sl.group, ...r, ...navResize(r) });
    else if (sl.kind === 'clearButton') out.push({ id: slotId('clearButton'), kind: 'clearButton', label: sl.label, ...r, ...navResize(r) });
    else if (sl.kind === 'filterButton') out.push({ id: slotId('filterButton'), kind: 'filterButton', label: 'Open filters', ...r });
    else if (sl.kind === 'modeToggle') out.push({ id: slotId('modeToggle'), kind: 'modeToggle', label: 'Light / dark switch', ...r });
  }
  if (paneOpen && f.filterPane) f.filterPane.slots.forEach((sl, i) => out.push({ id: slotId('filter', i), kind: 'filter', label: sl.label, index: i, x: sl.x, y: sl.y, w: sl.w, h: sl.h }));
  return out;
}

// ── Grid ──────────────────────────────────────────────────────────────────────

export function cell(c: LayoutConfig, f: Frame) {
  const gap = c.grid.gap * f.s;
  return { gap, w: (f.content.w - (c.grid.cols - 1) * gap) / c.grid.cols, h: (f.content.h - (c.grid.rows - 1) * gap) / c.grid.rows };
}

export function zoneRect(c: LayoutConfig, f: Frame, zn: Pick<Zone, 'col' | 'row' | 'w' | 'h'>): Rect {
  const k = cell(c, f);
  return { x: f.content.x + zn.col * (k.w + k.gap), y: f.content.y + zn.row * (k.h + k.gap), w: zn.w * k.w + (zn.w - 1) * k.gap, h: zn.h * k.h + (zn.h - 1) * k.gap };
}

export function clampZone<T extends Pick<Zone, 'col' | 'row' | 'w' | 'h'>>(c: LayoutConfig, zn: T): T {
  const w = Math.max(1, Math.min(c.grid.cols, Math.round(zn.w)));
  const h = Math.max(1, Math.min(c.grid.rows, Math.round(zn.h)));
  return { ...zn, w, h, col: Math.max(0, Math.min(c.grid.cols - w, Math.round(zn.col))), row: Math.max(0, Math.min(c.grid.rows - h, Math.round(zn.row))) };
}

export const overlaps = (a: Pick<Zone, 'col' | 'row' | 'w' | 'h'>, b: Pick<Zone, 'col' | 'row' | 'w' | 'h'>) =>
  a.col < b.col + b.w && b.col < a.col + a.w && a.row < b.row + b.h && b.row < a.row + a.h;

export const rectsOverlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
