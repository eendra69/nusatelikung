# Bukti penyelesaian Tahap 1–2

Prototipe dapat dimainkan dari pengaturan sampai akhir enam ronde dan dimulai ulang. Pekerjaan berhenti pada Tahap 2 sesuai instruksi, untuk menunggu masukan keseruan. Ini bukan klaim penyelesaian tampilan/aksi akhir atau Tahap 5.

## Perintah dan hasil

| Pemeriksaan | Hasil aktual |
|---|---|
| `npm test` | 65 tes Vitest lulus, termasuk aturan, seluruh cabang seri, presiden, skor, replay, Pakta, ingatan janji, dan legalitas AI |
| `npm run build` | TypeScript dan build Vite produksi lulus; bundel JS sekitar596kB mentah /156kB gzip, CSS18,4kB /4,84kB gzip |
| `npm run simulate -- --games=1000` | 5.000 permainan dalam19,34 detik pada batch utama |
| Simulasi konfirmasi seed1200000 | 5.000 permainan dalam13,38 detik; Indonesia32,08%; target per-presiden terpenuhi; Rusia33,04%, belum mencapai batas32% |
| Regresi setelah negosiasi ditambahkan | Seluruh agregat5.000 permainan tanpa pesan negosiasi sama persis dengan angka sebelumnya |
| `GAME_URL=http://127.0.0.1:4188 npm run test:browser` | Build produksi: **13 lulus, 1 dilewati** (kasus sentuh pada profil laptop), sekitar38,8 detik |
| `npm run inspect:canvas -- --manifest artifacts/evidence.json --url http://127.0.0.1:4188/?qa=1 --seed 42 --wait 1000` | Kedua capture aktif lulus; tidak ada error konsol/page; canvas tidak kosong; metrik render dalam anggaran |
| `python .../check_evidence.py . --manifest artifacts/evidence.json` | Kedua artefak pada manifest akhir terkonfirmasi |

Pada PowerShell, pengujian produksi memakai `$env:GAME_URL = 'http://127.0.0.1:4188'; npm run test:browser`.

## Alur browser yang benar-benar dijalankan

Masing-masing profil Chromium **1440×900** dan **844×390** menjalankan:

- Satu manusia, enam ronde lengkap: negosiasi janji/ancaman/ajakan dan Pakta; pemasangan token melalui klik serta seret; bukaan; skor; hasil; main lagi; ekspor JSON dengan enam riwayat ronde.
- Dua manusia, enam ronde lengkap: tawaran Pakta diterima kursi berikutnya; Khianat/Setia terpisah; seluruh pergantian kursi melewati penutup. Selama penutup, kontrol token/Pakta tidak ada di DOM dan angka token tidak muncul pada label peta. Kursi berikutnya tidak melihat token atau pilihan sikap kursi sebelumnya.
- Rusia: memilih dua punggung token dan melakukan satu penukaran tanpa menampilkan angka.
- Duel manual memakai seed2 yang memastikan duel terjadi: menekan tombol, menyelesaikan ronde, membuka bantuan, dan memastikan A/L ditolak ketika permainan dijeda.
- Timer dipercepat melalui jam pengujian: berita15 detik, nego60 detik, penempatan45 detik dan Rusia10 detik berpindah fase; sisa token terisi sah.
- Empat manusia melewati seluruh pergantian kursi pada ronde pertama. Enam ronde penuh dengan empat manusia belum diuji.
- Profil HP juga menjalankan `.tap()` pada token dan wilayah, lalu memastikan token terpasang dan target peta minimal44×44 CSS pixel.

Tes mengumpulkan error `console.error` dan `pageerror` sepanjang alur dan memverifikasi daftarnya kosong. Tidak ada audio yang perlu diuji karena audio belum masuk tahap ini.

## Bukti visual dan renderer

Manifest final: [evidence.json](evidence.json), run ID `stage2-final-2`. Capture dibuat dari build produksi dengan seed42 dan state penempatan yang benar-benar disiapkan oleh hook. Hook hanya aktif pada mode development atau URL `?qa=1`. Timer/simulasi dibekukan saat capture; rendering tetap berjalan. Capture awal `stage2-final-1` tidak memuat metrik renderer karena terlalu cepat, sehingga dibuat pass baru dengan waktu tunggu1 detik.

- [Laptop aktif](../stage2-final-2/desktop-active-play.png), [laporan laptop](../stage2-final-2/desktop-active-play.json).
- [HP mendatar aktif](../stage2-final-2/mobile-active-play.png), [laporan HP](../stage2-final-2/mobile-active-play.json).
- [Hasil akhir laptop](../browser/laptop-final.png), [hasil akhir HP](../browser/phone-landscape-final.png).
- [Penutup laptop](../browser/laptop-privacy.png), [penutup HP](../browser/phone-landscape-privacy.png).

Pemeriksaan gambar: papan dan seluruh wilayah terlihat; label HP disederhanakan menjadi nomor/ikon agar tombol tetap44px; nama lengkap tersedia saat wilayah dipilih. Panel kanan HP dapat digulir untuk token, Pakta, dan tombol lanjut. Tidak ada pergeseran halaman mendatar yang dibutuhkan. Tata letak ini memang prototipe dan belum merupakan UI akhir.

Renderer pada capture aktif: **26 draw call,666 segitiga,26 geometri,1 tekstur**, DPR capture1 dan batas DPR aplikasi1,8. Inspector memakai GPU NVIDIA RTX3050Ti melalui ANGLE/D3D11, bukan software renderer. Viewport HP tetap berjalan di komputer; ini bukan bukti performa perangkat HP fisik. FPS tidak diukur dan tidak diklaim60fps.

Screenshot penuh tersedia sebagai bukti keadaan dan alur; belum ada baseline visual regresi piksel karena tampilan final sengaja ditunda. Playwright menjalankan input nyata dan memeriksa progres, sehingga pengujian tidak hanya mengambil tangkapan layar. Tidak ada klip gerakan karena aksi dan efek belum dikerjakan.

## Perbaikan dari ulasan independen

Ulasan kode kedua menemukan input duel masih diterima saat bantuan menjeda, jarum mulai tepat di tengah, jeda mengulang durasi, tawaran Pakta kedaluwarsa bisa diumumkan diterima, panduan belum mengikuti penyeimbangan, dan negosiasi belum memengaruhi AI. Semua diperbaiki: penjagaan input saat jeda; jarum mulai dari tepi dan waktu dipertahankan; pemeriksaan kelayakan tawaran; deskripsi aturan aktif; AI direncanakan setelah negosiasi dengan snapshot publik dan evaluasi janji saat bukaan.

## Batas dan pekerjaan berikutnya

Lihat [laporan keseimbangan](../balance-report.md) untuk perubahan aturan dan seluruh data. Rusia masih sedikit terlalu kuat dalam AI-autoplay. Dampak pesan negosiasi manusia terhadap persentase menang belum disimulasikan. Presiden Nasionalis mendekati batas atas kemenangan Indonesia.

Durasi25–30 menit belum diukur dengan pemain manusia. Safari/iOS asli, browser lain, performa HP fisik, serta empat manusia enam ronde penuh belum diuji. Tidak ada server online atau penyimpanan cloud. State akhir JSON berisi RNG dan riwayat; belum ada antarmuka muat ulang sesi yang sedang berlangsung.

Efek kapal/jet/balon, suara, kamera aksi, diorama akhir, potret kartun dan tutorial interaktif satu ronde menunggu persetujuan keseruan setelah Tahap2. Aset yang ada seluruhnya dibuat lewat kode; tidak ada layanan aset eksternal atau berbayar. Fisika tidak diperlukan untuk papan strategi ini.

Skill yang benar-benar dibaca: `threejs-game-director`, `threejs-gameplay-systems`, `threejs-game-ui-designer`, `threejs-qa-release`, beserta referensi pola UI, manifest bukti, release-checks, dan playtest-bot. Mesin dan simulasi dikerjakan pekerja aturan, UI/integrasi oleh lead, serta satu ulasan kode independen.
