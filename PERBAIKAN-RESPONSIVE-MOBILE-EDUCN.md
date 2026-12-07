# Perbaikan Responsive Mobile EduCN

## Akar masalah
Pada CSS responsive, `.page-header` berubah menjadi `flex-direction: column` pada layar kecil. Namun aturan `.page-header > div:first-child { flex: 1 1 320px }` tetap aktif. Nilai flex-basis 320px lalu diterapkan pada sumbu vertikal, membuat blok judul mengambil ruang kosong besar sebelum tombol aksi.

## Perubahan
1. Override mobile untuk `.page-header > div:first-child` menjadi `flex: 0 1 auto`, lebar penuh, dan min-width 0.
2. Header, topbar, konten utama, dan komponen halaman diberi batas lebar/min-width agar tidak memicu overflow horizontal.
3. Toolbar CRUD di Data Guru, Data Siswa, Pengguna, Kelas, dan Mata Pelajaran disusun ulang pada layar kecil.
4. Tabel CRUD berubah menjadi kartu data bertumpuk pada mobile dengan label kolom, sehingga isi tidak dipaksa menjadi kolom sempit.
5. Tabel lain tetap berada dalam wadah scroll horizontal yang mendukung sentuhan, tanpa memperlebar seluruh halaman.
6. Tombol aksi dan area profil/formulir/modal diberi aturan responsif tambahan tanpa mengubah API atau skema MongoDB.

## File yang diubah
- `src/app/globals.css`
- `src/components/portal/Workspace.tsx`

## Catatan verifikasi
ZIP sumber valid dan perubahan markup/CSS telah diperiksa. Build/TypeScript penuh belum dapat dijalankan di lingkungan ini karena pemasangan dependensi npm tidak selesai dan direktori `node_modules` menjadi tidak lengkap. Jalankan `npm ci` lalu `npm run build` sebelum deploy.

Tidak ada perubahan database, `.env.local`, endpoint API, atau autentikasi.
