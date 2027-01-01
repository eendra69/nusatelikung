# Nusantara 18 — verifikasi aturan dan simulasi

Revisi ini mengganti peta menjadi 18 wilayah dengan tiga sektor, menempatkan Sulawesi Selatan sebagai simpul tengah, serta mengganti nama empat faksi. **Token, enam ronde, kemampuan faksi, skor, ambang kemenangan Indonesia, dan efek presiden versi prototipe sebelumnya tetap dipertahankan. Tidak dilakukan penyetelan ulang keseimbangan.**

Logistik, Dana, Intel, enam pelabuhan, dan empat nama jalur laut hanya menjadi metadata/label peta. Tidak ada sumber daya yang dikumpulkan, biaya, produksi, bonus pelabuhan, atau aturan perpindahan baru.

## Implementasi dan pemeriksaan

- State baru: `version: 2`, `scenario: "nusantara-18"`, 18 kepemilikan wilayah. ID internal faksi tetap kompatibel dengan kemampuan lama; nama yang terlihat sudah diganti.
- `data.TERRITORIES` memakai satu sumber `NUSANTARA_TERRITORIES` dari `map.ts`.
- Koalisi Selatan memperoleh pertahanan +2 hanya pada wilayah awal NTT (ID 12), termasuk jika merebutnya kembali. Pemeriksaan berasal dari `initialOwner`, bukan ID lama 5. Pelabuhan lain tidak memperoleh bonus ini.
- `npx vitest run tests/rules.test.ts`: **73 tes lulus**, termasuk seluruh aturan lama yang dipindahkan ke peta baru serta delapan pemeriksaan skenario.
- `npx tsc --noEmit`: lulus.
- Simulasi 1.000 permainan per presiden / **5.000 permainan** selesai dalam **17,58 detik**, memakai AI publik, Pakta, kemampuan penukaran Konsorsium, duel acak ber-seed, dan enam ronde penuh. Tidak ada pesan negosiasi non-Pakta yang dibuat oleh simulator.

Pemeriksaan peta mencakup tepat enam wilayah per sektor; dua label Logistik, Dana, dan Intel pada setiap sektor; dua pelabuhan per sektor; empat pemilik awal; graf terhubung dan simetris tanpa tautan ganda; Sulawesi Selatan satu-satunya wilayah dengan derajat enam; serta seluruh tautan empat rute laut termasuk dalam graf tetangga.

## Pemetaan faksi

| ID kompatibilitas | Nama sekarang | Wilayah awal | Kemampuan tetap |
|---|---|---|---|
| as | Koalisi Utara | Sulawesi Utara, 11 | satu token per ronde bebas jangkauan |
| china | Perlawanan | Jawa Tengah, 5 | menang seri berdua melawan Indonesia sebagai pemilik |
| rusia | Konsorsium | Riau–Kepri, 1 | menukar dua token sendiri setelah melihat punggung token |
| aus | Koalisi Selatan | NTT, 12 | pertahanan +2 pada NTT saja |

Indonesia memulai dengan **14 wilayah**, empat faksi masing-masing satu. Ambang kemenangan Indonesia tetap **4 wilayah pada akhir ronde 6**.

## Perbandingan dengan peta 12 wilayah

Batch baru dan batch lama utama memakai rentang seed yang sama, **100000–100999**, masing-masing 1.000 permainan untuk setiap presiden. Angka lama berasal dari `../simulation-results.json`, bukan simulasi yang ditulis ulang. Laporan lama tetap disimpan sebagai sejarah; angka tersebut tidak lagi menggambarkan peta aktif.

| Presiden | Indonesia, peta 12 | Indonesia, peta 18 | Target lama 15–45% |
|---|---:|---:|---|
| Bebas Aktif | 28,6% | **52,4%** | meleset |
| Nasionalis | 43,5% | **73,3%** | meleset |
| Pragmatis | 32,0% | **62,0%** | meleset |
| Populis | 28,8% | **55,1%** | meleset |
| Koalisi Rapuh | 28,2% | **47,7%** | meleset |
| **Keseluruhan** | **32,22%** | **58,10%** | **melewati target keseluruhan 20–40%** |

Indonesia menang 2.905 dari 5.000 permainan baru. Dari 2.095 permainan yang dimenangi pemain, pembagiannya sebagai berikut. Kemenangan bersama dibagi rata sehingga persentase tetap berjumlah 100%.

| Faksi kompatibel / nama sekarang | Peta 12 | Peta 18 | Target lama 18–32% |
|---|---:|---:|---|
| Koalisi Utara | 20,08% | **17,14%** | sedikit di bawah |
| Perlawanan | 21,70% | **16,99%** | sedikit di bawah |
| Konsorsium | 32,50% | **37,80%** | di atas |
| Koalisi Selatan | 25,72% | **28,07%** | tercapai |

**Target keseimbangan lama tidak tercapai pada peta 18.** Perubahan struktural yang paling jelas adalah Indonesia sekarang memulai dengan 14, bukan delapan wilayah: untuk menghindari kemenangan Indonesia, para pemain harus menurunkannya setidaknya 11 wilayah, sebelumnya lima. Jumlah ronde dan jumlah token pemain tetap sama. Posisi awal, tetangga, serta perubahan empat sektor menjadi tiga juga mengubah nilai mayoritas dan peluang serangan. Kontribusi masing-masing faktor belum diisolasi lewat eksperimen kausal.

Tidak ada perubahan diam-diam untuk mengejar target. Hasil ini disampaikan sebagai konsekuensi peta yang lebih luas dengan aturan yang diminta tetap sama. Uji manusia masih diperlukan untuk menilai apakah tingkat ancaman bersama 58,1% ini sesuai pengalaman bermain yang diinginkan.

## Aturan yang diwarisi tanpa perubahan

- Token pemain 3, 2, 1, Gertak 0; maksimal satu token per faksi di setiap wilayah; perluasan jangkauan bila tempat sah kurang dari empat; pemain tanpa wilayah bebas menempatkan.
- Token Indonesia: Bebas Aktif/Nasionalis/Populis 3,3,2,1; Pragmatis 3,3,2,2; Koalisi Rapuh 3,3,3,2. Ini preset prototipe sebelumnya, bukan penyesuaian baru peta 18.
- Nasionalis mengambil wilayah pada akhir ronde 3 dan 6; efek presiden lainnya tetap sama.
- Sektor terbanyak tunggal memberi +2, dengan Indonesia ikut dihitung. Kini ada tiga sektor sehingga maksimum poin sektor menjadi 6 karena struktur peta baru.
- Janji tidak mengikat tetapi memengaruhi rencana AI serta ingatan kepercayaan ketika dibuka; seluruh informasi yang dipakai AI terlihat publik.

Menjalankan kembali:

```powershell
npm test
npm run simulate -- --games=1000
```

Simulator secara default menulis ke `artifacts/nusantara-18/simulation-results.json`, sehingga laporan simulasi peta 12 tidak tertimpa. Hasil mentah menyertakan versi skenario, jumlah wilayah, nama faksi, parameter yang diwarisi, serta keterangan bahwa revisi ini tidak mengubah aturan token/presiden.

Tahap 3 (efek, suara, dan aksi) tetap di luar revisi ini. Bukti browser, hasil build, dan tampilan perangkat dicatat oleh laporan integrasi.
