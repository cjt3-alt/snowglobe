import type { ReactNode } from 'react';
import { openAbout } from '../router.ts';

export const AboutLink = ({ children }: { children: ReactNode }) =>
  <a href="/about" onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openAbout(); }}>{children}</a>;
