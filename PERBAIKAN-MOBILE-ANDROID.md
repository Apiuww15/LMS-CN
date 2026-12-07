# Perbaikan mobile / Android EduCN

Perubahan dari paket sebelumnya:
- Menambahkan deklarasi viewport eksplisit (`device-width`, `initialScale: 1`, `viewportFit: cover`) pada root layout.
- Override khusus layar <= 767px agar portal main/content selalu memakai lebar viewport dan tidak membawa offset sidebar desktop.
- Memaksa header halaman menjadi tinggi otomatis dan menghapus flex-basis 320px pada blok judul agar tidak menghasilkan ruang kosong vertikal.
- Grid folder ujian menjadi satu kolom di Android/HP.
- Membatasi tombol aksi, kartu, toolbar, dan tabel agar tidak memaksa lebar halaman.

File berubah:
- `src/app/layout.tsx`
- `src/app/globals.css`

Tidak mengubah API, autentikasi, skema MongoDB, atau data ujian.

Catatan verifikasi:
ZIP sudah diperiksa integritasnya. Build Next.js dan uji perangkat fisik belum dijalankan di lingkungan ini. Jalankan `npm ci` lalu `npm run build` sebelum deploy. Setelah deploy, pastikan membuka deployment terbaru dan lakukan hard refresh / bersihkan cache browser.
