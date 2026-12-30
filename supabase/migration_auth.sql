-- =========================================================================
-- MIGRASI SKEMA & KEAMANAN (RLS) UNTUK SUPABASE AUTH
-- Jalankan SQL ini di Supabase Dashboard -> SQL Editor
-- =========================================================================

-- 1. Tambahkan kolom user_id pada tabel penguji untuk terhubung ke auth.users
ALTER TABLE public.penguji
ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS penguji_user_id_idx ON public.penguji(user_id)
WHERE user_id IS NOT NULL;

-- 2. Aktifkan Row Level Security (RLS)
ALTER TABLE public.penguji ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sertifikasi ENABLE ROW LEVEL SECURITY;

-- 3. Kebijakan (Policy) untuk tabel penguji
-- Hapus policy lama jika ada agar idempoten
DROP POLICY IF EXISTS "Penguji dapat dibaca publik" ON public.penguji;
DROP POLICY IF EXISTS "Penguji dapat mengubah profil sendiri" ON public.penguji;

-- Daftar nama penguji boleh dibaca untuk dropdown & tampilan UI
CREATE POLICY "Penguji dapat dibaca publik"
ON public.penguji
FOR SELECT
TO anon, authenticated
USING (true);

-- Penguji yang sudah login hanya boleh mengubah baris miliknya sendiri
CREATE POLICY "Penguji dapat mengubah profil sendiri"
ON public.penguji
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 4. Kebijakan (Policy) untuk tabel sertifikasi
DROP POLICY IF EXISTS "Sertifikasi dapat dibaca publik" ON public.sertifikasi;
DROP POLICY IF EXISTS "Penguji terautentikasi dapat menambah sertifikasi" ON public.sertifikasi;
DROP POLICY IF EXISTS "Penguji terautentikasi dapat mengubah sertifikasi" ON public.sertifikasi;
DROP POLICY IF EXISTS "Penguji terautentikasi dapat menghapus sertifikasi" ON public.sertifikasi;

-- Portal Wali Murid (pengunjung) tetap bisa membaca hasil tanpa login
CREATE POLICY "Sertifikasi dapat dibaca publik"
ON public.sertifikasi
FOR SELECT
TO anon, authenticated
USING (true);

-- Hanya penguji/admin yang sudah login via Supabase Auth yang bisa menulis data
CREATE POLICY "Penguji terautentikasi dapat menambah sertifikasi"
ON public.sertifikasi
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Penguji terautentikasi dapat mengubah sertifikasi"
ON public.sertifikasi
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Penguji terautentikasi dapat menghapus sertifikasi"
ON public.sertifikasi
FOR DELETE
TO authenticated
USING (true);

-- =========================================================================
-- LANGKAH TERAKHIR (SETELAH menjalankan `node migrate-auth.js` dan semua
-- akun berhasil masuk ke Supabase Auth):
-- Hapus komentar (--) di bawah ini lalu jalankan untuk menghapus password
-- plain-text dari tabel penguji:
--
-- ALTER TABLE public.penguji DROP COLUMN IF EXISTS password;
-- =========================================================================
