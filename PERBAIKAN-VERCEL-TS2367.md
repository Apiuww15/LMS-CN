# Perbaikan Vercel — TypeScript TS2367

## Penyebab
Di `src/components/portal/Workspace.tsx` pada halaman Pengumuman, kondisi tombol hapus memeriksa `role !== "guru"` setelah `canCreate` bernilai benar. Karena `canCreate` hanya benar untuk role `admin` atau `kurikulum`, TypeScript menyimpulkan bahwa perbandingan dengan `guru` tidak mungkin terjadi dan mengeluarkan TS2367.

## Perbaikan
Kondisi tombol hapus disederhanakan menjadi `canCreate && ...`. Hak membuat/mengelola pengumuman tetap dibatasi pada admin dan kurikulum sesuai definisi `canCreate`.

## Verifikasi
- `tsc --noEmit`: LULUS (exit 0).
- Build Next.js penuh tidak dapat diselesaikan di lingkungan pemeriksaan karena binary SWC Linux harus diunduh dari npm registry, sementara koneksi registry tidak tersedia. Vercel akan memasang binary yang sesuai saat build.

## Deploy
Pertahankan `.env.local` milik project sendiri (jangan ikut upload ke repository publik). Jalankan `npm ci` dan `npm run build` secara lokal sebelum push jika memungkinkan.
