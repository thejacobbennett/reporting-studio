import { frame, zoneRect, type Rect } from '../layout';
import { fileName, type LayoutConfig, type Zone, type ZoneKind } from '../model';

// Writes a PBIR-format Power BI Project (.pbip): a report shell with the page background
// (panels, frame lines and logo baked in), title and subtitle, working page-navigation
// buttons, option groups as button slicers, header slicers, a Clear All Slicers button,
// the hidden filter pane with open/close bookmarks, the filter-context textbox and one
// empty, titled visual per zone. A small placeholder semantic model ships with it so the
// project opens anywhere; rebind it to your own model afterwards.

const SCHEMA = 'https://developer.microsoft.com/json-schemas/fabric';
const VISUAL_SCHEMA = `${SCHEMA}/item/report/definition/visualContainer/2.4.0/schema.json`;
const BOOKMARK_SCHEMA = `${SCHEMA}/item/report/definition/bookmark/1.4.0/schema.json`;

export type FileMap = Record<string, string | Uint8Array>;

export interface PbipOptions {
  theme: Record<string, unknown>;
  /** One background PNG per page, in page order. */
  backgrounds: Uint8Array[];
  /** Override for tests; defaults to crypto.randomUUID. */
  uuid?: () => string;
}

type Visual = { name: string; [k: string]: unknown };

const json = (v: unknown) => JSON.stringify(v, null, 2);
const lit = (Value: string) => ({ expr: { Literal: { Value } } });
const str = (s: string) => lit(`'${s.replace(/'/g, "''")}'`);
const bool = (b: boolean) => lit(b ? 'true' : 'false');
const num = (n: number) => lit(`${Math.round(n * 100) / 100}D`);
const color = (hex: string) => ({ solid: { color: lit(`'${hex}'`) } });
const props = (properties: Record<string, unknown>, selector?: Record<string, unknown>) => (selector ? { properties, selector } : { properties });
const resource = (item: string) => ({ expr: { ResourcePackageItem: { PackageName: 'RegisteredResources', PackageType: 1, ItemName: item } } });

const VISUAL_TYPE: Record<ZoneKind, string> = {
  kpi: 'card',
  chart: 'clusteredColumnChart',
  table: 'tableEx',
  matrix: 'pivotTable',
  slicer: 'slicer',
  map: 'map',
  text: 'textbox',
};
const zoneType = (z: Zone) => (z.kind === 'chart' ? (z.chart === 'columnChart' || !z.chart ? 'clusteredColumnChart' : z.chart) : VISUAL_TYPE[z.kind]);

/** Model table holding an option group's choices. */
export const optionTable = (i: number) => `Option Group ${i + 1}`;

const position = (r: Rect, z: number) => ({ x: Math.round(r.x), y: Math.round(r.y), z, height: Math.round(r.h), width: Math.round(r.w), tabOrder: z });
const noChrome = { background: [props({ show: bool(false) })], border: [props({ show: bool(false) })], dropShadow: [props({ show: bool(false) })], title: [props({ show: bool(false) })] };

function textbox(name: string, r: Rect, z: number, text: string, pt: number, ink: string, bold = false, hidden = false): Visual {
  return {
    $schema: VISUAL_SCHEMA,
    name,
    position: position(r, z),
    visual: {
      visualType: 'textbox',
      objects: { general: [props({ paragraphs: [{ textRuns: [{ value: text, textStyle: { fontSize: `${pt}pt`, color: ink, ...(bold ? { fontWeight: 'bold' } : {}) } }] }] })] },
      visualContainerObjects: noChrome,
      drillFilterOtherVisuals: true,
    },
    ...(hidden ? { isHidden: true } : {}),
  };
}

function button(name: string, r: Rect, z: number, o: { label: string; ink: string; fill?: string; border?: string; radius?: number; action?: Record<string, unknown>; alt: string; hidden?: boolean; pt?: number }): Visual {
  return {
    $schema: VISUAL_SCHEMA,
    name,
    position: position(r, z),
    visual: {
      visualType: 'actionButton',
      objects: {
        icon: [props({ show: bool(false) })],
        text: [props({ show: bool(true), text: str(o.label), fontColor: color(o.ink), fontSize: num(o.pt ?? 10) })],
        fill: [props(o.fill ? { show: bool(true), fillColor: color(o.fill), transparency: num(0) } : { show: bool(false) })],
        outline: [props(o.border ? { show: bool(true), lineColor: color(o.border), roundEdge: num(o.radius ?? 0) } : { show: bool(false) })],
      },
      visualContainerObjects: {
        ...noChrome,
        ...(o.action ? { visualLink: [props(o.action)] } : {}),
        general: [props({ altText: str(o.alt) })],
      },
      drillFilterOtherVisuals: true,
    },
    howCreated: 'InsertVisualButton',
    ...(o.hidden ? { isHidden: true } : {}),
  };
}

function slicer(name: string, r: Rect, z: number, title: string, mode: 'Dropdown' | 'Basic', field?: { table: string; column: string }, horizontal = false, hidden = false): Visual {
  const query = field
    ? {
        queryState: {
          Values: { projections: [{ field: { Column: { Expression: { SourceRef: { Entity: field.table } }, Property: field.column } }, queryRef: `${field.table}.${field.column}`, nativeQueryRef: field.column, active: true }] },
        },
      }
    : undefined;
  return {
    $schema: VISUAL_SCHEMA,
    name,
    position: position(r, z),
    visual: {
      visualType: 'slicer',
      ...(query ? { query } : {}),
      objects: {
        data: [props({ mode: str(mode) })],
        selection: [props({ singleSelect: bool(mode === 'Basic'), strictSingleSelect: bool(mode === 'Basic') })],
        header: [props({ show: bool(true), text: str(title) })],
        ...(horizontal ? { general: [props({ orientation: num(1) })] } : {}),
      },
      visualContainerObjects: { ...noChrome, general: [props({ altText: str(`${title} slicer`) })] },
      drillFilterOtherVisuals: true,
    },
    ...(hidden ? { isHidden: true } : {}),
  };
}

function shape(name: string, r: Rect, z: number, fill: string, border: string, radius: number, hidden = false): Visual {
  return {
    $schema: VISUAL_SCHEMA,
    name,
    position: position(r, z),
    visual: {
      visualType: 'shape',
      objects: {
        shape: [props({ tileShape: str('rectangleRounded'), roundEdge: num(radius) })],
        fill: [props({ show: bool(true), fillColor: color(fill), transparency: num(0) })],
        outline: [props({ show: bool(true), lineColor: color(border), weight: num(2) })],
      },
      visualContainerObjects: noChrome,
      drillFilterOtherVisuals: true,
    },
    ...(hidden ? { isHidden: true } : {}),
  };
}

function zoneVisual(name: string, z: Zone, r: Rect, order: number): Visual {
  if (z.kind === 'text') return textbox(name, r, order, z.title, 11, '#000000');
  return {
    $schema: VISUAL_SCHEMA,
    name,
    position: position(r, order),
    visual: {
      visualType: zoneType(z),
      visualContainerObjects: { title: [props({ show: bool(true), text: str(z.title) })], general: [props({ altText: str(z.title) })] },
      drillFilterOtherVisuals: true,
    },
  };
}

const vname = (page: number, tag: string) => `p${page + 1}_${tag}`.replace(/[^A-Za-z0-9_]/g, '_').slice(0, 50);
const paneBookmark = (pageId: string, open: boolean) => `${pageId}_filters_${open ? 'open' : 'closed'}`.replace(/[^A-Za-z0-9_]/g, '_');

/** Every visual on one page, plus the names of the hidden filter pane's visuals. */
export function pageVisuals(c: LayoutConfig, i: number): { visuals: Visual[]; pane: string[] } {
  const f = frame(c, i);
  const p = c.palette;
  const page = c.pages[i];
  const pt = (v: number) => Math.round(v * (c.width / 1920 < 1 ? 10 / 14 : c.width / 1920) * 10) / 10;
  const out: Visual[] = [];
  const pane: string[] = [];
  let z = 0;
  const next = () => (z += 1000);

  out.push(textbox(vname(i, 'title'), f.title, next(), page.title || c.reportName, pt(c.text.pageTitle), p.ink));
  if (c.subtitle) out.push(textbox(vname(i, 'subtitle'), f.subtitle, next(), c.subtitle, pt(c.text.subtitle), p.ink));

  for (const sl of f.slots) {
    if (sl.kind === 'navigator') {
      for (const it of sl.items ?? []) {
        const target = c.pages[it.page ?? 0];
        const pill = sl.style === 'capsule' || sl.style === 'notch';
        out.push(
          button(vname(i, `nav_${(it.page ?? 0) + 1}`), it, next(), {
            label: it.label,
            ink: it.active ? p.activeInk : p.ink,
            fill: it.active ? (sl.style === 'notch' || sl.style === 'folder' ? p.panel : p.activeFill) : sl.style === 'folder' ? p.tabFill : sl.style === 'buttons' || sl.style === 'icons' ? p.panel : undefined,
            border: it.active ? p.activeBorder : sl.style === 'buttons' || sl.style === 'icons' ? p.navBorder : undefined,
            radius: pill ? Math.round(it.h / 2) : 8,
            action: { show: bool(true), type: str('PageNavigation'), navigationSection: str(target.id) },
            alt: `Go to ${target.name}`,
            pt: pt(12),
          }),
        );
      }
      if (sl.titleH && sl.label) out.push(textbox(vname(i, 'nav_heading'), { x: sl.x, y: sl.y, w: sl.w, h: sl.titleH }, next(), sl.label, pt(12), p.ink, true));
    } else if (sl.kind === 'optionGroup') {
      out.push(slicer(vname(i, `options_${(sl.group ?? 0) + 1}`), sl, next(), sl.label, 'Basic', { table: optionTable(sl.group ?? 0), column: 'Option' }, !!sl.horizontal));
    } else if (sl.kind === 'headerSlicer') {
      out.push(slicer(vname(i, `slicer_${(sl.group ?? 0) + 1}`), sl, next(), sl.label, 'Dropdown'));
    } else if (sl.kind === 'panelSlicer') {
      out.push(slicer(vname(i, `filter_${(sl.group ?? 0) + 1}`), sl, next(), sl.label, 'Dropdown'));
    } else if (sl.kind === 'clearButton') {
      out.push(button(vname(i, 'clear'), sl, next(), { label: sl.label, ink: p.ink, fill: p.panel, border: p.border, radius: 8, action: { show: bool(true), type: str('ClearAllSlicers') }, alt: sl.label, pt: pt(11) }));
    } else if (sl.kind === 'filterButton') {
      out.push(
        button(vname(i, 'filters_open'), sl, next(), {
          label: '⛉',
          ink: p.ink,
          action: { show: bool(true), type: str('Bookmark'), bookmark: str(paneBookmark(page.id, true)) },
          alt: 'Open filters',
          pt: pt(18),
        }),
      );
    } else if (sl.kind === 'modeToggle') {
      out.push(button(vname(i, 'mode'), sl, next(), { label: c.scheme === 'dark' ? '☀' : '☾', ink: p.ink, fill: p.panel, border: p.border, radius: Math.round(sl.h / 2), alt: 'Light / dark', pt: pt(14) }));
    }
  }

  page.zones.forEach((zone, k) => out.push(zoneVisual(vname(i, `${zone.kind}_${k + 1}`), zone, zoneRect(c, f, zone), next())));
  if (f.footer) out.push(textbox(vname(i, 'filter_context'), f.footer, next(), c.footer.text, pt(12), p.ink));

  if (f.filterPane) {
    const fp = f.filterPane;
    const add = (v: Visual) => (out.push(v), pane.push(v.name));
    add(shape(vname(i, 'pane_bg'), fp, 50000, p.panel, p.border, 12, true));
    add(textbox(vname(i, 'pane_title'), { x: fp.x + 14, y: fp.y + 8, w: 200, h: 44 }, 50100, 'Filters', pt(15), p.ink, true, true));
    add(button(vname(i, 'pane_close'), fp.close, 50200, { label: '✕', ink: p.ink, action: { show: bool(true), type: str('Bookmark'), bookmark: str(paneBookmark(page.id, false)) }, alt: 'Close filters', hidden: true, pt: pt(14) }));
    fp.slots.forEach((sl, k) => add(slicer(vname(i, `pane_slicer_${k + 1}`), sl, 50300 + k * 10, sl.label, 'Dropdown', undefined, false, true)));
  }
  return { visuals: out, pane };
}

function placeholderModel(root: string, name: string, c: LayoutConfig, uuid: () => string): FileMap {
  const q = (s: string) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(s) ? s : `'${s.replace(/'/g, "''")}'`);
  const dax = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const files: FileMap = {
    [`${root}/.platform`]: json({ $schema: `${SCHEMA}/gitIntegration/platformProperties/2.0.0/schema.json`, metadata: { type: 'SemanticModel', displayName: name }, config: { version: '2.0', logicalId: uuid() } }),
    [`${root}/definition.pbism`]: json({ $schema: `${SCHEMA}/item/semanticModel/definitionProperties/1.0.0/schema.json`, version: '4.2', settings: {} }),
    [`${root}/definition/database.tmdl`]: 'database\n\tcompatibilityLevel: 1601\n',
    [`${root}/definition/tables/Placeholder.tmdl`]: ['table Placeholder', '', '\tcolumn Value', '\t\tdataType: int64', '\t\tsummarizeBy: sum', '\t\tsourceColumn: [Value]', '', '\tpartition Placeholder = calculated', '\t\tmode: import', '\t\tsource = DATATABLE("Value", INTEGER, {{1}})', ''].join('\n'),
  };
  const refs = ['ref table Placeholder'];
  c.optionGroups.forEach((g, i) => {
    const t = optionTable(i);
    refs.push(`ref table ${q(t)}`);
    const rows = (g.options.length ? g.options : ['Option 1']).map((o) => `{${dax(o)}}`).join(', ');
    files[`${root}/definition/tables/${t}.tmdl`] = [`table ${q(t)}`, '', '\tcolumn Option', '\t\tdataType: string', '\t\tsummarizeBy: none', '\t\tsourceColumn: [Option]', '', `\tpartition ${q(t)} = calculated`, '\t\tmode: import', `\t\tsource = DATATABLE("Option", STRING, {${rows}})`, ''].join('\n');
  });
  files[`${root}/definition/model.tmdl`] = ['model Model', '\tculture: en-US', '\tdefaultPowerBIDataSourceVersion: powerBI_V3', '\tsourceQueryCulture: en-US', '', ...refs, ''].join('\n');
  return files;
}

/** The complete project as a path → contents map, ready to zip. */
export function buildPbip(c: LayoutConfig, opts: PbipOptions): FileMap {
  const uuid = opts.uuid ?? (() => crypto.randomUUID());
  const name = fileName(c.reportName);
  const rep = `${name}.Report`;
  const res = `${rep}/StaticResources/RegisteredResources`;
  const themeFile = `${name.replace(/\s+/g, '')}Theme.json`;
  const bg = (i: number) => `background_${i + 1}.png`;
  const files: FileMap = {};

  files[`${name}.pbip`] = json({ $schema: `${SCHEMA}/pbip/pbipProperties/1.0.0/schema.json`, version: '1.0', artifacts: [{ report: { path: rep } }], settings: { enableAutoRecovery: true } });
  files[`${rep}/.platform`] = json({ $schema: `${SCHEMA}/gitIntegration/platformProperties/2.0.0/schema.json`, metadata: { type: 'Report', displayName: name }, config: { version: '2.0', logicalId: uuid() } });
  files[`${rep}/definition.pbir`] = json({ $schema: `${SCHEMA}/item/report/definitionProperties/2.0.0/schema.json`, version: '4.0', datasetReference: { byPath: { path: `../${name}.SemanticModel` } } });
  Object.assign(files, placeholderModel(`${name}.SemanticModel`, name, c, uuid));

  files[`${rep}/definition/version.json`] = json({ $schema: `${SCHEMA}/item/report/definition/versionMetadata/1.0.0/schema.json`, version: '2.0.0' });
  files[`${rep}/definition/report.json`] = json({
    $schema: `${SCHEMA}/item/report/definition/report/1.2.0/schema.json`,
    themeCollection: { customTheme: { name: themeFile, reportVersionAtImport: '5.55', type: 'RegisteredResources' } },
    objects: { outspacePane: [props({ expanded: bool(false) })] },
    resourcePackages: [{ name: 'RegisteredResources', type: 'RegisteredResources', items: [{ name: themeFile, path: themeFile, type: 'CustomTheme' }, ...c.pages.map((_, i) => ({ name: bg(i), path: bg(i), type: 'Image' }))] }],
    settings: { useStylableVisualContainerHeader: true, exportDataMode: 'AllowSummarized', defaultDrillFilterOtherVisuals: true, allowChangeFilterTypes: true, useEnhancedTooltips: true },
  });
  files[`${res}/${themeFile}`] = json(opts.theme);
  files[`${rep}/definition/pages/pages.json`] = json({ $schema: `${SCHEMA}/item/report/definition/pagesMetadata/1.0.0/schema.json`, pageOrder: c.pages.map((p) => p.id), activePageName: c.pages[0]?.id });

  const bookmarks: string[] = [];
  c.pages.forEach((page, i) => {
    const dir = `${rep}/definition/pages/${page.id}`;
    files[`${dir}/page.json`] = json({
      $schema: `${SCHEMA}/item/report/definition/page/1.3.0/schema.json`,
      name: page.id,
      displayName: page.name,
      displayOption: 'FitToPage',
      height: c.height,
      width: c.width,
      objects: {
        background: [props({ image: { image: { name: str(bg(i)), url: resource(bg(i)), scaling: str('Fit') } }, transparency: num(0) })],
        outspace: [props({ color: color(c.palette.page) })],
      },
    });
    if (opts.backgrounds[i]) files[`${res}/${bg(i)}`] = opts.backgrounds[i];
    const { visuals, pane } = pageVisuals(c, i);
    for (const v of visuals) files[`${dir}/visuals/${v.name}/visual.json`] = json(v);
    if (pane.length) {
      // Two display-only bookmarks per page: the pane shown, and hidden.
      for (const open of [true, false]) {
        const id = paneBookmark(page.id, open);
        bookmarks.push(id);
        files[`${rep}/definition/bookmarks/${id}.bookmark.json`] = json({
          $schema: BOOKMARK_SCHEMA,
          displayName: `${page.name} filters ${open ? 'open' : 'closed'}`,
          name: id,
          options: { applyOnlyToTargetVisuals: true, targetVisualNames: pane, suppressData: true, suppressActiveSection: true },
          explorationState: {
            version: '1.3',
            activeSection: page.id,
            sections: { [page.id]: { visualContainers: Object.fromEntries(pane.map((v) => [v, { singleVisual: { display: { mode: open ? 'visible' : 'hidden' } } }])) } },
          },
        });
      }
    }
  });
  if (bookmarks.length) files[`${rep}/definition/bookmarks/bookmarks.json`] = json({ $schema: `${SCHEMA}/item/report/definition/bookmarksMetadata/1.0.0/schema.json`, items: bookmarks.map((name) => ({ name })) });

  files['.gitignore'] = '**/.pbi/localSettings.json\n**/.pbi/cache.abf\n';
  return files;
}
