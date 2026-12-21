import { useState } from 'react';

import { NAV_WIDTH, SLICER_WIDTH } from '../layout';
import { COLOR_SCHEMES, DEFAULT_TEXT, NAV_FRAMES, schemePalette, setScheme, uid, type LayoutConfig, type Palette } from '../model';
import { paletteFromTheme } from '../export/theme';
import { ColorField, Field, Lines, NumberInput, Section, Segmented, Text, Toggle } from './controls';
import { FrameIcon } from './FrameIcon';

export type SetConfig = (fn: (d: LayoutConfig) => void) => void;

interface Props {
  c: LayoutConfig;
  set: SetConfig;
  paneOpen: boolean;
  onPaneOpen: (open: boolean) => void;
  /** An uploaded Power BI theme the export builds on (null: the built-in theme). */
  baseTheme: Record<string, any> | null;
  onBaseTheme: (t: Record<string, any> | null) => void;
}

const PALETTE_FIELDS: { key: Exclude<keyof Palette, 'data'>; label: string }[] = [
  { key: 'page', label: 'Page background' },
  { key: 'panel', label: 'Cards & panels' },
  { key: 'cardBorder', label: 'Card outline' },
  { key: 'activeFill', label: 'Active button fill' },
  { key: 'activeBorder', label: 'Active button border' },
  { key: 'activeInk', label: 'Active button text' },
  { key: 'navBorder', label: 'Navigation button border' },
  { key: 'border', label: 'Control border' },
  { key: 'hover', label: 'Button hover' },
  { key: 'tabFill', label: 'Inactive folder tab' },
  { key: 'ink', label: 'Text' },
  { key: 'inkMuted', label: 'Secondary text' },
  { key: 'kpiInk', label: 'KPI title & value' },
  { key: 'divider', label: 'Header line' },
  { key: 'tableHeader', label: 'Table header' },
  { key: 'tableHeaderInk', label: 'Table header text' },
  { key: 'accent', label: 'Accent (header underline)' },
  { key: 'band', label: 'Banded rows' },
  { key: 'gridline', label: 'Gridlines' },
  { key: 'good', label: 'Favorable' },
  { key: 'bad', label: 'Unfavorable' },
];

const OPTION_PRESETS = [
  { label: '+ Unit of measure', group: { label: 'Unit of Measure', options: ['Units', 'Cases', 'Pallets'] } },
  { label: '+ Comparison', group: { label: 'Compare To', options: ['vs. PY', 'vs. Target'] } },
  { label: '+ Currency', group: { label: 'Currency', options: ['USD', 'EUR'] } },
];

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

/** Change the grid resolution while keeping every zone where it was. */
function rescale(d: LayoutConfig, axis: 'cols' | 'rows', to: number) {
  const from = d.grid[axis];
  const k = to / from;
  d.grid[axis] = to;
  for (const p of d.pages)
    for (const z of p.zones) {
      if (axis === 'cols') {
        z.col = Math.round(z.col * k);
        z.w = Math.max(1, Math.round(z.w * k));
      } else {
        z.row = Math.round(z.row * k);
        z.h = Math.max(1, Math.round(z.h * k));
      }
    }
}

export function Sidebar({ c, set, paneOpen, onPaneOpen, baseTheme, onBaseTheme }: Props) {
  const [themeError, setThemeError] = useState<string | null>(null);
  const panelFrame = c.nav.frame === 'filterPanel';
  const hiddenPane = c.filterPanel.show && !panelFrame;

  const uploadTheme = async (file: File) => {
    try {
      const t = JSON.parse(await file.text());
      if (!t || typeof t !== 'object' || Array.isArray(t)) throw new Error('not a theme');
      setThemeError(null);
      onBaseTheme(t);
      set((d) => void (d.palette = paletteFromTheme(t, d.palette)));
    } catch {
      setThemeError("That file isn't a Power BI theme (JSON).");
    }
  };

  return (
    <div className="side-body">
      <Section title="Report">
        <Field label="Report name">
          <Text value={c.reportName} onChange={(v) => set((d) => void (d.reportName = v))} />
        </Field>
        <Field label="Subtitle" hint="Shown under every page title, e.g. a date or period.">
          <Text value={c.subtitle} onChange={(v) => set((d) => void (d.subtitle = v))} />
        </Field>
        <Toggle label="Light / dark switch in the report (☀ / ☾ button)" checked={c.modeToggle} onChange={(v) => set((d) => void (d.modeToggle = v))} />
        <p className="hint">Adds the switch button to the header. Define each mode's colours under Colors; the report opens in the mode shown on the canvas.</p>
        <Field label="Page size">
          <Segmented
            value={`${c.width}x${c.height}`}
            options={[
              { value: '1920x1080', label: '1920 × 1080' },
              { value: '1280x720', label: '1280 × 720' },
            ]}
            onChange={(v) =>
              set((d) => {
                const [w, h] = v.split('x').map(Number);
                d.width = w;
                d.height = h;
              })
            }
          />
        </Field>
        <Field label="Logo" hint={c.logo ? 'Custom logo. Stays in this browser.' : 'Built-in mark. Upload a PNG or SVG to replace it.'}>
          <div className="row">
            <label className="btn small">
              {c.logo ? 'Replace…' : 'Upload…'}
              <input
                type="file"
                accept="image/png,image/svg+xml,image/jpeg"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const url = await readImage(file);
                    set((d) => void (d.logo = url));
                  }
                  e.target.value = '';
                }}
              />
            </label>
            {c.logo && (
              <>
                <img src={c.logo} alt="" className="logo-thumb" />
                <button className="btn small ghost" onClick={() => set((d) => void (d.logo = null))}>
                  Use built-in mark
                </button>
              </>
            )}
          </div>
        </Field>
        <Field label="Logo size">
          <Segmented value={c.logoScale} options={[75, 100, 125, 150].map((v) => ({ value: v, label: `${v}%` }))} onChange={(v) => set((d) => void (d.logoScale = v))} />
        </Field>
      </Section>

      <Section title="Header">
        <Field label="Slicer width" hint="Report pixels at 1920 wide. Slicer height follows the slicer text size (Text sizes).">
          <NumberInput value={c.slicerWidth} min={SLICER_WIDTH.min} max={SLICER_WIDTH.max} step={10} onChange={(v) => set((d) => void (d.slicerWidth = v))} />
        </Field>
        <Field label="Header slicers" hint="One per line, right-aligned. Up to 4.">
          <Lines value={c.headerSlicers} max={4} onChange={(v) => set((d) => void (d.headerSlicers = v))} />
        </Field>
        <Toggle label="Hidden filter pane (funnel, top right)" checked={hiddenPane} disabled={panelFrame} onChange={(v) => set((d) => void (d.filterPanel.show = v))} />
        <Toggle label="Show the filter pane (as if the funnel were clicked)" checked={paneOpen && hiddenPane} disabled={!hiddenPane} onChange={onPaneOpen} />
        <div className="row">
          <Field label="Filter slicers" hint="1 to 12, in the hidden pane or the Filter panel frame's left panel.">
            <NumberInput value={c.filterPanel.slots} min={1} max={12} onChange={(v) => set((d) => void (d.filterPanel.slots = Math.max(1, Math.min(12, Math.round(v)))))} />
          </Field>
          <Field label="Pane columns" hint={`Grows left: ${Math.min(c.filterPanel.cols, c.filterPanel.slots)} × ${Math.ceil(c.filterPanel.slots / Math.max(1, Math.min(c.filterPanel.cols, c.filterPanel.slots)))}`}>
            <NumberInput value={c.filterPanel.cols} min={1} max={6} onChange={(v) => set((d) => void (d.filterPanel.cols = Math.max(1, Math.min(6, Math.round(v)))))} />
          </Field>
        </div>
      </Section>

      <Section title="Navigation">
        <div className="frames">
          {NAV_FRAMES.map((fr) => (
            <button key={fr.value} className={`frame-pick${c.nav.frame === fr.value ? ' on' : ''}`} title={fr.description} onClick={() => set((d) => void (d.nav.frame = fr.value))}>
              <FrameIcon frame={fr.value} />
              {fr.label}
            </button>
          ))}
        </div>
        <p className="hint">{NAV_FRAMES.find((f) => f.value === c.nav.frame)?.description}.</p>
        {(c.nav.frame === 'sidebar' || c.nav.frame === 'floating') && (
          <div className="row">
            <Field label="Heading">
              <Text value={c.nav.label} placeholder="(none)" onChange={(v) => set((d) => void (d.nav.label = v))} />
            </Field>
            <Field label="Width">
              <NumberInput value={c.nav.width} min={NAV_WIDTH.min} max={NAV_WIDTH.max} onChange={(v) => set((d) => void (d.nav.width = v))} />
            </Field>
          </div>
        )}
        <p className="hint">Page buttons come from the page list. Option groups hold dynamic selectors such as unit of measure, comparison or currency, and export as button slicers.</p>
        {c.optionGroups.map((g, gi) => (
          <div key={g.id} className="group-card">
            <div className="row">
              <Text value={g.label} onChange={(v) => set((d) => void (d.optionGroups[gi].label = v))} />
              <button className="btn small ghost" title="Remove group" onClick={() => set((d) => void d.optionGroups.splice(gi, 1))}>
                ✕
              </button>
            </div>
            <Lines
              value={g.options}
              max={6}
              rows={Math.max(2, g.options.length)}
              onChange={(v) =>
                set((d) => {
                  d.optionGroups[gi].options = v;
                  d.optionGroups[gi].active = Math.min(d.optionGroups[gi].active, Math.max(0, v.length - 1));
                })
              }
            />
            {g.options.length > 1 && (
              <Field label="Selected by default">
                <select className="input" value={g.active} onChange={(e) => set((d) => void (d.optionGroups[gi].active = Number(e.target.value)))}>
                  {g.options.map((o, i) => (
                    <option key={i} value={i}>
                      {o}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>
        ))}
        <div className="row wrap">
          {OPTION_PRESETS.map((p) => (
            <button key={p.label} className="btn small" onClick={() => set((d) => void d.optionGroups.push({ id: uid(), ...p.group, options: [...p.group.options], active: 0 }))}>
              {p.label}
            </button>
          ))}
        </div>
        <Toggle label="Clear All Slicers/Filters button" checked={c.clearButton} onChange={(v) => set((d) => void (d.clearButton = v))} />
      </Section>

      <Section title="Cards" defaultOpen={false}>
        <Field label="Corner radius">
          <Segmented value={c.cards.radius} options={[0, 4, 8, 10, 12].map((v) => ({ value: v, label: String(v) }))} onChange={(v) => set((d) => void (d.cards.radius = v))} />
        </Field>
        <Toggle label="Drop shadow" checked={c.cards.shadow} onChange={(v) => set((d) => void (d.cards.shadow = v))} />
        <p className="hint">Standard: page-coloured outline, radius 10, outer grey shadow at 60% (blur 5, distance 5).</p>
        <Toggle label="Bake card shells into the background" checked={c.cards.bakeShells} onChange={(v) => set((d) => void (d.cards.bakeShells = v))} />
        <p className="hint">Off by default: each visual draws its own card.</p>
      </Section>

      <Section title="Text sizes" defaultOpen={false}>
        <p className="hint">Points at 1920 × 1080, as in Power BI. At 1280 × 720 every size is ×10/14 (14pt visual text → 10pt, 36pt title → 25.7pt).</p>
        <div className="grid2">
          {(
            [
              ['pageTitle', 'Page title', 12, 48],
              ['subtitle', 'Subtitle', 8, 28],
              ['slicer', 'Slicer text', 8, 20],
              ['kpiTitle', 'KPI title', 10, 40],
              ['kpiValue', 'KPI value', 14, 60],
              ['kpiRef', 'Comparison lines', 8, 24],
              ['visualTitle', 'Chart titles', 8, 28],
              ['value', 'Visual text', 8, 24],
            ] as const
          ).map(([k, l, min, max]) => (
            <Field key={k} label={l}>
              <NumberInput value={c.text[k]} min={min} max={max} onChange={(v) => set((d) => void (d.text[k] = v))} />
            </Field>
          ))}
        </div>
        <button className="btn small ghost" onClick={() => set((d) => void (d.text = { ...DEFAULT_TEXT }))}>
          Reset text sizes
        </button>
      </Section>

      <Section title="Colors" defaultOpen={false}>
        <Field label="Theme file" hint={baseTheme ? 'The export builds on this theme; its colours were loaded into the mode below.' : 'Built-in theme. Upload a Power BI theme (.json) to build on it instead.'}>
          <div className="row wrap">
            <label className="btn small">
              {baseTheme ? 'Replace theme…' : 'Upload theme…'}
              <input
                type="file"
                accept=".json,application/json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void uploadTheme(f);
                  e.target.value = '';
                }}
              />
            </label>
            {baseTheme && (
              <>
                <span className="hint theme-name">{String(baseTheme.name ?? 'Uploaded theme')}</span>
                <button
                  className="btn small ghost"
                  onClick={() => {
                    onBaseTheme(null);
                    set((d) => void (d.palette = schemePalette(d.scheme)));
                  }}
                >
                  Use built-in theme
                </button>
              </>
            )}
          </div>
          {themeError && <p className="warn">{themeError}</p>}
        </Field>
        <Field label="Mode" hint={COLOR_SCHEMES.find((o) => o.value === c.scheme)?.description}>
          <Segmented value={c.scheme} options={COLOR_SCHEMES.map((o) => ({ value: o.value, label: o.label }))} onChange={(v) => set((d) => setScheme(d, v))} />
        </Field>
        <p className="hint">Editing the {c.scheme} colours; the canvas shows them and the export uses them.</p>
        {PALETTE_FIELDS.map((f) => (
          <ColorField key={f.key} label={f.label} value={c.palette[f.key]} onChange={(v) => set((d) => void (d.palette[f.key] = v))} />
        ))}
        <Field label="Data colors (theme order)">
          <div className="swatches">
            {c.palette.data.map((col, i) => (
              <label key={i} className="swatch" style={{ background: col }} title={col}>
                <input type="color" value={col} onChange={(e) => set((d) => void (d.palette.data[i] = e.target.value.toUpperCase()))} />
              </label>
            ))}
          </div>
        </Field>
        <button className="btn small ghost" onClick={() => set((d) => void (d.palette = schemePalette(d.scheme)))}>
          Reset to {COLOR_SCHEMES.find((o) => o.value === c.scheme)?.label} palette
        </button>
      </Section>

      <Section title="Footer & grid" defaultOpen={false}>
        <Toggle label="Filter context callout" checked={c.footer.show} onChange={(v) => set((d) => void (d.footer.show = v))} />
        {c.footer.show && (
          <Field label="Callout text" hint="Exported as a text box. Replace it with a measure that lists the active filters.">
            <Text value={c.footer.text} onChange={(v) => set((d) => void (d.footer.text = v))} />
          </Field>
        )}
        <div className="row">
          <Field label="Columns">
            <Segmented value={c.grid.cols} options={[12, 24].map((v) => ({ value: v, label: String(v) }))} onChange={(v) => set((d) => rescale(d, 'cols', v))} />
          </Field>
          <Field label="Rows">
            <Segmented value={c.grid.rows} options={[8, 12, 16].map((v) => ({ value: v, label: String(v) }))} onChange={(v) => set((d) => rescale(d, 'rows', v))} />
          </Field>
        </div>
        <Field label="Gap (px at 1920)">
          <NumberInput value={c.grid.gap} min={4} max={32} onChange={(v) => set((d) => void (d.grid.gap = v))} />
        </Field>
      </Section>
    </div>
  );
}
