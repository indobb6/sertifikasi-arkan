// --- FITUR PENGATURAN PROFIL & AKUN ---

function viewProfil() {
    if (state.role !== 'admin' && state.role !== 'penguji') {
        return renderLayout(`<div class="text-center py-20 text-red-500 font-bold">Akses Ditolak.</div>`);
    }
    
    return renderLayout(`
        <div class="max-w-xl mx-auto bg-white rounded-2xl shadow-sm p-6 sm:p-8 border border-gray-100 mt-2 sm:mt-6">
            <div class="flex items-center gap-4 mb-6 sm:mb-8 pb-4 border-b border-gray-100">
                <div class="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 shrink-0">
                    <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                </div>
                <div>
                    <h2 class="text-lg sm:text-xl font-bold text-gray-800">Pengaturan Akun</h2>
                    <p class="text-xs sm:text-sm text-gray-500 mt-0.5">Ubah nama tampilan dan password Anda.</p>
                </div>
            </div>

            <div class="space-y-4 sm:space-y-5">
                <div>
                    <label class="block text-xs font-bold text-gray-600 uppercase tracking-wide mb-1">Username Login (Tetap)</label>
                    <input type="text" value="${state.username || '-'}" disabled class="w-full px-4 py-2.5 bg-gray-100 border border-gray-200 rounded-lg text-sm text-gray-500 cursor-not-allowed">
                </div>
                <div>
                    <label class="block text-xs font-bold text-gray-600 uppercase tracking-wide mb-1">Nama Tampilan (Di Laporan)</label>
                    <input type="text" id="profilNama" value="${state.namaPenguji || ''}" class="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 text-sm font-medium">
                </div>
                <div class="pt-4 border-t border-gray-100">
                    <label class="block text-xs font-bold text-gray-600 uppercase tracking-wide mb-1">Password Lama <span class="text-red-500">*</span></label>
                    <input type="password" id="profilOldPass" placeholder="Masukkan password saat ini untuk verifikasi" class="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 text-sm">
                </div>
                <div>
                    <label class="block text-xs font-bold text-gray-600 uppercase tracking-wide mb-1">Password Baru</label>
                    <input type="password" id="profilNewPass" placeholder="Minimal 6 karakter (kosongkan jika tidak ganti)" class="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 text-sm">
                </div>
                
                <div id="profilError" class="text-red-600 text-xs font-bold hidden text-center bg-red-50 py-3 rounded-lg px-3 border border-red-100 mt-2"></div>
                
                <div class="pt-4 flex gap-3 justify-end">
                    <button onclick="navigate('dashboard')" class="px-4 sm:px-5 py-2.5 bg-white border border-gray-300 text-gray-700 rounded-xl text-sm font-bold hover:bg-gray-50 transition w-1/3 sm:w-auto text-center">Batal</button>
                    <button id="btnUpdateProfil" onclick="submitProfil()" class="px-5 sm:px-6 py-2.5 bg-gray-900 text-white rounded-xl text-sm font-bold shadow-md hover:bg-black transition w-2/3 sm:w-auto text-center">Simpan Perubahan</button>
                </div>

                <div class="pt-6 mt-2 border-t border-gray-100">
                    <div class="flex items-start justify-between gap-4">
                        <div>
                            <h3 class="text-sm font-bold text-gray-800">Login Cepat Biometrik</h3>
                            <p class="text-xs text-gray-500 mt-0.5">Masuk cepat menggunakan Sidik Jari atau Face ID di perangkat ini tanpa mengetik ulang password.</p>
                        </div>
                        <span id="biometricStatusBadge" class="hidden shrink-0 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-full bg-emerald-100 text-emerald-700">Aktif</span>
                    </div>
                    <div id="biometricActionArea" class="mt-4 text-xs text-gray-400">Memeriksa dukungan perangkat...</div>
                </div>
            </div>
        </div>
    `);
}

async function initBiometricProfilUI() {
    const area = document.getElementById('biometricActionArea');
    const badge = document.getElementById('biometricStatusBadge');
    if (!area || typeof biometric === 'undefined') return;

    const detail = await biometric.getSupportDetail();
    if (!detail.supported) {
        if (badge) badge.classList.add('hidden');
        area.innerHTML = `<div class="p-3 rounded-xl bg-gray-50 border border-gray-200 text-gray-600">${detail.reason}</div>`;
        return;
    }

    const isEnrolled = biometric.isEnrolledForUser(state.username);
    if (isEnrolled) {
        if (badge) badge.classList.remove('hidden');
        area.innerHTML = `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <span class="text-emerald-800 font-medium">Sidik Jari / Face ID aktif untuk akun <strong>${state.username}</strong> di perangkat ini.</span>
                <button onclick="handleDisableBiometric()" class="px-4 py-2 bg-white border border-red-200 text-red-600 rounded-lg font-bold hover:bg-red-50 transition shrink-0">Nonaktifkan</button>
            </div>
        `;
    } else {
        if (badge) badge.classList.add('hidden');
        const warningNote = !detail.platformAvailable
            ? `<p class="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">Info perangkat: Jika aktivasi Face ID / Sidik Jari gagal di mode PWA, coba buka langsung lewat browser Safari / Chrome.</p>`
            : '';
        area.innerHTML = `
            <div class="space-y-3 p-3.5 rounded-xl bg-gray-50 border border-gray-200">
                ${warningNote}
                <div>
                    <label class="block text-[11px] font-bold text-gray-600 uppercase tracking-wide mb-1">Konfirmasi Password Saat Ini</label>
                    <input type="password" id="biometricPassword" placeholder="Masukkan password akun untuk mengunci biometrik" class="w-full px-3.5 py-2 bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 text-xs sm:text-sm">
                </div>
                <button id="btnEnableBiometric" onclick="handleEnableBiometric()" class="w-full sm:w-auto px-4 py-2.5 bg-emerald-600 text-white rounded-xl text-xs sm:text-sm font-bold hover:bg-emerald-700 transition shadow-sm flex items-center justify-center gap-2">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4"></path></svg>
                    Aktifkan Sidik Jari / Face ID
                </button>
            </div>
        `;
    }
}

async function handleEnableBiometric() {
    const passInput = document.getElementById('biometricPassword');
    const password = passInput ? passInput.value.trim() : '';
    if (!password) {
        showToast('Masukkan password saat ini terlebih dahulu!', 'error');
        return;
    }

    const btn = document.getElementById('btnEnableBiometric');
    if (btn) {
        btn.disabled = true;
        btn.innerText = 'Memverifikasi...';
    }
    try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email: toAuthEmail(state.username),
            password
        });
        if (error || !data?.user) {
            throw new Error('Password saat ini tidak cocok!');
        }

        if (btn) btn.innerText = 'Menghubungkan biometrik...';
        await biometric.enroll({
            userId: state.userId || data.user.id,
            username: state.username,
            nama: state.namaPenguji,
            password
        });
        showToast('Login cepat biometrik berhasil diaktifkan!');
        await initBiometricProfilUI();
    } catch (error) {
        let msg = error.message;
        if (error.name === 'NotAllowedError') {
            msg = 'Pendaftaran biometrik dibatalkan atau waktu habis.';
        } else if (error.name === 'NotSupportedError' || error.name === 'SecurityError') {
            msg = 'Face ID / Sidik Jari tidak tersedia di mode browser ini. Pastikan Face ID aktif dan buka langsung di Safari (bukan browser dalam aplikasi).';
        }
        showToast(msg, 'error');
        await initBiometricProfilUI();
    }
}

function handleDisableBiometric() {
    biometric.disable();
    showToast('Login cepat biometrik dinonaktifkan.');
    initBiometricProfilUI();
}

function submitProfil() {
    const oldPass = document.getElementById('profilOldPass').value.trim();
    const newPass = document.getElementById('profilNewPass').value.trim();
    const newNama = document.getElementById('profilNama').value.trim();
    const err = document.getElementById('profilError');

    if(!oldPass) {
        err.innerText = "Password Lama wajib diisi untuk verifikasi keamanan!";
        err.classList.remove('hidden');
        return;
    }
    if(!newNama) {
        err.innerText = "Nama tampilan tidak boleh kosong!";
        err.classList.remove('hidden');
        return;
    }
    if(newPass && newPass.length < 6) {
        err.innerText = "Password baru minimal 6 karakter!";
        err.classList.remove('hidden');
        return;
    }

    server.updateProfil(oldPass, newPass, newNama);
}
