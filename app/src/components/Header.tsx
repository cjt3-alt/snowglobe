import { useStore } from '../store.ts';
import { Link } from './Link.tsx';

/** Two tabs, and a search button that leads to every mountain (SPEC.md 14.4). */
export function Header({ current, find = false }: { current: 'home' | 'choose' | null; find?: boolean }) {
  const home = useStore((s) => s.home);
  return (
    <header>
      <nav aria-label="Main">
        <Link to="/" aria-current={current === 'home' ? 'page' : undefined}>{home ? 'My mountain' : 'Snowglobe'}</Link>
        <Link to="/choose" aria-current={current === 'choose' ? 'page' : undefined}>Choose</Link>
      </nav>
      {find && (
        <Link to="/all" className="find" aria-label="Find another mountain" title="Find another mountain">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
        </Link>
      )}
    </header>
  );
}
