# Status: prototipe internal

## Berfungsi dan diuji

Diuji otomatis di Chromium dengan WebGL perangkat lunak (`npm run test:world`, `npm run test:walk`):

- 14 jalur darat dijalani dari ujung ke ujung, juga memutari portal dan pintu Dark Elf
- Dua spiral dari +100 sampai +1.040 m; 22 dahan sampai ujungnya; tangga Dark Elf turun dan naik
- Dua lift ke enam lantai; pindah cepat ke 19 tempat; jatuh dari dahan kembali ke pijakan terakhir; berenang; batas wilayah; lompat
- Build Pages (`/sansui/`), server (`/`), dan path relatif Android memuat tanpa berkas hilang
- Judul, layar muat, minimap, peta dunia, penunjuk tujuan, interaksi, pengaturan, pemilih karakter; tata letak desktop, HP lanskap, dan potret

## Angka

| | |
| --- | --- |
| Unduhan total `dist` | 38 MB, zona dimuat bertahap |
| Model dunia | 110 GLB, 15,1 MB |
| Preset Tinggi, 1600 × 900 | 105 sampai 313 draw call; 0,17 sampai 2,1 juta segitiga |
| Preset Rendah | sekitar 250 draw call, 0,7 juta segitiga |

FPS **belum diukur di perangkat sungguhan**. Lingkungan uji tidak punya GPU, jadi angka FPS dari sana tidak berarti.

## Belum ada atau sementara

- Animasi karakter dibuat prosedural, bukan motion capture; kaki belum menyesuaikan lereng, rok dan rambut tidak bersimulasi, tidak ada animasi renang
- Karakter Elf milik sendiri belum dikirim. GLB lain bisa dimuat dari menu Karakter
- Tidak ada NPC, percakapan, misi, pertarungan, inventaris, atau multipemain; HUD tidak menampilkannya sebagai tombol palsu
- Rumah hanya bisa dilihat dari luar; portal adalah lokasi, belum aktif
- Pohon dan bangunan prosedural: konsisten, tetapi belum setara aset pahatan tangan AAA
- Tekstur masih WebP, belum KTX2, sehingga memori GPU di HP lebih besar dari seharusnya
- Suara disintesis; belum ada musik rekaman. Paket Android belum dibuat

## Berikutnya

1. Ukur FPS dan memori di dua atau tiga HP kelas menengah, sesuaikan preset
2. KTX2 untuk tekstur
3. Foot IK dan klip animasi berkualitas
4. NPC pasar dan interior rumah
