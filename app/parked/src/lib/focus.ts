import { link } from '../../../src/lib/base.ts';

let row: string | null = null;
/** Called when a resort is opened from the snow list, so closing it can go back to that row. */
export const openedFromList = (slug: string) => { row = slug; };
/** After the resort panel closes: the list row it came from, else the search box. On touch the search box would raise the keyboard, so the title takes the focus there. */
export function returnFocus() {
  const slug = row;
  row = null;
  requestAnimationFrame(() => {
    const el = (slug && document.querySelector<HTMLElement>(`.top a[href="${link(`/r/${slug}`)}"]`)) || document.querySelector<HTMLElement>(matchMedia('(pointer: coarse)').matches ? 'h1 a' : '#search');
    el?.focus({ preventScroll: !slug });
  });
}
