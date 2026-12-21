import JSZip from 'jszip';

// Reads a Power BI report definition into a flat page/visual model for the checks.
// Supports PBIR (definition/pages/*/visuals/*/visual.json) and the older single
// report.json layout found in .pbip projects saved before PBIR.

export type Obj = Record<string, any>;

export interface ReportVisual {
  name: string;
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  hidden: boolean;
  isGroup: boolean;
  parent: string | null;
  /** Visual formatting objects (visual.objects). */
  objects: Obj;
  /** Container formatting (title, border, shadow, alt text, link). */
  container: Obj;
}

export interface ReportPage {
  name: string;
  displayName: string;
  width: number;
  height: number;
  hidden: boolean;
  objects: Obj;
  visuals: ReportVisual[];
}

export interface LoadedReport {
  name: string;
  format: 'pbir' | 'legacy';
  pages: ReportPage[];
  /** The custom theme JSON when the project carries one. */
  theme: Obj | null;
  themeName: string | null;
  /** Where it came from: a .pbip project (folder or zip) or a .pbix file. */
  container?: 'pbip' | 'pbix';
}

const parse = (s: string) => JSON.parse(s.replace(/^﻿/, ''));

/** Literal value of a PBIR expression ({ expr: { Literal: { Value } } }), or the input when it is already plain. */
export function lit(prop: any): any {
  const v = prop?.expr?.Literal?.Value;
  if (v === undefined) return prop?.solid?.color !== undefined ? lit(prop.solid.color) : prop;
  if (v === 'true' || v === 'false') return v === 'true';
  if (/^'.*'$/s.test(v)) return v.slice(1, -1).replace(/''/g, "'");
  const n = parseFloat(v);
  return Number.isNaN(n) ? v : n;
}

/** First property bag of a formatting object (objects.title[0].properties). */
export function prop(objs: Obj | undefined, object: string, name: string): any {
  const list = objs?.[object];
  const first = Array.isArray(list) ? list.find((e: Obj) => !e.selector) ?? list[0] : undefined;
  return first ? lit(first.properties?.[name]) : undefined;
}

function pbirReport(files: Record<string, string>, name: string): LoadedReport {
  const paths = Object.keys(files);
  const root = paths.find((p) => /(^|\/)definition\/pages\/pages\.json$/.test(p));
  const base = root ? root.replace(/pages\/pages\.json$/, '') : paths.find((p) => /definition\/report\.json$/.test(p))!.replace(/report\.json$/, '');
  const meta = root ? parse(files[root]) : {};
  const pageDirs = [...new Set(paths.filter((p) => p.startsWith(`${base}pages/`) && p.endsWith('/page.json')).map((p) => p.slice(0, -'/page.json'.length)))];
  const order: string[] = meta.pageOrder ?? [];
  pageDirs.sort((a, b) => {
    const ia = order.indexOf(a.split('/').pop()!);
    const ib = order.indexOf(b.split('/').pop()!);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
  });

  const pages: ReportPage[] = pageDirs.map((dir) => {
    const page = parse(files[`${dir}/page.json`]);
    const visuals = paths
      .filter((p) => p.startsWith(`${dir}/visuals/`) && p.endsWith('/visual.json'))
      .map((p) => {
        const v = parse(files[p]);
        const pos = v.position ?? {};
        return {
          name: v.name,
          type: v.visual?.visualType ?? (v.visualGroup ? 'group' : 'unknown'),
          x: pos.x ?? 0,
          y: pos.y ?? 0,
          w: pos.width ?? 0,
          h: pos.height ?? 0,
          z: pos.z ?? 0,
          hidden: !!v.isHidden,
          isGroup: !!v.visualGroup,
          parent: v.parentGroupName ?? null,
          objects: v.visual?.objects ?? {},
          container: v.visual?.visualContainerObjects ?? v.visualGroup?.objects ?? {},
        } satisfies ReportVisual;
      });
    return {
      name: page.name,
      displayName: page.displayName ?? page.name,
      width: page.width ?? 1280,
      height: page.height ?? 720,
      hidden: page.visibility === 'HiddenInViewMode',
      objects: page.objects ?? {},
      visuals,
    };
  });

  const report = files[`${base}report.json`] ? parse(files[`${base}report.json`]) : {};
  return { name, format: 'pbir', pages, ...themeOf(files, report.themeCollection?.customTheme?.name) };
}

function legacyReport(files: Record<string, string>, path: string, name: string): LoadedReport {
  const report = parse(files[path]);
  const json = (s: any) => (typeof s === 'string' ? parse(s) : s ?? {});
  const pages: ReportPage[] = (report.sections ?? []).map((sec: Obj) => {
    const cfg = json(sec.config);
    return {
      name: sec.name,
      displayName: sec.displayName ?? sec.name,
      width: sec.width ?? 1280,
      height: sec.height ?? 720,
      hidden: cfg.visibility === 1,
      objects: cfg.objects ?? {},
      visuals: (sec.visualContainers ?? []).map((vc: Obj) => {
        const c = json(vc.config);
        const sv = c.singleVisual ?? {};
        return {
          name: c.name ?? '',
          type: sv.visualType ?? (c.singleVisualGroup ? 'group' : 'unknown'),
          x: vc.x ?? 0,
          y: vc.y ?? 0,
          w: vc.width ?? 0,
          h: vc.height ?? 0,
          z: vc.z ?? 0,
          hidden: !!c.singleVisualGroup?.isHidden || !!sv.display?.mode,
          isGroup: !!c.singleVisualGroup,
          parent: c.parentGroupName ?? null,
          objects: sv.objects ?? {},
          container: sv.vcObjects ?? {},
        } satisfies ReportVisual;
      }),
    };
  });
  const theme = json(report.config).themeCollection?.customTheme?.name;
  return { name, format: 'legacy', pages, ...themeOf(files, theme) };
}

function themeOf(files: Record<string, string>, themeName: string | undefined) {
  if (!themeName) return { theme: null, themeName: null };
  const path = Object.keys(files).find((p) => p.endsWith(`/RegisteredResources/${themeName}`) || p.endsWith(`/${themeName}`));
  try {
    return { theme: path ? parse(files[path]) : null, themeName };
  } catch {
    return { theme: null, themeName };
  }
}

/** Load from a path → text map (folder upload or unzipped project). */
export function loadReportFromTexts(input: Record<string, string>, name = 'Report'): LoadedReport {
  const files: Record<string, string> = {};
  for (const [k, v] of Object.entries(input)) files[k.replace(/\\/g, '/')] = v;
  const paths = Object.keys(files);
  if (paths.some((p) => /definition\/pages\/.+\/page\.json$/.test(p))) return pbirReport(files, name);
  const legacy = paths.find((p) => /(^|\/)report\.json$/.test(p) && !p.includes('/definition/'));
  if (legacy) return legacyReport(files, legacy, name);
  throw new Error('No report definition found. Upload a .pbix file, a .pbip project folder, or a .zip of the project.');
}

const TEXT = /\.(json|pbir|pbip|platform)$/i;

/** Load from a .zip of a .pbip project. */
export async function loadReportFromZip(data: Blob | Uint8Array | ArrayBuffer, name = 'Report'): Promise<LoadedReport> {
  const zip = await JSZip.loadAsync(data);
  // A .pbix is a zip too: hand it to the .pbix reader whatever the file was called.
  if (zip.file('Report/Layout') || zip.file('[Content_Types].xml')) return pbixFromZip(zip, name);
  const files: Record<string, string> = {};
  await Promise.all(
    Object.values(zip.files)
      .filter((f) => !f.dir && TEXT.test(f.name))
      .map(async (f) => (files[f.name] = await f.async('string'))),
  );
  return loadReportFromTexts(files, name);
}

/** UTF-16LE bytes to text, without a byte-order mark. */
const utf16 = (bytes: Uint8Array) => new TextDecoder('utf-16le').decode(bytes).replace(/^﻿/, '');

async function pbixFromZip(zip: JSZip, name: string): Promise<LoadedReport> {
  const files: Record<string, string> = {};
  // Older .pbix: the whole report in Report/Layout, as UTF-16LE JSON. Read it as the legacy report.json.
  const layout = zip.file('Report/Layout');
  if (layout) files['Report/report.json'] = utf16(await layout.async('uint8array'));
  // PBIR-format .pbix (Report/definition/**) and the themes under Report/StaticResources are plain UTF-8 JSON.
  // DataModel is a compressed binary and is not read: the checks only look at the report.
  await Promise.all(
    Object.values(zip.files)
      .filter((f) => !f.dir && /^Report\/(definition|StaticResources)\//.test(f.name) && TEXT.test(f.name))
      .map(async (f) => (files[f.name] = await f.async('string'))),
  );
  if (!Object.keys(files).length) throw new Error('This .pbix has no report layout (Report/Layout or Report/definition). It may be a model-only file.');
  return { ...loadReportFromTexts(files, name), container: 'pbix' };
}

/** Load from a .pbix file. */
export async function loadReportFromPbix(data: Blob | Uint8Array | ArrayBuffer, name = 'Report'): Promise<LoadedReport> {
  return pbixFromZip(await JSZip.loadAsync(data), name);
}

/** Load from files chosen with a file or folder picker (webkitRelativePath set for folders). */
export async function loadReportFromFiles(list: File[]): Promise<LoadedReport> {
  if (list.length === 1 && /\.pbix$/i.test(list[0].name)) return loadReportFromPbix(list[0], list[0].name.replace(/\.pbix$/i, ''));
  if (list.length === 1 && /\.zip$/i.test(list[0].name)) return loadReportFromZip(list[0], list[0].name.replace(/\.zip$/i, ''));
  const files: Record<string, string> = {};
  await Promise.all(list.filter((f) => TEXT.test(f.name)).map(async (f) => (files[(f as any).webkitRelativePath || f.name] = await f.text())));
  const pbip = list.find((f) => f.name.endsWith('.pbip'));
  const first = ((list[0] as any)?.webkitRelativePath ?? '').split('/')[0];
  return loadReportFromTexts(files, pbip?.name.replace(/\.pbip$/, '') ?? (first || 'Report'));
}
