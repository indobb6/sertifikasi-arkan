// =========================================================================
// KONFIGURASI SUPABASE
// Mengutamakan window.__ENV__ (dari js/env.js lokal), dengan fallback default
// agar website tetap dapat berjalan normal saat di-deploy (misal di GitHub Pages).
// =========================================================================
const ENV = window.__ENV__ || {};

const DEFAULT_SUPABASE_URL = 'https://eypymzelfwyeqsgjurcg.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV5cHltemVsZnd5ZXFzZ2p1cmNnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc1NTEzMDAsImV4cCI6MjA5MzEyNzMwMH0.Sa-hAA6OoluJBNwP2qc7Wb6Qfv58Mh8IIin1FwSCzII';

const SUPABASE_URL = ENV.SUPABASE_URL || DEFAULT_SUPABASE_URL; 
const SUPABASE_ANON_KEY = ENV.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
const AUTH_EMAIL_DOMAIN = 'arkan.local';

function toAuthEmail(usernameOrEmail) {
    const trimmed = (usernameOrEmail || '').trim().toLowerCase();
    if (!trimmed) return '';
    return trimmed.includes('@') ? trimmed : `${trimmed}@${AUTH_EMAIL_DOMAIN}`;
}

const supabaseClient = (window.supabase && SUPABASE_URL && SUPABASE_ANON_KEY)
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

// --- DATA REFERENSI ---
const surahData = {
    "30": ["An-Naba", "An-Nazi'at", "'Abasa", "At-Takwir", "Al-Infitar", "Al-Mutaffifin", "Al-Inshiqaq", "Al-Buruj", "At-Tariq", "Al-A'la", "Al-Ghashiyah", "Al-Fajr", "Al-Balad", "Ash-Shams", "Al-Lail", "Ad-Duha", "Ash-Sharh", "At-Tin", "Al-'Alaq", "Al-Qadr", "Al-Bayyinah", "Az-Zalzalah", "Al-'Adiyat", "Al-Qari'ah", "At-Takathur", "Al-'Asr", "Al-Humazah", "Al-Fil", "Quraish", "Al-Ma'un", "Al-Kauthar", "Al-Kafirun", "An-Nasr", "Al-Masad", "Al-Ikhlas", "Al-Falaq", "An-Nas"],
    "29": ["Al-Mulk", "Al-Qalam", "Al-Haqqah", "Al-Ma'arij", "Nuh", "Al-Jinn", "Al-Muzzammil", "Al-Muddaththir", "Al-Qiyamah", "Al-Insan", "Al-Mursalat"],
    "28": ["Al-Mujadilah", "Al-Hashr", "Al-Mumtahanah", "As-Saff", "Al-Jumu'ah", "Al-Munafiqun", "At-Taghabun", "At-Talaq", "At-Tahrim"],
    "27": ["Az-Zariyat", "At-Tur", "An-Najm", "Al-Qamar", "Ar-Rahman", "Al-Waqi'ah", "Al-Hadid"],
    "26": ["Al-Ahqaf", "Muhammad", "Al-Fath", "Al-Hujurat", "Qaf"],
    "1": ["Al-Fatihah", "Al-Baqarah"]
};

const tahunAjaranList = ["2024/2025", "2025/2026", "2026/2027", "2027/2028", "2028/2029", "2029/2030"];

const kelasList = [
    '1 Bilal', '1 Khalid', '1 Zaid', '1 Khansa', '1 Khabsyah', '1 Ummu Kultsum', 
    '2 Anas', '2 Muadz', '2 Mushab', '2 Sumayyah', '2 Nusaibah', '2 Halimah', 
    '3 Ali', '3 Hamzah', '3 Tholhah', '3 Fatimah', '3 rumaysho', '3 Hafshoh', 
    '4 Abdurrahman', '4 Utsman', '4 Saad', '4 Zainab', '4 Asma', '4 Kahulah', '4 Maimunah', 
    '5 Umar', '5 Hasan', '5 Jafar', '5 Hindun', '5 Ruqoyyah', 
    '6 Abu Bakar', '6 Thoriq', '6 Khadijah', '6 Shofiyyah'
];

let state = {
    view: 'login', 
    role: null, 
    db: [], 
    pengujiList: [],
    currentStudent: null,
    filterCetak: null, 
    filterPendaftar: null,
    filterHaflah: null, // State untuk menyimpan filter tahun Haflah
    tabLaporan: 'aktif', // 'aktif' (Sesi Berjalan) atau 'arsip' (Arsip Nilai Sesi Sebelumnya)
    filterLaporan: null, // Filter khusus untuk sesi arsip { tahunAjaran, semester }
    namaPenguji: null,
    username: null,
    userId: null,
    sortLaporan: 'terbaru',
    searchLaporan: ''
};

const savedSession = localStorage.getItem('userSession_Arkan');
if (savedSession) {
    const sessionData = JSON.parse(savedSession);
    if (sessionData.role === 'pengunjung') {
        state.role = sessionData.role;
        state.namaPenguji = sessionData.nama;
        state.username = null;
        state.view = sessionData.lastView || 'dashboard';
    } else {
        state.view = sessionData.lastView || 'dashboard';
    }
}
