import { About } from './pages/About';
import { Home } from './pages/Home';
import { Standards } from './pages/Standards';
import { Templates } from './pages/Templates';
import { href, useRoute, type Route } from './store';

const NAV: { route: Route; label: string }[] = [
  { route: 'home', label: 'Home' },
  { route: 'templates', label: 'Templates' },
  { route: 'standards', label: 'Standards check' },
  { route: 'about', label: 'About' },
];

export function App() {
  const { route, params } = useRoute();
  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href={href('home')}>
          <span className="brand-mark" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span>
            BDA <b>Reporting Studio</b>
          </span>
        </a>
        <nav>
          {NAV.map((n) => (
            <a key={n.route} href={href(n.route)} className={route === n.route ? 'active' : ''}>
              {n.label}
            </a>
          ))}
        </nav>
      </header>
      {route === 'templates' ? (
        <div className="route">
          <Templates layout={params.get('layout') ?? undefined} />
        </div>
      ) : (
        <main className="main">
          {route === 'home' && <Home />}
          {route === 'standards' && <Standards />}
          {route === 'about' && <About />}
        </main>
      )}
    </div>
  );
}
