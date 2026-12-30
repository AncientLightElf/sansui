# Terra: Isekai Reincarnation

Petualangan 3D di web (Three.js, TypeScript, Vite) untuk desktop dan HP. Wilayah pertama: Kerajaan Elf di bawah dan di dalam Yggdrasil, 1,6 × 1,6 km, masterplan v5 Kompak.

Status: **prototipe internal**, bukan rilis. Lihat [docs/STATUS.md](docs/STATUS.md).

![Gerbang Pintu Hutan](docs/img/02-gerbang.webp)

## Menjalankan

```bash
npm install
```

```bash
npm run dev
```

| Perintah | Fungsi |
| --- | --- |
| `npm run build:pages` / `build:production` / `build:android` | Build per target, hasil di `dist/` |
| `npm run test:world` | Memeriksa data dunia: koordinat, sungai, jalur, spiral, rumah, manifest |
| `npm run test:walk -- jalur0,lift` | Menjalankan pemain otomatis di Chromium (server dev harus hidup; `BASE`, `CHROME` bisa diatur) |

## Kontrol

| Aksi | Desktop | HP |
| --- | --- | --- |
| Gerak | WASD / panah | Joystick kiri |
| Kamera | Mouse, roda untuk jarak | Geser sisi kanan, cubit untuk jarak |
| Lari, lompat | Shift, Spasi | Tombol kanan |
| Interaksi, peta, jeda | E, M, Esc | Tombol di layar |

Tambahkan `?uji` pada URL untuk membuka objek `window.terra`.

## Struktur

- `src/data/` tata letak dunia, material, dan daftar karakter: sumber kebenaran untuk angka
- `src/world/` medan, zona, instancing, air, langit, lift, shader
- `src/character/`, `src/camera/`, `src/controls/`, `src/collision/` pemain
- `src/ui/`, `src/minimap/`, `src/interactions/`, `src/audio/` antarmuka dan suara
- `tools/world/` pembangkit data dunia; `tools/blender/` pembuat aset; `tools/pipeline/` pengemas dan uji
- `art/blend/` sumber `.blend`; `public/assets/` GLB dan tekstur siap pakai

Dokumen: [koordinat dan skala](docs/WORLD.md), [art bible](docs/ART_BIBLE.md), [aset dan lisensi](docs/ASSETS.md), [deploy](docs/DEPLOY.md), [status](docs/STATUS.md).
