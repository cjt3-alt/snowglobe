import { useEffect, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode } from 'react';

const STOPS = ['peek', 'half', 'full'] as const;
type Stop = (typeof STOPS)[number];
const height = (s: Stop) => (s === 'peek' ? 126 : innerHeight * (s === 'half' ? 0.45 : 0.9));

/** A side panel on desktop. On a phone, a sheet dragged by its handle only, so the map keeps its own gestures. */
export function Sheet({ children, labelledBy }: { children: ReactNode; labelledBy: string }) {
  const [stop, setStop] = useState<Stop>('half'), [drag, setDrag] = useState<number | null>(null);
  const from = useRef<{ y: number; h: number; moved: boolean } | null>(null), body = useRef<HTMLDivElement>(null);
  useEffect(() => { if (stop === 'peek') body.current?.scrollTo(0, 0); }, [stop]);

  const down = (e: PointerEvent) => { from.current = { y: e.clientY, h: height(stop), moved: false }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    const f = from.current;
    if (!f) return;
    const dy = f.y - e.clientY;
    if (Math.abs(dy) > 4) f.moved = true;
    if (f.moved) setDrag(Math.max(80, Math.min(innerHeight * 0.92, f.h + dy)));
  };
  const up = () => {
    const h = drag;
    if (from.current?.moved && h !== null) setStop(STOPS.reduce((a, b) => (Math.abs(height(b) - h) < Math.abs(height(a) - h) ? b : a)));
    setDrag(null);
  };
  const click = () => {
    if (!from.current?.moved) setStop(stop === 'peek' ? 'half' : stop === 'half' ? 'full' : 'peek');
    from.current = null;
  };
  // Tabbing into a link below the fold of a lowered sheet opens it, so the focused thing can be seen.
  const focus = (e: FocusEvent) => { if (stop === 'peek' && e.target.matches(':focus-visible') && !e.target.matches('h2')) setStop('half'); };
  return (
    <aside className={`panel ${stop} ${drag === null ? '' : 'dragging'}`} aria-labelledby={labelledBy} style={drag === null ? undefined : ({ '--drag': `${drag}px` } as object)}>
      <button type="button" className="handle" aria-label={stop === 'full' ? 'Shrink panel' : 'Expand panel'} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={click} />
      <div className="panel-body" ref={body} onFocus={focus}>{children}</div>
    </aside>
  );
}
