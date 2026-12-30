// =========================================================================
// SKRIP MIGRASI SEKALI JALAN: TABEL `penguji` -> SUPABASE AUTH (`auth.users`)
// Cara pakai:
// 1. Jalankan `supabase/migration_auth.sql` terlebih dahulu di SQL Editor Supabase.
// 2. Tambahkan `SUPABASE_SERVICE_ROLE_KEY=...` di file `.env` (atau env terminal).
//    (Ambil dari Supabase Dashboard -> Project Settings -> API -> service_role)
// 3. Jalankan: `node migrate-auth.js`
// 4. Setelah sukses, hapus `SUPABASE_SERVICE_ROLE_KEY` dari `.env` dan hapus
//    kolom `password` di tabel `penguji` (lihat bagian bawah migration_auth.sql).
// =========================================================================

const fs = require('fs');
const path = require('path');

const AUTH_EMAIL_DOMAIN = 'arkan.local';

function loadEnv() {
    const envPath = path.join(__dirname, '.env');
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx === -1) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
        }
        if (!process.env[key]) {
            process.env[key] = val;
        }
    }
}

function toAuthEmail(username) {
    const clean = String(username || '').trim().toLowerCase();
    return clean.includes('@') ? clean : `${clean}@${AUTH_EMAIL_DOMAIN}`;
}

async function supabaseAdminFetch(baseUrl, serviceKey, endpoint, options = {}) {
    const res = await fetch(`${baseUrl}${endpoint}`, {
        ...options,
        headers: {
            'apikey': serviceKey,
            'Authorization': `Bearer ${serviceKey}`,
            'Content-Type': 'application/json',
            ...(options.headers || {})
        }
    });
    const text = await res.text();
    let body = null;
    try {
        body = text ? JSON.parse(text) : null;
    } catch {
        body = text;
    }
    return { ok: res.ok, status: res.status, body };
}

async function findAuthUserByEmail(baseUrl, serviceKey, email) {
    const res = await supabaseAdminFetch(baseUrl, serviceKey, `/auth/v1/admin/users?page=1&per_page=1000`);
    if (!res.ok || !res.body || !Array.isArray(res.body.users)) return null;
    return res.body.users.find(u => (u.email || '').toLowerCase() === email.toLowerCase()) || null;
}

async function main() {
    loadEnv();

    const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
    const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

    if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
        console.error('❌ SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di .env atau environment variable.');
        process.exit(1);
    }

    console.log('Mengambil daftar penguji dari tabel public.penguji...');
    const listRes = await supabaseAdminFetch(
        SUPABASE_URL,
        SERVICE_ROLE_KEY,
        '/rest/v1/penguji?select=id,nama,username,password,role,user_id'
    );

    if (!listRes.ok) {
        console.error('❌ Gagal membaca tabel penguji:', listRes.status, listRes.body);
        process.exit(1);
    }

    const rows = listRes.body || [];
    console.log(`Ditemukan ${rows.length} akun penguji.\n`);

    let migrated = 0;
    let skipped = 0;
    let failed = 0;

    for (const row of rows) {
        const username = (row.username || '').trim();
        if (!username) {
            console.warn(`⚠️  Baris id=${row.id} dilewati karena username kosong.`);
            skipped++;
            continue;
        }

        if (row.user_id) {
            console.log(`⏭️  ${username} sudah terhubung (user_id=${row.user_id}), dilewati.`);
            skipped++;
            continue;
        }

        const email = toAuthEmail(username);
        const password = row.password ? String(row.password) : '';

        if (password.length < 6) {
            console.warn(`⚠️  ${username}: password lama kurang dari 6 karakter (${password.length} karakter). Supabase Auth mensyaratkan minimal 6 karakter. Silakan perbarui manual atau atur password baru.`);
            failed++;
            continue;
        }

        let authUserId = null;
        const createRes = await supabaseAdminFetch(SUPABASE_URL, SERVICE_ROLE_KEY, '/auth/v1/admin/users', {
            method: 'POST',
            body: JSON.stringify({
                email,
                password,
                email_confirm: true,
                user_metadata: {
                    nama: row.nama,
                    username,
                    role: row.role
                }
            })
        });

        if (createRes.ok && createRes.body && createRes.body.id) {
            authUserId = createRes.body.id;
            console.log(`✅ Berhasil buat akun Auth: ${username} (${email})`);
        } else {
            const msg = createRes.body?.msg || createRes.body?.message || JSON.stringify(createRes.body);
            if (String(msg).toLowerCase().includes('already') || createRes.status === 422) {
                const existing = await findAuthUserByEmail(SUPABASE_URL, SERVICE_ROLE_KEY, email);
                if (existing) {
                    authUserId = existing.id;
                    console.log(`🔗 Akun Auth sudah ada untuk ${username}, menghubungkan user_id...`);
                } else {
                    console.error(`❌ Gagal migrasi ${username}:`, msg);
                    failed++;
                    continue;
                }
            } else {
                console.error(`❌ Gagal migrasi ${username}:`, msg);
                failed++;
                continue;
            }
        }

        const patchRes = await supabaseAdminFetch(
            SUPABASE_URL,
            SERVICE_ROLE_KEY,
            `/rest/v1/penguji?id=eq.${encodeURIComponent(row.id)}`,
            {
                method: 'PATCH',
                body: JSON.stringify({ user_id: authUserId })
            }
        );

        if (!patchRes.ok) {
            console.error(`❌ Akun Auth terbuat tapi gagal update user_id di tabel penguji untuk ${username}:`, patchRes.body);
            failed++;
        } else {
            migrated++;
        }
    }

    console.log(`\nSelesai! Termigrasi: ${migrated}, Dilewati: ${skipped}, Gagal: ${failed}`);
}

main().catch(err => {
    console.error('❌ Error tak terduga:', err);
    process.exit(1);
});
