import { useRef, useState } from 'react';

import { download } from '../export/bundle';
import { fileName } from '../model';
import { loadConfig } from '../store';
import { CATEGORIES, CHECK_COUNT, DEFAULT_STANDARD, runChecks, scorecardMarkdown, type Scorecard, type Status } from '../standards/checks';
import { checkHistory, makeHistoryEntry, type CheckHistoryEntry } from '../standards/history';
import { REVIEW_CONTROLS, REVIEW_LABELS, makeReview, effectiveStatus, reviewMarkdown, type ReviewStatus } from '../standards/analyticalReview';
import { loadReportFromFiles, type LoadedReport } from '../standards/load';

const LABEL: Record<Status, string> = { pass: 'Pass', warn: 'Warn', fail: 'Fail', na: 'N/A' };
const band = (score: number) => (score >= 85 ? 'pass' : score >= 60 ? 'warn' : 'fail');

export function Standards() {
  const [result, setResult] = useState<{ report: LoadedReport; card: Scorecard } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [useStudio, setUseStudio] = useState(false);
  const [history, setHistory] = useState<CheckHistoryEntry[]>(checkHistory.list);
  const [review, setReview] = useState(makeReview);
  const [open, setOpen] = useState<string | null>(null);
  const zipInput = useRef<HTMLInputElement>(null);
  const dirInput = useRef<HTMLInputElement>(null);

  const check = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    setError(null);
    try {
      const report = await loadReportFromFiles(files);
      const studio = loadConfig();
      const std = useStudio ? { data: studio.palette.data, page: studio.palette.page, width: studio.width, height: studio.height } : DEFAULT_STANDARD;
      const card = runChecks(report, std);
      setResult({ report, card });
      setReview(makeReview());
      setHistory(checkHistory.add(makeHistoryEntry(report, card)));
    } catch (e) {
      setResult(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <h1>Standards check</h1>
      <p className="lead">
        Score a Power BI report against the reporting standard in {CHECK_COUNT} checks across theme, layout, cards, navigation, and naming and accessibility. The report is read
        in your browser and is never uploaded. These automated checks assess report metadata, not data accuracy, DAX, security, or business correctness.
      </p>

      <div
        className="dropzone"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          check([...e.dataTransfer.files]);
        }}
      >
        <p>
          <b>Drop a .pbix file or a .zip of a .pbip project here</b>, or
        </p>
        <div className="row">
          <button className="primary" disabled={busy} onClick={() => zipInput.current?.click()}>
            Choose .pbix or .zip
          </button>
          <button disabled={busy} onClick={() => dirInput.current?.click()}>
            Choose project folder
          </button>
        </div>
        <label className="check">
          <input type="checkbox" checked={useStudio} onChange={(e) => setUseStudio(e.target.checked)} /> Check colours against my Templates theme instead of the house standard
        </label>
        <input ref={zipInput} type="file" accept=".pbix,.zip" hidden onChange={(e) => check([...(e.target.files ?? [])])} />
        <input ref={dirInput} type="file" hidden multiple {...({ webkitdirectory: '' } as any)} onChange={(e) => check([...(e.target.files ?? [])])} />
        <p className="muted">A .pbix is read for its report pages only; its data model is not opened, and no check needs it.</p>
        {busy && <p className="muted">Reading report…</p>}
        {error && <p className="error">{error}</p>}
      </div>

      {result && (
        <section className="results">
          <div className="score-row">
            <div className={`score ${band(result.card.score)}`}>
              <b>{result.card.score}</b>
              <span>/ 100</span>
            </div>
            <div>
              <h2>{result.report.name}</h2>
              <p className="muted">
                {result.report.pages.length} pages · {result.report.container === 'pbix' ? '.pbix' : '.pbip'} · {result.report.format === 'pbir' ? 'PBIR' : 'legacy layout'} · theme: {result.report.themeName ?? 'none'}
              </p>
              <button onClick={() => download(`${fileName(result.report.name)} standards.md`, scorecardMarkdown(result.report, result.card) + '\n' + reviewMarkdown(review), 'text/markdown')}>
                Download report (.md)
              </button>
            </div>
            <div className="cats">
              {CATEGORIES.map((c) => (
                <div key={c} className={`cat ${band(result.card.byCategory[c].score)}`}>
                  <b>{result.card.byCategory[c].score}</b>
                  <span>{c}</span>
                </div>
              ))}
            </div>
          </div>
          {CATEGORIES.map((cat) => (
            <div key={cat} className="card">
              <h3>{cat}</h3>
              {result.card.results
                .filter((r) => r.category === cat)
                .map((r) => (
                  <div key={r.id} className="check-row">
                    <button className="check-head" onClick={() => setOpen(open === r.id ? null : r.id)} disabled={!r.findings.length}>
                      <span className={`badge ${r.status}`}>{LABEL[r.status]}</span>
                      <span className="check-title">{r.title}</span>
                      <span className="muted">{r.summary}</span>
                    </button>
                    <p className="why">{r.why}</p>
                    {open === r.id && (
                      <ul className="findings">
                        {r.findings.map((f, i) => (
                          <li key={i}>
                            <b>{f.page}</b>
                            {f.visual ? ` · ${f.visual}` : ''}: {f.message}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
            </div>
          ))}
          <div className="card">
            <h3>Manual analytical review</h3>
            <p className="muted">Document the supporting evidence before trusting the report. Reviewer-entered statuses do not change the automated score and are not independently verified. Notes are kept in memory until a new report is checked; download the Markdown report to retain them.</p>
            <p><a href="https://github.com/thejacobbennett/enterprise-analytics-playbook/blob/main/reference-implementations/finance-model/defensibility-case.md" target="_blank" rel="noreferrer">Worked finance example and reproduction steps</a></p>
            {REVIEW_CONTROLS.map(control => {
              const entry = review[control.id];
              return (
                <div key={control.id} className="check-row" style={{ display: 'grid', gap: 8, padding: '12px 0' }}>
                  <label htmlFor={`review-${control.id}`}><b>{control.title}</b></label>
                  <p className="muted">{control.prompt}</p>
                  <select id={`review-${control.id}`} value={entry.status} onChange={e => setReview(previous => ({ ...previous, [control.id]: { ...previous[control.id], status: e.target.value as ReviewStatus } }))}>
                    {(Object.entries(REVIEW_LABELS)).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
                  </select>
                  <textarea aria-label={`${control.title} evidence`} rows={2} placeholder="Evidence, link, test result, or reason" value={entry.evidence} onChange={e => setReview(previous => ({ ...previous, [control.id]: { ...previous[control.id], evidence: e.target.value } }))} style={{ width: '100%', resize: 'vertical' }} />
                  {effectiveStatus(entry) !== entry.status && <p className="muted">Evidence or rationale required; exports as Not reviewed until supplied.</p>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {history.length > 0 && (
        <section className="card">
          <div className="row spread">
            <h3>Recent checks</h3>
            <button className="link" onClick={() => (checkHistory.clear(), setHistory([]))}>
              Clear history
            </button>
          </div>
          <table className="table">
            <thead>
              <tr>
                <th>Report</th>
                <th>Checked</th>
                <th>Score</th>
                <th>Pages</th>
                <th>Fails</th>
                <th>Warnings</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id}>
                  <td>{h.report}</td>
                  <td>{new Date(h.checkedAt).toLocaleString()}</td>
                  <td>
                    <span className={`badge ${band(h.score)}`}>{h.score}</span>
                  </td>
                  <td>{h.pages}</td>
                  <td>{h.fails}</td>
                  <td>{h.warns}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted">History is stored in this browser only.</p>
        </section>
      )}
    </div>
  );
}
