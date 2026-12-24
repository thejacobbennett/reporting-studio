# BDA Reporting Studio

**A browser-based Power BI report design and standards toolkit for analytics teams building consistent, governed reporting experiences.**

[**Live app → thejacobbennett.github.io/reporting-studio/**](https://thejacobbennett.github.io/reporting-studio/) · No sign-in required

![Reporting Studio template editor with example commercial analytics report, design properties, sample charts and reusable layouts](docs/screenshots/reporting-studio-designer.jpg)

Design a reusable report shell, export it as a Power BI project, and evaluate existing reports against a common reporting standard—all without a backend or uploading report files.

## Why it exists

Enterprise BI teams need a repeatable way to turn design standards into working reports. Reporting Studio bridges the gap between a visual design guide and a developer-ready Power BI project, while its standards checker makes report quality measurable.

## What it does

| Capability | What you can do |
| --- | --- |
| **Report design studio** | Build multi-page report shells with a drag-and-drop canvas, 12 navigation frames, 21 layouts, customizable themes, and responsive design panels. |
| **Power BI project export** | Generate an editable `.pbip` project in PBIR format, complete with navigation, slicers, filter bookmarks, placeholder visuals, and a starter semantic model. |
| **Reusable design assets** | Export backgrounds (PNG/SVG), Power BI theme JSON, visual positions (CSV), and layout JSON. |
| **Reporting standards checks** | Evaluate `.pbix` and `.pbip` files against 14 rules covering theme, layout, cards, navigation, naming, and accessibility. |
| **Scorecards** | Review overall and category-level scores, individual findings, and recent check history; export results as Markdown. |

## Analytical review and quality boundaries

The **14 automated checks** assess presentation and report metadata—not financial accuracy, model relationships, DAX, security, or decision fitness. After checking a report, the separate **Manual analytical review** captures six evidence areas:

- Business question and decision; source and refresh.
- Scope, visible filters and exclusions; metric definitions, units and assumptions.
- Independent reconciliation and reproducibility; sensitivity and limitations.

A reviewer can mark a control verified, identify a gap, or mark it not applicable; verified/not-applicable entries require evidence or rationale. The Markdown download includes the review separately from the automated score. Notes are session-only until exported; nothing is uploaded. Review statuses are user-supplied, not machine-certified.

Read the [Enterprise Analytics Playbook](https://github.com/thejacobbennett/enterprise-analytics-playbook), reproduce the [worked finance example](https://github.com/thejacobbennett/enterprise-analytics-playbook/blob/main/reference-implementations/finance-model/defensibility-case.md), and use [Data Enablement Portal](https://github.com/thejacobbennett/data-enablement-portal) for model metadata or [Finance Insights](https://github.com/thejacobbennett/finance-insights-reporting) for a reporting example.

## App preview

![Report template gallery and standards checker launch page](docs/screenshots/reporting-studio-home.jpg)

*Report template gallery and standards checker launch page.*

*Screenshots captured from the live public app on December 21, 2026, using illustrative demo data.*

## How it's built

- **React, TypeScript, and Vite:** browser-only application with hash routing.
- **Report layout engine:** deterministic geometry, grid-based placement, editable design configuration, and SVG rendering.
- **Power BI integration:** PBIR project generation, theme serialization, and legacy/PBIR report metadata parsing.
- **Client-side file processing:** JSZip handles project archives; checked reports never leave the browser.
- **Local persistence:** layouts, themes, and recent check history stay in local storage.
- **Testing:** Vitest unit tests for the application's core logic.

No sign-in, server, or database is required.

## Detailed capabilities

### Templates

The studio has a toolbar, a Design panel on the left, the canvas in the middle and an inspector on the right. Both side panels can be resized.

- **Toolbar:**
  - Page tabs. You can add up to 8 pages, and reorder or delete them.
  - Undo and redo.
  - A light / dark preview, and a switch that adds a light / dark button to the report.
  - Toggles for the grid, the filter pane and a pane preview.
  - Save and open the layout as JSON, reset, and export.
- **Navigation frames (12):**
  - Sidebar, Slim, Floating, Slim float, Icon rail, Top + rail and Top tabs.
  - None, Notch, Folder tabs, Filter panel and Capsule.
  - Each frame places the page navigation, option groups and Clear All Slicers button where it describes. The navigation heading and panel width can be changed, and the panel can also be dragged wider on the canvas.
- **Header:**
  - Logo: the built-in mark or an upload, at 75 to 150%.
  - Page title and subtitle.
  - Up to four header slicers. Their width can be dragged on the canvas.
  - A hidden filter pane: a funnel button opens 1 to 12 filter slicers in 1 to 6 columns. Slicer labels can be edited.
- **Option groups:**
  - Unit of measure, comparison, currency or your own, each with a default selection.
  - They export as button slicers.
- **Standard templates:**
  - 21 templates, with KPI cards (standard or simple), charts (column, bar, line, combo, donut, waterfall), tables, matrices, slicers, maps and text.
  - Draw zones by dragging on the canvas, then move and resize them with handles or the arrow keys.
  - Apply one page's template to every page.
- **Style:**
  - Light and dark palettes with 21 editable colours plus the data colours.
  - An uploaded base theme.
  - Text sizes in points.
  - Card corner radius, shadow, and baked card shells.
  - A filter-context callout.
  - A 12 or 24 column grid with 8, 12 or 16 rows and a set gap.
- **Export:**
  - **.pbip project** (PBIR format). It contains:
    - a background image per page, with the panels, frame lines and logo baked in;
    - the theme, title and subtitle;
    - working page-navigation buttons;
    - option groups as button slicers, and header slicers;
    - a Clear All Slicers button;
    - the hidden filter pane with open and close bookmarks;
    - the filter-context text box;
    - an empty, titled visual of the right type in every zone;
    - a small placeholder semantic model, so it opens straight away.
  - **Background images:** PNG at 1× or 2× for this page or every page, or SVG. Also a mockup PNG with sample content.
  - **Theme JSON**, optionally built on an uploaded base theme and merged with a theme add-on.
  - **Positions table** for this page, or a CSV for all pages.

### Standards check

- **What it reads:**
  - A **`.pbix`** file. Older files store the report in `Report/Layout` (UTF-16 JSON), and newer ones use PBIR (`Report/definition/...`). Themes come from `Report/StaticResources`. The data model is not opened, and no check needs it.
  - A **`.pbip` project** from a `.zip` or from a folder, in PBIR or the older single `report.json` layout.
- **14 checks in five categories:**
  - **Theme:** a custom theme is applied, the standard data colours are used, and pages have a background.
  - **Layout:** 16:9 page size, a title in the header, visuals stay on the page, and content does not overlap.
  - **Cards:** rounded corners and drop shadows.
  - **Navigation:** page navigation, and a clear-filters button on pages with slicers.
  - **Naming & accessibility:** page names, visual titles and alt text.
- **Results:**
  - A score out of 100 per category and overall, with findings per page and visual.
  - An option to check colours against your Templates palette instead of the house standard.
  - The scorecard as Markdown, and a history of the last 20 checks in the browser.

## Getting started

Requires Node 20+ and [pnpm](https://pnpm.io).

```sh
pnpm install
pnpm dev        # http://localhost:5173
pnpm test       # unit tests (vitest)
pnpm build      # static site in dist/
```

## Deploying

The public demo is published automatically from `main` by [the GitHub Pages workflow](.github/workflows/deploy-pages.yml), which installs dependencies, runs tests and builds the static app before deployment.

`pnpm build` writes a static site to `dist/` with relative asset paths, so it can be hosted anywhere:

- **GitHub Pages:** publish `dist/` with a Pages workflow, or push it to a `gh-pages` branch.
- **Vercel or Netlify:** set the build command to `pnpm build` and the output directory to `dist`.

Routing is hash-based (`#/templates`), so no server rewrites are needed.

## Opening an exported project

1. Unzip the download to a short path. Do not open the project from inside the zip.
2. Open `<Report>.pbip` in Power BI Desktop. PBIR must be enabled under Options > Preview features.
3. Point the report at your semantic model. Use Change source, or edit `definition.pbir` (`datasetReference`).
4. Drop fields into the empty visuals and header slicers.

## Project layout

```
src/
  model.ts            layout config, frames, presets, palettes, text sizes
  layout.ts           frame geometry: logo, header, navigation, option groups, filter pane, grid
  render/             page mockup and background SVG, shell icons
  export/             theme, positions, .pbip writer, zip/PNG/download helpers
  standards/          .pbix / .pbip loader, checks, local history
  pages/              Home, Templates (studio), Standards check, About
  ui/                 Design sidebar, inspector, canvas, export dialog, controls
```

## License

No license has been chosen yet. Add one before you publish or accept contributions.

