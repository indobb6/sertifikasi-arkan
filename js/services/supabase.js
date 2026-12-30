// --- SUPABASE BACKEND INTEGRATION ---
let authListenerRegistered = false;

async function fetchPengujiProfile(userId, fallbackUsername = null) {
    let { data: profile, error } = await supabaseClient
        .from('penguji')
        .select('id, nama, username, role, user_id')
        .eq('user_id', userId)
        .maybeSingle();

    if (!error && !profile && fallbackUsername) {
        const res = await supabaseClient
            .from('penguji')
            .select('id, nama, username, role, user_id')
            .eq('username', fallbackUsername)
            .maybeSingle();
        profile = res.data;
        error = res.error;
    }

    if (error) throw error;
    return profile;
}

const server = {
    init: async () => {
        if (!supabaseClient || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
            showToast("Konfigurasi Supabase belum diatur. Silakan buat file js/env.js.", "error");
            return;
        }

        if (!authListenerRegistered) {
            authListenerRegistered = true;
            supabaseClient.auth.onAuthStateChange(async (event, session) => {
                if (event === 'SIGNED_OUT' && state.role && state.role !== 'pengunjung') {
                    state.role = null;
                    state.namaPenguji = null;
                    state.username = null;
                    state.userId = null;
                    localStorage.removeItem('userSession_Arkan');
                    navigate('login');
                } else if ((event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') && session?.refresh_token) {
                    const emailUser = (session.user?.email || '').split('@')[0];
                    const activeUser = state.username || emailUser;
                    if (typeof biometric !== 'undefined' && biometric.isEnrolledForUser(activeUser)) {
                        await biometric.updateRefreshToken(session.refresh_token);
                    }
                }
            });
        }

        const appEl = document.getElementById('app');
        if (appEl) {
            appEl.innerHTML = '<div class="h-screen flex flex-col items-center justify-center p-6 text-center"><div class="w-12 h-12 border-4 border-gray-900 border-t-transparent rounded-full animate-spin mb-4"></div><div class="text-lg font-bold text-gray-900 mb-1">Memuat Data...</div><div class="text-xs text-gray-400">Menghubungkan ke database...</div></div>';
        }
        
        try {
            const { data: { session } } = await supabaseClient.auth.getSession();
            if (session && session.user) {
                const emailUser = (session.user.email || '').split('@')[0];
                const profile = await fetchPengujiProfile(session.user.id, emailUser);
                if (profile) {
                    state.userId = session.user.id;
                    state.role = profile.role;
                    state.namaPenguji = profile.nama;
                    state.username = profile.username;
                    const saved = JSON.parse(localStorage.getItem('userSession_Arkan') || '{}');
                    state.view = (saved.lastView && saved.lastView !== 'login') ? saved.lastView : 'dashboard';
                } else {
                    await supabaseClient.auth.signOut();
                    state.role = null;
                    state.view = 'login';
                }
            } else if (state.role !== 'pengunjung') {
                state.role = null;
                state.namaPenguji = null;
                state.username = null;
                state.userId = null;
                state.view = 'login';
                localStorage.removeItem('userSession_Arkan');
            }

            const { data: dataSertif, error: errSertif } = await supabaseClient.from('sertifikasi').select('*').order('tanggal', { ascending: false });
            if (errSertif) throw errSertif;

            const { data: dataPenguji, error: errPenguji } = await supabaseClient.from('penguji').select('nama');
            if (errPenguji) throw errPenguji;

            state.db = (dataSertif || []).map(d => ({
                id: d.id,
                nama: d.nama,
                kelas: d.kelas,
                tahunAjaran: d.tahun_ajaran,
                semester: d.semester,
                juz: d.juz,
                rataRata: d.rata_rata,
                keterangan: d.keterangan,
                nilai: d.nilai || {},
                tanggal: d.tanggal,
                catatan: d.catatan,
                penguji: d.penguji,
                tanggalLahir: d.tanggal_lahir,
                umur: d.umur,
                citaCita: d.cita_cita,
                namaAyah: d.nama_ayah,
                namaIbu: d.nama_ibu,
                pengampu: d.pengampu
            }));

            state.pengujiList = dataPenguji ? dataPenguji.map(p => p.nama) : [];
            render();
        } catch (error) {
            showToast("Gagal memuat data. Error: " + error.message, "error");
            render();
        }
    },

    login: async (username, password) => {
        const btn = document.getElementById('btnLogin');
        const err = document.getElementById('loginError');
        err.classList.add('hidden');

        btn.innerText = 'Memeriksa...';
        btn.disabled = true;
        btn.classList.add('opacity-70');

        try {
            const authEmail = toAuthEmail(username);
            const { data, error } = await supabaseClient.auth.signInWithPassword({
                email: authEmail,
                password
            });

            if (error) {
                btn.innerText = 'Masuk Dashboard';
                btn.disabled = false;
                btn.classList.remove('opacity-70');
                const msg = error.message.toLowerCase();
                err.innerText = msg.includes('invalid')
                    ? "Username atau password salah!"
                    : "Error Supabase Auth: " + error.message;
                err.classList.remove('hidden');
                return;
            }

            const profile = await fetchPengujiProfile(data.user.id, username.trim());

            btn.innerText = 'Masuk Dashboard';
            btn.disabled = false;
            btn.classList.remove('opacity-70');

            if (profile) {
                state.userId = data.user.id;
                state.role = profile.role;
                state.namaPenguji = profile.nama;
                state.username = profile.username;
                
                const session = { role: state.role, nama: state.namaPenguji, username: state.username, lastView: 'dashboard' };
                localStorage.setItem('userSession_Arkan', JSON.stringify(session));

                if (typeof biometric !== 'undefined' && biometric.isEnrolledForUser(profile.username) && data.session?.refresh_token) {
                    await biometric.updateRefreshToken(data.session.refresh_token);
                }
                
                navigate('dashboard');
                showToast(`Ahlan wa sahlan, ${state.namaPenguji}!`);
            } else {
                await supabaseClient.auth.signOut();
                err.innerText = "Akun berhasil diautentikasi, tetapi data profil penguji tidak ditemukan.";
                err.classList.remove('hidden');
            }
        } catch (error) {
            btn.innerText = 'Masuk Dashboard';
            btn.disabled = false;
            btn.classList.remove('opacity-70');
            err.innerText = "Error Jaringan Supabase: " + error.message;
            err.classList.remove('hidden');
        }
    },

    loginWithBiometric: async () => {
        const btn = document.getElementById('btnBiometricLogin');
        const err = document.getElementById('loginError');
        if (err) err.classList.add('hidden');

        const originalHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.classList.add('opacity-70');
            btn.innerText = 'Memverifikasi biometrik...';
        }

        try {
            const { refreshToken, record } = await biometric.verifyAndGetRefreshToken();
            const { data, error } = await supabaseClient.auth.refreshSession({ refresh_token: refreshToken });

            if (error || !data || !data.session) {
                const errMsg = (error?.message || '').toLowerCase();
                const isTokenInvalid = errMsg.includes('refresh') || errMsg.includes('token') || errMsg.includes('expired') || errMsg.includes('invalid');
                if (isTokenInvalid || !error) {
                    biometric.disable();
                    throw new Error(`Sesi biometrik sudah kedaluwarsa (${error?.message || 'token tidak valid'}). Silakan login ulang dengan username & password lalu aktifkan kembali.`);
                }
                throw new Error("Gagal menghubungkan ke server: " + error.message);
            }

            await biometric.updateRefreshToken(data.session.refresh_token);

            const profile = await fetchPengujiProfile(data.session.user.id, record.username);
            if (!profile) {
                await supabaseClient.auth.signOut({ scope: 'local' });
                throw new Error("Data profil penguji tidak ditemukan.");
            }

            state.userId = data.session.user.id;
            state.role = profile.role;
            state.namaPenguji = profile.nama;
            state.username = profile.username;

            const session = { role: state.role, nama: state.namaPenguji, username: state.username, lastView: 'dashboard' };
            localStorage.setItem('userSession_Arkan', JSON.stringify(session));

            navigate('dashboard');
            showToast(`Ahlan wa sahlan, ${state.namaPenguji}!`);
        } catch (error) {
            if (btn) {
                btn.disabled = false;
                btn.classList.remove('opacity-70');
                btn.innerHTML = originalHtml;
            }
            if (err) {
                const msg = error.name === 'NotAllowedError'
                    ? 'Verifikasi biometrik dibatalkan atau waktu habis.'
                    : error.message;
                err.innerText = msg;
                err.classList.remove('hidden');
            }
        }
    },

    updateProfil: async (oldPassword, newPassword, newNama) => {
        const btn = document.getElementById('btnUpdateProfil');
        const err = document.getElementById('profilError');
        err.classList.add('hidden');
        
        btn.innerText = 'Menyimpan...';
        btn.disabled = true;

        try {
            const { error: verifyError } = await supabaseClient.auth.signInWithPassword({
                email: toAuthEmail(state.username),
                password: oldPassword
            });

            if (verifyError) {
                throw new Error("Password saat ini (lama) tidak cocok!");
            }

            if (newPassword && newPassword.trim() !== '') {
                const cleanNewPass = newPassword.trim();
                if (cleanNewPass.length < 6) {
                    throw new Error("Password baru minimal 6 karakter!");
                }
                const { error: passError } = await supabaseClient.auth.updateUser({
                    password: cleanNewPass
                });
                if (passError) throw passError;
            }

            let updateQuery = supabaseClient
                .from('penguji')
                .update({ nama: newNama });

            if (state.userId) {
                updateQuery = updateQuery.eq('user_id', state.userId);
            } else {
                updateQuery = updateQuery.eq('username', state.username);
            }

            const { error } = await updateQuery;
            if (error) throw error;

            showToast("Profil diperbarui. Silakan login kembali.");
            await logout();
        } catch (error) {
            err.innerText = error.message;
            err.classList.remove('hidden');
            btn.innerText = 'Simpan Perubahan';
            btn.disabled = false;
        }
    },

    saveData: async (payload, viewToNavigate) => {
        const appEl = document.getElementById('app');
        if (appEl) {
            appEl.innerHTML = '<div class="h-screen flex flex-col items-center justify-center p-6 text-center"><div class="w-12 h-12 border-4 border-gray-900 border-t-transparent rounded-full animate-spin mb-4"></div><div class="text-lg font-bold text-gray-900">Menyimpan Data...</div></div>';
        }
        try {
            let insertPayload = { ...payload };
            if (!insertPayload.id) delete insertPayload.id; 

            const { error } = await supabaseClient
                .from('sertifikasi')
                .upsert(insertPayload)
                .select();

            if (error) throw error;

            localStorage.removeItem('draftPenilaian_Arkan');
            showToast("Data berhasil disimpan!");
            
            await server.init();
            if(state.view !== 'laporan' && state.view !== 'dataPendaftar') navigate(viewToNavigate);
            else navigate(state.view);
        } catch (error) {
            showToast("Gagal menyimpan data! Error: " + error.message, "error");
            navigate(viewToNavigate || 'dashboard');
        }
    },

    deleteData: async (id, sourceView = 'laporan') => {
        const appEl = document.getElementById('app');
        if (appEl) {
            appEl.innerHTML = '<div class="h-screen flex flex-col items-center justify-center p-6 text-center"><div class="w-12 h-12 border-4 border-red-500 border-t-transparent rounded-full animate-spin mb-4"></div><div class="text-lg font-bold text-red-600">Menghapus Data...</div></div>';
        }
        try {
            const { error } = await supabaseClient
                .from('sertifikasi')
                .delete()
                .eq('id', id);

            if (error) throw error;
            
            showToast("Data berhasil dihapus.", "success");
            await server.init();
            navigate(sourceView);
        } catch (error) {
            showToast("Gagal menghapus data! Error: " + error.message, "error");
            navigate(sourceView);
        }
    }
};
