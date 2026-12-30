type Kid = Node | string | null | undefined | false;
type Props = Record<string, unknown>;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') e.className = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c) e.append(c);
  return e;
}
const PATHS: Record<string, string> = {
  peta: 'M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20',
  jeda: 'M8 5v14M16 5v14',
  lompat: 'M12 20V7M6.5 12 12 6l5.5 6M6 3h12',
  lari: 'M5 18 11 12 5 6M12 18l6-6-6-6',
  aksi: 'M12 3c4 3 6 6.2 6 9.4A6 6 0 0 1 12 19a6 6 0 0 1-6-6.6C6 9.200 8 6 12 3zM12 21v-9',
  tutup: 'M6 6l12 12M18 6 6 18',
};
export function icon(n: keyof typeof PATHS | string) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', PATHS[n]);
  s.append(p);
  return s;
}
export const meters = (d: number) => (d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`);
