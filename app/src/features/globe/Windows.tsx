import { useId } from 'react';
import { WINDOWS } from '../../lib/scale.ts';
import { useStore } from '../../store.ts';

/** Which stretch of snow the dots and the list show. */
export function Windows() {
  const win = useStore((s) => s.window), name = useId();
  return (
    <div className="windows" role="radiogroup" aria-label="Time window">
      {WINDOWS.map((w) => (
        <label key={w.id}>
          <input type="radio" name={name} checked={win === w.id} onChange={() => useStore.setState({ window: w.id })} />
          <span>{w.label}</span>
        </label>
      ))}
    </div>
  );
}
