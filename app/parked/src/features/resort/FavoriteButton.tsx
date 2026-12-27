import { useStore } from '../../store.ts';

export function FavoriteButton({ resortKey }: { resortKey: string }) {
  const on = useStore((s) => s.favorites.includes(resortKey)), toggle = useStore((s) => s.toggleFavorite);
  return (
    <button type="button" className="favorite" aria-pressed={on} onClick={() => toggle(resortKey)}>
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.6 6.8-.8z" /></svg>
      Favorite
    </button>
  );
}
