export type Target = 'lokal' | 'pages' | 'server' | 'android';

export const target = (import.meta.env.VITE_TARGET || 'lokal') as Target;
const root = import.meta.env.VITE_ASSET_URL || import.meta.env.BASE_URL;

export const assetUrl = (path: string, version?: string) => `${root}${path}${version ? `?v=${version}` : ''}`;

/** Ambil berkas dengan percobaan ulang bertahap; koneksi HP sering putus di tengah muatan. */
export async function fetchRetry(url: string, tries = 4): Promise<Response> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
      last = new Error(`${r.status} ${url}`);
      if (r.status === 404) break;
    } catch (e) {
      last = e;
    }
    await new Promise((f) => setTimeout(f, 400 * 2 ** i));
  }
  throw last;
}
