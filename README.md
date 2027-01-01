# Nusa Telikung

**Geo-Politik Indonesia 2030 · Atlas Mainan Nusantara**

[Referensi visual terbaru](assets/concepts/README.md) · [Laporan pengujian](artifacts/nusantara-18/final-evidence.md)

Seluruh Nusantara dalam satu papan: **18 wilayah, 3 sektor, Sulawesi sebagai pusat perebutan**, empat faksi fiktif, enam ronde, dan 1–4 manusia pada satu perangkat. AI mengisi kursi lain.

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

## Aksi dan negosiasi (revisi terbaru)

- **Pertempuran mainan 3D.** Token datang tertutup, bergetar, lalu terbuka menjadi kapal induk (3), jet (2), kapal patroli (1), atau balon Gertak (0). Hasil baru tampil saat benturan. Wilayah tersengit dibuka terakhir. Dengan timer menyala, bukaan berjalan sendiri.
- **AI mendatangi pemain.** Paling banyak dua tawaran per giliran (Pakta, janji damai, serbu bersama, ancaman), dijawab sekali ketuk. Wajah menunjukkan rasa percaya mereka kepada Anda. Setiap AI hanya melayani tiga pesan per ronde, jadi tawaran tidak bisa diulang sampai diterima.
- **Momen besar.** Cap DITELIKUNG!, suasana malam pada ronde 6, kenaikan skor, dan gelar di akhir permainan.
- **Peta lebih terbaca.** Wilayah Indonesia hijau, wilayah faksi memakai warna faksi. Panel wilayah menampilkan bonus bertahan dan siapa yang bisa menjangkaunya.
- **Suara** dibuat di browser (tanpa berkas audio), dengan tombol bisu. Opsi "Kurangi gerakan" melewati animasi.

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

**Logistik, Dana, dan Intel hanya label**, sesuai klarifikasi pengguna. Tidak ada pengumpulan atau pembelanjaan sumber daya. Dua pelabuhan per sektor: Riau–Kepri/Jawa Barat, Jawa Timur/Sulawesi Selatan, Maluku/Papua Barat. Pelabuhan juga penanda peta dan tidak menambah kemampuan baru.

Sulawesi Selatan memiliki enam sambungan, paling banyak sekaligus paling sentral menurut jarak graf. Selat Malaka, Selat Sunda, Selat Makassar, dan Laut Banda ditandai dengan garis putus-putus. Pilih wilayah untuk melihat seluruh tetangga, sektor, label dan pelabuhannya. Jalur laut tidak mempunyai kepemilikan atau biaya terpisah; jalur tersebut menentukan tetangga untuk aturan token yang sudah ada.

Aceh dan Papua memakai aturan umum wilayah. Tidak ada kartu peristiwa atau narasi tentang konflik nyata di wilayah itu.

## Faksi dan posisi awal

| Faksi | Awal | Kemampuan yang dipertahankan |
|---|---|---|
| Perlawanan | Jawa Tengah | menang seri berdua melawan Indonesia ketika Indonesia pemilik lama |
| Koalisi Utara | Sulawesi Utara | satu token per ronde boleh di luar jangkauan |
| Koalisi Selatan | NTT | pertahanan+2 hanya di wilayah awal NTT |
| Konsorsium | Riau–Kepri | menukar dua token sendiri sebelum pembukaan |

Bonus Koalisi Selatan **tidak dipindahkan ke enam pelabuhan**, karena klarifikasi meminta aturan token lama tetap. ID internal as/china/rusia/aus masing-masing mewakili Koalisi Utara/Perlawanan/Konsorsium/Koalisi Selatan. Nama dan ikon di layar memakai identitas baru.

## Bermain

1. Pilih jumlah manusia, kursi pertama, seed, dan presiden fiktif. Kursi manusia berikutnya mengikuti urutan faksi tersisa. Timer dapat dimatikan; duel otomatis tersedia.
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

**78 tes aturan dan 23 tes browser lulus.** Simulasi 5.000 permainan antar-AI menghasilkan kemenangan Indonesia **33,6%** (sebelumnya 58,1%), dengan 25,9–43,8% untuk tiap presiden. Pembagian kemenangan pemain: Koalisi Utara 18,1%; Perlawanan 18,8%; Konsorsium 35,1%; Koalisi Selatan 27,9%.

Konsorsium masih di atas target 32%. Keunggulannya tetap ada ketika kemampuan tukarnya dimatikan, jadi penyebab yang paling mungkin adalah posisi awalnya di sudut barat. Posisi itu sengaja belum diubah. Simulasi tidak memuat pesan negosiasi dan tidak mengukur keseruan.

Laporan revisi peta sebelumnya: [laporan keseimbangan](artifacts/nusantara-18/balance-report.md), [bukti pengujian browser](artifacts/nusantara-18/final-evidence.md), dan [keputusan revisi](artifacts/nusantara-18/design-update.md). Artefak peta 12 berada di artifacts/history-12/ serta laporan simulasi lama pada akar artifacts/; angka tersebut bukan hasil peta aktif.

## Belum dikerjakan

Potret presiden, tutorial interaktif, musik latar, dan mode online. Durasi dengan pemain manusia dan kelancaran pada HP fisik belum diukur.
