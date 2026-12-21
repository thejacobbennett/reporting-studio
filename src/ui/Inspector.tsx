import { useEffect, useState } from 'react';

import { clampZone, filterSlotLabel, frame, frameTargets, isSlotId, NAV_WIDTH, navWidthAdjustable, overlaps, parseSlotId, SLICER_WIDTH } from '../layout';
import { CHART_LABELS, isGenericTitle, nextTitle, PRESETS, uid, ZONE_LABELS, zonesFromPreset, type ChartType, type LayoutConfig, type Zone, type ZoneKind } from '../model';
import { Field, NumberInput, Section, Segmented, Text } from './controls';
import type { SetConfig } from './Sidebar';

interface Props {
  c: LayoutConfig;
  pageIndex: number;
  selected: string | null;
  set: SetConfig;
  onSelect: (id: string | null) => void;
}

const KIND_TITLES = {
  header: 'Header slicer',
  filter: 'Filter slicer',
  navigator: 'Page navigation',
  option: 'Option group',
  clearButton: 'Clear slicers button',
  filterButton: 'Filter pane button',
  modeToggle: 'Light / dark switch',
} as const;

/** A selected shell element: its label and the sizes it follows. */
function ShellInspector({ c, pageIndex, id, set, onSelect }: { c: LayoutConfig; pageIndex: number; id: string; set: SetConfig; onSelect: (id: string | null) => void }) {
  const t = parseSlotId(id);
  const target = frameTargets(c, frame(c, pageIndex), true).find((x) => x.id === id);
  if (!t || !target)
    return (
      <Section title="Selected element">
        <p className="hint">This element is no longer on the page.</p>
        <button className="btn small ghost" onClick={() => onSelect(null)}>
          Clear selection
        </button>
      </Section>
    );
  const i = t.index ?? 0;
  return (
    <Section title={KIND_TITLES[t.kind]}>
      {t.kind === 'header' && (
        <Field label="Label">
          <Text value={c.headerSlicers[i] ?? ''} onChange={(v) => set((d) => void (d.headerSlicers[i] = v))} />
        </Field>
      )}
      {t.kind === 'filter' && (
        <Field label="Label">
          <Text
            value={c.filterPanel.labels?.[i] ?? ''}
            placeholder={filterSlotLabel(i)}
            onChange={(v) =>
              set((d) => {
                const labels = (d.filterPanel.labels ??= []);
                while (labels.length <= i) labels.push('');
                labels[i] = v;
              })
            }
          />
        </Field>
      )}
      {t.kind === 'option' && c.optionGroups[i] && (
        <Field label="Group label" hint="Edit the options under Design › Navigation.">
          <Text value={c.optionGroups[i].label} onChange={(v) => set((d) => void (d.optionGroups[i].label = v))} />
        </Field>
      )}
      {target.resize === 'slicerWidth' && (
        <Field label="Width (all header slicers)" hint="Or drag the handle on the slicer's left edge.">
          <NumberInput value={c.slicerWidth} min={SLICER_WIDTH.min} max={SLICER_WIDTH.max} step={10} onChange={(v) => set((d) => void (d.slicerWidth = v))} />
        </Field>
      )}
      {target.resize === 'navWidth' && (
        <Field label="Navigation panel width" hint="Or drag the handle on the element's right edge.">
          <NumberInput value={c.nav.width} min={NAV_WIDTH.min} max={NAV_WIDTH.max} onChange={(v) => set((d) => void (d.nav.width = v))} />
        </Field>
      )}
      {!target.resize && (
        <p className="hint">
          {['navigator', 'option', 'clearButton'].includes(t.kind) && !navWidthAdjustable(c)
            ? "This frame's left panel has a fixed width. Choose a Sidebar or Floating frame on the Design tab to resize it."
            : "This element's size comes from the frame. Change it on the Design tab."}
        </p>
      )}
    </Section>
  );
}

export function Inspector({ c, pageIndex, selected, set, onSelect }: Props) {
  const page = c.pages[pageIndex];
  const zi = page.zones.findIndex((z) => z.id === selected);
  const zone = zi >= 0 ? page.zones[zi] : null;
  const setZone = (fn: (z: Zone) => void) =>
    set((d) => {
      const z = d.pages[pageIndex].zones[zi];
      fn(z);
      d.pages[pageIndex].zones[zi] = clampZone(d, z);
    });
  // A zone still carrying a generic title follows its new type: "KPI Card 2" → "Metric Trend 3".
  const retitle = (z: Zone) => {
    if (isGenericTitle(z.title)) z.title = nextTitle(page.zones.filter((o) => o.id !== z.id), z);
  };

  const f = frame(c, pageIndex);
  const lastSlot = f.slots.filter((s) => s.kind === 'navigator' || s.kind === 'optionGroup').at(-1);
  const clear = f.slots.find((s) => s.kind === 'clearButton');
  const navOverflow = !!f.nav && !!lastSlot && lastSlot.y + lastSlot.h > (clear ? clear.y : f.nav.y + f.nav.h);
  const rowOverflow =
    !f.nav &&
    f.slots.some((a) => (a.kind === 'navigator' || a.kind === 'optionGroup') && f.slots.some((b) => b !== a && (b.kind === 'optionGroup' || b.kind === 'clearButton') && a.x < b.x + b.w && b.x < a.x + a.w && a.y === b.y));
  const clashes = page.zones.filter((a, i) => page.zones.some((b, j) => j !== i && overlaps(a, b)));

  const [tab, setTab] = useState<'zone' | 'page'>('page');
  useEffect(() => {
    if (selected) setTab('zone');
  }, [selected]);

  const current = PRESETS.find((p) => p.key === page.layout);
  const applyLayout = (key: string) => {
    set((d) => {
      d.pages[pageIndex].zones = zonesFromPreset(key, d.grid).map((z) => clampZone(d, z));
      d.pages[pageIndex].layout = key;
    });
    onSelect(null);
  };

  return (
    <aside className="inspector">
      <div className="side-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'zone'} className={tab === 'zone' ? 'on' : ''} onClick={() => setTab('zone')}>
          {zone ? 'Selected zone' : isSlotId(selected) ? 'Selected element' : 'Zones'}
        </button>
        <button role="tab" aria-selected={tab === 'page'} className={tab === 'page' ? 'on' : ''} onClick={() => setTab('page')}>
          Page & template
        </button>
      </div>

      {tab === 'zone' && isSlotId(selected) && <ShellInspector c={c} pageIndex={pageIndex} id={selected} set={set} onSelect={onSelect} />}
      {tab === 'zone' && !isSlotId(selected) && zone && (
        <Section title="Selected zone">
          <Field label="Type">
            <select
              className="input"
              value={zone.kind}
              onChange={(e) =>
                setZone((z) => {
                  z.kind = e.target.value as ZoneKind;
                  if (z.kind === 'chart' && !z.chart) z.chart = 'columnChart';
                  retitle(z);
                })
              }
            >
              {Object.entries(ZONE_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          {zone.kind === 'chart' && (
            <Field label="Chart">
              <select
                className="input"
                value={zone.chart ?? 'columnChart'}
                onChange={(e) =>
                  setZone((z) => {
                    z.chart = e.target.value as ChartType;
                    retitle(z);
                  })
                }
              >
                {Object.entries(CHART_LABELS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {zone.kind === 'kpi' && (
            <Field label="Card style">
              <Segmented
                value={zone.kpiStyle ?? 'standard'}
                options={[
                  { value: 'standard', label: 'Standard (PY / Target)' },
                  { value: 'simple', label: 'Simple (label + value)' },
                ]}
                onChange={(v) => setZone((z) => void (z.kpiStyle = v))}
              />
            </Field>
          )}
          <Field label={zone.kind === 'text' ? 'Text' : zone.kind === 'kpi' && zone.kpiStyle === 'simple' ? 'Label' : 'Title'}>
            <Text value={zone.title} onChange={(v) => setZone((z) => void (z.title = v))} />
          </Field>
          <div className="grid4">
            {(['col', 'row', 'w', 'h'] as const).map((k) => (
              <Field key={k} label={{ col: 'Column', row: 'Row', w: 'Width', h: 'Height' }[k]}>
                <NumberInput value={zone[k]} min={k === 'w' || k === 'h' ? 1 : 0} onChange={(v) => setZone((z) => void (z[k] = v))} />
              </Field>
            ))}
          </div>
          <div className="row">
            <button
              className="btn small"
              onClick={() => {
                const id = uid();
                set((d) => void d.pages[pageIndex].zones.push(clampZone(d, { ...zone, id, row: zone.row + zone.h })));
                onSelect(id);
              }}
            >
              Duplicate
            </button>
            <button
              className="btn small danger"
              onClick={() => {
                set((d) => void d.pages[pageIndex].zones.splice(zi, 1));
                onSelect(null);
              }}
            >
              Delete
            </button>
          </div>
          <p className="hint">Drag to move, use the handles to resize. Arrow keys move the zone, Shift + arrows resize it, Delete removes it.</p>
        </Section>
      )}
      {tab === 'zone' && !isSlotId(selected) && !zone && (
        <Section title="Zones">
          <p className="hint">Drag across empty space on the canvas to draw a zone, or click a zone to edit it. Click a header slicer, navigation or button to see its settings.</p>
          <ul className="zone-list">
            {page.zones.map((z) => (
              <li key={z.id}>
                <button onClick={() => onSelect(z.id)}>
                  <span className={`kind k-${z.kind}`}>{ZONE_LABELS[z.kind]}</span>
                  {z.title}
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {tab === 'page' && (
        <Section title="Page">
          <Field label="Navigation label">
            <Text value={page.name} onChange={(v) => set((d) => void (d.pages[pageIndex].name = v))} />
          </Field>
          <Field label="Page title">
            <Text value={page.title} onChange={(v) => set((d) => void (d.pages[pageIndex].title = v))} />
          </Field>
          <div className="layout-picker">
            <div className="field-label">Template</div>
            <p className="hint">
              {current && (
                <>
                  <strong>{current.label}</strong>: {current.description}.{' '}
                </>
              )}
              {current ? "Picking another replaces this page's zones." : "Pick a template to replace this page's zones."}
            </p>
            {[0].map((group) => (
              <div key={group}>
                <div className="layout-thumbs">
                  {PRESETS.filter((p) => p.zones.length).map((p) => (
                    <button key={p.key} className={`layout-thumb${page.layout === p.key ? ' current' : ''}`} aria-pressed={page.layout === p.key} title={`${p.label}: ${p.description}`} onClick={() => applyLayout(p.key)}>
                      <LayoutThumb zones={p.zones} />
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <button className="btn small ghost" onClick={() => applyLayout('blank')}>
              Clear page (blank template)
            </button>
          </div>
          <button
            className="btn small"
            disabled={c.pages.length < 2}
            onClick={() =>
              set((d) => {
                const src = d.pages[pageIndex].zones;
                d.pages.forEach((p, i) => {
                  if (i === pageIndex) return;
                  p.zones = src.map((z) => ({ ...z, id: uid() }));
                  p.layout = d.pages[pageIndex].layout;
                });
              })
            }
          >
            Use this template on all pages
          </button>
        </Section>
      )}

      {(navOverflow || rowOverflow || clashes.length > 0) && (
        <Section title="Checks">
          {navOverflow && <p className="warn">The navigation panel is full. Remove a page or an option, or shorten the groups.</p>}
          {rowOverflow && <p className="warn">The page tabs and option groups overlap. Use fewer pages or options, or switch to the sidebar.</p>}
          {clashes.length > 0 && <p className="warn">Overlapping zones: {clashes.map((z) => z.title).join(', ')}.</p>}
        </Section>
      )}
    </aside>
  );
}

/** Miniature of a preset on the 24 × 12 grid. */
export function LayoutThumb({ zones }: { zones: Pick<Zone, 'kind' | 'col' | 'row' | 'w' | 'h'>[] }) {
  return (
    <svg viewBox="0 0 24 12" aria-hidden>
      {zones.map((z, i) => (
        <rect key={i} x={z.col + 0.25} y={z.row + 0.25} width={z.w - 0.5} height={z.h - 0.5} rx={0.4} className={`t-${z.kind}`} />
      ))}
    </svg>
  );
}
