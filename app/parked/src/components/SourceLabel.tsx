import { formatDistance, type Reading, type ResortDetail } from '@snowglobe/shared';
import { ago } from '../../../src/lib/format.ts';
import { useStore } from '../store.ts';

/**
 * Every snow number in the app is shown with this beside it: "Atwater station, 0.9 mi away · 4 h ago", or "Modeled · Open-Meteo · 4 h ago".
 * The distance needs the resort's own file, so it is left out on the globe and in the list. The station's full name is under Sources.
 */
export function SourceLabel({ reading, station }: { reading: Reading; station?: ResortDetail['station'] }) {
  const units = useStore((s) => s.units), name = reading.kind === 'station' ? /^SNOTEL \d+ (.+)$/.exec(reading.sourceName)?.[1] : undefined;
  const near = name && station?.name === name ? `, ${formatDistance(station.distanceKm, units)} away` : '';
  const from = name ? <><b>{name} station</b>{near}</> : <><b>{reading.kind === 'reported' ? 'Reported' : reading.kind === 'station' ? 'Station' : 'Modeled'}</b> · {reading.sourceName}</>;
  return <span className="source">{from} · {ago(reading.observedAt)}</span>;
}
