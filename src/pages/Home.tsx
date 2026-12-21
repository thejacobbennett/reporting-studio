import { PRESETS } from '../model';
import { href } from '../store';
import { LayoutThumb } from '../ui/Inspector';

const SECTIONS = [
  {
    to: href('templates'),
    title: 'Templates',
    body: 'Lay out a report on the standard frame: logo, header slicers, navigation, option groups, filter pane and cards. Export backgrounds, a theme, positions or a ready-to-open .pbip project.',
  },
  {
    to: href('standards'),
    title: 'Standards check',
    body: 'Upload a .pbip project or .pbix file and score it against the reporting standard: theme, layout, cards, navigation, naming and accessibility.',
  },
];

export function Home() {
  return (
    <div className="page">
      <section className="hero">
        <h1>Build consistent Power BI reports, faster</h1>
        <p>
          Reporting Studio turns a reporting standard into something you can use: design the shell of a report on proven page templates, export it straight into Power BI, and check
          existing reports against the same standard. Everything runs in your browser; no data leaves your machine.
        </p>
      </section>
      <div className="grid two">
        {SECTIONS.map((s) => (
          <a key={s.title} className="card link-card" href={s.to}>
            <h2>{s.title}</h2>
            <p>{s.body}</p>
            <span className="more">Open →</span>
          </a>
        ))}
      </div>
      <section>
          <h2 className="section-title">Start from a standard template</h2>
          <div className="home-thumbs">
            {PRESETS.filter((p) => p.zones.length).map((p) => (
              <a key={p.key} className="layout-thumb big" href={href('templates', { layout: p.key })} title={p.description}>
                <LayoutThumb zones={p.zones} />
                <span>{p.label}</span>
              </a>
            ))}
          </div>
      </section>
      <h2 className="section-title">How it works</h2>
      <ol className="steps">
        <li>Pick one of twelve navigation frames, set the header slicers, option groups and filter pane, and choose light or dark colours.</li>
        <li>Add pages and pick a template for each, then draw, drag and resize zones on the grid.</li>
        <li>Export a .pbip project and open it in Power BI Desktop, or download the backgrounds, theme and positions to build by hand.</li>
        <li>Run the standards check on the finished report before you publish.</li>
      </ol>
    </div>
  );
}
