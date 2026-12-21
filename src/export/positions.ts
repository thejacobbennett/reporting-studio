import { frame, zoneRect } from '../layout';
import { ZONE_LABELS, type LayoutConfig } from '../model';

export interface PositionRow {
  page: string;
  zone: string;
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const SLOT_TYPE: Record<string, string> = {
  navigator: 'Page navigation',
  optionGroup: 'Option group',
  clearButton: 'Button',
  filterButton: 'Button',
  modeToggle: 'Button',
  headerSlicer: 'Slicer',
  panelSlicer: 'Slicer',
};

/** Report-pixel coordinates of every element, for placing visuals by hand. */
export function positions(c: LayoutConfig, only?: number): PositionRow[] {
  const rows: PositionRow[] = [];
  c.pages.forEach((p, i) => {
    if (only !== undefined && i !== only) return;
    const f = frame(c, i);
    const add = (zone: string, type: string, r: { x: number; y: number; w: number; h: number }) =>
      rows.push({ page: p.name, zone, type, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) });
    add('Page title', 'Text box', f.title);
    if (c.subtitle) add('Subtitle', 'Text box', f.subtitle);
    for (const sl of f.slots) add(sl.label || SLOT_TYPE[sl.kind], SLOT_TYPE[sl.kind], sl);
    for (const z of p.zones) add(z.title, ZONE_LABELS[z.kind], zoneRect(c, f, z));
    if (f.footer) add('Filter context', 'Text box', f.footer);
  });
  return rows;
}

export function positionsCsv(rows: PositionRow[]): string {
  const cell = (v: string | number) => (typeof v === 'string' && /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : String(v));
  const head: (keyof PositionRow)[] = ['page', 'zone', 'type', 'x', 'y', 'w', 'h'];
  return [head.join(','), ...rows.map((r) => head.map((k) => cell(r[k])).join(','))].join('\n');
}
