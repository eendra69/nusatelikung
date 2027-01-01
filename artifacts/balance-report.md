# Laporan Tahap 1 — aturan, AI, dan keseimbangan

Mesin aturan murni TypeScript, terpisah dari Three.js/DOM. Semua undian memakai Mulberry32 ber-state. State dapat diserialisasi JSON; rencana rahasia tidak berada dalam snapshot publik AI. Ronde diselesaikan serentak memakai keadaan awal, lalu hasil diurutkan dari jumlah token paling sedikit. AI menerima snapshot publik, ingatan Pakta yang sudah dibuka, dan punggung token saat kemampuan Rusia dipakai.

## Hasil pengujian

- `npx vitest run tests/rules.test.ts`: **65 tes lulus**. Meliputi peta/jangkauan, token unik dan sisa acak, kemampuan semua faksi, semua cabang seri, duel ketepatan/undian, kelima presiden, Gertak majemuk, empat hasil Pakta, ingatan pengkhianatan, sektor termasuk Indonesia, Malam Terakhir, batas kemenangan tepat 3/4 wilayah, pemecah seri akhir, replay, immutable state, legalitas AI enam ronde, serta efek janji/ajakan/ancaman pada AI dan ingatan pelanggaran janji.
- `npx tsc --noEmit`: lulus pada integrasi saat pemeriksaan.
- Simulasi utama: `npm run simulate -- --games=1000`, 5.000 permainan, **19,34 detik** saat berjalan bersamaan dengan batch kedua.
- Batch kedua: `npm run simulate -- --games=1000 --seed=700000 --out=artifacts/simulation-heldout.json`, 5.000 permainan, **19,24 detik**.
- Konfirmasi baru setelah parameter dibekukan: `npm run simulate -- --games=1000 --seed=1200000 --out=artifacts/simulation-confirmation.json`, 5.000 permainan, **13,38 detik**.
- Tes tidak mengukur rasa seru, durasi manusia, atau 60 fps. Bukti browser dan build produksi dikelola di laporan integrasi.

Setelah pemeriksaan integrasi, negosiasi non-Pakta dibuat benar-benar memengaruhi prioritas AI: janji sendiri biasanya dipenuhi tetapi bisa dibohongi, ajakan yang diterima dapat mengubah target serangan Indonesia, dan ancaman dapat mengubah pertahanan wilayah sendiri. Keputusan memakai stream RNG terpisah agar tidak mengubah permainan tanpa negosiasi. Janji yang diterima diperiksa saat pembukaan; melanggar mengurangi kepercayaan penerima sebesar 2, menepati menambah 1, tanpa penalti poin atau larangan penempatan. Tawaran berulang yang identik hanya diperhitungkan sekali. **65 tes lulus** dan regresi 5.000 permainan tanpa pesan negosiasi menghasilkan seluruh baris agregat yang persis sama (`simulation-negotiation-regression.json`).

Seluruh angka keseimbangan di bawah adalah **AI-autoplay dengan Pakta**, tanpa pesan janji/ancaman/ajakan. Jadi angka ini tidak mengklaim telah mengukur dampak negosiasi manusia yang aktif; itu perlu uji keseruan berikutnya.

## Perubahan yang diterapkan

Dokumen mengizinkan penyesuaian token Indonesia atau kekuatan efek presiden jika target meleset. Versi prototipe menggunakan preset berikut, secara eksplisit tercantum pada deskripsi presiden:

| Aturan | Dokumen awal | Preset prototipe |
|---|---|---|
| Nasionalis | mengambil satu wilayah pada akhir setiap ronde | mengambil hanya pada akhir ronde **3 dan 6**; perlindungan wilayah terakhir tetap berlaku |
| Token Indonesia ketika Pragmatis | 3, 3, 2, 1 | **3, 3, 2, 2** |
| Token Indonesia ketika Koalisi Rapuh | 3, 3, 2, 1 | **3, 3, 3, 2**; bonus pertahanan tetap 0 mulai ronde 4 |
| Presiden lain | 3, 3, 2, 1 | tetap 3, 3, 2, 1 |

`BASE_RULES` dan `BALANCE_RULES` di `src/core/engine.ts` menyimpan nilai awal dan nilai aktif. Simulasi AI juga diperbaiki dengan menghargai serangan terhadap pemimpin yang terlihat publik. Penilaian tersebut sama bagi semua faksi, tanpa akses token lawan. Rusia hanya mempertimbangkan satu penukaran dan tidak mengintip angka di balik token.

Baseline 5.000 permainan (`simulation-baseline.json`) memakai seluruh aturan awal dan AI awal. Rencana awal yang terlalu berfokus menyerang Indonesia membuat Rusia dengan pangkalan Barat lebih aman: Indonesia 18,92%, Rusia 37,60% dari kemenangan pemain. Perbaikan AI menurunkan dominasi itu; perubahan presiden/token mengurangi jurang antar-presiden.

## Angka sebelum dan sesudah

Semua baris menggunakan 1.000 permainan per presiden. Persentase faksi dihitung hanya dari permainan yang dimenangi pemain; kemenangan bersama dibagi rata sehingga jumlahnya tetap 100%.

| Presiden | Indonesia, awal | Indonesia, utama akhir | Indonesia, batch kedua | Indonesia, konfirmasi baru |
|---|---:|---:|---:|---:|
| Bebas Aktif | 12,1% | 28,6% | 27,8% | 24,3% |
| Nasionalis | 59,1% | 43,5% | 44,0% | 44,4% |
| Pragmatis | 3,8% | 32,0% | 30,7% | 31,5% |
| Populis | 15,1% | 28,8% | 27,7% | 29,1% |
| Koalisi Rapuh | 4,5% | 28,2% | 30,3% | 31,1% |
| **Seluruh presiden** | **18,92%** | **32,22%** | **32,10%** | **32,08%** |

| Faksi | Awal | Utama akhir | Batch kedua | Konfirmasi baru |
|---|---:|---:|---:|---:|
| AS | 18,56% | 20,08% | 22,25% | 21,36% |
| China | 18,26% | 21,70% | 21,47% | 21,33% |
| Rusia | 37,60% | **32,50%** | **32,43%** | **33,04%** |
| Australia/Singapura | 25,58% | 25,72% | 23,84% | 24,26% |

**Target Indonesia tercapai** pada ketiga batch akhir: 20–40% keseluruhan dan 15–45% setiap presiden. Nasionalis masih mendekati batas atas. **Target semua faksi belum sepenuhnya tercapai:** Rusia melewati batas 32% sebesar 0,43–1,04 poin persentase. Gabungan 15.000 permainan akhir menghasilkan Indonesia 32,13%; pembagian kemenangan pemain AS 21,23%, China 21,50%, Rusia 32,66%, Australia/Singapura 24,61%.

Kemungkinan penyebab keunggulan Rusia adalah posisi awal di ujung Barat yang lebih sedikit tetangga langsung, nilai mayoritas sektor yang relatif mudah dipertahankan, serta penukaran setelah melihat punggung token. Ini penjelasan desain yang masuk akal, belum hasil eksperimen kausal terpisah. Tidak ada bonus tersembunyi untuk Rusia. Penyetelan dihentikan agar tidak mengejar kebisingan sampel atau mengubah lebih banyak aturan sebelum uji keseruan manusia.

## Jejak eksperimen

Eksperimen kandidat berjalan di salinan dalam `work/`, sebelum penetapan parameter sumber:

1. Menaikkan token semua presiden menjadi 3,3,3,2 dan Nasionalis ronde genap: 1.500 permainan, Indonesia **59,8%**, terlalu tinggi; dibuang.
2. Token semua presiden 3,3,2,2 dan Nasionalis ronde genap: 1.500 permainan, Indonesia **39,93%**, tetapi Nasionalis 78,7% dan Populis 54,7%; dibuang.
3. Aturan awal + AI menarget pemimpin: 1.500 permainan, Indonesia **23,53%**, faksi 22,54/22,89/30,69/23,89%; Koalisi masih 3%, Nasionalis 49,3%.
4. Nasionalis ronde genap, token Koalisi 3,3,2,2: Koalisi **10,0%** pada 300 permainan; token 3,3,3,1 menghasilkan **7,7%**; keduanya dibuang. Token 3,3,3,2 menghasilkan **27,7%**.
5. Kandidat Nasionalis ronde genap + token Koalisi akhir: 5.000 permainan, Indonesia **26,96%**, tetapi Pragmatis 12,7%; tambahkan token Pragmatis dan ubah Nasionalis ke ronde 3/6.
6. Kandidat aturan akhir + intensitas penargetan pemimpin 0,95: 5.000 permainan, Indonesia **29,4%**, faksi20,28/22,22/31,02/26,47%; batch kedua Rusia33,69%. Intensitas generik disesuaikan menjadi1,25, lalu dibekukan untuk angka akhir di atas.

Batch kedua sudah dilihat selama pengembangan AI, sehingga bukan validasi yang sepenuhnya belum tersentuh. Batch konfirmasi baru memakai rentang seed yang baru setelah pembekuan. Estimasi ini masih mencerminkan satu keluarga AI, bukan populasi pemain manusia.

## Interpretasi untuk aturan yang kurang terperinci

- Ambang kemenangan Indonesia diperiksa **setelah ronde 6**. Jika diperiksa sejak awal, Indonesia langsung menang karena memulai dengan delapan wilayah.
- Jika Indonesia tidak memiliki wilayah, tidak ada wilayah sah untuk tokennya. Jika wilayah sahnya kurang dari empat, ia memasang sebanyak tempat sah yang tersedia, memakai urutan token yang tercantum; tidak diberikan jangkauan tambahan yang tidak diminta.
- Seri China melawan Indonesia mengikuti aturan rinci: China menang bila Indonesia adalah pemilik dan hanya China yang ikut seri. Jika Indonesia adalah penyerang di wilayah pemain lain, seri tetap mempertahankan pemilik lama.
- Bonus Bebas Aktif adalah keuntungan Indonesia terhadap pemain terkuat, bukan hukuman pemain terkuat saat berduel dengan pemain ketiga. Bonus tidak dipakai untuk mengubah pertarungan antara dua penyerang yang keduanya sudah melampaui kekuatan dasar Indonesia.
- Pakta yang masuk ke mesin adalah Pakta yang sudah disepakati kedua pihak; UI bertugas memperoleh persetujuan, lalu menyembunyikan pilihan Setia/Khianat sampai pembukaan.
- Pilihan/presisi duel manusia merupakan input tambahan. Replay persis membutuhkan seed serta rangkaian input yang sama; seed saja tidak dapat menentukan waktu penekanan manusia.

Tahap 3–5 belum dikerjakan dalam paket ini sesuai batas berhenti setelah prototipe Tahap 2.
