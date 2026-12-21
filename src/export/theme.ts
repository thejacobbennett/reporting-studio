import { textScale, type LayoutConfig, type Palette } from '../model';

type Obj = Record<string, any>;

/** Deep merge: objects merge key by key; arrays and values from `over` win. */
export function merge(base: Obj, over: Obj): Obj {
  const out: Obj = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) ? merge(base[k], v) : v;
  return out;
}

/**
 * Power BI report theme built from the layout: colours, text sizes, card corners and shadow,
 * and the active-button colours. With `base`, the layout's settings are merged on top of it.
 */
export function buildTheme(c: LayoutConfig, base?: Obj | null): Obj {
  const p = c.palette;
  const solid = (color: string) => ({ solid: { color } });
  const font = "'Segoe UI', wf_segoe-ui_normal, helvetica, arial, sans-serif";
  const k = textScale(c.width);
  const pt = (v: number) => Math.round(v * k * 10) / 10;
  const own: Obj = {
    name: `${c.reportName} Theme`,
    dataColors: p.data,
    foreground: p.ink,
    foregroundNeutralSecondary: p.inkMuted,
    background: p.panel,
    backgroundLight: p.band,
    backgroundNeutral: p.border,
    tableAccent: p.accent,
    good: p.good,
    bad: p.bad,
    neutral: p.inkMuted,
    textClasses: {
      callout: { fontSize: pt(c.text.kpiValue), fontFace: font, color: p.kpiInk },
      title: { fontSize: pt(c.text.visualTitle), fontFace: font, color: p.ink },
      header: { fontSize: pt(c.text.visualTitle), fontFace: font, color: p.ink },
      label: { fontSize: pt(c.text.value), fontFace: font, color: p.ink },
    },
    visualStyles: {
      '*': {
        '*': {
          background: [{ show: true, color: solid(p.panel), transparency: 0 }],
          border: [{ show: true, color: solid(p.cardBorder), radius: c.cards.radius }],
          dropShadow: [{ show: c.cards.shadow, preset: 'Custom', color: solid(p.shadow), transparency: 60, position: 'Outer', shadowBlur: 5, shadowDistance: 5, angle: 90 }],
          title: [{ show: true, fontColor: solid(p.ink), fontSize: pt(c.text.visualTitle), fontFamily: font }],
          visualHeader: [{ show: false }],
        },
      },
      page: { '*': { background: [{ color: solid(p.page), transparency: 0 }], outspace: [{ color: solid(p.page) }] } },
      textbox: { '*': { background: [{ show: false }], border: [{ show: false }], dropShadow: [{ show: false }] } },
      shape: { '*': { background: [{ show: false }], border: [{ show: false }], dropShadow: [{ show: false }] } },
      image: { '*': { background: [{ show: false }], border: [{ show: false }], dropShadow: [{ show: false }] } },
      actionButton: { '*': { background: [{ show: false }], border: [{ show: false }], dropShadow: [{ show: false }] } },
      slicer: {
        '*': {
          background: [{ show: false }],
          border: [{ show: false }],
          dropShadow: [{ show: false }],
          header: [{ fontColor: solid(p.ink), textSize: pt(c.text.slicer) }],
          items: [{ fontColor: solid(p.ink), textSize: pt(c.text.slicer) }],
        },
      },
      pivotTable: { '*': { columnHeaders: [{ backColor: solid(p.tableHeader), fontColor: solid(p.tableHeaderInk) }], values: [{ backColorSecondary: solid(p.band) }] } },
      tableEx: { '*': { columnHeaders: [{ backColor: solid(p.tableHeader), fontColor: solid(p.tableHeaderInk) }], values: [{ backColorSecondary: solid(p.band) }] } },
    },
  };
  return base ? merge(base, own) : own;
}

/** Colours from an uploaded Power BI theme, onto a palette (only what the theme sets). */
export function paletteFromTheme(t: Obj, into: Palette): Palette {
  const color = (v: any) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : undefined);
  const page = color(t.visualStyles?.page?.['*']?.background?.[0]?.color?.solid?.color);
  const data: string[] = Array.isArray(t.dataColors) ? t.dataColors.map(color).filter((v: string | undefined): v is string => !!v) : [];
  return {
    ...into,
    ...(page ? { page, cardBorder: page } : {}),
    ...(color(t.background) ? { panel: color(t.background)! } : {}),
    ...(color(t.foreground) ? { ink: color(t.foreground)! } : {}),
    ...(color(t.tableAccent) ? { accent: color(t.tableAccent)! } : {}),
    ...(color(t.good) ? { good: color(t.good)! } : {}),
    ...(color(t.bad) ? { bad: color(t.bad)! } : {}),
    data: data.length ? [...data, ...into.data].slice(0, Math.max(8, data.length)) : into.data,
  };
}
