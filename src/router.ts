import { useEffect, useState } from 'react';
const read = () => window.location.hash.replace(/^#/, '') || '/';
export const go = (path: string) => { window.location.hash = path; };
/** Hash routes work from a double-clicked file and from any static host. */
export function useRoute() {
  const [path, setPath] = useState(read);
  useEffect(() => { const f = () => { setPath(read()); window.scrollTo(0, 0); }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return path;
}
