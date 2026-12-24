import { lightPalette } from '../model';
import { prop, type LoadedReport, type ReportPage, type ReportVisual } from './load';

export type Status = 'pass' | 'warn' | 'fail' | 'na';

export interface Finding {
  page: string;
  visual?: string;
  message: string;
}

export type Category = 'Theme' | 'Layout' | 'Cards' | 'Navigation' | 'Naming & accessibility';
export const CATEGORIES: Category[] = ['Theme', 'Layout', 'Cards', 'Navigation', 'Naming & accessibility'];

export interface CheckResult {
  id: string;
  category: Category;
  title: string;
  why: string;
  status: Status;
  summary: string;
  findings: Finding[];
}

export interface Scorecard {
  score: number;
  results: CheckResult[];
  byCategory: Record<Category, { score: number; count: number }>;
}

/** The standard a report is checked against; defaults to the studio's house style. */
export interface Standard {
  /** Data colours, in theme order. */
  data: string[];
  /** Page background colour. */
  page: string;
  width: number;
  height: number;
}

export const DEFAULT_STANDARD: Standard = { data: lightPalette().data, page: lightPalette().page, width: 1920, height: 1080 };

const DECORATIVE = new Set(['shape', 'basicShape', 'image', 'textbox', 'actionButton', 'pageNavigator', 'bookmarkNavigator', 'group', 'unknown']);
const isContent = (v: ReportVisual) => !DECORATIVE.has(v.type) && !v.isGroup && v.w >= 100 && v.h >= 60;
/** Content drawn on a card (slicers sit on the page without one). */
const isCard = (v: ReportVisual) => isContent(v) && !/slicer/i.test(v.type);
const visibleOn = (p: ReportPage) => p.visuals.filter((v) => !v.hidden && !v.isGroup);
const label = (v: ReportVisual) => String(prop(v.container, 'title', 'text') ?? `${v.type} ${v.name.slice(0, 8)}`);
const norm = (c: unknown) => String(c ?? '').toUpperCase();

function verdict(bad: number, total: number, failAt = 0.5): Status {
  if (total === 0) return 'na';
  if (bad === 0) return 'pass';
  return bad / total >= failAt ? 'fail' : 'warn';
}

/** A container property, falling back to the custom theme's visualStyles defaults. */
function effective(r: LoadedReport, v: ReportVisual, object: string, name: string): any {
  const own = prop(v.container, object, name);
  if (own !== undefined) return own;
  const styles = r.theme?.visualStyles;
  for (const key of [v.type, '*']) {
    const val = styles?.[key]?.['*']?.[object]?.[0]?.[name];
    if (val !== undefined) return typeof val === 'object' && val?.solid ? val.solid.color : val;
  }
  return undefined;
}

type Check = Omit<CheckResult, 'status' | 'summary' | 'findings'> & {
  run: (r: LoadedReport, pages: ReportPage[], std: Standard) => Pick<CheckResult, 'status' | 'summary' | 'findings'>;
};

const CHECKS: Check[] = [
  {
    id: 'theme-custom',
    category: 'Theme',
    title: 'Custom theme applied',
    why: 'A shared theme keeps fonts, colours and card styling consistent without per-visual formatting.',
    run: (r) =>
      r.themeName
        ? { status: 'pass', summary: `Uses custom theme "${r.themeName}".`, findings: [] }
        : { status: 'fail', summary: 'No custom theme. The report uses a built-in Power BI theme.', findings: [] },
  },
  {
    id: 'theme-colors',
    category: 'Theme',
    title: 'Standard data colours',
    why: 'Charts should lead with the standard palette so series colours mean the same thing across reports.',
    run: (r, _p, std) => {
      const data: string[] = (r.theme?.dataColors ?? []).map(norm);
      if (!r.theme) return { status: 'na', summary: 'No custom theme to inspect.', findings: [] };
      const want = std.data.slice(0, 3).map(norm);
      const missing = want.filter((c) => !data.slice(0, 6).includes(c));
      return missing.length
        ? { status: missing.length === want.length ? 'fail' : 'warn', summary: `Theme is missing ${missing.length} of the first ${want.length} standard data colours.`, findings: missing.map((c) => ({ page: 'Theme', message: `Missing ${c}` })) }
        : { status: 'pass', summary: 'Theme leads with the standard data colours.', findings: [] };
    },
  },
  {
    id: 'theme-background',
    category: 'Theme',
    title: 'Page background',
    why: 'A designed background (image or the standard page colour) frames the content and separates cards from the canvas.',
    run: (_r, pages, std) => {
      const bad = pages.filter((p) => {
        const image = p.objects.background?.[0]?.properties?.image;
        const color = norm(prop(p.objects, 'background', 'color'));
        return !image && color !== norm(std.page);
      });
      return { status: verdict(bad.length, pages.length), summary: `${pages.length - bad.length} of ${pages.length} pages use a background image or the standard colour.`, findings: bad.map((p) => ({ page: p.displayName, message: 'Plain default background.' })) };
    },
  },
  {
    id: 'layout-size',
    category: 'Layout',
    title: '16:9 page size',
    why: 'Fixed 16:9 pages (1280 × 720 or 1920 × 1080) render predictably in the service, in apps and when exported.',
    run: (_r, pages) => {
      const bad = pages.filter((p) => Math.abs(p.width / p.height - 16 / 9) > 0.01);
      return { status: verdict(bad.length, pages.length, 0.01), summary: `${pages.length - bad.length} of ${pages.length} pages are 16:9.`, findings: bad.map((p) => ({ page: p.displayName, message: `${p.width} × ${p.height}` })) };
    },
  },
  {
    id: 'layout-title',
    category: 'Layout',
    title: 'Page title in the header',
    why: 'Every page should say what it shows in the same place, top left.',
    run: (_r, pages) => {
      const bad = pages.filter((p) => !visibleOn(p).some((v) => v.type === 'textbox' && v.y < p.height * 0.14));
      return { status: verdict(bad.length, pages.length), summary: `${pages.length - bad.length} of ${pages.length} pages have a title text box in the header band.`, findings: bad.map((p) => ({ page: p.displayName, message: 'No text box in the top 14% of the page.' })) };
    },
  },
  {
    id: 'layout-bounds',
    category: 'Layout',
    title: 'Visuals on the page',
    why: 'Visuals that hang off the canvas are clipped or force scrolling.',
    run: (_r, pages) => {
      const findings: Finding[] = [];
      let total = 0;
      for (const p of pages)
        for (const v of visibleOn(p)) {
          total++;
          if (v.x < -1 || v.y < -1 || v.x + v.w > p.width + 1 || v.y + v.h > p.height + 1) findings.push({ page: p.displayName, visual: label(v), message: 'Extends past the page edge.' });
        }
      return { status: verdict(findings.length, total, 0.1), summary: findings.length ? `${findings.length} visuals extend past the page edge.` : 'All visuals sit inside the page.', findings };
    },
  },
  {
    id: 'layout-overlap',
    category: 'Layout',
    title: 'No overlapping content',
    why: 'Overlapping charts and tables hide data and confuse click targets.',
    run: (_r, pages) => {
      const findings: Finding[] = [];
      let total = 0;
      for (const p of pages) {
        const vs = visibleOn(p).filter(isContent);
        total += vs.length;
        for (let i = 0; i < vs.length; i++)
          for (let j = i + 1; j < vs.length; j++) {
            const a = vs[i];
            const b = vs[j];
            const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
            const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
            if (ox > 4 && oy > 4) findings.push({ page: p.displayName, visual: `${label(a)} / ${label(b)}`, message: 'Content visuals overlap.' });
          }
      }
      return { status: findings.length === 0 ? (total ? 'pass' : 'na') : findings.length > 2 ? 'fail' : 'warn', summary: findings.length ? `${findings.length} overlapping pairs.` : 'No content visuals overlap.', findings };
    },
  },
  {
    id: 'cards-corners',
    category: 'Cards',
    title: 'Rounded card border',
    why: 'Content sits on rounded cards in the standard style.',
    run: (r, pages) => {
      const findings: Finding[] = [];
      let total = 0;
      for (const p of pages)
        for (const v of visibleOn(p).filter(isCard)) {
          total++;
          const radius = Number(effective(r, v, 'border', 'radius') ?? 0);
          if (!(radius > 0)) findings.push({ page: p.displayName, visual: label(v), message: 'Square corners.' });
        }
      return { status: verdict(findings.length, total), summary: `${total - findings.length} of ${total} content visuals have rounded corners.`, findings };
    },
  },
  {
    id: 'cards-shadow',
    category: 'Cards',
    title: 'Card drop shadow',
    why: 'A soft shadow lifts cards off the page background.',
    run: (r, pages) => {
      const findings: Finding[] = [];
      let total = 0;
      for (const p of pages)
        for (const v of visibleOn(p).filter(isCard)) {
          total++;
          if (effective(r, v, 'dropShadow', 'show') !== true) findings.push({ page: p.displayName, visual: label(v), message: 'No drop shadow.' });
        }
      return { status: verdict(findings.length, total, 0.75), summary: `${total - findings.length} of ${total} content visuals have a shadow.`, findings };
    },
  },
  {
    id: 'nav-pages',
    category: 'Navigation',
    title: 'Page navigation',
    why: 'Multi-page reports need on-canvas navigation; the page tabs are hidden in apps.',
    run: (_r, pages) => {
      if (pages.length < 2) return { status: 'na', summary: 'Single-page report.', findings: [] };
      const hasNav = (p: ReportPage) =>
        visibleOn(p).some((v) => v.type === 'pageNavigator' || v.type === 'bookmarkNavigator' || (v.type === 'actionButton' && /PageNavigation|Bookmark/.test(String(prop(v.container, 'visualLink', 'type')))));
      const bad = pages.filter((p) => !hasNav(p));
      return { status: verdict(bad.length, pages.length), summary: `${pages.length - bad.length} of ${pages.length} pages have navigation.`, findings: bad.map((p) => ({ page: p.displayName, message: 'No page navigator or navigation buttons.' })) };
    },
  },
  {
    id: 'nav-clear',
    category: 'Navigation',
    title: 'Clear filters button',
    why: 'Users should be able to reset every slicer in one click.',
    run: (_r, pages) => {
      const withSlicers = pages.filter((p) => visibleOn(p).some((v) => /slicer/i.test(v.type)));
      const bad = withSlicers.filter((p) => !visibleOn(p).some((v) => v.type === 'actionButton' && /ClearAllSlicers|Bookmark/.test(String(prop(v.container, 'visualLink', 'type')))));
      return { status: verdict(bad.length, withSlicers.length), summary: withSlicers.length ? `${withSlicers.length - bad.length} of ${withSlicers.length} pages with slicers have a clear button.` : 'No slicers.', findings: bad.map((p) => ({ page: p.displayName, message: 'Slicers but no clear-all button.' })) };
    },
  },
  {
    id: 'name-pages',
    category: 'Naming & accessibility',
    title: 'Page names',
    why: 'Default names like "Page 1" or "Duplicate of" tell the reader nothing.',
    run: (_r, pages) => {
      const bad = pages.filter((p) => /^(page \d+|duplicate of .*|untitled.*)$/i.test(p.displayName.trim()));
      return { status: verdict(bad.length, pages.length, 0.01), summary: `${pages.length - bad.length} of ${pages.length} pages have meaningful names.`, findings: bad.map((p) => ({ page: p.displayName, message: 'Default page name.' })) };
    },
  },
  {
    id: 'name-titles',
    category: 'Naming & accessibility',
    title: 'Visual titles',
    why: 'Every chart and table should have a plain-language title, not the auto-generated field list.',
    run: (_r, pages) => {
      const findings: Finding[] = [];
      let total = 0;
      for (const p of pages)
        for (const v of visibleOn(p).filter(isContent)) {
          if (/card|kpi|slicer/i.test(v.type)) continue;
          total++;
          const shown = prop(v.container, 'title', 'show');
          const text = prop(v.container, 'title', 'text');
          if (shown === false || !text) findings.push({ page: p.displayName, visual: v.type, message: shown === false ? 'Title hidden.' : 'Auto-generated title.' });
        }
      return { status: verdict(findings.length, total), summary: `${total - findings.length} of ${total} charts and tables have a custom title.`, findings };
    },
  },
  {
    id: 'name-alttext',
    category: 'Naming & accessibility',
    title: 'Alt text',
    why: 'Screen readers announce alt text; without it a visual is silent.',
    run: (_r, pages) => {
      const findings: Finding[] = [];
      let total = 0;
      for (const p of pages)
        for (const v of visibleOn(p).filter(isContent)) {
          total++;
          if (!prop(v.container, 'general', 'altText')) findings.push({ page: p.displayName, visual: label(v), message: 'No alt text.' });
        }
      return { status: verdict(findings.length, total, 0.75), summary: `${total - findings.length} of ${total} content visuals have alt text.`, findings };
    },
  },
];

export const CHECK_COUNT = CHECKS.length;
const POINTS: Record<Status, number> = { pass: 1, warn: 0.5, fail: 0, na: 0 };

export function runChecks(report: LoadedReport, std: Standard = DEFAULT_STANDARD): Scorecard {
  const pages = report.pages.filter((p) => !p.hidden);
  const results: CheckResult[] = CHECKS.map(({ run, ...meta }) => ({ ...meta, ...run(report, pages, std) }));
  const scored = (rs: CheckResult[]) => {
    const counted = rs.filter((x) => x.status !== 'na');
    return counted.length ? Math.round((100 * counted.reduce((s, x) => s + POINTS[x.status], 0)) / counted.length) : 100;
  };
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => {
    const rs = results.filter((x) => x.category === c);
    return [c, { score: scored(rs), count: rs.length }];
  })) as Scorecard['byCategory'];
  return { score: scored(results), results, byCategory };
}

const ICON: Record<Status, string> = { pass: 'PASS', warn: 'WARN', fail: 'FAIL', na: 'N/A' };

export function scorecardMarkdown(report: LoadedReport, card: Scorecard): string {
  const lines = [`# Standards check: ${report.name}`, '', `**Score: ${card.score}/100** · ${report.pages.length} pages · ${report.format.toUpperCase()} format`, '', 'Automated report metadata checks only; this score does not validate data, DAX, RLS or business correctness.', ''];
  for (const cat of CATEGORIES) {
    lines.push(`## ${cat} (${card.byCategory[cat].score}/100)`, '');
    for (const r of card.results.filter((x) => x.category === cat)) {
      lines.push(`- **${ICON[r.status]}** ${r.title}: ${r.summary}`);
      for (const f of r.findings.slice(0, 10)) lines.push(`  - ${f.page}${f.visual ? ` / ${f.visual}` : ''}: ${f.message}`);
      if (r.findings.length > 10) lines.push(`  - …and ${r.findings.length - 10} more`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
