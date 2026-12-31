# Koordinat dan skala

- 1 unit = 1 meter. Karakter acuan 1,7 m.
- Peta: x timur, y utara, z elevasi. Three.js: `(x, z, -y)`. Yaw peta berlawanan jarum jam dari timur; depan modul adalah +X.
- Wilayah: x dan y dari -800 sampai +800. Yggdrasil di (0, 0), lantai +100 m.

| Area | x, y | Elevasi |
| --- | --- | --- |
| Pintu Hutan | 0, -700 | +65,8 |
| Guild Petualang | 13,6, -712,6 (ambang pintu) | +65,8 |
| Portal plaza | -17,6, -706 | +65,8 |
| Arena Hutan | -470, -250 | +101,2 |
| Pasar Akar | -190, -130 | +99,4 |
| Portal Kayu | 200, -130 | +99,2 |
| Pintu Dark Elf | -160, 120 | +100, aula di +30 |
| Paviliun Sungai | 380, 100 | +97,4 |
| Air Terjun | 540, 440 | +140 ke +100 |

Tingkat batang: Dahan Embun +280, Aula Kelahiran +410, Dahan Senandung +530, Dahan Awan +800, Dahan Mahkota +1.040. Dua jalur spiral (lereng 0,20) dan dua lift menghubungkan semuanya. Sungai turun dari +168 m di timur laut ke +55 m di selatan.

Sumber angka: `src/data/layout.json`. `tools/world/gen_world.py` menurunkannya menjadi `public/world/`: `world.json` (jalur, sungai, dahan, rumah), `placements.json` (manifest posisi modul: `x, y, z, yaw, pitch, sx, sy, sz` per zona), medan, sebaran pohon, dan `lawn.webp` (kerapatan rumput per meter: nol di jalan, tebing, tepi air, bangunan, dan bawah hutan lebat). Hutan berkelompok mengikuti noise dengan padang di antaranya; pinus dan fir di tempat tinggi dan curam, maple bergerombol, semak di tepi hutan. Ubah layout, jalankan ulang skrip, lalu `gen_map.py` untuk peta.

![Peta](img/00-peta.webp)
