// =========================================================================
// UTILITAS LOGIN CEPAT BIOMETRIK (WebAuthn + WebCrypto AES-GCM)
// Menyimpan kredensial terenkripsi di perangkat lokal dan membukanya
// hanya setelah verifikasi sidik jari / Face ID berhasil, lalu membuat
// sesi baru yang segar melalui Supabase Auth signInWithPassword.
// =========================================================================

const BIOMETRIC_STORAGE_KEY = 'biometricAuth_Arkan';

const biometric = {
    getSupportDetail: async () => {
        if (!window.isSecureContext) {
            return { supported: false, platformAvailable: false, reason: 'Halaman harus diakses melalui HTTPS.' };
        }
        if (!window.PublicKeyCredential || !navigator.credentials || !window.crypto?.subtle) {
            return {
                supported: false,
                platformAvailable: false,
                reason: 'Browser ini tidak mendukung WebAuthn. Jika membuka dari WhatsApp/aplikasi lain, silakan buka langsung di Safari (iOS) atau Chrome (Android).'
            };
        }
        let platformAvailable = true;
        try {
            platformAvailable = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
        } catch {
            platformAvailable = false;
        }
        return { supported: true, platformAvailable, reason: null };
    },

    isSupported: async () => {
        const detail = await biometric.getSupportDetail();
        return detail.supported;
    },

    getRecord: () => {
        try {
            const raw = localStorage.getItem(BIOMETRIC_STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    },

    isEnrolledForUser: (username) => {
        const rec = biometric.getRecord();
        if (!rec || !rec.username || !username) return false;
        return rec.username.toLowerCase() === String(username).trim().toLowerCase()
            && Boolean(rec.credentialId && rec.ciphertext);
    },

    disable: () => {
        localStorage.removeItem(BIOMETRIC_STORAGE_KEY);
    },

    _bytesToBase64Url: (bytes) => {
        let binary = '';
        const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
        for (let i = 0; i < arr.length; i++) {
            binary += String.fromCharCode(arr[i]);
        }
        return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    },

    _base64UrlToBytes: (base64Url) => {
        const pad = '='.repeat((4 - (base64Url.length % 4)) % 4);
        const base64 = (base64Url + pad).replace(/-/g, '+').replace(/_/g, '/');
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes;
    },

    _encryptPayload: async (payloadObj) => {
        const key = await crypto.subtle.generateKey(
            { name: 'AES-GCM', length: 256 },
            true,
            ['encrypt', 'decrypt']
        );
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const encoded = new TextEncoder().encode(JSON.stringify(payloadObj));
        const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
        const keyJwk = await crypto.subtle.exportKey('jwk', key);
        return {
            iv: biometric._bytesToBase64Url(iv),
            ciphertext: biometric._bytesToBase64Url(ciphertext),
            keyJwk
        };
    },

    _decryptPayload: async (record) => {
        const key = await crypto.subtle.importKey(
            'jwk',
            record.keyJwk,
            { name: 'AES-GCM' },
            false,
            ['decrypt']
        );
        const iv = biometric._base64UrlToBytes(record.iv);
        const ciphertext = biometric._base64UrlToBytes(record.ciphertext);
        const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
        return JSON.parse(new TextDecoder().decode(decrypted));
    },

    enroll: async ({ userId, username, nama, password }) => {
        if (!(await biometric.isSupported())) {
            throw new Error('Browser ini belum mendukung WebAuthn. Buka langsung di Safari (iOS) atau Chrome (Android) melalui HTTPS.');
        }
        if (!username || !password) {
            throw new Error('Username dan password wajib diisi untuk mengaktifkan biometrik.');
        }

        const challenge = crypto.getRandomValues(new Uint8Array(32));
        const userIdBytes = new TextEncoder().encode(String(userId || username));

        const credential = await navigator.credentials.create({
            publicKey: {
                challenge,
                rp: {
                    name: "Sertifikasi Al-Qur'an SDIT Arkan Cendekia",
                    id: window.location.hostname
                },
                user: {
                    id: userIdBytes,
                    name: username,
                    displayName: nama || username
                },
                pubKeyCredParams: [
                    { type: 'public-key', alg: -7 },
                    { type: 'public-key', alg: -257 }
                ],
                authenticatorSelection: {
                    authenticatorAttachment: 'platform',
                    userVerification: 'required',
                    residentKey: 'preferred'
                },
                timeout: 60000
            }
        });

        if (!credential) {
            throw new Error('Pendaftaran biometrik dibatalkan.');
        }

        const encrypted = await biometric._encryptPayload({ username, password });
        const record = {
            credentialId: biometric._bytesToBase64Url(credential.rawId),
            username,
            nama: nama || username,
            ...encrypted
        };
        localStorage.setItem(BIOMETRIC_STORAGE_KEY, JSON.stringify(record));
        return record;
    },

    verifyAndGetCredentials: async () => {
        const record = biometric.getRecord();
        if (!record || !record.credentialId || !record.ciphertext) {
            throw new Error('Login biometrik belum diaktifkan di perangkat ini.');
        }
        if (!(await biometric.isSupported())) {
            throw new Error('Browser ini belum mendukung WebAuthn. Buka langsung di Safari (iOS) atau Chrome (Android) melalui HTTPS.');
        }

        const challenge = crypto.getRandomValues(new Uint8Array(32));
        const assertion = await navigator.credentials.get({
            publicKey: {
                challenge,
                rpId: window.location.hostname,
                allowCredentials: [
                    {
                        id: biometric._base64UrlToBytes(record.credentialId),
                        type: 'public-key'
                    }
                ],
                userVerification: 'required',
                timeout: 60000
            }
        });

        if (!assertion) {
            throw new Error('Verifikasi biometrik dibatalkan.');
        }

        const payload = await biometric._decryptPayload(record);
        if (!payload?.username || !payload?.password) {
            biometric.disable();
            throw new Error('Data biometrik lama tidak valid. Silakan login manual dan aktifkan ulang.');
        }
        return { ...payload, record };
    }
};
