# Musik dan efek suara

Taruh berkas di folder ini dengan nama persis di bawah, berformat `.wav`, `.mp3`, `.m4a`, `.ogg`, atau `.webm`. Lalu jalankan `npm run pack:audio`: semuanya dikemas ke `src/assets/suara.pak`, dan gim memakai paket itu.
Efek yang belum ada memakai suara buatan kode. Musik yang belum ada memakai pengganti di kolom kanan, atau hening.

Kekerasan efek disamakan otomatis saat dimuat, jadi tidak perlu diatur dulu.

Rekaman asli di folder ini sengaja diabaikan git (lihat `.gitignore`); hanya paketnya yang ikut repo. Setelah mengganti rekaman, simpan `suara.pak` dan `suara.json` bersama-sama.

Efek dibuat dengan ElevenLabs dan musik dengan Google Gemini, untuk dipakai di dalam gim ini. Jangan membagikan rekamannya sebagai berkas lepas.

Semua harus boleh dipakai di gim publik. Repo dan situsnya terbuka.

| Musik (loop) | Dipakai saat | Jika belum ada |
|---|---|---|
| `musik-strategi` | Kabar Istana, nego, pasang token, skor | hening |
| `musik-pertempuran` | Duel dan membuka token | musik strategi |
| `musik-malam-terakhir` | Ronde 6 | musik strategi |
| `musik-menu` | Menu | musik strategi |

| Efek | Dipakai saat |
|---|---|
| `sfx-ditelikung` | Pakta dikhianati |
| `sfx-benturan` | Token beradu |
| `sfx-balon-meletus` | Balon Gertak pecah |
| `sfx-gertak-berhasil` | Pemain mendapat poin Gertak |
| `sfx-genderang` | Menjelang token dibuka |
| `sfx-rebut` | Wilayah direbut |
| `sfx-bertahan` | Wilayah bertahan |
| `sfx-pasang-token` | Token ditaruh |
| `sfx-menang`, `sfx-kalah` | Hasil akhir |
| `sfx-duel-detak` | Selama jarum duel berputar (diulang) |
| `sfx-duel-kunci` | Tombol duel ditekan |
| `sfx-pakta` | Pakta disepakati atau ditepati |
| `sfx-kabar-istana` | Surat presiden muncul |
| `sfx-buka-token` | Token dibalik |
| `sfx-meluncur` | Unit melaju sebelum beradu |
| `sfx-waktu-habis` | Setiap detik pada 5 detik terakhir |
| `sfx-malam-tiba` | Ronde 6 dimulai |
| `sfx-ketuk` | Memilih wilayah atau tombol |
| `sfx-pesan` | Pesan negosiasi |
