# Green Plant Digital Inspection

Starter aplikasi inspeksi checkpoint berbasis QR Code.

## Stack
- React + Vite
- Supabase Auth
- Supabase PostgreSQL + Row Level Security
- Supabase Storage
- Vercel

## 1. Siapkan Supabase
1. Buat project baru di Supabase.
2. Buka SQL Editor.
3. Jalankan seluruh isi `supabase/schema.sql`.
4. Buka Authentication > URL Configuration.
   - Site URL: URL Vercel Anda.
   - Redirect URLs: tambahkan URL lokal `http://localhost:5173/**` dan URL produksi.
5. Buat akun operator/admin dari Authentication > Users. Pendaftaran publik tidak disediakan.

## 2. Buat profil dan role
Setelah membuat akun di Authentication > Users, jalankan SQL berikut dengan UUID user yang sesuai:

```sql
insert into public.profiles (id, full_name, role, is_active)
values ('UUID_AUTH_USER', 'Nama Pengguna', 'admin', true)
on conflict (id) do update
set full_name = excluded.full_name, role = excluded.role, is_active = true;
```

Role yang tersedia: `admin`, `supervisor`, `operator`.

Buat data tim, shift, area, checkpoint, dan item checklist melalui Supabase Table Editor. Contoh seed tersedia di `supabase/seed-example.sql`.

## 3. Jalankan lokal
```bash
npm install
cp .env.example .env
```
Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dari Supabase > Project Settings > API.

```bash
npm run dev
```

## 4. Deploy ke Vercel
1. Push project ke GitHub.
2. Import repository di Vercel.
3. Framework preset: Vite.
4. Tambahkan environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Deploy.

Jangan pernah memasukkan `service_role` key ke frontend, GitHub, atau environment variable berawalan `VITE_`.

## 5. QR Code
Format URL QR yang digunakan:
`https://domain-anda.vercel.app/scan/TOKEN_CHECKPOINT`

Token QR harus dibuat acak (minimal 32 byte) dan disimpan pada `checkpoints.qr_token`. Jangan memakai ID berurutan sebagai token QR. QR generator dan scanner akan menjadi modul implementasi berikutnya.

## 6. Aturan inspeksi saat ini
- Operator harus login.
- Setelah scan QR, operator memilih shift dan tim aktual saat inspeksi.
- Identitas operator diambil dari sesi login, bukan input bebas.
- Satu checkpoint dapat memiliki satu inspeksi untuk setiap kombinasi tanggal operasional + shift + tim.
- Jika ada temuan abnormal, foto dan catatan wajib diisi.
- Waktu inspeksi diambil dari server database.

Catatan: aturan unik `checkpoint + tanggal + shift + tim` dipilih sebagai asumsi awal agar tim pengganti/lembur tetap bisa melakukan inspeksi atas nama tim aktual. Jika kebijakan pabrik adalah satu inspeksi total per checkpoint per shift tanpa membedakan tim, constraint perlu diubah sebelum produksi.

## 7. Checklist keamanan sebelum go-live
- Pastikan semua akun dibuat oleh admin, bukan signup publik.
- Uji RLS menggunakan akun operator, supervisor, dan admin terpisah.
- Atur kebijakan password dan MFA sesuai kebijakan perusahaan.
- Batasi ukuran dan tipe file foto.
- Tentukan retensi foto dan backup database.
- Jangan gunakan data produksi sensitif saat pengujian awal.
