import type { ReactNode } from 'react';
import { link } from '../../../src/lib/base.ts';
import { openAbout } from '../router.ts';

export const AboutLink = ({ children }: { children: ReactNode }) =>
  <a href={link('/about')} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openAbout(); }}>{children}</a>;
