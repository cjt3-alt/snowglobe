import { formatSnowfall } from '@snowglobe/shared';
import type { Map as MapLibre } from 'maplibre-gl';
import { useLayoutEffect, useRef, type RefObject } from 'react';
import { SourceLabel } from '../../components/SourceLabel.tsx';
import { place } from '../../../../src/lib/format.ts';
import { WINDOWS } from '../../lib/scale.ts';
import { useStore } from '../../store.ts';

const rad = Math.PI / 180;
export function HoverCard({ mapRef }: { mapRef: RefObject<MapLibre | null> }) {
  const { hovered, resorts, snow, window: win, units } = useStore();
  const el = useRef<HTMLDivElement>(null);
  const resort = hovered === null ? null : resorts?.[hovered];

  useLayoutEffect(() => {
    const map = mapRef.current;
    if (!map || !resort) return;
    const follow = () => {
      const card = el.current;
      if (!card) return;
      const p = map.project(resort.center), c = map.getCenter(), [lng, lat] = resort.center;
      const facing = Math.sin(lat * rad) * Math.sin(c.lat * rad) + Math.cos(lat * rad) * Math.cos(c.lat * rad) * Math.cos((lng - c.lng) * rad);
      const w = map.getContainer().clientWidth, half = card.offsetWidth / 2;
      const x = Math.min(Math.max(p.x, half + 12), w - half - 12), below = p.y < card.offsetHeight + 24;
      card.style.visibility = facing > 0.25 || map.getZoom() > 6 ? 'visible' : 'hidden';
      card.style.transform = `translate(${x - half}px, ${below ? p.y + 16 : p.y - card.offsetHeight - 16}px)`;
    };
    follow();
    map.on('move', follow);
    return () => { map.off('move', follow); };
  });

  if (!resort) return null;
  const reading = snow?.byKey.get(resort.key)?.[win];
  return (
    <div className="card" ref={el} role={document.activeElement?.closest('.top') ? undefined : 'status' /* the focused row already says it */}>
      <strong>{resort.name}</strong>
      <span className="where">{place(resort)}</span>
      {reading && reading.value !== null ? (
        <>
          <span className="amount">{formatSnowfall(reading.value, units)} <small>{WINDOWS.find((w) => w.id === win)!.long.toLowerCase()}</small></span>
          <SourceLabel reading={reading} />
        </>
      ) : <span className="source">No snow reading for this resort yet</span>}
    </div>
  );
}
