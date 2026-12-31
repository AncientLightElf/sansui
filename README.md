# Terra: Isekai Reincarnation

Petualangan 3D di web (Three.js, TypeScript, Vite) untuk desktop dan HP. Wilayah pertama: Kerajaan Elf di bawah dan di dalam Yggdrasil, 1,6 × 1,6 km, masterplan v5 Kompak.

Status: **prototipe internal**, bukan rilis. Lihat [docs/STATUS.md](docs/STATUS.md).

![Gerbang istana Pintu Hutan](docs/img/02-gerbang.webp)

## Galeri

Semua gambar diambil langsung dari permainan.

### Pintu Hutan

| Cabang Guild Petualang | Portal perjalanan |
| --- | --- |
| ![Guild Petualang di sisi plaza](docs/img/10-guild.webp) | ![Portal di plaza gerbang](docs/img/11-portal.webp) |
| **Dalam guild** | **Papan petualang** |
| ![Ruang dalam guild](docs/img/12-guild-dalam.webp) | ![Papan berisi kemajuan penjelajahan](docs/img/24-papan-guild.webp) |

### Hutan dan padang

| Padang rumput | Hutan pinus |
| --- | --- |
| ![Rumput di bawah maple](docs/img/13-padang.webp) | ![Hutan pinus](docs/img/14-hutan-pinus.webp) |
| **Jalan Utama** | |
| ![Jalan di tepi hutan](docs/img/15-jalan-hutan.webp) | |

### Kerajaan Elf

| Yggdrasil dari 4 km | Pasar Akar |
| --- | --- |
| ![Yggdrasil dari kejauhan](docs/img/01-luar-4km.webp) | ![Pasar Akar](docs/img/04-pasar.webp) |
| **Dasar batang** | **Aula Kelahiran, +410 m** |
| ![Bagian dalam batang](docs/img/05-batang.webp) | ![Aula Kelahiran](docs/img/08-aula-kelahiran.webp) |
| **Dahan Mahkota, +1.040 m** | **Air Terjun** |
| ![Dahan Mahkota](docs/img/09-dahan-mahkota.webp) | ![Air Terjun](docs/img/06-air-terjun.webp) |
| **Aula Dark Elf** | **Arena Hutan** |
| ![Aula Dark Elf](docs/img/07-dark-elf.webp) | ![Arena Hutan](docs/img/03-arena.webp) |

### Antarmuka

| Menu judul | Peta dunia |
| --- | --- |
| ![Menu judul](docs/img/20-judul.webp) | ![Peta dunia](docs/img/23-peta-dunia.webp) |
| **Desktop** | **HP** |
| ![HUD desktop](docs/img/21-main-desktop.webp) | ![HUD HP](docs/img/22-main-hp.webp) |

Karakter pada gambar: model 2B oleh Rohan Karim, CC BY 4.0. Rincian di [docs/ASSETS.md](docs/ASSETS.md).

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
