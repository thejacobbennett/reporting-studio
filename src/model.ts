// Layout configuration for a report shell: the frame (logo, header slicers, navigation,
// option groups, filter pane, footer), the colour palette, text sizes and the pages
// with their content zones on a grid.

export type ZoneKind = 'kpi' | 'chart' | 'table' | 'matrix' | 'slicer' | 'map' | 'text';

export type ChartType = 'columnChart' | 'clusteredBarChart' | 'lineChart' | 'lineClusteredColumnComboChart' | 'donutChart' | 'waterfallChart';

export const CHART_LABELS: Record<ChartType, string> = {
  columnChart: 'Column',
  clusteredBarChart: 'Bar',
  lineChart: 'Line',
  lineClusteredColumnComboChart: 'Column + line',
  donutChart: 'Donut',
  waterfallChart: 'Waterfall',
};

export const ZONE_LABELS: Record<ZoneKind, string> = {
  kpi: 'KPI card',
  chart: 'Chart',
  table: 'Table',
  matrix: 'Matrix',
  slicer: 'Slicer',
  map: 'Map',
  text: 'Text',
};

/** A content block on the page grid (columns × rows set per layout). */
export interface Zone {
  id: string;
  kind: ZoneKind;
  title: string;
  col: number;
  row: number;
  w: number;
  h: number;
  chart?: ChartType;
  /** KPI cards: standard (value with two comparison lines) or simple (label over value). */
  kpiStyle?: 'standard' | 'simple';
}

export interface PageDef {
  id: string;
  name: string;
  title: string;
  zones: Zone[];
  /** Template key the zones came from, outlined in the template picker. */
  layout?: string;
}

export interface OptionGroup {
  id: string;
  label: string;
  options: string[];
  active: number;
}

export type NavFrame = 'sidebar' | 'slim' | 'floating' | 'slimFloat' | 'iconRail' | 'topRail' | 'top' | 'none' | 'notch' | 'folder' | 'filterPanel' | 'capsule';

export const NAV_FRAMES: { value: NavFrame; label: string; description: string }[] = [
  { value: 'sidebar', label: 'Sidebar', description: 'Logo over a full-height navigation panel (the standard frame)' },
  { value: 'slim', label: 'Slim', description: 'A narrower sidebar with compact buttons' },
  { value: 'floating', label: 'Floating', description: 'An inset navigation card with the logo inside it' },
  { value: 'slimFloat', label: 'Slim float', description: 'A narrow inset navigation card' },
  { value: 'iconRail', label: 'Icon rail', description: 'A thin rail of page buttons; option groups move to a row under the header' },
  { value: 'topRail', label: 'Top + rail', description: 'Pages as tabs under the header, option groups in a left rail' },
  { value: 'top', label: 'Top tabs', description: 'Pages as tabs under the header; option groups on the right' },
  { value: 'none', label: 'None', description: 'Single page, no page navigation' },
  { value: 'notch', label: 'Notch', description: 'Page tabs set into a notch at the top of a content panel' },
  { value: 'folder', label: 'Folder tabs', description: 'Folder tabs on top of a content panel; the active tab joins it' },
  { value: 'filterPanel', label: 'Filter panel', description: 'Always-visible slicers in a left panel; pages as tabs' },
  { value: 'capsule', label: 'Capsule', description: 'Pages in a pill-shaped switcher under the header' },
];

export interface TextSizes {
  pageTitle: number;
  subtitle: number;
  /** Header, filter-pane and canvas dropdown slicers. */
  slicer: number;
  kpiTitle: number;
  kpiValue: number;
  /** Comparison lines under a KPI value. */
  kpiRef: number;
  visualTitle: number;
  /** Body text in every visual: the theme's base size. */
  value: number;
}

export const DEFAULT_TEXT: TextSizes = { pageTitle: 36, subtitle: 14, slicer: 12, kpiTitle: 20, kpiValue: 30, kpiRef: 13, visualTitle: 14, value: 14 };

/**
 * Text sizes are set for a 1920-wide page. Smaller pages shrink text less than geometry so it
 * stays readable: 1280 × 720 maps 14pt to 10pt (×10/14). Above 1920 it scales with the page.
 */
export function textScale(width: number): number {
  const k = width / 1920;
  if (k >= 1) return k;
  return 1 - ((1 - k) / (1 - 1280 / 1920)) * (1 - 10 / 14);
}

export interface Palette {
  page: string;
  panel: string;
  ink: string;
  inkMuted: string;
  kpiInk: string;
  border: string;
  activeFill: string;
  activeBorder: string;
  navBorder: string;
  divider: string;
  good: string;
  bad: string;
  activeInk: string;
  cardBorder: string;
  hover: string;
  tabFill: string;
  tableHeader: string;
  tableHeaderInk: string;
  accent: string;
  band: string;
  gridline: string;
  shadow: string;
  data: string[];
}

export type ColorScheme = 'light' | 'dark';

export const COLOR_SCHEMES: { value: ColorScheme; label: string; description: string }[] = [
  { value: 'light', label: 'Light', description: 'Light grey page, white cards' },
  { value: 'dark', label: 'Dark', description: 'Charcoal page and cards, light text, lifted data colours' },
];

export const otherScheme = (s: ColorScheme): ColorScheme => (s === 'dark' ? 'light' : 'dark');

export function lightPalette(): Palette {
  return {
    page: '#F4F6FA',
    panel: '#FFFFFF',
    ink: '#1F2733',
    inkMuted: '#7A8494',
    kpiInk: '#2E3642',
    border: '#CDD3DC',
    activeFill: '#FDF1DA',
    activeBorder: '#1B2A4A',
    navBorder: '#B4BBC6',
    divider: '#4A5363',
    good: '#2F9E5B',
    bad: '#C8414B',
    activeInk: '#1B2A4A',
    cardBorder: '#F4F6FA',
    hover: '#EDF0F5',
    tabFill: '#E3E7EE',
    tableHeader: '#1B2A4A',
    tableHeaderInk: '#FFFFFF',
    accent: '#F2A93B',
    band: '#F1F3F7',
    gridline: '#E3E7EE',
    shadow: '#808080',
    data: ['#1B2A4A', '#F2A93B', '#3E7CB1', '#81A4CD', '#7A8B99', '#D1495B', '#66A182', '#B58DB6'],
  };
}

export function darkPalette(): Palette {
  return {
    page: '#16191F',
    panel: '#21252C',
    ink: '#EEF1F5',
    inkMuted: '#A3ABB7',
    kpiInk: '#E5E9EF',
    border: '#454C57',
    activeFill: '#4A3A1A',
    activeBorder: '#F2A93B',
    navBorder: '#454C57',
    divider: '#8A919C',
    good: '#4CC37A',
    bad: '#FF6B76',
    activeInk: '#FFFFFF',
    cardBorder: '#2C3139',
    hover: '#2F343C',
    tabFill: '#1B1F25',
    tableHeader: '#353B45',
    tableHeaderInk: '#FFFFFF',
    accent: '#F2A93B',
    band: '#282D35',
    gridline: '#363C46',
    shadow: '#000000',
    data: ['#8FB3E8', '#F2A93B', '#5FB4D9', '#A9C4E5', '#A3B1BD', '#F07A8A', '#7CC79A', '#C9A6CA'],
  };
}

export const schemePalette = (scheme: ColorScheme): Palette => (scheme === 'dark' ? darkPalette() : lightPalette());

export interface LayoutConfig {
  reportName: string;
  width: number;
  height: number;
  subtitle: string;
  /** Uploaded logo as a data URL; null uses the built-in mark. */
  logo: string | null;
  /** Logo size in percent of the frame's standard logo area. */
  logoScale: number;
  /** Header slicer width in report px at 1920 wide. */
  slicerWidth: number;
  headerSlicers: string[];
  /** The hidden filter pane: how many slicers it holds (up to 12), in how many columns. */
  filterPanel: { show: boolean; slots: number; cols: number; labels?: string[] };
  nav: { frame: NavFrame; label: string; width: number };
  optionGroups: OptionGroup[];
  clearButton: boolean;
  /** The filter-context callout at the bottom of the page. */
  footer: { show: boolean; text: string };
  cards: { radius: number; shadow: boolean; bakeShells: boolean };
  text: TextSizes;
  grid: { cols: number; rows: number; gap: number };
  scheme: ColorScheme;
  palette: Palette;
  altPalette: Palette;
  /** Show a light / dark switch button in the header. */
  modeToggle: boolean;
  pages: PageDef[];
}

export const uid = () => Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-6);

/** Switch a layout's scheme. Each scheme keeps its own colours, so the palettes swap. */
export function setScheme(d: LayoutConfig, scheme: ColorScheme) {
  if (d.scheme === scheme) return;
  [d.palette, d.altPalette] = [d.altPalette, d.palette];
  d.scheme = scheme;
}

// ── Page templates ──────────────────────────────────────────────────────────────

type ZoneSeed = Omit<Zone, 'id'>;
const z = (kind: ZoneKind, col: number, row: number, w: number, h: number, chart?: ChartType): ZoneSeed => ({ kind, title: '', col, row, w, h, ...(chart ? { chart } : {}) });
const kpis = (n: number, row: number, w: number, h: number, col = 0) => Array.from({ length: n }, (_, i) => z('kpi', col + i * w, row, w, h));

/** Placeholder titles that describe the visual's role, not a business metric. */
export function zoneBaseTitle(zn: Pick<Zone, 'kind' | 'chart'>): string {
  if (zn.kind === 'chart') {
    return {
      columnChart: 'Metric Trend',
      lineChart: 'Metric Trend',
      lineClusteredColumnComboChart: 'Metric Trend',
      clusteredBarChart: 'Breakdown',
      donutChart: 'Composition',
      waterfallChart: 'Bridge',
    }[zn.chart ?? 'columnChart'];
  }
  return { kpi: 'KPI Card', table: 'Detail Table', matrix: 'Matrix', slicer: 'Slicer', map: 'Map', text: 'Text' }[zn.kind];
}

export function nextTitle(zones: Pick<Zone, 'title'>[], zn: Pick<Zone, 'kind' | 'chart'>): string {
  const base = zoneBaseTitle(zn);
  let n = 1;
  while (zones.some((x) => x.title === `${base} ${n}`)) n++;
  return `${base} ${n}`;
}

export const isGenericTitle = (title: string) => /^(KPI Card|Metric Trend|Breakdown|Composition|Bridge|Detail Table|Matrix|Slicer|Map|Text) \d+$/.test(title);

export function genericTitles<T extends Pick<Zone, 'kind' | 'chart'>>(zones: T[]): (T & { title: string })[] {
  const seen = new Map<string, number>();
  return zones.map((zn) => {
    const base = zoneBaseTitle(zn);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return { ...zn, title: `${base} ${n}` };
  });
}

export interface Preset {
  key: string;
  label: string;
  description: string;
  zones: ZoneSeed[];
}

/** Standard templates, on a 24 × 12 grid. */
export const PRESETS: Preset[] = [
  {
    key: 'summary',
    label: 'KPI pair + trend stack',
    description: 'Two KPIs and two donuts on the left, three stacked trend charts on the right',
    zones: [
      z('kpi', 0, 0, 6, 4),
      z('kpi', 6, 0, 6, 4),
      z('chart', 0, 4, 12, 4, 'donutChart'),
      z('chart', 0, 8, 12, 4, 'donutChart'),
      z('chart', 12, 0, 12, 4, 'lineClusteredColumnComboChart'),
      z('chart', 12, 4, 12, 4, 'lineClusteredColumnComboChart'),
      z('chart', 12, 8, 12, 4, 'lineClusteredColumnComboChart'),
    ],
  },
  {
    key: 'analyzer',
    label: 'KPI column + feature chart',
    description: 'Four stacked KPIs beside a wide chart over two smaller ones',
    zones: [...kpis(4, 0, 6, 3).map((k, i) => ({ ...k, col: 0, row: i * 3 })), z('chart', 6, 0, 18, 6, 'waterfallChart'), z('chart', 6, 6, 8, 6, 'waterfallChart'), z('chart', 14, 6, 10, 6, 'lineChart')],
  },
  {
    key: 'statement',
    label: 'Statement + charts',
    description: 'KPI strip over a tall matrix, three stacked charts beside it',
    zones: [...kpis(5, 0, 3, 3), z('matrix', 0, 3, 15, 9), z('chart', 15, 0, 9, 4, 'clusteredBarChart'), z('chart', 15, 4, 9, 4, 'waterfallChart'), z('chart', 15, 8, 9, 4, 'lineChart')],
  },
  {
    key: 'tabular',
    label: 'Tabular',
    description: 'Three count / total tiles over a full-width detail table',
    zones: [...[0, 1, 2].map((i): ZoneSeed => ({ ...z('kpi', i * 8, 0, 8, 2), kpiStyle: 'simple' })), z('table', 0, 2, 24, 10)],
  },
  {
    key: 'operations',
    label: 'Split halves',
    description: 'KPI strip and two charts on the left, two tables on the right',
    zones: [...kpis(4, 0, 3, 3), z('chart', 0, 3, 12, 5, 'clusteredBarChart'), z('chart', 0, 8, 12, 4, 'lineChart'), z('table', 12, 0, 12, 6), z('table', 12, 6, 12, 6)],
  },
  {
    key: 'executive',
    label: 'Big chart + side pair',
    description: 'Four KPIs over one large chart with two stacked charts beside it',
    zones: [...kpis(4, 0, 6, 3), z('chart', 0, 3, 16, 9, 'lineClusteredColumnComboChart'), z('chart', 16, 3, 8, 4, 'donutChart'), z('chart', 16, 7, 8, 5, 'clusteredBarChart')],
  },
  {
    key: 'kpiTrio',
    label: 'KPI strip + trio',
    description: 'Four KPIs over three equal charts',
    zones: [...kpis(4, 0, 6, 3), z('chart', 0, 3, 8, 9, 'columnChart'), z('chart', 8, 3, 8, 9, 'lineChart'), z('chart', 16, 3, 8, 9, 'clusteredBarChart')],
  },
  {
    key: 'hero',
    label: 'Hero number',
    description: 'One large KPI and commentary beside a main chart',
    zones: [z('kpi', 0, 0, 8, 6), z('text', 0, 6, 8, 6), z('chart', 8, 0, 16, 12, 'lineClusteredColumnComboChart')],
  },
  {
    key: 'quad',
    label: 'Quad grid',
    description: 'Four equal charts',
    zones: [z('chart', 0, 0, 12, 6, 'columnChart'), z('chart', 12, 0, 12, 6, 'lineChart'), z('chart', 0, 6, 12, 6, 'clusteredBarChart'), z('chart', 12, 6, 12, 6, 'donutChart')],
  },
  {
    key: 'sixUp',
    label: 'Six-up grid',
    description: 'Six equal charts',
    zones: Array.from({ length: 6 }, (_, i) => z('chart', (i % 3) * 8, Math.floor(i / 3) * 6, 8, 6, (['columnChart', 'lineChart', 'clusteredBarChart'] as ChartType[])[i % 3])),
  },
  {
    key: 'mainStage',
    label: 'Main stage',
    description: 'KPI strip over one full-width chart',
    zones: [...kpis(4, 0, 6, 3), z('chart', 0, 3, 24, 9, 'lineClusteredColumnComboChart')],
  },
  {
    key: 'slicerStrip',
    label: 'Slicer strip + canvas',
    description: 'A row of slicers over one large visual',
    zones: [...[0, 1, 2, 3].map((i) => z('slicer', i * 6, 0, 6, 2)), z('chart', 0, 2, 24, 10, 'columnChart')],
  },
  {
    key: 'filterColumn',
    label: 'Filter column',
    description: 'Slicers down the left, KPIs and a chart beside them',
    zones: [...[0, 1, 2, 3].map((i) => z('slicer', 0, i * 3, 5, 3)), z('kpi', 5, 0, 6, 3), z('kpi', 11, 0, 6, 3), z('kpi', 17, 0, 7, 3), z('chart', 5, 3, 19, 9, 'lineClusteredColumnComboChart')],
  },
  {
    key: 'sideBySide',
    label: 'Side by side',
    description: 'Two equal halves for comparison',
    zones: [z('chart', 0, 0, 12, 12, 'columnChart'), z('chart', 12, 0, 12, 12, 'lineChart')],
  },
  {
    key: 'scorecard',
    label: 'Scorecard rows',
    description: 'Three rows, each a KPI beside its trend',
    zones: [0, 1, 2].flatMap((i) => [z('kpi', 0, i * 4, 6, 4), z('chart', 6, i * 4, 18, 4, 'lineClusteredColumnComboChart')]),
  },
  {
    key: 'matrixFocus',
    label: 'Matrix focus',
    description: 'KPI strip over a full-width matrix',
    zones: [...kpis(4, 0, 6, 3), z('matrix', 0, 3, 24, 9)],
  },
  {
    key: 'drillthrough',
    label: 'KPI strip + detail table',
    description: 'Three KPIs over a full-width table',
    zones: [...kpis(3, 0, 8, 3), z('table', 0, 3, 24, 9)],
  },
  {
    key: 'mapFocus',
    label: 'Map + side rail',
    description: 'Large map with two KPIs and a chart stacked beside it',
    zones: [z('map', 0, 0, 16, 12), z('kpi', 16, 0, 8, 3), z('kpi', 16, 3, 8, 3), z('chart', 16, 6, 8, 6, 'clusteredBarChart')],
  },
  {
    key: 'operationsWall',
    label: 'Dashboard wall',
    description: 'Six KPIs, a row of four charts and a full-width table',
    zones: [
      ...kpis(6, 0, 4, 3),
      ...Array.from({ length: 4 }, (_, i) => z('chart', i * 6, 3, 6, 4, (['columnChart', 'lineChart', 'clusteredBarChart', 'donutChart'] as ChartType[])[i])),
      z('table', 0, 7, 24, 5),
    ],
  },
  {
    key: 'trendTable',
    label: 'KPI strip + trend + table',
    description: 'Four KPIs over a full-width trend, with a detail table below',
    zones: [...kpis(4, 0, 6, 3), z('chart', 0, 3, 24, 4, 'lineClusteredColumnComboChart'), z('table', 0, 7, 24, 5)],
  },
  {
    key: 'matrixRail',
    label: 'Matrix + KPI rail',
    description: 'A large matrix with four KPIs stacked down the right',
    zones: [z('matrix', 0, 0, 18, 12), ...[0, 1, 2, 3].map((i) => z('kpi', 18, i * 3, 6, 3))],
  },
  { key: 'blank', label: 'Blank', description: 'Empty content area', zones: [] },
];

/** Preset zones scaled from the 24 × 12 preset grid to the layout's grid. */
export function zonesFromPreset(key: string, grid: { cols: number; rows: number } = { cols: 24, rows: 12 }): Zone[] {
  const kx = grid.cols / 24;
  const ky = grid.rows / 12;
  return genericTitles(PRESETS.find((p) => p.key === key)?.zones ?? []).map((s) => ({
    ...s,
    id: uid(),
    col: Math.round(s.col * kx),
    row: Math.round(s.row * ky),
    w: Math.max(1, Math.round(s.w * kx)),
    h: Math.max(1, Math.round(s.h * ky)),
  }));
}

export function defaultConfig(): LayoutConfig {
  return {
    reportName: 'Report Title',
    width: 1920,
    height: 1080,
    subtitle: 'Subtitle 1',
    logo: null,
    logoScale: 75,
    slicerWidth: 300,
    headerSlicers: ['Slicer 1', 'Slicer 2'],
    filterPanel: { show: true, slots: 4, cols: 2 },
    nav: { frame: 'sidebar', label: 'Navigation', width: 217 },
    optionGroups: [
      { id: uid(), label: 'Option Group 1', options: ['Option 1', 'Option 2'], active: 0 },
      { id: uid(), label: 'Option Group 2', options: ['Option 1', 'Option 2', 'Option 3', 'Option 4'], active: 0 },
    ],
    clearButton: true,
    footer: { show: true, text: 'Filters Applied: Filter 1 (All)' },
    cards: { radius: 10, shadow: true, bakeShells: false },
    text: { ...DEFAULT_TEXT },
    grid: { cols: 24, rows: 12, gap: 16 },
    scheme: 'light',
    palette: lightPalette(),
    altPalette: darkPalette(),
    modeToggle: false,
    pages: [
      { id: uid(), name: 'Page 1', title: 'Title 1', zones: zonesFromPreset('summary'), layout: 'summary' },
      { id: uid(), name: 'Page 2', title: 'Title 2', zones: zonesFromPreset('summary'), layout: 'summary' },
      { id: uid(), name: 'Page 3', title: 'Title 3', zones: zonesFromPreset('statement'), layout: 'statement' },
    ],
  };
}

export const isLayout = (v: any): v is LayoutConfig => !!v && Array.isArray(v.pages) && v.pages.length > 0 && typeof v.width === 'number' && !!v.palette;

/** Fill in fields added since a layout was saved, so older layout files still open. */
export function upgradeConfig(raw: any): LayoutConfig {
  const d = defaultConfig();
  const scheme: ColorScheme = raw?.scheme === 'dark' ? 'dark' : 'light';
  return {
    ...d,
    ...raw,
    nav: { ...d.nav, ...(raw?.nav ?? {}) },
    filterPanel: { ...d.filterPanel, ...(raw?.filterPanel ?? {}) },
    footer: { ...d.footer, ...(raw?.footer ?? {}) },
    cards: { ...d.cards, ...(raw?.cards ?? {}) },
    text: { ...d.text, ...(raw?.text ?? {}) },
    grid: { ...d.grid, ...(raw?.grid ?? {}) },
    scheme,
    palette: { ...schemePalette(scheme), ...(raw?.palette ?? {}) },
    altPalette: { ...schemePalette(otherScheme(scheme)), ...(raw?.altPalette ?? {}) },
    optionGroups: Array.isArray(raw?.optionGroups) ? raw.optionGroups : d.optionGroups,
    headerSlicers: Array.isArray(raw?.headerSlicers) ? raw.headerSlicers : d.headerSlicers,
  };
}

/** Safe file/folder name for exports. */
export const fileName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '').trim() || 'Report';
