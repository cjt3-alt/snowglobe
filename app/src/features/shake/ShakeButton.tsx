import { useMemo } from 'react';
import { landings } from '../../lib/shake.ts';
import { useStore } from '../../store.ts';
import { shake, toggleMotion } from './shake.ts';

export function ShakeButton() {
  const { resorts, snow, shaking } = useStore();
  const any = useMemo(() => !!resorts && !!snow && landings(resorts, snow.byKey).length > 0, [resorts, snow]);
  if (!any) return null;
  return <button type="button" className="shake" aria-disabled={shaking} onClick={shake} aria-label="Shake the globe: fly to a random resort with plenty of new snow">Shake</button>;
}

export function MotionButton() {
  const motion = useStore((s) => s.motion);
  return (
    <button type="button" aria-pressed={motion === 'on'} disabled={motion === 'blocked'} onClick={() => void toggleMotion()}>
      {motion === 'on' ? 'Phone shake is on' : motion === 'blocked' ? 'Motion not allowed' : 'Use phone shake'}
    </button>
  );
}
