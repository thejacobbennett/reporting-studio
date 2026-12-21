import { useCallback, useEffect, useRef, useState } from 'react';

import { download } from '../export/bundle';
import { clampZone } from '../layout';
import { COLOR_SCHEMES, defaultConfig, fileName, isLayout, setScheme, uid, upgradeConfig, zonesFromPreset, type LayoutConfig, type Zone } from '../model';
import { loadConfig, saveConfig, stored, persist } from '../store';
import { Canvas } from '../ui/Canvas';
import { Segmented, Toggle } from '../ui/controls';
import { ExportPanel } from '../ui/ExportPanel';
import { Inspector } from '../ui/Inspector';
import { PanelResizer } from '../ui/PanelResizer';
import { Sidebar } from '../ui/Sidebar';

const MAX_PAGES = 8;
const LEFT_DEFAULT = 290;
const RIGHT_DEFAULT = 300;
const clampW = (w: number, min: number, max: number) => Math.round(Math.max(min, Math.min(max, w)));

/** The template studio: design tab on the left, canvas in the middle, zone / page inspector on the right. */
export function Templates({ layout }: { layout?: string }) {
  const [c, setC] = useState<LayoutConfig>(loadConfig);
  const [leftW, setLeftW] = useState(() => clampW(stored<number>('leftWidth') ?? LEFT_DEFAULT, 220, 620));
  const [rightW, setRightW] = useState(() => clampW(stored<number>('rightWidth') ?? RIGHT_DEFAULT, 240, 640));
  useEffect(() => persist('leftWidth', leftW), [leftW]);
  useEffect(() => persist('rightWidth', rightW), [rightW]);
  const [paneOpen, setPaneOpen] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [baseTheme, setBaseTheme] = useState<Record<string, any> | null>(() => stored('baseTheme'));
  const [addOn, setAddOn] = useState<Record<string, any> | null>(() => stored('addOn'));
  useEffect(() => persist('baseTheme', baseTheme), [baseTheme]);
  useEffect(() => persist('addOn', addOn), [addOn]);

  // Undo history. Edits within a short burst (typing, a drag) become one step.
  const past = useRef<LayoutConfig[]>([]);
  const future = useRef<LayoutConfig[]>([]);
  const committed = useRef(c);
  const lastCommit = useRef(0);
  const commit = useCallback((next: LayoutConfig, coalesce = true) => {
    const now = Date.now();
    if (!coalesce || now - lastCommit.current > 600) {
      past.current.push(committed.current);
      if (past.current.length > 80) past.current.shift();
    }
    lastCommit.current = now;
    future.current = [];
    committed.current = next;
    setC(next);
  }, []);
  const current = useRef(c);
  current.current = c;
  const set = useCallback(
    (fn: (d: LayoutConfig) => void) => {
      const d = structuredClone(current.current);
      fn(d);
      current.current = d;
      commit(d);
    },
    [commit],
  );
  const undo = () => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(committed.current);
    committed.current = prev;
    lastCommit.current = 0;
    setC(prev);
  };
  const redo = () => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(committed.current);
    committed.current = next;
    lastCommit.current = 0;
    setC(next);
  };

  useEffect(() => saveConfig(c), [c]);

  // Arriving from a layout card on Home: apply it to the first page, once.
  useEffect(() => {
    if (!layout) return;
    set((d) => {
      d.pages[0].zones = zonesFromPreset(layout, d.grid).map((z) => clampZone(d, z));
      d.pages[0].layout = layout;
    });
    setPageIndex(0);
    history.replaceState(null, '', '#/templates');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);

  const page = Math.min(pageIndex, c.pages.length - 1);

  const onShell = (next: LayoutConfig, done: boolean) => (done ? commit(next, false) : setC(next));
  const onZones = (zones: Zone[], done: boolean) => {
    const next = { ...c, pages: c.pages.map((p, i) => (i === page ? { ...p, zones } : p)) };
    if (done) commit(next, false);
    else setC(next);
  };

  // Keyboard: undo/redo, and nudging the selected zone.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (e.key === 'Escape') return setSelected(null);
      if (!selected) return;
      const zi = c.pages[page].zones.findIndex((z) => z.id === selected);
      if (zi < 0) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        set((d) => void d.pages[page].zones.splice(zi, 1));
        setSelected(null);
        return;
      }
      const dir = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
      if (!dir) return;
      e.preventDefault();
      set((d) => {
        const z = d.pages[page].zones[zi];
        if (e.shiftKey) {
          z.w += dir[0];
          z.h += dir[1];
        } else {
          z.col += dir[0];
          z.row += dir[1];
        }
        d.pages[page].zones[zi] = clampZone(d, z);
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const addPage = () => {
    set((d) => void d.pages.push({ id: uid(), name: `Page ${d.pages.length + 1}`, title: d.reportName, zones: zonesFromPreset('summary', d.grid), layout: 'summary' }));
    setPageIndex(c.pages.length);
    setSelected(null);
  };
  const removePage = (i: number) => {
    if (c.pages.length < 2 || !confirm(`Delete the page "${c.pages[i].name}"?`)) return;
    set((d) => void d.pages.splice(i, 1));
    setPageIndex(Math.max(0, i - 1));
    setSelected(null);
  };
  const movePage = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= c.pages.length) return;
    set((d) => void ([d.pages[i], d.pages[j]] = [d.pages[j], d.pages[i]]));
    setPageIndex(j);
  };
  const openLayout = async (file: File) => {
    try {
      const v = JSON.parse(await file.text());
      if (!isLayout(v)) throw new Error('not a layout');
      commit(upgradeConfig(v), false);
      setPageIndex(0);
      setSelected(null);
    } catch {
      alert('That file is not a layout saved from this tool.');
    }
  };

  const panelFrame = c.nav.frame === 'filterPanel';
  return (
    <div className="studio">
      <header className="toolbar">
        <nav className="tabs" aria-label="Pages">
          {c.pages.map((p, i) => (
            <div key={p.id} className={`tab${i === page ? ' on' : ''}`}>
              <button
                onClick={() => {
                  setPageIndex(i);
                  setSelected(null);
                }}
              >
                {p.name || `Page ${i + 1}`}
              </button>
              {i === page && (
                <span className="tab-tools">
                  <button title="Move left" disabled={i === 0} onClick={() => movePage(i, -1)}>
                    ‹
                  </button>
                  <button title="Move right" disabled={i === c.pages.length - 1} onClick={() => movePage(i, 1)}>
                    ›
                  </button>
                  <button title="Delete page" disabled={c.pages.length < 2} onClick={() => removePage(i)}>
                    ✕
                  </button>
                </span>
              )}
            </div>
          ))}
          <button className="tab add" disabled={c.pages.length >= MAX_PAGES} onClick={addPage} title={c.pages.length >= MAX_PAGES ? `Up to ${MAX_PAGES} pages` : 'Add page'}>
            + Page
          </button>
        </nav>
        <div className="actions">
          <button className="btn ghost" onClick={undo} disabled={!past.current.length} title="Undo (Ctrl+Z)">
            ↶
          </button>
          <button className="btn ghost" onClick={redo} disabled={!future.current.length} title="Redo (Ctrl+Y)">
            ↷
          </button>
          <div className="scheme-switch" title="Preview the report in light or dark; it opens in the mode shown">
            <span>Report colors</span>
            <Segmented value={c.scheme} options={COLOR_SCHEMES.map((o) => ({ value: o.value, label: o.label }))} onChange={(v) => set((d) => setScheme(d, v))} />
          </div>
          <Toggle compact label="☀/☾ switch" title="Add a ☀ / ☾ button to the report header" checked={c.modeToggle} onChange={(v) => set((d) => void (d.modeToggle = v))} />
          <Toggle compact label="Grid" checked={showGrid} onChange={setShowGrid} />
          {!panelFrame && (
            <Toggle
              compact
              label="Filter pane"
              title="Add a hidden filter pane: a funnel button at the top right opens a menu of filter slicers"
              checked={c.filterPanel.show}
              onChange={(on) => {
                set((d) => void (d.filterPanel.show = on));
                setPaneOpen(on);
              }}
            />
          )}
          {c.filterPanel.show && !panelFrame && <Toggle compact label="Show pane" title="Preview the hidden slicer menu as if the funnel were clicked" checked={paneOpen} onChange={setPaneOpen} />}
          <button className="btn ghost" onClick={() => download(`${fileName(c.reportName)}.layout.json`, JSON.stringify(c, null, 2), 'application/json')} title="Save this layout to share or reopen later">
            Save layout
          </button>
          <label className="btn ghost" title="Open a saved layout">
            Open…
            <input
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void openLayout(f);
                e.target.value = '';
              }}
            />
          </label>
          <button className="btn ghost" onClick={() => confirm('Start over from the default layout?') && (commit(defaultConfig(), false), setPageIndex(0), setSelected(null))}>
            Reset
          </button>
          <button className="btn primary" onClick={() => setExporting(true)}>
            Export
          </button>
        </div>
      </header>

      <div className="workspace" style={{ '--left-w': `${leftW}px`, '--right-w': `${rightW}px` } as React.CSSProperties}>
        <aside className="sidebar">
          <div className="side-tabs single" role="tablist">
            <button role="tab" aria-selected className="on">
              Design
            </button>
          </div>
          <Sidebar c={c} set={set} paneOpen={paneOpen} onPaneOpen={setPaneOpen} baseTheme={baseTheme} onBaseTheme={setBaseTheme} />
        </aside>
        <PanelResizer side="left" width={leftW} onWidth={setLeftW} min={220} max={620} reset={LEFT_DEFAULT} />
        <main className="canvas-wrap">
          <Canvas c={c} pageIndex={page} selected={selected} showGrid={showGrid} paneOpen={paneOpen && c.filterPanel.show} onSelect={setSelected} onZones={onZones} onShell={onShell} />
          <p className="canvas-foot">
            {c.width} × {c.height} · {c.grid.cols} × {c.grid.rows} grid · {c.pages[page].zones.length} zones
          </p>
        </main>
        <PanelResizer side="right" width={rightW} onWidth={setRightW} min={240} max={640} reset={RIGHT_DEFAULT} />
        <Inspector c={c} pageIndex={page} selected={selected} set={set} onSelect={setSelected} />
      </div>

      {exporting && <ExportPanel c={c} pageIndex={page} baseTheme={baseTheme} addOn={addOn} onBaseTheme={setBaseTheme} onAddOn={setAddOn} onClose={() => setExporting(false)} />}
    </div>
  );
}
