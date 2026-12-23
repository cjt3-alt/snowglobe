import { useStore } from '../../store.ts';

/** Shown on favorites only. One of them can be "my mountain", where the app opens. */
export function HomeLine({ resortKey }: { resortKey: string }) {
  const favorite = useStore((s) => s.favorites.includes(resortKey)), on = useStore((s) => s.home === resortKey), setHome = useStore((s) => s.setHome);
  if (!favorite) return null;
  return (
    <p className="home-line">
      <span role="status">{on && <><b>My mountain.</b> Snowglobe opens here. </>}</span>
      <button type="button" className="text" onClick={() => setHome(on ? null : resortKey)}>{on ? 'Stop' : 'Make this my mountain'}{on && <span className="sr"> opening here</span>}</button>
    </p>
  );
}
