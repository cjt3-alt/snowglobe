import { useEffect, useRef, type ReactNode } from 'react';

/** A full page over the map, which stays loaded underneath. Takes the focus, and gives it back when closed. */
export function Page({ title, close, step = '', children }: { title: string; close: () => void; /** When this changes, the page starts over and the focus goes back to its heading. */ step?: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    return () => { requestAnimationFrame(() => { if (from?.isConnected) from.focus({ preventScroll: true }); }); };
  }, []);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [step]);
  return (
    <div className="page" role="main">
      <article>
        <button type="button" className="back" onClick={close}>Back to the map</button>
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        {children}
      </article>
    </div>
  );
}
