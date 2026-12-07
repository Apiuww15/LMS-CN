# Root layout fix — EduCN

## Penyebab yang terkonfirmasi dari source
`src/app/globals.css` menetapkan `.portal-main { width: 100% }`, sementara pada desktop `.portal-main` juga diberi offset `margin-left` untuk sidebar. Kombinasi ini membuat lebar main content menjadi viewport penuh ditambah offset sidebar. Parent menjadi lebih lebar daripada ruang yang tersedia, sehingga kartu jurusan ketiga terpotong di sisi kanan walaupun grid memakai `minmax(0, 1fr)`.

## Perbaikan
- Desktop: `portal-main` memakai `width/max-width: calc(100% - 276px)` dan `margin-left: 276px`.
- Tablet/HP: margin kiri dinolkan dan main content kembali `width: 100%`.
- `portal-shell`, `portal-main`, dan `portal-content` dibatasi dengan `min-width: 0`, `max-width`, dan `box-sizing`.
- Grid jurusan tetap 3 kolom desktop, 2 kolom tablet, dan 1 kolom HP dengan track `minmax(0, 1fr)`.

## File berubah
- `src/app/globals.css`

Tidak mengubah komponen ujian, data ujian, API, autentikasi, atau MongoDB.

## Verifikasi
Arsip sumber dan ZIP hasil diperiksa integritasnya. Build produksi belum dijalankan di lingkungan ini; jalankan `npm ci` dan `npm run build` secara lokal sebelum deploy. Pertahankan `.env.local` milik project.
