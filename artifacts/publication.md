# Publikasi Nusa Telikung

Judul resmi yang dikonfirmasi pengguna adalah **Nusa Telikung**. Geo-Politik Indonesia 2030 menjadi subjudul/deskripsi skenario. Judul browser, header, menu awal, nama paket npm dan nama unduhan state JSON sudah disesuaikan.

Target repositori yang diminta: https://github.com/eendra69/nusatelikung, branch `main`.

Paket memuat source Vite/TypeScript/Three.js, aturan dan AI, pengujian Vitest/Playwright, laporan simulasi, bukti browser dan tiga gambar konsep terbaru dari pengguna. Referensi konsep ada pada [assets/concepts](../assets/concepts/README.md); file gambar dipertahankan tanpa modifikasi dan belum digunakan sebagai aset runtime.

Verifikasi sebelum push:

- `npm test`: 73 tes aturan lulus.
- `npm run build`: TypeScript dan Vite produksi lulus.
- `$env:GAME_URL='http://127.0.0.1:4188'; npm run test:browser`: 15 tes lulus, 1 kasus sentuh dilewati pada laptop, 37,3 detik. Alur enam ronde dan privasi pemain diperiksa di laptop serta HP mendatar.
- `git diff --cached --check`: lulus setelah normalisasi akhir baris.

Dependensi `node_modules`, hasil build `dist`, hasil sementara Playwright, file environment dan cache tidak masuk commit. Prototipe tetap Tahap 2, peta Nusantara 18 wilayah, empat faksi dan aturan token yang sudah disepakati. Target keseimbangan belum tercapai; lihat [laporan aktif](nusantara-18/balance-report.md). Pengerjaan diorama/komponen/UI akhir dari konsep gambar belum dilakukan.
