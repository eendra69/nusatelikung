# Bukti revisi Nusantara 18

Revisi peta, metadata, faksi, dan antarmuka telah selesai pada lingkup Tahap 2. Aturan token dan preset presiden versi sebelumnya dipertahankan sesuai klarifikasi pengguna. Penyeimbangan baru serta Tahap 3–5 belum dikerjakan.

## Hasil yang dijalankan

| Pemeriksaan | Hasil |
|---|---|
| `npm test` | **73 tes aturan lulus** |
| `npm run build` | TypeScript dan Vite produksi lulus; JS 601,76 kB /158,16 kB gzip; CSS 20,01 kB /5,14 kB gzip |
| `npm run simulate -- --games=1000` | 5.000 permainan,17,58 detik; Indonesia 58,1%; lihat laporan keseimbangan |
| Browser produksi, laptop 1440×900 dan HP 844×390 | **15 tes lulus,1 dilewati** (kasus khusus sentuh pada laptop),49,7 detik |
| Canvas inspector | Empat capture lulus: aktif dan inspeksi Sulawesi, masing-masing di dua viewport; tidak ada error konsol/page |
| Pemeriksa evidence manifest | Empat artefak pada run nusantara-18-map-1 terkonfirmasi |

Pengujian browser terakhir dijalankan pada build produksi port 4188:

```powershell
$env:GAME_URL='http://127.0.0.1:4188'
npm run test:browser
node scripts/inspect-threejs-canvas.mjs --manifest artifacts/evidence.json --url 'http://127.0.0.1:4188/?qa=1' --seed 42 --wait 1000
```

## Cakupan tes

Mesin: seluruh kasus aturan lama, replay ber-seed, ketidakbocoran snapshot AI, Pakta, Gertak, duel, presiden dan skor. Pemeriksaan baru memastikan 18 wilayah,6 tiap sektor,2 label setiap jenis per sektor,2 pelabuhan tiap sektor, pemilik awal benar, graf terhubung dan timbal balik, serta rute laut merupakan sisi graf. Label tidak menghasilkan poin atau pertahanan tambahan. Koalisi Selatan+2 hanya di NTT.

Browser pada kedua viewport benar-benar menjalankan enam ronde dengan 1 dan 2 manusia, klik dan seret token, negosiasi, Pakta antarmanusia, pilihan rahasia, penutup serah perangkat, bukaan, skor, hasil dan main lagi. Ekspor JSON diverifikasi version 2, scenario nusantara-18,18 wilayah dan 6 riwayat ronde. Pengujian terpisah mencakup pertukaran Konsorsium, duel manual, penolakan A/L saat dijeda, token otomatis ketika timer habis, serta satu ronde dengan 4 manusia. Profil HP menjalankan input `.tap()` dan memeriksa target minimal 44×44 px.

Tes peta baru memeriksa keempat pemilik awal melalui label aksesibilitas,18 tombol,6 tanda pelabuhan,4 nama jalur laut, dan detail Sulawesi Selatan dengan 6 sambungan. Setelah ditemukan tumpang tindih label HP, tata letak diganti dengan posisi layar yang terpisah dan garis penunjuk ke pulau. Tes memastikan `elementFromPoint()` di pusat **setiap** tombol mengembalikan wilayah itu sendiri. Tidak ada pusat tombol yang tertutup wilayah lain pada viewport target.

Semua alur browser mengumpulkan `pageerror` dan `console.error`; daftarnya kosong pada tes yang lulus. Tidak ada audio karena masih di luar lingkup.

## Bukti gambar

Manifest: [evidence.json](../evidence.json), run `nusantara-18-map-1`. Semua capture berasal dari build yang sama dengan pengujian produksi akhir, seed 42, melalui hook yang membangun keadaan permainan yang diminta. Hook dibatasi development atau query `?qa=1`; rendering berjalan ketika timer dibekukan untuk gambar.

- [Laptop aktif](../nusantara-18-map-1/desktop-active-play.png), [laporan](../nusantara-18-map-1/desktop-active-play.json).
- [HP aktif](../nusantara-18-map-1/mobile-active-play.png), [laporan](../nusantara-18-map-1/mobile-active-play.json).
- [Laptop — Sulawesi](../nusantara-18-map-1/desktop-hub-inspection.png), [laporan](../nusantara-18-map-1/desktop-hub-inspection.json).
- [HP — Sulawesi](../nusantara-18-map-1/mobile-hub-inspection.png), [laporan](../nusantara-18-map-1/mobile-hub-inspection.json).
- [Hasil laptop](browser/laptop-final.png), [hasil HP](browser/phone-landscape-final.png).
- [Penutup laptop](browser/laptop-privacy.png), [penutup HP](browser/phone-landscape-privacy.png).

Gambar akhir diperiksa: semua 18 wilayah berada di area papan, tombol HP terpisah dan memiliki garis penunjuk, detail sektor/resource/pelabuhan tersedia, nama baru terbaca pada skor, serta sambungan Sulawesi disorot ketika dipilih. Panel kanan dapat digulir. Nomor dan inisial label dipakai pada HP; nama lengkap dibaca di panel detail. Tampilan masih prototipe.

Pada inspeksi Sulawesi: **51 draw call,954 segitiga,51 geometri,1 tekstur**, masih dalam anggaran inspector. GPU adalah RTX 3050 Ti melalui ANGLE/D 3 D 11 (hardware). Kedua viewport diuji pada komputer yang sama; ini bukan pengukuran performa HP fisik. FPS tidak diukur dan 60 fps tidak diklaim. Tidak ada video gerakan karena efek dan animasi aksi belum masuk revisi.

## Ulasan independen

Pemeriksaan kedua mengonfirmasi distribusi metadata, simetri dan keterhubungan graf, serta bahwa Sulawesi Selatan bukan hanya memiliki sambungan paling banyak: total jarak terpendek ke seluruh wilayah adalah 36, paling kecil pada peta (Kalimantan Timur 37). Ini ukuran graf permainan, bukan klaim jarak geografis nyata. Tidak ada bonus kekuatan khusus untuk Sulawesi.

Temuan utama adalah label Riau–Kepri/Sumatra Barat dan Papua Tengah/Papua Selatan bertumpuk di HP. Temuan diperbaiki dengan slot layar 44 px dan garis penunjuk, kemudian dicek ulang melalui tes pusat tombol dan capture baru. Tidak ditemukan kebocoran token baru akibat metadata.

## Keterbatasan yang diketahui

Keseimbangan lama belum tercapai: Indonesia 58,1%, Konsorsium 37,80% dari kemenangan pemain. Empat belas wilayah awal Indonesia, tiga sektor, dan posisi baru mengubah permainan sementara token/enam ronde/ambang 4 tetap. Angka lengkap dan perbandingan seed sama tersedia pada [laporan aktif](balance-report.md). Simulator memakai AI dengan Pakta dan duel acak, tanpa percakapan negosiasi aktif.

Durasi manusia, Safari/iOS nyata, performa HP fisik, dan empat manusia enam ronde penuh belum diuji. Tidak ada sumber daya yang dikumpulkan, mekanik kontrol jalur laut, atau bonus enam pelabuhan. Aceh/Papua tidak memiliki kartu konflik nyata. Tidak ada layanan aset eksternal, audio, efek aksi, atau tutorial interaktif baru. State versi 1 tidak dimigrasikan; aplikasi memang belum memiliki fitur memuat sesi lama.

Tetap berhenti pada Tahap 2 agar perubahan peta dapat dicoba sebelum keputusan penyeimbangan atau pengerjaan efek.
