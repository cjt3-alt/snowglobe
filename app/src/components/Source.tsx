import type { Reading } from '@snowglobe/shared';
import { when } from '../lib/today.ts';

/** Where a snow number comes from and how old it is, as a sentence: "Station, read at 10 am" or "Modeled by Open-Meteo at 10 am". */
export function Source({ reading, tz, now, bare }: { reading: Reading; tz: string; now: number; /** Without the full stop. */ bare?: boolean }) {
  const t = when(reading.observedAt, tz, now), end = bare ? '' : '.';
  return <span className="source">{reading.kind === 'modeled' ? <><b>Modeled</b> by {reading.sourceName} {t}{end}</> : <><b>{reading.kind === 'station' ? 'Station' : 'Reported'}</b>, read {t}{end}</>}</span>;
}
