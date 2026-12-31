# Aset dan lisensi

Semua geometri dunia dibuat prosedural dengan Blender (`tools/blender/`), kecuali batu pindaian dan pohon. Pohon dibuat `tools/trees/build.mjs` dari ez-tree. GLB memakai kompresi meshopt dan merujuk tekstur bersama di `public/assets/textures/`.

| Sumber | Dipakai untuk | Lisensi |
| --- | --- | --- |
| Poly Haven, ambientCG (lewat paket npm aframe-enviropacks 0.10.0 dan com.mavrodiev.asset-library 1.4.0) | Tekstur tanah, kulit kayu, papan, batu | CC0 |
| Poly Haven, kloofendal_48d puresky | Langit dan cahaya lingkungan | CC0 |
| rubberduck | Batu berlumut | CC0 |
| LOLIPOP (@lolipop_1707) | Tekstur semak dan rumput, dipotong ke atlas | CC BY 4.0 |
| Daniel Greenheck, @dgreenheck/ez-tree 1.1.0 | Generator 16 varian pohon dan 2 semak; tekstur daun oak, ash, dan jarum | MIT |
| TextureCan 588 (lewat ez-tree) | Kulit pinus | CC0 |
| Rohan Karim, sketchfab.com/rohankarim | Karakter "Blindfolded Android Swordswoman - Image to STL" | CC BY 4.0 |
| Marcellus, Alegreya Sans | Huruf | SIL OFL |

**Karakter.** Berkas asal 985.610 segitiga tanpa rig, disederhanakan ke 59.995, diberi rangka 19 tulang dan klip idle, walk, run, jump; bentuk dan tekstur tidak didesain ulang. Lisensi CC BY berlaku untuk karya pembuat model; sosoknya menyerupai karakter gim milik pihak lain, jadi periksa haknya sebelum rilis publik atau komersial.

Menambah karakter: taruh GLB di `public/assets/character/`, tambah entri di `src/data/character.json` (tinggi, arah, pivot, nama klip, kredit). Untuk GLB tanpa rig: `slim_character.mjs`, `rig_character.py` dengan titik sendi seperti `rig_2b.json`, lalu `pack_character.mjs`.

## Membangun ulang

`PY=<python dengan bpy> SRC=<folder paket npm sumber> tools/build_assets.sh`, `node tools/trees/build.mjs`, `python tools/world/gen_world.py`, `python tools/world/gen_map.py`, `node tools/pipeline/pack.mjs`. Tekstur saja: `build_textures.py <SRC> foliage turf pinebark`. Daun maple dan tekstur rumput rapat (`turf`) digambar oleh skrip itu.

## Daftar model

Segitiga per LOD, ukuran berkas, dan jumlah penempatan.

| Model | LOD0 | LOD1 | Tabrakan | KB | Jumlah |
| --- | ---: | ---: | ---: | ---: | ---: |
| air-terjun | 2352 |  |  | 22 | 1 |
| akar_0_1 | 12006 | 1050 | 1728 | 132 | 1 |
| akar_0_2 | 8352 | 898 | 1532 | 102 | 1 |
| akar_1_0 | 9306 | 882 | 1480 | 109 | 1 |
| akar_1_1 | 24480 | 2160 | 3600 | 271 | 1 |
| akar_1_2 | 18576 | 1780 | 3016 | 215 | 1 |
| akar_1_3 | 6984 | 614 | 1024 | 83 | 1 |
| akar_2_0 | 12096 | 1238 | 2108 | 141 | 1 |
| akar_2_1 | 20844 | 1830 | 3064 | 232 | 1 |
| akar_2_2 | 32040 | 3080 | 5256 | 361 | 1 |
| akar_2_3 | 6174 | 676 | 1164 | 78 | 1 |
| akar_3_0 | 1008 | 80 | 112 | 17 | 1 |
| akar_3_1 | 9936 | 1016 | 1728 | 118 | 1 |
| akar_3_2 | 12744 | 1224 | 2032 | 146 | 1 |
| akar_3_3 | 2088 | 160 | 240 | 29 | 1 |
| arena_post | 612 | 66 | 66 | 15 | 23 |
| arena_root | 1540 | 120 | 28 | 25 | 20 |
| batang_dalam_0 | 70366 | 5398 | 6436 | 695 | 1 |
| batang_dalam_1 | 49720 | 4152 | 4688 | 504 | 1 |
| batang_dalam_2 | 44672 | 3600 | 4336 | 460 | 1 |
| batang_dalam_3 | 96196 | 8444 | 9436 | 929 | 1 |
| batang_dalam_4 | 86592 | 7696 | 8432 | 849 | 1 |
| batang_dalam_5 | 9992 | 664 | 492 | 114 | 1 |
| batang_luar_0 | 104764 | 6432 | 756 | 772 | 1 |
| batang_luar_1 | 47652 | 3168 | 936 | 423 | 1 |
| batang_luar_2 | 35696 | 2296 | 816 | 313 | 1 |
| batang_luar_3 | 70164 | 6336 | 936 | 612 | 1 |
| batang_luar_4 | 65340 | 5940 | 936 | 570 | 1 |
| batang_luar_5 | 24656 | 656 | 816 | 221 | 1 |
| batang_luar_6 | 43200 | 4224 | 576 | 315 | 1 |
| bench | 148 | 148 | 28 | 9 | 64 |
| broad | 64 | 20 |  | 6 | 1 |
| bush | 52 | 18 |  | 7 | 1 |
| dahan_jauh | 3094 |  |  | 35 | 1 |
| dark-elf | 40516 |  | 2284 | 464 | 1 |
| fence | 224 | 82 |  | 13 | 274 |
| fern | 90 | 20 |  | 7 | 1 |
| flower_violet | 48 | 36 |  | 7 | 1 |
| flower_white | 48 | 36 |  | 7 | 1 |
| gerbang | 125768 | 42898 | 944 | 2025 | 1 |
| grass | 6 | 4 |  | 5 | 1 |
| guild | 18982 |  | 494 | 281 | 1 |
| house_a | 4854 | 1124 | 232 | 117 | 51 |
| house_b | 8210 | 1588 | 336 | 158 | 32 |
| house_c | 6732 | 1048 | 232 | 146 | 37 |
| house_platform | 2014 | 312 | 80 | 42 | 120 |
| ivy | 120 | 8 |  | 6 | 1 |
| jembatan-gantung-1040 | 3360 |  | 320 | 38 | 1 |
| jembatan-gantung-280 | 5040 |  | 480 | 55 | 1 |
| jembatan-gantung-530 | 5040 |  | 480 | 55 | 1 |
| jembatan-gantung-800 | 5040 |  | 480 | 55 | 1 |
| jembatan-selatan | 10836 |  | 328 | 161 | 1 |
| lantern_dark | 324 | 54 |  | 15 | 15 |
| lantern_hook | 432 | 80 |  | 17 | 116 |
| lantern_post | 560 | 60 |  | 20 | 352 |
| lantern_wall | 324 | 54 |  | 15 | 284 |
| lift | 4876 | 44 |  | 70 | 1 |
| paviliun | 21800 |  | 768 | 306 | 1 |
| planter_a | 1348 | 246 | 40 | 40 | 79 |
| planter_b | 884 | 200 | 40 | 28 | 70 |
| portal | 15504 |  | 760 | 215 | 1 |
| puff | 2196 | 434 |  | 52 | 1 |
| rail | 546 | 140 |  | 17 | 11350 |
| rail_dark | 546 | 140 |  | 15 | 62 |
| rock_0 | 1654 | 264 | 164 | 58 | 1 |
| rock_1 | 500 | 100 | 50 | 19 | 1 |
| rock_2 | 806 | 160 | 79 | 28 | 1 |
| rope_rail | 108 | 40 |  | 9 | 880 |
| spray | 88 | 28 |  | 8 | 1 |
| stall_a | 6636 | 412 | 140 | 118 | 8 |
| stall_b | 6636 | 412 | 140 | 119 | 11 |
| stall_c | 6636 | 412 | 140 | 119 | 11 |
| sungai | 6060 |  |  | 43 | 1 |
| tajuk | 22940 |  |  | 233 | 1 |
| target | 452 | 452 | 80 | 14 | 3 |
| tebing | 4386 |  | 640 | 47 | 1 |
| tingkat-aula-410 | 28701 | 848 | 980 | 314 | 1 |
| tingkat-dahan-1040 | 5728 | 304 | 336 | 76 | 1 |
| tingkat-dahan-1040-b0 | 3544 | 742 | 536 | 56 | 1 |
| tingkat-dahan-1040-b1 | 3516 | 742 | 536 | 56 | 1 |
| tingkat-dahan-1040-b2 | 3668 | 776 | 568 | 58 | 1 |
| tingkat-dahan-1040-b3 | 3336 | 704 | 528 | 54 | 1 |
| tingkat-dahan-280 | 6136 | 320 | 352 | 81 | 1 |
| tingkat-dahan-280-b0 | 5080 | 1040 | 744 | 76 | 1 |
| tingkat-dahan-280-b1 | 5008 | 1032 | 736 | 75 | 1 |
| tingkat-dahan-280-b2 | 5008 | 1032 | 736 | 76 | 1 |
| tingkat-dahan-280-b3 | 4956 | 1024 | 728 | 75 | 1 |
| tingkat-dahan-280-b4 | 5684 | 1160 | 816 | 83 | 1 |
| tingkat-dahan-280-b5 | 4956 | 1024 | 728 | 75 | 1 |
| tingkat-dahan-530 | 6136 | 320 | 352 | 81 | 1 |
| tingkat-dahan-530-b0 | 5360 | 1096 | 776 | 79 | 1 |
| tingkat-dahan-530-b1 | 4640 | 968 | 688 | 71 | 1 |
| tingkat-dahan-530-b2 | 5088 | 1058 | 760 | 76 | 1 |
| tingkat-dahan-530-b3 | 4432 | 912 | 664 | 68 | 1 |
| tingkat-dahan-530-b4 | 4640 | 968 | 688 | 71 | 1 |
| tingkat-dahan-530-b5 | 4712 | 968 | 696 | 71 | 1 |
| tingkat-dahan-800 | 6136 | 320 | 352 | 81 | 1 |
| tingkat-dahan-800-b0 | 4640 | 968 | 688 | 70 | 1 |
| tingkat-dahan-800-b1 | 4712 | 968 | 696 | 72 | 1 |
| tingkat-dahan-800-b2 | 4712 | 968 | 696 | 71 | 1 |
| tingkat-dahan-800-b3 | 4308 | 896 | 648 | 66 | 1 |
| tingkat-dahan-800-b4 | 4684 | 968 | 696 | 71 | 1 |
| tingkat-dahan-800-b5 | 4036 | 840 | 616 | 62 | 1 |
| tree_pine_0 | 4984 | 640 |  | 142 | 506 |
| tree_pine_1 | 4336 | 564 |  | 124 | 467 |
| tree_pine_2 | 4984 | 640 |  | 142 | 411 |
| tree_fir_0 | 5880 | 804 |  | 178 | 373 |
| tree_fir_1 | 6488 | 870 |  | 196 | 344 |
| tree_fir_2 | 5120 | 702 |  | 156 | 485 |
| tree_oak_0 | 6224 | 1606 |  | 215 | 1626 |
| tree_oak_1 | 6956 | 1816 |  | 241 | 1550 |
| tree_oak_2 | 6224 | 1606 |  | 215 | 1920 |
| tree_ash_0 | 5638 | 1428 |  | 189 | 1352 |
| tree_ash_1 | 5638 | 1428 |  | 190 | 1632 |
| tree_maple_0 | 6182 | 1570 |  | 211 | 487 |
| tree_maple_1 | 6834 | 1788 |  | 234 | 479 |
| tree_maple_2 | 6164 | 1570 |  | 210 | 492 |
| tree_giant_0 | 11912 | 2960 |  | 364 | 154 |
| tree_giant_1 | 11912 | 2960 |  | 364 | 156 |
| tree_bush_0 | 2502 | 856 |  | 100 | 5207 |
| tree_bush_1 | 1070 | 326 |  | 41 | 5187 |
| watch_hut | 3740 | 1956 | 104 | 125 | 1 |
| watchtower | 4300 | 2516 | 104 | 149 | 4 |
| wisteria | 88 | 32 |  | 8 | 1 |