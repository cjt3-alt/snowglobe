import type { ComponentProps } from 'react';
import { link } from '../lib/base.ts';
import { go } from '../router.ts';

/** A link inside the app. Opening it in a new tab still works. */
export function Link({ to, onClick, ...rest }: Omit<ComponentProps<'a'>, 'href'> & { to: string }) {
  return <a {...rest} href={link(to)} onClick={(e) => { onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(to); }} />;
}
