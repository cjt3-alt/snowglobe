/** Where the app lives: "/" on the laptop, "/snowglobe/" on GitHub Pages. Set by Vite's `base`. */
const ROOT = import.meta.env.BASE_URL.replace(/\/$/, '');
/** An address inside the app ("/about") as the browser needs it. */
export const link = (path: string, root = ROOT) => root + path;
/** The browser's address as the app knows it, always starting with "/". */
export const here = (pathname = location.pathname, root = ROOT) => (root && (pathname === root || pathname.startsWith(`${root}/`)) ? pathname.slice(root.length) : pathname) || '/';
/** The name to save something under. All sites at owner.github.io share one browser storage, so there it starts with the folder. */
export const storageName = (name: string, root = ROOT) => (root ? `${root.slice(1)}:${name}` : name);
