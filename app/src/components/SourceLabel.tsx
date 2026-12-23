import type { Reading } from '@snowglobe/shared';
import { ago } from '../lib/format.ts';

const KIND = { reported: 'Reported', station: 'Station', modeled: 'Modeled' } as const;
/** Every snow number in the app is shown with this beside it. */
export function SourceLabel({ reading }: { reading: Reading }) {
  return <span className="source"><b>{KIND[reading.kind]}</b> · {reading.sourceName} · {ago(reading.observedAt)}</span>;
}
