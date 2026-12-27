import { reducedMotion } from '../../map/camera.ts';
import { warm } from '../../../../src/lib/data.ts';
import { landings, pickLanding, shakeDetector } from '../../lib/shake.ts';
import { openResort } from '../../router.ts';
import { useStore } from '../../store.ts';

export const FLURRY_MS = 1500;
let last: string | null = null;
export function shake() {
  const { resorts, snow, slug, shaking, about, compare } = useStore.getState();
  if (!resorts || !snow || slug || shaking || about || compare) return;
  const to = pickLanding(landings(resorts, snow.byKey), last);
  if (!to) return;
  last = to.key;
  if (reducedMotion()) { openResort(to.slug); return; }
  warm(to.slug);
  useStore.setState({ shaking: true, hovered: null });
  setTimeout(() => {
    useStore.setState({ shaking: false });
    if (!useStore.getState().slug) openResort(to.slug); // unless something else was opened meanwhile
  }, FLURRY_MS);
}

type AskingMotion = typeof DeviceMotionEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };
/** Touch devices only: many laptops have the event but no sensor behind it. */
export const canMove = () => typeof DeviceMotionEvent !== 'undefined' && matchMedia('(hover: none) and (pointer: coarse)').matches;

let stop: (() => void) | null = null;
/** Only ever called from a tap. iPhones show their own permission question here; others need none. */
export async function toggleMotion() {
  if (stop) { stop(); stop = null; useStore.setState({ motion: 'off' }); return; }
  try {
    const ask = (DeviceMotionEvent as AskingMotion).requestPermission;
    if (ask && (await ask.call(DeviceMotionEvent)) !== 'granted') throw new Error('not allowed');
  } catch { useStore.setState({ motion: 'blocked' }); return; }
  if (stop) return;
  const hit = shakeDetector();
  const listen = (e: DeviceMotionEvent) => { const a = e.accelerationIncludingGravity; if (a && a.x !== null && a.y !== null && a.z !== null && hit([a.x, a.y, a.z], e.timeStamp)) shake(); };
  addEventListener('devicemotion', listen);
  stop = () => removeEventListener('devicemotion', listen);
  useStore.setState({ motion: 'on' });
}
