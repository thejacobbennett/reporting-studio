import { useState } from 'react';

import { backgroundPngs, download, exportName, pbipZip, svgToPng } from '../export/bundle';
import { positions, positionsCsv } from '../export/positions';
import { buildTheme, merge } from '../export/theme';
import { fileName, type LayoutConfig } from '../model';
import { renderPageSvg } from '../render/svg';
import { Field, Segmented } from './controls';

interface Props {
  c: LayoutConfig;
  pageIndex: number;
  baseTheme: Record<string, any> | null;
  addOn: Record<string, any> | null;
  onBaseTheme: (t: Record<string, any> | null) => void;
  onAddOn: (t: Record<string, any> | null) => void;
  onClose: () => void;
}

async function readJson(file: File) {
  const v = JSON.parse(await file.text());
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error("That file isn't a JSON object.");
  return v as Record<string, any>;
}

export function ExportPanel({ c, pageIndex, baseTheme, addOn, onBaseTheme, onAddOn, onClose }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const name = exportName(c);
  const pageName = fileName(c.pages[pageIndex].name);
  const theme = () => (addOn ? merge(buildTheme(c, baseTheme), addOn) : buildTheme(c, baseTheme));
  const rows = positions(c, pageIndex);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-label="Export" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h2>Export</h2>
          <button className="btn ghost" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>
        <div className="modal-body">
          <section className="export-card feature">
            <h3>Power BI project (.pbip)</h3>
            <p>
              Every page with its background, the theme, title and subtitle text boxes, working page-navigation buttons, option groups as button slicers, header slicers, a Clear
              All Slicers button, the hidden filter pane with open/close bookmarks, and an empty visual of the right type in every zone. Ships a small placeholder model so it
              opens anywhere; use Change source in Desktop to point it at real data.
            </p>
            <div className="row wrap">
              <button
                className="btn primary"
                disabled={!!busy}
                onClick={() =>
                  run('pbip', async () => {
                    download(`${name}.zip`, await pbipZip(c, theme()));
                    setSaved(`${name}.zip`);
                  })
                }
              >
                {busy === 'pbip' ? 'Building…' : 'Download file'}
              </button>
            </div>
            {saved && (
              <p className="ok-note">
                Downloaded <code>{saved}</code>.
              </p>
            )}
            <p className="hint">
              Extract the zip to a short path, then open <code>{name}.pbip</code> from the extracted folder. Opening it from inside the zip fails, because only that one file is pulled
              out.
            </p>
          </section>

          <section className="export-card">
            <h3>Background image</h3>
            <p>Set it in Desktop under Canvas background with Image fit = Fit and 0% transparency.</p>
            <Field label="Resolution">
              <Segmented
                value={scale}
                options={[
                  { value: 1, label: '1×' },
                  { value: 2, label: '2× (sharper)' },
                ]}
                onChange={setScale}
              />
            </Field>
            <div className="row wrap">
              <button className="btn" disabled={!!busy} onClick={() => run('png', async () => download(`${pageName} background.png`, await svgToPng(renderPageSvg(c, pageIndex, 'background'), c.width, c.height, scale)))}>
                This page (PNG)
              </button>
              <button
                className="btn"
                disabled={!!busy}
                onClick={() =>
                  run('all', async () => {
                    const pngs = await backgroundPngs(c, scale);
                    pngs.forEach((b, i) => download(`${fileName(c.pages[i].name)} background.png`, b, 'image/png'));
                  })
                }
              >
                Every page (PNG)
              </button>
              <button className="btn" onClick={() => download(`${pageName} background.svg`, renderPageSvg(c, pageIndex, 'background'), 'image/svg+xml')}>
                SVG
              </button>
              <button className="btn ghost" disabled={!!busy} onClick={() => run('mock', async () => download(`${pageName} mockup.png`, await svgToPng(renderPageSvg(c, pageIndex, 'mockup'), c.width, c.height, scale)))}>
                Mockup with sample content
              </button>
            </div>
          </section>

          <section className="export-card">
            <h3>Theme</h3>
            <p>
              Base: <strong>{baseTheme ? String(baseTheme.name ?? 'Uploaded theme') : 'built-in theme'}</strong>, with this layout's page colour, data colours, text sizes, card
              corners and active-button colours applied.
            </p>
            <div className="row wrap">
              <button className="btn" onClick={() => download(`${fileName(String(theme().name))}.json`, JSON.stringify(theme(), null, 2), 'application/json')}>
                Download theme .json
              </button>
              <label className="btn ghost">
                Replace base theme…
                <input
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={(e) =>
                    run('base', async () => {
                      const f = e.target.files?.[0];
                      if (f) onBaseTheme(await readJson(f));
                      e.target.value = '';
                    })
                  }
                />
              </label>
              {baseTheme && (
                <button className="btn ghost" onClick={() => onBaseTheme(null)}>
                  Use built-in theme
                </button>
              )}
              <label className="btn ghost">
                {addOn ? 'Replace add-on…' : 'Add theme add-on…'}
                <input
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={(e) =>
                    run('addon', async () => {
                      const f = e.target.files?.[0];
                      if (f) onAddOn(await readJson(f));
                      e.target.value = '';
                    })
                  }
                />
              </label>
              {addOn && (
                <button className="btn ghost" onClick={() => onAddOn(null)}>
                  Remove add-on
                </button>
              )}
            </div>
            <p className="hint">An add-on is extra theme JSON (for example a custom visual's settings) merged on top. It goes into both the theme file and the project.</p>
          </section>

          <section className="export-card">
            <h3>Positions — {c.pages[pageIndex].name}</h3>
            <p>Report-pixel coordinates for placing visuals by hand (Format › General › Properties).</p>
            <div className="table-wrap">
              <table className="positions">
                <thead>
                  <tr>
                    <th>Element</th>
                    <th>Type</th>
                    <th>X</th>
                    <th>Y</th>
                    <th>W</th>
                    <th>H</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td>{r.zone}</td>
                      <td>{r.type}</td>
                      <td>{r.x}</td>
                      <td>{r.y}</td>
                      <td>{r.w}</td>
                      <td>{r.h}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button className="btn" onClick={() => download(`${name} positions.csv`, positionsCsv(positions(c)), 'text/csv')}>
              All pages (CSV)
            </button>
          </section>
        </div>
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}
