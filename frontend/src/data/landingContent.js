export const navLinks = [
  { label: 'Ringkasan', href: '#ringkasan' },
  { label: 'Alur OBE', href: '#alur-obe' },
  { label: 'Fitur', href: '#fitur' },
  { label: 'Simulasi', href: '#simulasi' },
  { label: 'FAQ', href: '#faq' },
];

export const heroDashboardPeriods = [
  { id: '2026-ganjil', label: '2026/2027 Ganjil' },
  { id: '2025-genap', label: '2025/2026 Genap' },
];

export const heroDashboardScopes = [
  { id: 'all', label: 'Semua Kelas A–E' },
  { id: 'ti-1', label: 'Tingkat 1 (TI-1A – TI-1E)' },
  { id: 'ti-2', label: 'Tingkat 2 (TI-2A – TI-2E)' },
];

export const heroDashboardSnapshots = {
  '2026-ganjil:all': {
    kpis: [
      { id: 'mhs', label: 'Mahasiswa Aktif', value: '150', delta: '5 kelas', tone: 'neutral' },
      { id: 'mk', label: 'MK Paket Aktif', value: '61', delta: 'TI-2024', tone: 'neutral' },
      { id: 'lengkap', label: 'Peserta Lengkap', value: '84%', delta: '↑ 6%', tone: 'up' },
      { id: 'cpmk', label: 'Rata-rata CPMK', value: '78,4%', delta: '↑ 3,2%', tone: 'up' },
      { id: 'cpl', label: 'Rata-rata CPL', value: '76,9%', delta: '12 CPL', tone: 'up' },
      { id: 'perhatian', label: 'Perlu Perhatian', value: '14 mhs', delta: '< 65%', tone: 'warn' },
    ],
    chart: [
      { label: 'TI-24101', cpl: 81, kelengkapan: 94, followup: false },
      { label: 'TI-24102', cpl: 76, kelengkapan: 88, followup: false },
      { label: 'TI-24103', cpl: 84, kelengkapan: 96, followup: false },
      { label: 'TI-24104', cpl: 68, kelengkapan: 78, followup: true },
      { label: 'TI-24105', cpl: 79, kelengkapan: 92, followup: false },
      { label: 'TI-24106', cpl: 74, kelengkapan: 84, followup: false },
      { label: 'TI-24201', cpl: 63, kelengkapan: 72, followup: true },
      { label: 'TI-24202', cpl: 82, kelengkapan: 90, followup: false },
      { label: 'TI-24203', cpl: 77, kelengkapan: 86, followup: false },
      { label: 'TI-24204', cpl: 61, kelengkapan: 70, followup: true },
      { label: 'TI-24205', cpl: 85, kelengkapan: 95, followup: false },
      { label: 'TI-24206', cpl: 80, kelengkapan: 89, followup: false },
    ],
    courses: {
      top: [
        { code: 'TI-24205', name: 'Praktikum Basis Data', avg: 85.2, avgText: '85,2%', peserta: '30/30', pct: 85 },
        { code: 'TI-24103', name: 'Basis Data Lanjut', avg: 84.1, avgText: '84,1%', peserta: '29/30', pct: 84 },
        { code: 'TI-24202', name: 'Pemrograman Web', avg: 82.4, avgText: '82,4%', peserta: '28/30', pct: 82 },
        { code: 'TI-24101', name: 'Algoritma & Struktur Data', avg: 81.0, avgText: '81,0%', peserta: '30/30', pct: 81 },
        { code: 'TI-24105', name: 'Praktikum Konsep Pemrograman', avg: 79.3, avgText: '79,3%', peserta: '27/30', pct: 79 },
        { code: 'TI-24106', name: 'Rekayasa Perangkat Lunak', avg: 74.8, avgText: '74,8%', peserta: '25/30', pct: 75 },
      ],
      attention: [
        { code: 'TI-24204', name: 'Matematika Diskrit', avg: 61.4, avgText: '61,4%', peserta: '21/30', pct: 61, warn: true },
        { code: 'TI-24201', name: 'Jaringan Komputer Dasar', avg: 63.2, avgText: '63,2%', peserta: '22/30', pct: 63, warn: true },
        { code: 'TI-24104', name: 'Arsitektur & Organisasi Komputer', avg: 68.0, avgText: '68,0%', peserta: '24/30', pct: 68, warn: false },
        { code: 'TI-24106', name: 'Rekayasa Perangkat Lunak', avg: 74.8, avgText: '74,8%', peserta: '25/30', pct: 75, warn: false },
        { code: 'TI-24102', name: 'Sistem Operasi', avg: 76.1, avgText: '76,1%', peserta: '26/30', pct: 76, warn: false },
        { code: 'TI-24203', name: 'Interaksi Manusia & Komputer', avg: 77.5, avgText: '77,5%', peserta: '26/30', pct: 78, warn: false },
      ],
      all: [
        { code: 'TI-24101', name: 'Algoritma & Struktur Data', avg: 81.0, avgText: '81,0%', peserta: '30/30', pct: 81 },
        { code: 'TI-24102', name: 'Sistem Operasi', avg: 76.1, avgText: '76,1%', peserta: '26/30', pct: 76 },
        { code: 'TI-24103', name: 'Basis Data Lanjut', avg: 84.1, avgText: '84,1%', peserta: '29/30', pct: 84 },
        { code: 'TI-24105', name: 'Praktikum Konsep Pemrograman', avg: 79.3, avgText: '79,3%', peserta: '27/30', pct: 79 },
        { code: 'TI-24201', name: 'Jaringan Komputer Dasar', avg: 63.2, avgText: '63,2%', peserta: '22/30', pct: 63, warn: true },
        { code: 'TI-24204', name: 'Matematika Diskrit', avg: 61.4, avgText: '61,4%', peserta: '21/30', pct: 61, warn: true },
      ],
    },
    cpls: {
      all: [
        { code: 'CPL-01', category: 'S', label: 'Etika & Profesionalisme TI', score: '82,4%', mkCount: '7 MK', pct: 82 },
        { code: 'CPL-02', category: 'P', label: 'Konsep Komputasi & Algoritma', score: '79,8%', mkCount: '9 MK', pct: 80 },
        { code: 'CPL-04', category: 'KK', label: 'Rekayasa Perangkat Lunak', score: '77,5%', mkCount: '8 MK', pct: 78 },
        { code: 'CPL-06', category: 'KK', label: 'Perancangan & Basis Data', score: '83,1%', mkCount: '6 MK', pct: 83 },
        { code: 'CPL-07', category: 'KU', label: 'Analisis & Pemecahan Masalah', score: '71,2%', mkCount: '5 MK', pct: 71 },
        { code: 'CPL-11', category: 'S', label: 'Komunikasi & Kerja Tim', score: '74,6%', mkCount: '6 MK', pct: 75 },
      ],
      sku: [
        { code: 'CPL-01', category: 'S', label: 'Etika & Profesionalisme TI', score: '82,4%', mkCount: '7 MK', pct: 82 },
        { code: 'CPL-11', category: 'S', label: 'Komunikasi & Kerja Tim', score: '74,6%', mkCount: '6 MK', pct: 75 },
        { code: 'CPL-07', category: 'KU', label: 'Analisis & Pemecahan Masalah', score: '71,2%', mkCount: '5 MK', pct: 71 },
        { code: 'CPL-08', category: 'KU', label: 'Pengelolaan Proyek Mandiri', score: '76,0%', mkCount: '4 MK', pct: 76 },
        { code: 'CPL-09', category: 'KU', label: 'Dokumentasi & Presentasi Teknis', score: '78,3%', mkCount: '5 MK', pct: 78 },
        { code: 'CPL-12', category: 'S', label: 'Pembelajaran Sepanjang Hayat', score: '80,1%', mkCount: '4 MK', pct: 80 },
      ],
      pkk: [
        { code: 'CPL-06', category: 'KK', label: 'Perancangan & Basis Data', score: '83,1%', mkCount: '6 MK', pct: 83 },
        { code: 'CPL-02', category: 'P', label: 'Konsep Komputasi & Algoritma', score: '79,8%', mkCount: '9 MK', pct: 80 },
        { code: 'CPL-04', category: 'KK', label: 'Rekayasa Perangkat Lunak', score: '77,5%', mkCount: '8 MK', pct: 78 },
        { code: 'CPL-03', category: 'P', label: 'Arsitektur Sistem & Jaringan', score: '68,9%', mkCount: '5 MK', pct: 69 },
        { code: 'CPL-05', category: 'KK', label: 'Pengembangan Aplikasi Web & Mobile', score: '81,6%', mkCount: '7 MK', pct: 82 },
        { code: 'CPL-10', category: 'P', label: 'Keamanan Informasi & Sistem', score: '72,4%', mkCount: '4 MK', pct: 72 },
      ],
    },
  },
  '2025-genap:all': {
    kpis: [
      { id: 'mhs', label: 'Mahasiswa Aktif', value: '148', delta: '5 kelas', tone: 'neutral' },
      { id: 'mk', label: 'MK Paket Aktif', value: '61', delta: 'TI-2024', tone: 'neutral' },
      { id: 'lengkap', label: 'Peserta Lengkap', value: '100%', delta: 'Ditutup', tone: 'up' },
      { id: 'cpmk', label: 'Rata-rata CPMK', value: '75,2%', delta: 'Final', tone: 'up' },
      { id: 'cpl', label: 'Rata-rata CPL', value: '74,8%', delta: '12 CPL', tone: 'up' },
      { id: 'perhatian', label: 'Perlu Perhatian', value: '9 mhs', delta: 'Selesai', tone: 'neutral' },
    ],
    chart: [
      { label: 'TI-24101', cpl: 78, kelengkapan: 100, followup: false },
      { label: 'TI-24102', cpl: 74, kelengkapan: 100, followup: false },
      { label: 'TI-24103', cpl: 81, kelengkapan: 100, followup: false },
      { label: 'TI-24104', cpl: 70, kelengkapan: 100, followup: false },
      { label: 'TI-24105', cpl: 77, kelengkapan: 100, followup: false },
      { label: 'TI-24106', cpl: 73, kelengkapan: 100, followup: false },
      { label: 'TI-24201', cpl: 69, kelengkapan: 100, followup: false },
      { label: 'TI-24202', cpl: 80, kelengkapan: 100, followup: false },
      { label: 'TI-24203', cpl: 76, kelengkapan: 100, followup: false },
      { label: 'TI-24204', cpl: 67, kelengkapan: 100, followup: false },
      { label: 'TI-24205', cpl: 83, kelengkapan: 100, followup: false },
      { label: 'TI-24206', cpl: 79, kelengkapan: 100, followup: false },
    ],
    courses: {
      top: [
        { code: 'TI-24205', name: 'Praktikum Basis Data', avg: 83.4, avgText: '83,4%', peserta: '30/30', pct: 83 },
        { code: 'TI-24103', name: 'Basis Data Lanjut', avg: 81.2, avgText: '81,2%', peserta: '30/30', pct: 81 },
        { code: 'TI-24202', name: 'Pemrograman Web', avg: 80.1, avgText: '80,1%', peserta: '29/29', pct: 80 },
        { code: 'TI-24206', name: 'Pengujian Perangkat Lunak', avg: 79.0, avgText: '79,0%', peserta: '30/30', pct: 79 },
        { code: 'TI-24101', name: 'Algoritma & Struktur Data', avg: 78.2, avgText: '78,2%', peserta: '30/30', pct: 78 },
        { code: 'TI-24105', name: 'Praktikum Konsep Pemrograman', avg: 77.1, avgText: '77,1%', peserta: '29/29', pct: 77 },
      ],
      attention: [
        { code: 'TI-24204', name: 'Matematika Diskrit', avg: 67.2, avgText: '67,2%', peserta: '30/30', pct: 67, warn: false },
        { code: 'TI-24201', name: 'Jaringan Komputer Dasar', avg: 69.0, avgText: '69,0%', peserta: '30/30', pct: 69, warn: false },
        { code: 'TI-24104', name: 'Arsitektur & Organisasi Komputer', avg: 70.4, avgText: '70,4%', peserta: '29/29', pct: 70, warn: false },
        { code: 'TI-24106', name: 'Rekayasa Perangkat Lunak', avg: 73.1, avgText: '73,1%', peserta: '30/30', pct: 73, warn: false },
        { code: 'TI-24102', name: 'Sistem Operasi', avg: 74.5, avgText: '74,5%', peserta: '30/30', pct: 75, warn: false },
        { code: 'TI-24203', name: 'Interaksi Manusia & Komputer', avg: 76.0, avgText: '76,0%', peserta: '29/29', pct: 76, warn: false },
      ],
      all: [
        { code: 'TI-24101', name: 'Algoritma & Struktur Data', avg: 78.2, avgText: '78,2%', peserta: '30/30', pct: 78 },
        { code: 'TI-24102', name: 'Sistem Operasi', avg: 74.5, avgText: '74,5%', peserta: '30/30', pct: 75 },
        { code: 'TI-24103', name: 'Basis Data Lanjut', avg: 81.2, avgText: '81,2%', peserta: '30/30', pct: 81 },
        { code: 'TI-24105', name: 'Praktikum Konsep Pemrograman', avg: 77.1, avgText: '77,1%', peserta: '29/29', pct: 77 },
        { code: 'TI-24201', name: 'Jaringan Komputer Dasar', avg: 69.0, avgText: '69,0%', peserta: '30/30', pct: 69 },
        { code: 'TI-24204', name: 'Matematika Diskrit', avg: 67.2, avgText: '67,2%', peserta: '30/30', pct: 67 },
      ],
    },
    cpls: {
      all: [
        { code: 'CPL-01', category: 'S', label: 'Etika & Profesionalisme TI', score: '80,2%', mkCount: '7 MK', pct: 80 },
        { code: 'CPL-02', category: 'P', label: 'Konsep Komputasi & Algoritma', score: '77,1%', mkCount: '9 MK', pct: 77 },
        { code: 'CPL-04', category: 'KK', label: 'Rekayasa Perangkat Lunak', score: '75,8%', mkCount: '8 MK', pct: 76 },
        { code: 'CPL-06', category: 'KK', label: 'Perancangan & Basis Data', score: '81,0%', mkCount: '6 MK', pct: 81 },
        { code: 'CPL-07', category: 'KU', label: 'Analisis & Pemecahan Masalah', score: '70,4%', mkCount: '5 MK', pct: 70 },
        { code: 'CPL-11', category: 'S', label: 'Komunikasi & Kerja Tim', score: '73,9%', mkCount: '6 MK', pct: 74 },
      ],
      sku: [
        { code: 'CPL-01', category: 'S', label: 'Etika & Profesionalisme TI', score: '80,2%', mkCount: '7 MK', pct: 80 },
        { code: 'CPL-11', category: 'S', label: 'Komunikasi & Kerja Tim', score: '73,9%', mkCount: '6 MK', pct: 74 },
        { code: 'CPL-07', category: 'KU', label: 'Analisis & Pemecahan Masalah', score: '70,4%', mkCount: '5 MK', pct: 70 },
        { code: 'CPL-08', category: 'KU', label: 'Pengelolaan Proyek Mandiri', score: '74,2%', mkCount: '4 MK', pct: 74 },
        { code: 'CPL-09', category: 'KU', label: 'Dokumentasi & Presentasi Teknis', score: '76,1%', mkCount: '5 MK', pct: 76 },
        { code: 'CPL-12', category: 'S', label: 'Pembelajaran Sepanjang Hayat', score: '78,8%', mkCount: '4 MK', pct: 79 },
      ],
      pkk: [
        { code: 'CPL-06', category: 'KK', label: 'Perancangan & Basis Data', score: '81,0%', mkCount: '6 MK', pct: 81 },
        { code: 'CPL-02', category: 'P', label: 'Konsep Komputasi & Algoritma', score: '77,1%', mkCount: '9 MK', pct: 77 },
        { code: 'CPL-04', category: 'KK', label: 'Rekayasa Perangkat Lunak', score: '75,8%', mkCount: '8 MK', pct: 76 },
        { code: 'CPL-03', category: 'P', label: 'Arsitektur Sistem & Jaringan', score: '68,1%', mkCount: '5 MK', pct: 68 },
        { code: 'CPL-05', category: 'KK', label: 'Pengembangan Aplikasi Web & Mobile', score: '79,4%', mkCount: '7 MK', pct: 79 },
        { code: 'CPL-10', category: 'P', label: 'Keamanan Informasi & Sistem', score: '71,2%', mkCount: '4 MK', pct: 71 },
      ],
    },
  },
};

export const roleWorkspaceTabs = [
  {
    id: 'admin',
    label: 'Admin / Kaprodi',
    badge: 'Tata Kelola Prodi',
    headline: 'Kendali penuh kurikulum, KRS paket, dan kunci periode.',
    description:
      'Kaprodi menetapkan struktur kurikulum berversi, memetakan CPL ke mata kuliah, membagikan paket MK ke kelas A–E secara massal, menugaskan dosen pengampu, dan mengunci periode akademik beserta catatan audit.',
    routePreview: 'loka.ti.pnl.ac.id/admin/matriks',
    capabilities: [
      'Versi kurikulum berstatus Draft, Aktif, dan Arsip tanpa menimpa riwayat lama',
      'Pembagian paket MK otomatis per angkatan dan semester studi (1–8)',
      'Matriks pembebanan MK–CPL Drag & Drop serta rekap CPL prodi lintas kelas',
      'Penutupan periode mengunci seluruh nilai; pembukaan ulang wajib alasan audit',
    ],
    sampleLogs: [
      { method: 'PAKET', path: 'TI-1A s.d. TI-1E · 10 MK diterapkan', status: '150 mhs' },
      { method: 'MATRIKS', path: 'Kurikulum TI-2024 · 61 MK terpetakan', status: '12 CPL' },
      { method: 'AUDIT', path: 'Periode 2026/2027 Ganjil dibuka', status: 'Tercatat' },
    ],
  },
  {
    id: 'dosen',
    label: 'Dosen Pengampu',
    badge: 'Penilaian & Tindak Lanjut',
    headline: 'Satu rancangan bersama untuk semua kelas paralel.',
    description:
      'Dosen menyusun CPMK, pemetaan CPL, Sub-CPMK, serta instrumen 4 komponen tetap sekali saja per MK dalam satu periode. Seluruh nilai mentah diinput dalam satu grid terpadu lengkap dengan tindak lanjut < 65%.',
    routePreview: 'loka.ti.pnl.ac.id/dosen/nilai',
    capabilities: [
      'Pembagian bobot otomatis Tugas 10%, Kuis 15%, UTS 35%, dan UAS 40%',
      'Satu rancangan bersama berlaku untuk kelas paralel; nilai per kelas tetap terpisah',
      'Diagnosis otomatis mahasiswa dengan capaian CPMK < 65% beserta tugas tambahan',
      'Review kiriman mahasiswa langsung memperbarui nilai instrumen secara atomik',
    ],
    sampleLogs: [
      { method: 'RANCANGAN', path: 'TI-24105 · 3 CPMK · Total bobot 100%', status: 'Siap' },
      { method: 'NILAI', path: 'TI-1B · 30/30 peserta · Grid 4 komponen', status: 'Tersimpan' },
      { method: 'TINDAK', path: 'CPMK-02 < 65% · Tugas tambahan dikirim', status: 'Notif' },
    ],
  },
  {
    id: 'mahasiswa',
    label: 'Mahasiswa',
    badge: 'Transparan & Read-Only',
    headline: 'Pantau rincian nilai, radar CPL, dan tugas perbaikan pribadi.',
    description:
      'Mahasiswa melihat rincian nilai per instrumen, progres kelengkapan setiap CPMK, grafik radar capaian CPL pribadi, serta menerima notifikasi langsung ketika dosen mengirim tugas tambahan perbaikan.',
    routePreview: 'loka.ti.pnl.ac.id/mahasiswa/capaian',
    capabilities: [
      'Akses read-only penuh atas nilai pribadi tanpa bisa melihat nilai mahasiswa lain',
      'Filter mata kuliah paket yang ditetapkan kampus per periode akademik',
      'Grafik radar CPL per periode maupun kumulatif dalam versi kurikulum yang sama',
      'Notifikasi in-app & serah tautan tugas tambahan langsung ke dosen pengampu',
    ],
    sampleLogs: [
      { method: 'CAPAIAN', path: 'TI-1D · 10 MK paket · 7 CPL terukur', status: 'Aktif' },
      { method: 'RADAR', path: 'Periode 2026/2027 Ganjil · Kumulatif', status: 'Terbuka' },
      { method: 'TUGAS', path: 'Perbaikan CPMK-02 · Tautan diserahkan', status: 'Review' },
    ],
  },
];

export const rolePillars = [
  {
    title: 'Hak akses berbasis penugasan',
    description:
      'Dosen hanya mengakses kelas MK yang ditugaskan melalui rancangan penilaian; mahasiswa hanya melihat data miliknya sendiri.',
  },
  {
    title: 'Kurikulum berversi tanpa konflik',
    description:
      'Revisi CPL atau daftar MK menggunakan versi kurikulum baru sehingga riwayat angkatan sebelumnya tetap utuh dan tidak pernah tercampur.',
  },
  {
    title: 'Kalkulasi penuh di sisi server',
    description:
      'Seluruh agregasi memakai aritmetika Decimal di backend dengan pembulatan dua desimal hanya pada hasil akhir agar akurat untuk audit.',
  },
];

export const gradeComponents = [
  { key: 'tugas', label: 'Tugas', weight: 10, defaultScore: 84 },
  { key: 'kuis', label: 'Kuis', weight: 15, defaultScore: 76 },
  { key: 'uts', label: 'UTS', weight: 35, defaultScore: 78 },
  { key: 'uas', label: 'UAS', weight: 40, defaultScore: 80 },
];

export const gradeScaleTiers = [
  { letter: 'A', weight: '4,0', range: '85,00 – 100,00', status: 'Tuntas · Sangat Baik' },
  { letter: 'AB', weight: '3,5', range: '75,00 – 84,99', status: 'Tuntas · Baik Sekali' },
  { letter: 'B', weight: '3,0', range: '65,00 – 74,99', status: 'Tuntas · Baik (Batas Aman)' },
  { letter: 'C', weight: '2,5', range: '55,00 – 64,99', status: 'Perlu Perhatian (< 65%)' },
  { letter: 'D', weight: '2,0 – 1,0', range: '40,00 – 54,99', status: 'Perlu Tindak Lanjut (< 65%)' },
  { letter: 'E', weight: '0,0', range: '0,00 – 39,99', status: 'Perlu Tindak Lanjut (< 65%)' },
];

export const comparisonRows = [
  {
    criterion: 'Konsistensi bobot penilaian',
    loka: 'Otomatis dibagi merata pada 4 kategori tetap (Tugas 10%, Kuis 15%, UTS 35%, UAS 40%) dan divalidasi tepat 100%.',
    manual: 'Rumus rentan bergeser atau salah salin antar sheet dosen.',
    lokaStatus: 'check',
    manualStatus: 'warn',
  },
  {
    criterion: 'Nilai kosong belum diinput',
    loka: 'Ditampilkan jujur sebagai “—” (Belum lengkap) dan tidak pernah dianggap 0 agar rata-rata kelas tidak jatuh.',
    manual: 'Sel kosong sering terbaca 0 oleh rumus rata-rata spreadsheet.',
    lokaStatus: 'check',
    manualStatus: 'warn',
  },
  {
    criterion: 'Agregasi CPMK ke CPL lintas MK',
    loka: 'Dihitung otomatis bottom-up di server memakai Decimal lintas seluruh mata kuliah dalam versi kurikulum yang sama.',
    manual: 'Harus digabung manual dari puluhan file Excel tiap akhir semester.',
    lokaStatus: 'check',
    manualStatus: 'minus',
  },
  {
    criterion: 'Pembekuan struktur & audit periode',
    loka: 'Rancangan terkunci sejak nilai pertama masuk; penutupan dan pembukaan ulang periode tercatat audit lengkap.',
    manual: 'Tidak ada kunci revisi; perubahan mendadak sulit dilacak.',
    lokaStatus: 'check',
    manualStatus: 'minus',
  },
  {
    criterion: 'Tindak lanjut mahasiswa < 65%',
    loka: 'Diagnosis CPMK bermasalah otomatis, kirim tugas tambahan, notifikasi in-app, dan update nilai atomik.',
    manual: 'Komunikasi terpisah di chat tanpa tautan ke rekap CPMK.',
    lokaStatus: 'check',
    manualStatus: 'minus',
  },
  {
    criterion: 'Laporan & dokumen RPS',
    loka: 'Ekspor CSV, PDF ber-kop resmi prodi, dan pratinjau cetak RPS A4 Landscape langsung dari satu sumber data.',
    manual: 'Perlu format ulang manual di Word/Excel sebelum dicetak.',
    lokaStatus: 'check',
    manualStatus: 'warn',
  },
];

export const faqItems = [
  {
    id: 'faq-akses',
    question: 'Siapa saja yang dapat masuk ke LOKA dan bagaimana cara mendapatkan akun?',
    answer:
      'LOKA digunakan oleh tiga peran di Program Studi Teknik Informatika PNL: Admin/Kaprodi, Dosen Pengampu, dan Mahasiswa. Akun dibuat dan dikelola terpusat oleh Admin/Kaprodi menggunakan email institusi atau NIM/NIDN. Pada login pertama, pengguna diminta mengganti kata sandi demi keamanan akun.',
  },
  {
    id: 'faq-krs',
    question: 'Mengapa mahasiswa tidak dapat memilih atau menghapus mata kuliah sendiri?',
    answer:
      'Politeknik Negeri Lhokseumawe menerapkan sistem KRS paket. Daftar mata kuliah per semester ditetapkan oleh prodi berdasarkan versi kurikulum angkatan dan semester studi (kelas reguler A–E). Dropdown “Tampilkan mata kuliah” di ruang mahasiswa berfungsi sebagai filter tampilan kelas yang sudah ditetapkan, bukan pengisian KRS mandiri.',
  },
  {
    id: 'faq-bobot',
    question: 'Bagaimana pembagian bobot Tugas, Kuis, UTS, dan UAS dihitung?',
    answer:
      'Sistem membatasi instrumen ke 4 komponen tetap: Tugas (10%), Kuis (15%), UTS (35%), dan UAS (40%). Jika dosen menambahkan lebih dari satu instrumen pada kategori yang sama, bobot kategori dibagi otomatis secara merata oleh backend sehingga total bobot rancangan selalu tepat 100%.',
  },
  {
    id: 'faq-kosong',
    question: 'Kenapa capaian saya tampil “—” (Belum lengkap) dan bukan angka 0%?',
    answer:
      'LOKA menerapkan prinsip kejujuran data OBE: instrumen yang nilainya belum diinput dosen tidak pernah diasumsikan sebagai 0. Nilai agregat Sub-CPMK, CPMK, dan CPL hanya dihitung penuh setelah seluruh instrumen pembentuknya terisi.',
  },
  {
    id: 'faq-tindak-lanjut',
    question: 'Bagaimana alur tugas tambahan jika capaian CPMK mahasiswa di bawah 65%?',
    answer:
      'Pada halaman Capaian Mahasiswa, dosen dapat langsung melihat chip CPMK yang berada di bawah ambang 65% (di bawah nilai B) dan mengirim instruksi tugas tambahan. Mahasiswa menerima notifikasi di ikon lonceng topbar, menyerahkan tautan hasil beserta catatan singkat, lalu dosen mereview dan memperbarui nilai instrumen target secara otomatis lengkap dengan catatan audit.',
  },
  {
    id: 'faq-kunci',
    question: 'Apakah struktur CPMK masih bisa diubah setelah nilai mulai diinput?',
    answer:
      'Tidak. Begitu nilai pertama masuk pada suatu rancangan bersama, struktur CPMK, pemetaan CPL, Sub-CPMK, dan instrumen dibekukan otomatis untuk menjaga konsistensi pengukuran. Pengisian nilai tetap dapat dilanjutkan selama periode akademik masih berstatus Dibuka.',
  },
  {
    id: 'faq-privasi',
    question: 'Apakah mahasiswa lain bisa melihat nilai atau grafik capaian pribadi saya?',
    answer:
      'Tidak bisa. Setiap akun mahasiswa bersifat read-only dan terisolasi pada data pesertanya sendiri. Nilai kelas secara kolektif hanya dapat dilihat oleh dosen pengampu kelas terkait dan Admin/Kaprodi.',
  },
];
