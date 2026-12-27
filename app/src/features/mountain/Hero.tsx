import type { Print, ResortIndex } from '@snowglobe/shared';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Header } from '../../components/Header.tsx';
import { link } from '../../lib/base.ts';
import { loadPrint } from '../../lib/data.ts';
import { nameOf, regionOf, REGIONS } from '../../lib/region.ts';
import { useFile } from '../../lib/use.ts';
import { useStore } from '../../store.ts';

/** Long names get smaller letters, so they stay within three lines. */
const size = (name: string) => (name.length <= 18 ? 'short' : name.length <= 30 ? 'long' : 'longest');

/** The one bold thing on the page: the resort's real mountain, cut like a woodblock, with its lifts printed in red. */
export function Hero({ resort, pinned, children }: { resort: ResortIndex; pinned: boolean; children: ReactNode }) {
  const print = useFile(loadPrint, resort.slug), name = nameOf(resort), title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (useStore.getState().moved) title.current?.focus({ preventScroll: true }); }, []);
  const file = (frame: string) => link(`/data/print/${resort.slug}-${frame}.webp`);
  return (
    <div className={`hero ${print === null ? 'plain' : ''}`} style={{ '--sky': REGIONS[regionOf(resort)].sky } as CSSProperties}>
      <div className="sky">
        <Header current={pinned ? 'home' : null} find />
        <div className="words"><h1 ref={title} tabIndex={-1} className={size(name)}>{name}</h1>{children}</div>
      </div>
      {print !== null && (
        <div className="print"><div className="paper">
          <picture>
            <source media="(min-width: 640px)" srcSet={file('wide')} width={1800} height={984} />
            <img src={file('tall')} width={840} height={1120} alt={`${name}, drawn like a woodblock print from its real shape, with its lifts in red`} fetchPriority="high" />
          </picture>
          {print && <><Lifts of={print.wide} frame="wide" w={1800} h={984} /><Lifts of={print.tall} frame="tall" w={840} h={1120} /></>}
        </div></div>
      )}
    </div>
  );
}

function Lifts({ of, frame, w, h }: { of: Print['wide']; frame: string; w: number; h: number }) {
  const d = of.lifts.flatMap((l) => l.parts).map((p) => `M${p.map(([x, y]) => `${(x * w).toFixed(0)} ${(y * h).toFixed(0)}`).join('L')}`).join('');
  return (
    <div className={`lifts ${frame}`} aria-hidden="true">
      <svg viewBox={`0 0 ${w} ${h}`}><path d={d} className="edge" /><path d={d} /></svg>
      {of.labels.map((l) => <span key={l.name} style={{ left: `${l.x * 100}%`, top: `${l.y * 100}%` }}>{l.name}</span>)}
    </div>
  );
}
