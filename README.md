# Green Plant Inspection System

Aplikasi inspeksi checkpoint Green Plant berbasis React + PHP

## Fitur dalam paket ini

1. Manajemen pengguna (Admin), tim, shift, dan area.
2. Manajemen checkpoint, checklist, QR generator dan cetak PDF.
3. QR scanner kamera belakang HP (HTML5 QR Code).
4. Form inspeksi, pilihan tim/shift aktual, identitas operator dari sesi login.
5. Validasi satu kali per kombinasi checkpoint + tanggal operasional Asia/Jakarta + shift + tim.
6. Foto bukti wajib saat item abnormal (JPG/PNG/WebP, maksimal 5 MB).
7. Dashboard monitoring, riwayat, filter tanggal/status, ekspor CSV.
8. RLS, private storage, RPC submit transaksional dan Supabase Edge Function untuk pembuatan user.

## Install lokal

```bash
npm install
cp .env.example .env
npm run dev
```

## Role akses

- Admin: semua modul termasuk manajemen pengguna.
- Supervisor: dashboard, riwayat, checkpoint, tim, shift, area.
- Operator: scan dan riwayat milik sendiri.

## Catatan sebelum produksi

- Sesuaikan master shift, area, tim, checklist, dan checkpoint dengan kondisi aktual Green Plant.
- Uji kamera pada beberapa tipe HP dan browser; izin kamera harus diberikan.
- Uji duplicate submission dari dua perangkat sekaligus.
- Uji backup, retensi foto, dan kapasitas Supabase Storage.
- Review kebijakan RLS dan proses approval/review bersama pemilik proses.
- Dashboard hari ini menghitung jumlah inspeksi dan item hasil; grafik aktivitas menggunakan enam inspeksi terakhir sebagai ringkasan sederhana, bukan agregasi historis penuh.
- Role management via client RLS hanya boleh dilakukan oleh Admin; pembuatan Auth user dilakukan server-side Edge Function.
- Uji build dan migration pada project Supabase staging sebelum production.

## Struktur

- `src/pages`: dashboard, scan, checkpoint form, CRUD master, reports.
- `src/components/CameraScanner.jsx`: scanner kamera.
- `src/lib/inspection.js`: upload foto dan pemanggilan RPC.

# gpins
