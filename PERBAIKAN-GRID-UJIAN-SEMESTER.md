# Perbaikan grid jurusan Ujian Semester

## Bug yang terlihat
Kartu jurusan pada halaman Admin Ujian Semester melebar keluar dari area konten dan kartu ketiga terpotong. Penyebab yang ditangani adalah track grid yang tidak dibatasi dengan `minmax(0, 1fr)` serta item tombol yang dapat mempertahankan ukuran intrinsiknya.

## Perubahan
- Menambahkan class `exam-major-grid` pada grid enam jurusan.
- Membatasi grid dan kartu dengan `width/max-width: 100%` serta `min-width: 0`.
- Menggunakan `repeat(3, minmax(0, 1fr))` untuk layar lebar, dua kolom untuk tablet, dan satu kolom untuk HP.
- Memastikan teks nama jurusan boleh membungkus dan tidak mendorong lebar kartu.
- Tidak mengubah logika ujian, target jurusan/kelas, API, autentikasi, atau database MongoDB.

## File diubah
- `src/components/portal/Workspace.tsx`
- `src/app/globals.css`

ZIP berasal dari paket perbaikan responsive sebelumnya. Pertahankan `.env.local` dari instalasi lokal. Jalankan `npm ci` dan `npm run build` sebelum deploy.
