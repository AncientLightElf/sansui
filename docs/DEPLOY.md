# Deploy

| Target | Perintah | Base | Catatan |
| --- | --- | --- | --- |
| Lokal | `npm run dev` | `/` | |
| GitHub Pages | `npm run build:pages` | `/sansui/` | Pratinjau uji saja |
| Server sendiri | `npm run build:production` | `/` | `VITE_ASSET_URL` bila aset di CDN |
| Android | `npm run build:android` | `./` | Untuk Capacitor |

**Pages.** Workflow `.github/workflows/pages.yml` hanya berjalan manual. Settings > Pages > Source harus "GitHub Actions"; menjalankannya mengganti situs Pages yang sekarang aktif. Nama repo lain: ubah `VITE_BASE` di `.env.pages`.

**Server.** Layani `dist/` lewat HTTPS dengan kompresi. File di `assets/` hasil Vite ber-hash, aman di-cache lama; `world/` dan `assets/manifest.json` sebaiknya `no-cache`.

**Android (rencana, belum dibuat).** `npm i @capacitor/core @capacitor/cli @capacitor/android`, `npx cap init` dengan `webDir: dist`, `npx cap add android`, lalu `npx cap sync` sesudah setiap build. Orientasi `sensorLandscape`, layar penuh, minimal WebView 113. Yang perlu diuji di perangkat: memori GPU, panas, tombol kembali, dan jeda saat aplikasi di latar belakang.
