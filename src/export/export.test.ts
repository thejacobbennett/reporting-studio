import { describe, expect, it } from 'vitest';

import { clampZone, frame, frameTargets, rectsOverlap, zoneRect } from '../layout';
import { NAV_FRAMES, PRESETS, defaultConfig, upgradeConfig, zonesFromPreset, type LayoutConfig } from '../model';
import { renderPageSvg } from '../render/svg';
import { buildPbip, optionTable } from './pbip';
import { positions, positionsCsv } from './positions';
import { buildTheme, merge, paletteFromTheme } from './theme';

const withFrame = (frameKey: LayoutConfig['nav']['frame'], extra: Partial<LayoutConfig> = {}): LayoutConfig => {
  const c = defaultConfig();
  return { ...c, ...extra, nav: { ...c.nav, frame: frameKey } };
};

describe('layout', () => {
  it('keeps every preset inside the content area without overlaps, for every frame and size', () => {
    for (const { value } of NAV_FRAMES)
      for (const size of [
        { width: 1920, height: 1080 },
        { width: 1280, height: 720 },
      ]) {
        const c = withFrame(value, size);
        const f = frame(c, 0);
        expect(f.content.w).toBeGreaterThan(0);
        expect(f.content.h).toBeGreaterThan(0);
        for (const p of PRESETS) {
          const rects = zonesFromPreset(p.key, c.grid).map((z) => zoneRect(c, f, clampZone(c, z)));
          for (const r of rects) {
            expect(r.x).toBeGreaterThanOrEqual(f.content.x - 0.5);
            expect(r.y).toBeGreaterThanOrEqual(f.content.y - 0.5);
            expect(r.x + r.w).toBeLessThanOrEqual(f.content.x + f.content.w + 0.5);
            expect(r.y + r.h).toBeLessThanOrEqual(f.content.y + f.content.h + 0.5);
          }
          for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) expect(rectsOverlap(rects[i], rects[j])).toBe(false);
        }
      }
  });

  it('places navigation as each frame describes', () => {
    const nav = (k: LayoutConfig['nav']['frame']) => frame(withFrame(k), 1).slots.find((s) => s.kind === 'navigator');
    expect(nav('sidebar')?.style).toBe('buttons');
    expect(nav('iconRail')?.style).toBe('icons');
    expect(nav('iconRail')?.items?.[0].label).toBe('P1');
    expect(nav('top')?.horizontal).toBe(true);
    expect(nav('capsule')?.style).toBe('capsule');
    expect(nav('notch')?.style).toBe('notch');
    expect(nav('folder')?.style).toBe('folder');
    expect(nav('none')).toBeUndefined();
    expect(nav('sidebar')?.items?.[1].active).toBe(true);
    expect(frame(withFrame('notch'), 0).backdrop).not.toBeNull();
    expect(frame(withFrame('filterPanel'), 0).slots.filter((s) => s.kind === 'panelSlicer')).toHaveLength(4);
    expect(frame(withFrame('filterPanel'), 0).filterPane).toBeNull();
  });

  it('puts option groups in the left panel or the row under the header', () => {
    const groups = (k: LayoutConfig['nav']['frame']) => frame(withFrame(k), 0).slots.filter((s) => s.kind === 'optionGroup');
    expect(groups('sidebar').every((g) => !g.horizontal)).toBe(true);
    expect(groups('top').every((g) => g.horizontal)).toBe(true);
    expect(groups('topRail').every((g) => !g.horizontal)).toBe(true);
  });

  it('lays the hidden filter pane out in the set number of columns', () => {
    const c = defaultConfig();
    c.filterPanel = { show: true, slots: 6, cols: 3 };
    const fp = frame(c, 0).filterPane!;
    expect(fp.slots).toHaveLength(6);
    expect(new Set(fp.slots.map((s) => s.x)).size).toBe(3);
  });

  it('exposes shell elements as selectable targets', () => {
    const c = defaultConfig();
    const ids = frameTargets(c, frame(c, 0), true).map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining(['slot:header:0', 'slot:header:1', 'slot:navigator', 'slot:option:0', 'slot:clearButton', 'slot:filterButton', 'slot:filter:3']));
  });

  it('upgrades a partial saved layout', () => {
    const c = upgradeConfig({ reportName: 'Old', pages: defaultConfig().pages, width: 1280, palette: { page: '#000000' } });
    expect(c.reportName).toBe('Old');
    expect(c.palette.page).toBe('#000000');
    expect(c.palette.accent).toBeDefined();
    expect(c.grid.cols).toBe(24);
  });
});

describe('exports', () => {
  const c = defaultConfig();

  it('builds a theme from the layout and merges onto a base', () => {
    const t = buildTheme(c) as any;
    expect(t.dataColors[0]).toBe(c.palette.data[0]);
    expect(t.visualStyles['*']['*'].border[0].radius).toBe(c.cards.radius);
    const merged = buildTheme(c, { name: 'Base', extra: 1, visualStyles: { card: { '*': { x: [1] } } } }) as any;
    expect(merged.extra).toBe(1);
    expect(merged.visualStyles.card).toBeDefined();
    expect(merge({ a: { b: 1, c: 2 } }, { a: { c: 3 } })).toEqual({ a: { b: 1, c: 3 } });
    expect(paletteFromTheme({ dataColors: ['#112233'], foreground: '#010101' }, c.palette).data[0]).toBe('#112233');
  });

  it('lists positions for every element', () => {
    const rows = positions(c, 0);
    expect(rows.some((r) => r.type === 'Page navigation')).toBe(true);
    expect(rows.filter((r) => r.type === 'Slicer')).toHaveLength(2);
    expect(positionsCsv(rows).split('\n')[0]).toBe('page,zone,type,x,y,w,h');
  });

  it('writes a complete .pbip file set', () => {
    const files = buildPbip(c, { theme: buildTheme(c), backgrounds: c.pages.map(() => new Uint8Array([1])), uuid: () => 'id' });
    const paths = Object.keys(files);
    const name = 'Report Title';
    expect(paths).toContain(`${name}.pbip`);
    expect(paths).toContain(`${name}.Report/definition.pbir`);
    expect(paths).toContain(`${name}.SemanticModel/definition/tables/${optionTable(0)}.tmdl`);
    expect(paths.filter((p) => p.endsWith('/page.json'))).toHaveLength(c.pages.length);
    expect(paths.filter((p) => p.endsWith('.png'))).toHaveLength(c.pages.length);
    expect(paths.filter((p) => p.endsWith('.bookmark.json'))).toHaveLength(c.pages.length * 2);
    const visuals = paths.filter((p) => p.includes(`/pages/${c.pages[0].id}/visuals/`)).map((p) => JSON.parse(files[p] as string));
    const types = visuals.map((v) => v.visual.visualType);
    expect(types.filter((t) => t === 'actionButton').length).toBeGreaterThanOrEqual(c.pages.length + 2);
    expect(types.filter((t) => t === 'slicer').length).toBe(2 + 2 + 4);
    expect(visuals.filter((v) => v.isHidden)).toHaveLength(4 + 3);
    const nav = visuals.find((v) => v.name === 'p1_nav_2');
    expect(nav.visual.visualContainerObjects.visualLink[0].properties.navigationSection.expr.Literal.Value).toBe(`'${c.pages[1].id}'`);
    expect(new Set(visuals.map((v) => v.name)).size).toBe(visuals.length);
  });

  it('exports every frame', () => {
    for (const { value } of NAV_FRAMES) {
      const files = buildPbip(withFrame(value), { theme: {}, backgrounds: [], uuid: () => 'id' });
      expect(Object.keys(files).some((p) => p.endsWith('visual.json'))).toBe(true);
    }
  });

  it('renders mockup and background SVG', () => {
    const full = renderPageSvg(c, 0, 'mockup', undefined, { paneOpen: true });
    const bg = renderPageSvg(c, 0, 'background');
    expect(full).toContain(c.pages[0].title);
    expect(full).toContain('Filters');
    expect(bg).not.toContain('<text');
    expect(bg).toContain('<image');
    expect(bg).toContain(`width="${c.width}"`);
  });
});
