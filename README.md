# Nusa Telikung

**Geo-Politik Indonesia 2030 · Atlas Mainan Nusantara**

[Referensi visual terbaru](assets/concepts/README.md) · [Laporan pengujian](artifacts/nusantara-18/final-evidence.md)

Seluruh Nusantara dalam satu papan: **18 wilayah, 3 sektor, Sulawesi sebagai pusat perebutan**, empat faksi fiktif, enam ronde, dan 1–4 manusia pada satu perangkat. AI mengisi kursi lain.

**Main langsung di browser:** https://eendra69.github.io/nusatelikung/. Baru pertama kali? Tekan **Tutorial: belajar bermain** di menu.

## Menjalankan

Butuh Node.js 22.12+ atau 24+. Buka PowerShell di folder ini:

```powershell
npm install
npm run dev -- --open
```

Buka http://127.0.0.1:5188. Untuk build produksi:

```powershell
npm run build
npm run preview -- --open
```

Buka http://127.0.0.1:4188. Server produksi selama pengerjaan sudah dijalankan pada alamat ini. `Mainkan.cmd` dapat dipakai untuk menjalankan server development dari folder proyek. `dist/` adalah situs statis dengan URL aset relatif; HTML dijalankan melalui server, bukan file://.

Setiap perubahan di `main` dites, di-build, lalu ditayangkan ke GitHub Pages oleh `.github/workflows/deploy.yml`.

## Aksi dan negosiasi (revisi terbaru)

- **Pertempuran mainan 3D.** Token datang tertutup, bergetar, lalu terbuka menjadi kapal induk (3), jet (2), kapal patroli (1), atau balon Gertak (0). Hasil baru tampil saat benturan. Wilayah tersengit dibuka terakhir. Dengan timer menyala, bukaan berjalan sendiri.
- **AI mendatangi pemain.** Paling banyak dua tawaran per giliran (Pakta, janji damai, serbu bersama, ancaman), dijawab sekali ketuk. Wajah menunjukkan rasa percaya mereka kepada Anda. Setiap AI hanya melayani tiga pesan per ronde, jadi tawaran tidak bisa diulang sampai diterima.
- **Momen besar.** Cap DITELIKUNG!, suasana malam pada ronde 6, kenaikan skor, dan gelar di akhir permainan.
- **Status selalu terlihat.** Kartu wilayah memakai lambang dan warna pemiliknya, menandai wilayah sendiri, siapa yang dapat menyerangnya (jumlah pemain dan Indonesia), serta wilayah yang diperebutkan atau baru berpindah. Baris di bawah peta menunjukkan penguasa tiap sektor, papan skor menampilkan peringkat, dan bilah Indonesia menghitung wilayah yang masih harus direbut. Hitungannya ada di `src/status.ts`.
- **Peta lebih terbaca.** Wilayah Indonesia berwarna alami, wilayah faksi memakai warna faksi. Panel wilayah menampilkan bonus bertahan dan siapa yang bisa menjangkaunya.
- **Peta relief.** Garis pantai asli dari Natural Earth 1:10m (domain publik, lewat paket `world-atlas`), dipanggang menjadi tekstur di `src/assets/map/` oleh `npm run bake:map`. Batas 18 wilayah adalah batas permainan yang disederhanakan, bukan batas administratif resmi.
- **Tampilan meja atlas.** Seluruh layar memakai satu bahasa: bingkai kayu, kertas, dan kuningan. Satu bilah atas memuat fase, ronde, jumlah wilayah Indonesia, dan timer. Tombol utama selalu menempel di bawah panel. Token dipilih dari gambar miniaturnya sendiri, Kabar Istana tampil sebagai surat, duel memakai piringan jarum, dan sikap Pakta dibuka sebagai kartu yang berbalik. Warna dan ukuran diatur di awal `src/styles.css`.
- **Tutorial.** Empat bab bergambar (Tujuan, Papan, Token, Giliran) menjelaskan dasarnya sambil menandai bagian papan yang dibahas, lalu satu ronde praktik terpandu dari Kabar Istana sampai skor, dengan seed dan langkah lawan yang tetap (`src/tutorial.ts`). Hanya tombol yang sedang diajarkan yang aktif. Setelah selesai, permainannya dapat dilanjutkan ke ronde 2.
- **Gambar antarmuka.** `logo-`, `latar-menu`, `bingkai-kabar-istana`, `pakta-punggung`, `ikon-pakta`, `serah-perangkat`, `piringan-duel`, `tekstur-kayu`, `tekstur-kertas`, dan `hasil-*` juga dikenali dari namanya di `src/assets/ui/`.
- **Gambar 2D.** Gambar di `src/assets/ui/` dikenali dari namanya: `lambang-<faksi>.webp` tampil di papan skor, kartu pertempuran, dan bendera; `punggung-<faksi>.webp` tampil di cakram token; `kemampuan-<faksi>.webp` tampil di kotak kemampuan dan panduan; `ikon-logistik`, `ikon-dana`, `ikon-intel`, dan `ikon-pelabuhan` tampil di label peta dan detail wilayah. `presiden-<nama>.webp` tampil di Kabar Istana; `kartu-janji`, `kartu-ancaman`, `kartu-ajakan`, dan `kartu-pakta` tampil di negosiasi; `pakta-setia` dan `pakta-khianat` tampil di pilihan Pakta dan pengumuman hasilnya. Nama faksi: `koalisi-utara`, `perlawanan`, `konsorsium`, `koalisi-selatan`, `indonesia`. Gambar yang belum ada diganti simbol. Untuk memasang gambar berlatar magenta atau hijau polos, atau gambar penuh seperti kartu dan potret: `npm run prep:image -- "sumber.png" lambang-indonesia`.
- **Asal model 3D.** `kapal-induk` dan `jet` dibuat dengan Tripo; `kapal-patroli`, `balon-gertak`, dan `balon-kempis` dipasang dari berkas GLB Blender. `cakram-token`, `bendera`, `benteng`, `dermaga`, `mercusuar`, dan `pohon` dibuat oleh `tools/blender/build.py` (gaya RanpuR: Cincin Api 2112, tanpa menyalin berkasnya). Buat ulang dengan `npm run build:models` atau satu saja, misalnya `npm run build:models -- benteng`. Perlu Blender 5; atur letaknya lewat variabel `BLENDER`.
- **Mengganti miniatur dengan GLB.** Taruh berkas di `src/assets/models/` dengan nama persis: `kapal-induk`, `jet`, `kapal-patroli`, `balon-gertak`, `cakram-token`, `bendera`, `benteng`, `dermaga`, `balon-kempis`, `mercusuar`, atau `pohon` (`.glb`). Yang belum ada atau tidak lolos pemeriksaan memakai miniatur bawaan dari `src/fx.ts`. Periksa dengan `npm run check:models`. Warna faksi diterapkan pada material bernama `faction`; bendera memerlukan bagian bernama `cloth` dan `base`. Ukuran dan syarat lengkap ada di `src/model-spec.ts`. Model satu bagian bertekstur (misalnya dari Tripo) disiapkan dulu dengan `npm run prep:model -- "sumber.glb" kapal-induk [putaran]`, yang memutar, mengecilkan, dan membuatnya bisa diwarnai. Kompresi Draco, Meshopt, dan KTX2 tidak didukung.
- **Selalu mendatar.** HP dan tablet yang dipegang tegak menampilkan "Putar HP Anda" dan permainan dijeda. Di layar yang cukup tinggi kamera dibuat lebih tegak supaya peta mengisi layar; pertempuran tetap memakai sudut rendah.
- **Suara dan musik.** Tombol 🔊 membuka volume Musik dan Efek suara yang terpisah, serta tombol bisu; pilihannya diingat. Rekaman dikemas dalam `src/assets/suara.pak`, dan tiap lagu baru diunduh saat dibutuhkan. Efek tanpa rekaman dibuat di browser. Untuk mengganti suara, taruh berkas di `src/assets/audio/` dengan nama di [daftar suara](src/assets/audio/README.md), lalu jalankan `npm run pack:audio`. Musik mengikuti fase dan mengecil saat momen besar. Opsi "Kurangi gerakan" melewati animasi.

**Dua aturan berubah** karena peta membesar dari 12 ke 18 wilayah tanpa menyesuaikan batas:

| Aturan | Sebelumnya | Sekarang |
|---|---|---|
| Indonesia menang jika memegang | 4 wilayah atau lebih | **5 wilayah atau lebih** |
| Token Indonesia, Koalisi Rapuh | 3,3,3,2 | **3,3,3,2,2** |

Nilainya ada di `INDONESIA_WIN_THRESHOLD` dan `BALANCE_RULES` pada `src/core/engine.ts`.

## Perubahan peta

| Label | Barat | Tengah | Timur |
|---|---|---|---|
| Logistik | Aceh, Sumatra Selatan | Kalimantan Timur, Sulawesi Selatan | Maluku, Papua Barat |
| Dana | Riau–Kepri, Jawa Barat | Jawa Timur, Bali–Lombok | Maluku Utara, Papua Tengah |
| Intel | Sumatra Barat, Jawa Tengah | Kalimantan Barat, Sulawesi Utara | NTT, Papua Selatan |

**Keunggulan label.** Pemain yang menguasai minimal dua wilayah berlabel sama, dan lebih banyak dari pemain lain, mendapat keunggulannya: **Logistik** satu token boleh sejauh 2 wilayah; **Intel** mengintip letak dan angka satu token Indonesia sebelum memasang token; **Dana** +2 poin selama dikuasai. Seri berarti tidak ada pemegang, dan Indonesia tidak ikut bersaing. Tidak ada pengumpulan atau pembelanjaan. Dua pelabuhan per sektor: Riau–Kepri/Jawa Barat, Jawa Timur/Sulawesi Selatan, Maluku/Papua Barat. Pelabuhan juga penanda peta dan tidak menambah kemampuan baru.

Sulawesi Selatan memiliki enam sambungan, paling banyak sekaligus paling sentral menurut jarak graf. Selat Malaka, Selat Sunda, Selat Makassar, dan Laut Banda ditandai dengan garis putus-putus. Pilih wilayah untuk melihat seluruh tetangga, sektor, label dan pelabuhannya. Jalur laut tidak mempunyai kepemilikan atau biaya terpisah; jalur tersebut menentukan tetangga untuk aturan token yang sudah ada.

Aceh dan Papua memakai aturan umum wilayah. Tidak ada kartu peristiwa atau narasi tentang konflik nyata di wilayah itu.

## Faksi dan posisi awal

| Faksi | Awal | Kemampuan yang dipertahankan |
|---|---|---|
| Front Pembaruan | Jawa Tengah | menang seri berdua melawan Indonesia ketika Indonesia pemilik lama |
| Koalisi Utara | Sulawesi Utara | satu token per ronde boleh di luar jangkauan |
| Koalisi Selatan | NTT | pertahanan+2 hanya di wilayah awal NTT |
| Konsorsium | Riau–Kepri | menukar dua token sendiri sebelum pembukaan |

Bonus Koalisi Selatan **tidak dipindahkan ke enam pelabuhan**, karena klarifikasi meminta aturan token lama tetap. ID internal as/china/rusia/aus masing-masing mewakili Koalisi Utara/Front Pembaruan/Konsorsium/Koalisi Selatan. Nama dan ikon di layar memakai identitas baru.

## Bermain

1. Pilih kursi dan jumlah manusia. Presiden fiktif dan seed ada di bagian "Presiden dan seed". Kursi manusia berikutnya mengikuti urutan faksi tersisa. Timer dapat dimatikan; duel otomatis tersedia.
2. Kabar Istana → negosiasi → token → tukar Konsorsium → buka → skor. Janji tidak mengikat; AI dapat berbohong dan mengingat pengkhianatan.
3. Pilih token 3/2/1/Gertak 0 lalu wilayah yang menyala, atau seret. Pada HP mendatar, tiap tombol nomor 44 px memakai garis penunjuk ke pulau. Nama lengkap tersedia pada panel detail kanan. Panel dapat digulir.
4. Tentukan Setia/Khianat secara rahasia jika Pakta terbentuk. Setiap pergantian kursi manusia melewati layar serah perangkat. Angka token dan sikap kursi lain tidak ditampilkan.
5. Hasil dihitung serentak dari papan awal ronde. Duel memakai A/L atau dua tombol di layar; tekan dekat tengah. Bantuan dan perpindahan tab menjeda permainan.
6. Setelah ronde 6, jika Indonesia memiliki minimal 5 wilayah, semua pemain kalah. Jika tidak, hitung wilayah, mayoritas sektor, Gertak, Pakta dan Malam Terakhir. Main lagi kembali ke pengaturan; state akhir dapat diunduh sebagai JSON.

Tombol`?` membuka panduan; `∞/◷` mengatur timer. State skenario ini version 2, scenario nusantara-18,18 kepemilikan. Tidak ada fitur memuat sesi tersimpan. Semua aset dibuat lewat kode tanpa API pembuat aset.

## Preset presiden

Selain dua perubahan di atas, aturan token dari prototipe sebelumnya tetap: Nasionalis mengambil wilayah pada ronde 3/6; token Indonesia Pragmatis 3,3,2,2; Koalisi Rapuh 3,3,3,2,2; presiden lain 3,3,2,1. Permainan tetap enam ronde. Jumlah sektor berubah mengikuti peta menjadi tiga, sehingga maksimum poin mayoritas sektor menjadi 6.

## Pengujian dan keseimbangan

```powershell
npm test
npm run build
npm run simulate -- --games=1000
npm run test:browser
```

`--games=1000` menjalankan 1.000 permainan untuk masing-masing lima presiden. Hasil terbaru tersimpan di artifacts/aksi-dan-negosiasi/ sehingga hasil peta 12 tetap tersimpan sebagai sejarah.

**119 tes aturan, peta, model, latihan, dan suara serta 45 tes browser lulus.** Simulasi 5.000 permainan antar-AI menghasilkan kemenangan Indonesia **37,8%** (33,6% sebelum ada keunggulan label), dengan 32,8–47,7% untuk tiap presiden. Pembagian kemenangan pemain: Koalisi Utara 19,4%; Front Pembaruan 20,0%; Konsorsium 30,5%; Koalisi Selatan 30,1%. Tiap label dipegang seorang pemain pada 55–62% ronde.

Semua faksi di bawah target 32%. Konsorsium sebelumnya 38,3% karena dapat memindahkan Gertak setelah melihat semua punggung token, sehingga mendapat sekitar dua kali poin Gertak pemain lain. Kini Gertak tidak ikut ditukar, dan wilayah awal Riau–Kepri tidak memberi Konsorsium bonus bertahan. Simulasi tidak memuat pesan negosiasi dan tidak mengukur keseruan.

Laporan revisi peta sebelumnya: [laporan keseimbangan](artifacts/nusantara-18/balance-report.md), [bukti pengujian browser](artifacts/nusantara-18/final-evidence.md), dan [keputusan revisi](artifacts/nusantara-18/design-update.md). Artefak peta 12 berada di artifacts/history-12/ serta laporan simulasi lama pada akar artifacts/; angka tersebut bukan hasil peta aktif.

## Belum dikerjakan

Musik menu dan mode online. Durasi dengan pemain manusia dan kelancaran pada HP fisik belum diukur.
