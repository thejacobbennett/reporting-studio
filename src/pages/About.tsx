export function About() {
  return (
    <div className="page prose">
      <h1>About Reporting Studio</h1>
      <p>BDA Reporting Studio is a browser-only toolkit for teams that want every Power BI report to look and behave the same way. It packages a reporting standard into two tools.</p>
      <h2>Templates</h2>
      <ul>
        <li>Twelve navigation frames: sidebar, slim, floating, slim float, icon rail, top + rail, top tabs, none, notch, folder tabs, filter panel and capsule.</li>
        <li>A header with the logo, page title and subtitle, up to four header slicers, a hidden filter pane behind a funnel button, and an optional light / dark switch.</li>
        <li>Option groups (unit of measure, comparison, currency or your own) and a Clear All Slicers button, placed in the left panel or the row under the header.</li>
        <li>21 standard templates on a 12- or 24-column grid; draw, drag and resize zones, with undo and keyboard nudging.</li>
        <li>Light and dark palettes with every colour editable, text sizes in points, card corners and shadows, and an uploaded base theme or theme add-on.</li>
        <li>
          Exports: a <code>.pbip</code> project (PBIR format) with working navigation, button-slicer option groups, filter-pane bookmarks and empty visuals in every zone;
          background PNG or SVG; a mockup PNG; the theme JSON; and element positions.
        </li>
      </ul>
      <h2>Standards check</h2>
      <ul>
        <li>Reads a .pbix file, or a .pbip project from a .zip or a folder (PBIR or the older single-file layout).</li>
        <li>Scores theme, page size, header title, bounds, overlap, card corners and shadows, navigation, clear-filters button, page names, visual titles and alt text.</li>
        <li>Downloads the scorecard as Markdown and keeps a local history of recent checks.</li>
      </ul>
      <h2>Privacy</h2>
      <p>Nothing is uploaded. Layouts, themes and check history are stored in your browser's local storage. A .pbix is read for its report pages only; its data model is not opened.</p>
      <h2>Opening an exported project</h2>
      <ol>
        <li>Unzip the download to a short path and open the <code>.pbip</code> file in Power BI Desktop (PBIR enabled under Preview features).</li>
        <li>The report points at a small placeholder model. Use Change source, or edit <code>definition.pbir</code>, to bind it to your own semantic model.</li>
        <li>Drop fields into the empty visuals and header slicers; titles, cards, navigation and the filter pane are already in place.</li>
      </ol>
    </div>
  );
}
