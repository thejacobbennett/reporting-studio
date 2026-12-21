import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';

import { buildPbip } from '../export/pbip';
import { buildTheme } from '../export/theme';
import { defaultConfig } from '../model';
import { runChecks, scorecardMarkdown } from './checks';
import { createCheckHistory, makeHistoryEntry } from './history';
import { lit, loadReportFromPbix, loadReportFromTexts, loadReportFromZip } from './load';

const texts = (files: Record<string, string | Uint8Array>) =>
  Object.fromEntries(Object.entries(files).filter(([, v]) => typeof v === 'string')) as Record<string, string>;

const visual = (name: string, type: string, x: number, y: number, w: number, h: number, container: object = {}) =>
  JSON.stringify({ name, position: { x, y, width: w, height: h, z: 0 }, visual: { visualType: type, visualContainerObjects: container } });

function plainReport() {
  const base = 'R.Report/definition';
  return {
    [`${base}/report.json`]: JSON.stringify({}),
    [`${base}/pages/pages.json`]: JSON.stringify({ pageOrder: ['a', 'b'] }),
    [`${base}/pages/a/page.json`]: JSON.stringify({ name: 'a', displayName: 'Page 1', width: 1280, height: 720 }),
    [`${base}/pages/a/visuals/v1/visual.json`]: visual('v1', 'clusteredColumnChart', 10, 10, 600, 400),
    [`${base}/pages/a/visuals/v2/visual.json`]: visual('v2', 'tableEx', 300, 200, 600, 400),
    [`${base}/pages/a/visuals/v3/visual.json`]: visual('v3', 'slicer', 1000, 10, 200, 80),
    [`${base}/pages/b/page.json`]: JSON.stringify({ name: 'b', displayName: 'Detail', width: 1000, height: 1000 }),
  };
}

describe('lit', () => {
  it('unwraps PBIR literals', () => {
    expect(lit({ expr: { Literal: { Value: "'It''s'" } } })).toBe("It's");
    expect(lit({ expr: { Literal: { Value: '12D' } } })).toBe(12);
    expect(lit({ expr: { Literal: { Value: 'true' } } })).toBe(true);
    expect(lit({ solid: { color: { expr: { Literal: { Value: "'#FFFFFF'" } } } } })).toBe('#FFFFFF');
  });
});

describe('standards checks', () => {
  it('flags an unstyled report', () => {
    const report = loadReportFromTexts(plainReport(), 'Plain');
    expect(report.pages.map((p) => p.displayName)).toEqual(['Page 1', 'Detail']);
    const card = runChecks(report);
    const status = Object.fromEntries(card.results.map((r) => [r.id, r.status]));
    expect(status['theme-custom']).toBe('fail');
    expect(status['layout-size']).toBe('fail');
    expect(status['layout-overlap']).toBe('warn');
    expect(status['name-pages']).toBe('fail');
    expect(status['nav-pages']).toBe('fail');
    expect(status['nav-clear']).toBe('fail');
    expect(card.score).toBeLessThan(40);
    expect(scorecardMarkdown(report, card)).toContain('# Standards check: Plain');
  });

  it('scores a studio export highly', () => {
    const c = defaultConfig();
    c.pages.forEach((p, i) => (p.name = ['Overview', 'Trends', 'Detail'][i]));
    const files = buildPbip(c, { theme: buildTheme(c), backgrounds: [], uuid: () => '00000000-0000-0000-0000-000000000000' });
    const report = loadReportFromTexts(texts(files), 'Export');
    expect(report.format).toBe('pbir');
    expect(report.pages).toHaveLength(c.pages.length);
    expect(report.themeName).toMatch(/Theme\.json$/);
    const card = runChecks(report);
    const failing = card.results.filter((r) => r.status === 'fail').map((r) => r.id);
    expect(failing).toEqual([]);
    expect(card.score).toBeGreaterThanOrEqual(90);
  });

  it('reads the older report.json layout', () => {
    const report = loadReportFromTexts({
      'Old.Report/report.json': JSON.stringify({
        config: JSON.stringify({}),
        sections: [{ name: 's1', displayName: 'Overview', width: 1280, height: 720, config: '{}', visualContainers: [{ x: 0, y: 0, width: 300, height: 200, config: JSON.stringify({ name: 'v', singleVisual: { visualType: 'card' } }) }] }],
      }),
    });
    expect(report.format).toBe('legacy');
    expect(report.pages[0].visuals[0].type).toBe('card');
  });

  it('rejects input with no report definition', () => {
    expect(() => loadReportFromTexts({ 'readme.txt': 'hi' })).toThrow(/No report definition/);
  });
});

describe('history', () => {
  it('keeps the newest entries first, capped', () => {
    const mem: Record<string, string> = {};
    const h = createCheckHistory({ getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = v) });
    const report = loadReportFromTexts(plainReport(), 'Plain');
    const card = runChecks(report);
    for (let i = 0; i < 25; i++) h.add(makeHistoryEntry(report, card, `2026-01-01T00:00:${String(i).padStart(2, '0')}Z`));
    const list = h.list();
    expect(list).toHaveLength(20);
    expect(list[0].checkedAt).toBe('2026-01-01T00:00:24Z');
  });
});

/** UTF-16LE bytes with a byte-order mark, as Power BI writes Report/Layout. */
function utf16le(text: string): Uint8Array {
  const out = new Uint8Array(2 + text.length * 2);
  out[0] = 0xff;
  out[1] = 0xfe;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    out[2 + i * 2] = code & 0xff;
    out[3 + i * 2] = code >> 8;
  }
  return out;
}

describe('.pbix', () => {
  const layout = {
    config: JSON.stringify({ themeCollection: { customTheme: { name: 'House.json' } } }),
    sections: [
      {
        name: 's1',
        displayName: 'Overview',
        width: 1920,
        height: 1080,
        config: '{}',
        visualContainers: [
          { x: 10, y: 10, width: 400, height: 60, config: JSON.stringify({ name: 't', singleVisual: { visualType: 'textbox' } }) },
          { x: 100, y: 200, width: 600, height: 400, config: JSON.stringify({ name: 'c', singleVisual: { visualType: 'clusteredColumnChart' } }) },
        ],
      },
      { name: 's2', displayName: 'Détail – 2', width: 1920, height: 1080, config: '{}', visualContainers: [] },
    ],
  };

  async function legacyPbix() {
    const z = new JSZip();
    z.file('[Content_Types].xml', '<Types/>');
    z.file('Version', '1.28');
    z.file('DataModel', new Uint8Array([0, 1, 2, 3]));
    z.file('Report/Layout', utf16le(JSON.stringify(layout)));
    z.file('Report/StaticResources/RegisteredResources/House.json', JSON.stringify({ name: 'House', dataColors: ['#123456'] }));
    return z.generateAsync({ type: 'uint8array' });
  }

  it('reads the UTF-16LE Report/Layout of a legacy .pbix, with its theme', async () => {
    const report = await loadReportFromPbix(await legacyPbix(), 'Legacy');
    expect(report.container).toBe('pbix');
    expect(report.format).toBe('legacy');
    expect(report.pages.map((p) => p.displayName)).toEqual(['Overview', 'Détail – 2']);
    expect(report.pages[0].visuals.map((v) => v.type)).toEqual(['textbox', 'clusteredColumnChart']);
    expect(report.themeName).toBe('House.json');
    expect(report.theme?.dataColors).toEqual(['#123456']);
    const card = runChecks(report);
    expect(card.results.find((r) => r.id === 'theme-custom')?.status).toBe('pass');
    expect(card.results.find((r) => r.id === 'layout-size')?.status).toBe('pass');
  });

  it('recognises a .pbix even when it arrives as a .zip', async () => {
    const report = await loadReportFromZip(await legacyPbix(), 'Renamed');
    expect(report.container).toBe('pbix');
  });

  it('reads a PBIR-format .pbix (Report/definition)', async () => {
    const z = new JSZip();
    z.file('[Content_Types].xml', '<Types/>');
    z.file('DataModel', new Uint8Array([9]));
    const base = 'Report/definition';
    z.file(`${base}/report.json`, '{}');
    z.file(`${base}/pages/pages.json`, JSON.stringify({ pageOrder: ['a'] }));
    z.file(`${base}/pages/a/page.json`, JSON.stringify({ name: 'a', displayName: 'Summary', width: 1280, height: 720 }));
    z.file(`${base}/pages/a/visuals/v/visual.json`, visual('v', 'card', 0, 0, 200, 100));
    const report = await loadReportFromPbix(await z.generateAsync({ type: 'uint8array' }), 'Pbir');
    expect(report.format).toBe('pbir');
    expect(report.pages[0].visuals[0].type).toBe('card');
  });

  it('explains a .pbix with no report', async () => {
    const z = new JSZip();
    z.file('[Content_Types].xml', '<Types/>');
    z.file('DataModel', new Uint8Array([9]));
    await expect(loadReportFromPbix(await z.generateAsync({ type: 'uint8array' }))).rejects.toThrow(/no report layout/);
  });
});
