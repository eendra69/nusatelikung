# Geo-Politik Indonesia 2030 — prototipe Tahap 2

Game strategi lokal berbahasa Indonesia, enam ronde, satu hingga empat manusia pada satu perangkat. AI mengisi kursi lainnya. Semua presiden fiktif. Papan memakai model prosedural Three.js; tidak ada aset berbayar atau API pembuat aset.

## Menjalankan

Butuh Node.js 22.12+ atau 24+. Buka PowerShell di folder ini:

```powershell
npm install
npm run dev -- --open
```

Buka http://127.0.0.1:5188. Selama sesi pengembangan ini server sudah dijalankan pada alamat tersebut. Anda juga dapat mengeklik dua kali `Mainkan.cmd`.

Untuk produksi:

```powershell
npm run build
npm run preview -- --open
```

Buka http://127.0.0.1:4188. Folder `dist/` dapat dihosting sebagai situs statis dengan base relatif. HTML tidak dibuka langsung melalui `file://`.

## Bermain

1. Pilih jumlah manusia, kursi pertama, seed, dan presiden (acak secara default). Kursi manusia berikutnya mengikuti urutan faksi yang tersisa. Timer dapat dimatikan; duel otomatis tersedia.
2. Dengarkan efek presiden lalu kirim pesan negosiasi. Janji, ancaman, dan ajakan memengaruhi prioritas AI, tetapi tidak mengikat. Pelanggaran janji dan pengkhianatan Pakta memengaruhi kepercayaan AI.
3. Pilih token lalu wilayah yang menyala, atau seret token. Pada HP, nomor pada peta mengidentifikasi wilayah; mengetuknya menampilkan nama lengkap di panel kanan. Panel kanan dapat digulir. Klik catatan penempatan untuk mengambil token kembali.
4. Pilih Setia/Khianat secara rahasia. Pakta memerlukan penerimaan kedua pemain. Layar penutup muncul setiap pergantian kursi manusia; jangan melihat layar pemain lain.
5. Rusia dapat menukar tepat dua tokennya setelah melihat punggung semua token. Duel memakai A/L atau dua tombol di layar; tekan dekat tengah. Bantuan dan perpindahan tab menjeda permainan.
6. Buka hasil satu demi satu atau lewati seluruh bukaan. Papan baru diterapkan pada fase skor. Setelah enam ronde, Indonesia menang jika menguasai setidaknya empat wilayah. Jika tidak, skor pemain menentukan pemenang.

Tombol `?` membuka panduan lengkap. Tombol `∞/◷` mengatur timer saat bermain. State akhir dapat diunduh sebagai JSON. Main lagi kembali ke pengaturan dengan seed berikutnya.

## Penyesuaian yang sengaja diterapkan

Simulasi aturan asli menghasilkan jurang antar-presiden. Sesuai izin penyeimbangan dalam brief, prototipe menggunakan:

- Nasionalis merebut satu wilayah hanya pada akhir ronde **3 dan 6**, dengan perlindungan wilayah terakhir.
- Token Indonesia pada Pragmatis: **3,3,2,2**.
- Token Indonesia pada Koalisi Rapuh: **3,3,3,2**. Bonus pertahanan tetap menjadi nol mulai ronde 4.
- Presiden lain tetap memakai **3,3,2,1**.

Kabar Istana dan panduan menampilkan aturan aktif. Nilai awal disimpan pada `BASE_RULES`; nilai aktif pada `BALANCE_RULES`. Kemenangan Indonesia diperiksa setelah ronde keenam, karena Indonesia memulai dengan delapan wilayah.

Lihat [laporan keseimbangan](artifacts/balance-report.md) untuk seluruh angka sebelum/sesudah. Konfirmasi 5.000 permainan menghasilkan Indonesia **32,08%**; seluruh target Indonesia per presiden tercapai. Rusia **33,04%** dari kemenangan pemain, masih di atas target maksimum 32%. Angka ini memakai AI melawan AI dengan Pakta dan duel otomatis, tanpa pesan negosiasi aktif.

## Pemeriksaan

```powershell
npm test
npm run build
npm run simulate -- --games=1000
npm run test:browser
```

`--games=1000` berarti 1.000 permainan untuk masing-masing lima presiden, bukan total 1.000. Semua keputusan acak aturan dan AI memakai pengacak ber-seed. Waktu tekan duel manusia adalah input tambahan yang perlu disimpan untuk replay interaksi yang sama.

- `src/core/`: aturan murni, data, RNG, AI. Tidak mengimpor DOM atau Three.js.
- `src/main.ts`: fase, input, negosiasi, privasi, dan antarmuka.
- `src/board.ts`: papan Three.js dan pemilihan wilayah.
- `tests/`: Vitest aturan dan Playwright alur browser.
- `artifacts/final-evidence.md`: bukti pengujian dan keterbatasan.

## Batas pekerjaan

**Berhenti pada Tahap 2 untuk menunggu penilaian keseruan.** Efek pertempuran mainan, transformasi token, kamera aksi, suara, diorama akhir, potret presiden, serta tutorial interaktif satu ronde belum dikerjakan. Panduan teks tersedia. Durasi manusia 25–30 menit dan performa 60 fps pada HP fisik belum diukur. Uji browser pada kedua ukuran adalah pemeriksaan prototipe, bukan pernyataan bahwa Tahap 5 telah selesai.
