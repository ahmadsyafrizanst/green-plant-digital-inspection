# Green Plant Digital Inspection — v2

Aplikasi inspeksi checkpoint Green Plant berbasis React + Supabase + Vercel.

## Fitur dalam paket ini

1. Manajemen pengguna (Admin), tim, shift, dan area.
2. Manajemen checkpoint, checklist, QR generator dan cetak PDF.
3. QR scanner kamera belakang HP (HTML5 QR Code).
4. Form inspeksi, pilihan tim/shift aktual, identitas operator dari sesi login.
5. Validasi satu kali per kombinasi checkpoint + tanggal operasional Asia/Jakarta + shift + tim.
6. Foto bukti wajib saat item abnormal (JPG/PNG/WebP, maksimal 5 MB).
7. Dashboard monitoring, riwayat, filter tanggal/status, ekspor CSV.
8. RLS, private storage, RPC submit transaksional dan Supabase Edge Function untuk pembuatan user.

## 1. Install lokal

```bash
npm install
cp .env.example .env
npm run dev
```

Isi `.env` menggunakan Project URL dan Publishable/anon key Supabase. Jangan pernah menaruh service role key di frontend.

## 2. Setup Supabase

Urutan SQL Editor:

1. `supabase/schema.sql`
2. `supabase/seed-example.sql`
3. `supabase/migrations/002_complete_features.sql`

Migration menambahkan RPC transaksi `submit_checkpoint_inspection`. Constraint existing `uq_checkpoint_shift_team_date` menerapkan satu inspeksi per checkpoint, tanggal operasional, shift, dan tim. Jika kebijakan pabrik berubah menjadi satu inspeksi global per checkpoint-shift (tanpa membedakan tim), constraint harus diubah secara sadar.

Pastikan bucket `inspection-evidence` tersedia dan bersifat private. Schema awal membuat bucket dan RLS storage.

## 3. Buat user pertama (Admin)

Buat user pertama melalui Supabase Dashboard → Authentication → Users → Add user.
Trigger schema membuat profil default role `operator`. Ubah role akun pertama menjadi `admin` melalui Table Editor → profiles. Buat user selanjutnya melalui halaman Manajemen Pengguna setelah Edge Function aktif.

## 4. Deploy Edge Function user admin

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy admin-create-user
```

Edge Function menggunakan environment Supabase server-side (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) yang disediakan runtime Supabase. Service role key tidak boleh dikirim ke browser. Pastikan JWT verification tetap aktif.

## 5. Deploy Vercel

1. Push folder project ke GitHub.
2. Import repository ke Vercel.
3. Set environment variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_APP_URL` (URL domain Vercel).
4. Build command `npm run build`, output `dist`.
5. Tambahkan domain Vercel ke Supabase Auth → URL Configuration → Site URL dan Redirect URLs.
6. QR scanner kamera memerlukan HTTPS (domain Vercel otomatis HTTPS).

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
- `supabase/schema.sql`: schema dan RLS dasar.
- `supabase/migrations/002_complete_features.sql`: RPC transaksional.
- `supabase/functions/admin-create-user`: pembuatan akun Auth yang aman.
