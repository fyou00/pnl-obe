import { useState } from 'react';
import SegmentedControl from '../ui/SegmentedControl.jsx';
import Reveal from './Reveal.jsx';

const AGGREGATION_TABS = [
  {
    id: 'cpmk',
    label: 'Per CPMK',
    summary: [
      { label: 'Instrumen', value: '4 kategori', tone: 'neutral' },
      { label: 'Total Bobot', value: '100,00%', tone: 'green' },
      { label: 'Rata-rata MK', value: '79,42%', tone: 'green' },
    ],
    rows: [
      { code: 'CPMK-01', sub: 'CPL-02 · CPL-05', val: '82,40%', pct: 82 },
      { code: 'CPMK-02', sub: 'CPL-05 · CPL-06', val: '78,15%', pct: 78 },
      { code: 'CPMK-03', sub: 'CPL-07', val: '77,70%', pct: 77 },
      { code: 'CPMK-04', sub: 'CPL-11', val: '80,05%', pct: 80 },
    ],
  },
  {
    id: 'komponen',
    label: '4 Komponen',
    summary: [
      { label: 'Tugas + Kuis', value: '25,00%', tone: 'neutral' },
      { label: 'UTS + UAS', value: '75,00%', tone: 'neutral' },
      { label: 'Skor Akhir', value: '79,42', tone: 'green' },
    ],
    rows: [
      { code: 'UAS · 40%', sub: 'Ujian Akhir Semester', val: '80,50', pct: 81 },
      { code: 'UTS · 35%', sub: 'Ujian Tengah Semester', val: '77,20', pct: 77 },
      { code: 'Kuis · 15%', sub: '2 Kuis (7,5% × 2)', val: '79,00', pct: 79 },
      { code: 'Tugas · 10%', sub: '2 Tugas (5% × 2)', val: '83,40', pct: 83 },
    ],
  },
  {
    id: 'cpl',
    label: 'Lintas CPL',
    summary: [
      { label: 'Kurikulum', value: 'TI-2024', tone: 'neutral' },
      { label: 'MK Pembentuk', value: '6 MK', tone: 'neutral' },
      { label: 'Capaian CPL', value: '81,10%', tone: 'green' },
    ],
    rows: [
      { code: 'CPL-01 · S', sub: 'Etika & Profesionalisme', val: '82,40%', pct: 82 },
      { code: 'CPL-02 · P', sub: 'Komputasi & Algoritma', val: '79,80%', pct: 80 },
      { code: 'CPL-06 · KK', sub: 'Perancangan Basis Data', val: '83,10%', pct: 83 },
      { code: 'CPL-07 · KU', sub: 'Pemecahan Masalah', val: '74,20%', pct: 74 },
    ],
  },
];

const INTEGRITY_RULES = [
  { label: 'Nilai belum diinput → tampil “—” (bukan 0)', count: 'Wajib', pct: 100 },
  { label: 'Rancangan dibekukan sejak nilai pertama', count: 'Otomatis', pct: 88 },
  { label: 'Total bobot rancangan divalidasi tepat 100%', count: '4 Kategori', pct: 82 },
  { label: 'Pembatasan versi kurikulum lintas angkatan', count: 'Terpisah', pct: 74 },
  { label: 'Kunci & buka ulang periode berjejak audit', count: 'Tercatat', pct: 66 },
];

const AGGREGATION_SEG_OPTIONS = AGGREGATION_TABS.map((t) => ({
  value: t.id,
  label: t.label,
}));

export default function MeasurementFlowSection() {
  const [aggTab, setAggTab] = useState('cpmk');
  const activeAgg =
    AGGREGATION_TABS.find((t) => t.id === aggTab) || AGGREGATION_TABS[0];

  return (
    <section
      id="alur-obe"
      data-landing-section
      className="w-full py-20 sm:py-28 px-5 sm:px-8"
    >
      <div className="max-w-[1160px] mx-auto flex flex-col gap-24 sm:gap-32">
        {/* Split 1 (Highseat Revenue-style): Teks Kiri, Kartu Interaktif Kanan */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <Reveal variant="left" className="lg:col-span-5 flex flex-col items-start">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#E6F2EE] text-[#1A5C4D] text-[12px] font-semibold">
              Agregasi Bottom-Up
            </span>

            <h2 className="mt-4 text-[30px] sm:text-[38px] font-semibold leading-[1.14] tracking-[-0.025em] text-[#15333A]">
              Dari nilai harian ke CPL.
              <br />
              <span className="text-[#687C80]">Presisi hingga dua desimal.</span>
            </h2>

            <p className="mt-4 text-[15px] leading-[1.65] text-[#486065]">
              Setiap skor mentah 0–100 pada instrumen penilaian diagregasi
              berbobot di server memakai tipe data <code className="font-mono text-[13px] px-1.5 py-0.5 rounded bg-[#EFECE4] text-[#15333A]">Decimal</code>{' '}
              — naik dari instrumen ke Sub-CPMK, CPMK, hingga CPL prodi tanpa
              perhitungan manual di Excel.
            </p>

            <div className="mt-7 flex flex-col gap-4 w-full">
              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-[8px] bg-[#E6F2EE] text-[#1A5C4D] flex items-center justify-center shrink-0 mt-0.5">
                  <svg
                    viewBox="0 0 20 20"
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 14l4-4 3 3 5-6" />
                    <path d="M13 7h3v3" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-[14.5px] font-semibold text-[#15333A]">
                    Pembagian bobot otomatis 4 komponen
                  </h3>
                  <p className="text-[13.5px] leading-[1.55] text-[#566B70] mt-0.5">
                    Tugas 10%, Kuis 15%, UTS 35%, dan UAS 40% terbagi rata
                    otomatis bila suatu kategori memiliki beberapa instrumen.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-[8px] bg-[#E6F2EE] text-[#1A5C4D] flex items-center justify-center shrink-0 mt-0.5">
                  <svg
                    viewBox="0 0 20 20"
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="10" cy="10" r="6.5" />
                    <path d="M10 6.5v3.5l2.5 1.5" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-[14.5px] font-semibold text-[#15333A]">
                    Satu rancangan untuk kelas paralel
                  </h3>
                  <p className="text-[13.5px] leading-[1.55] text-[#566B70] mt-0.5">
                    Dosen yang mengampu TI-1A dan TI-1B memakai satu rancangan
                    bersama, sementara nilai dan rekap tiap kelas tetap terpisah.
                  </p>
                </div>
              </div>
            </div>
          </Reveal>

          {/* Visual Kanan + Floating Toasts */}
          <Reveal variant="right" delay={90} className="lg:col-span-7 relative">
            <div className="rounded-[18px] bg-[#F5F2EB] border border-[#E4DFD4] p-4 sm:p-6">
              <div className="rounded-[13px] bg-white border border-[#E4DFD4] p-4 sm:p-5 shadow-[0_8px_24px_rgba(21,51,58,0.05)]">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFECE4]">
                  <SegmentedControl
                    ariaLabel="Pilih tampilan agregasi OBE"
                    size="xs"
                    value={aggTab}
                    onChange={setAggTab}
                    options={AGGREGATION_SEG_OPTIONS}
                  />
                  <span className="text-[11.5px] font-mono text-[#687C80]">
                    TI-24103 · Basis Data
                  </span>
                </div>

                {/* 3-stat summary */}
                <div key={`agg-${aggTab}`} className="loka-tab-fade">
                <div className="grid grid-cols-3 gap-3 py-4 border-b border-[#EFECE4]">
                  {activeAgg.summary.map((item) => (
                    <div key={item.label}>
                      <div className="text-[11px] text-[#687C80]">
                        {item.label}
                      </div>
                      <div
                        className={[
                          'mt-0.5 text-[17px] sm:text-[19px] font-bold tabular-nums',
                          item.tone === 'green'
                            ? 'text-[#1A5C4D]'
                            : 'text-[#15333A]',
                        ].join(' ')}
                      >
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Bar Breakdown */}
                <div className="pt-4 flex flex-col gap-2">
                  {activeAgg.rows.map((row) => (
                    <div
                      key={row.code}
                      className="relative h-9 rounded-[7px] overflow-hidden flex items-center justify-between px-3 text-[12.5px]"
                    >
                      <div
                        className="absolute inset-y-0 left-0 rounded-[7px] bg-[#E6F2EE]/75 transition-all duration-300"
                        style={{ width: `${Math.max(25, row.pct * 0.78)}%` }}
                        aria-hidden="true"
                      />
                      <div className="relative z-10 flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[11.5px] font-semibold text-[#15333A]">
                          {row.code}
                        </span>
                        <span className="text-[12px] text-[#566B70] truncate">
                          {row.sub}
                        </span>
                      </div>
                      <span className="relative z-10 font-semibold text-[#1A5C4D] tabular-nums">
                        {row.val}
                      </span>
                    </div>
                  ))}
                </div>
                </div>
              </div>
            </div>

            {/* Floating micro-toast top-right */}
            <div className="loka-float-slow hidden sm:inline-flex items-center gap-2 absolute -top-3 right-4 px-3 py-1.5 rounded-full bg-white border border-[#E4DFD4] shadow-[0_8px_20px_rgba(21,51,58,0.09)] text-[11.5px] font-semibold text-[#1A5C4D]">
              <span className="loka-beacon w-2 h-2 rounded-full bg-[#1A5C4D]" />
              <span>Bobot rancangan tervalidasi 100%</span>
            </div>

            {/* Floating micro-toast bottom-left */}
            <div className="loka-float-delayed hidden sm:flex items-center gap-2.5 absolute -bottom-3 left-4 px-3.5 py-2 rounded-[10px] bg-white border border-[#E4DFD4] shadow-[0_10px_24px_rgba(21,51,58,0.10)] text-[12px]">
              <span className="w-2 h-2 rounded-full bg-[#CC6E38]" />
              <span className="font-semibold text-[#15333A]">
                CPMK-01 → CPL-02 &amp; CPL-05
              </span>
              <span className="text-[#687C80]">· TI-3A &amp; TI-3B</span>
            </div>
          </Reveal>
        </div>

        {/* Split 2 (Highseat Bots-style, Reversed): Visual Kiri, Teks Kanan */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Visual Kiri */}
          <Reveal variant="left" delay={80} className="lg:col-span-7 order-2 lg:order-1 relative">
            <div className="rounded-[18px] bg-[#F5F2EB] border border-[#E4DFD4] p-4 sm:p-6">
              <div className="rounded-[13px] bg-white border border-[#E4DFD4] p-4 sm:p-5 shadow-[0_8px_24px_rgba(21,51,58,0.05)]">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFECE4]">
                  <span className="text-[13px] font-semibold text-[#15333A]">
                    Kejujuran Kelengkapan Data Kelas
                  </span>
                  <span className="text-[11px] font-medium text-[#687C80]">
                    TI-1B · 30 Mahasiswa
                  </span>
                </div>

                {/* Comparison Bar: Lengkap vs Belum Dinilai */}
                <div className="py-4 border-b border-[#EFECE4]">
                  <div className="flex items-baseline justify-between gap-4 text-[12.5px]">
                    <div>
                      <span className="text-[20px] font-bold text-[#15333A] tabular-nums">
                        24
                      </span>{' '}
                      <span className="text-[#486065] font-medium">
                        peserta lengkap
                      </span>
                      <span className="block text-[11px] text-[#1A5C4D]">
                        Masuk agregasi rata-rata kelas
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[20px] font-bold text-[#B55824] tabular-nums">
                        6
                      </span>{' '}
                      <span className="text-[#486065] font-medium">
                        belum lengkap (“—”)
                      </span>
                      <span className="block text-[11px] text-[#687C80]">
                        Tidak diasumsikan 0 · 20%
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 h-2.5 w-full rounded-full bg-[#EFECE4] overflow-hidden flex">
                    <div
                      className="h-full bg-[#1A5C4D] rounded-l-full"
                      style={{ width: '80%' }}
                    />
                    <div
                      className="h-full bg-[#D99B72]"
                      style={{ width: '20%' }}
                    />
                  </div>
                </div>

                {/* Integrity checklist bars */}
                <div className="pt-4 flex flex-col gap-2">
                  {INTEGRITY_RULES.map((rule) => (
                    <div
                      key={rule.label}
                      className="relative h-8 rounded-[7px] overflow-hidden flex items-center justify-between px-3 text-[12px]"
                    >
                      <div
                        className="absolute inset-y-0 left-0 rounded-[7px] bg-[#FAF8F3]"
                        style={{ width: `${rule.pct}%` }}
                        aria-hidden="true"
                      />
                      <span className="relative z-10 text-[#15333A] font-medium truncate pr-2">
                        {rule.label}
                      </span>
                      <span className="relative z-10 font-mono text-[11px] font-semibold text-[#566B70] shrink-0">
                        {rule.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Floating audit badge bottom-right */}
            <div className="loka-float-slow hidden sm:flex flex-col gap-1 absolute -bottom-3 right-4 px-3.5 py-2.5 rounded-[10px] bg-white border border-[#E4DFD4] shadow-[0_10px_24px_rgba(21,51,58,0.10)] text-[11.5px]">
              <div className="flex items-center gap-2 font-semibold text-[#15333A]">
                <span className="loka-beacon w-2 h-2 rounded-full bg-[#1A5C4D]" />
                <span>Audit Periode Aktif</span>
              </div>
              <span className="text-[#566B70]">
                Struktur terkunci · Riwayat dilindungi RESTRICT
              </span>
            </div>
          </Reveal>

          {/* Teks Kanan */}
          <Reveal variant="right" className="lg:col-span-5 order-1 lg:order-2 flex flex-col items-start">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#F7EAE1] text-[#9A4213] text-[12px] font-semibold">
              Integritas Data
            </span>

            <h2 className="mt-4 text-[30px] sm:text-[38px] font-semibold leading-[1.14] tracking-[-0.025em] text-[#15333A]">
              Tanpa asumsi nilai nol.
              <br />
              <span className="text-[#687C80]">Dan setiap kunci tercatat.</span>
            </h2>

            <p className="mt-4 text-[15px] leading-[1.65] text-[#486065]">
              Kualitas laporan akreditasi bergantung pada kejujuran data. LOKA
              memisahkan dengan tegas antara nilai yang benar-benar nol dan
              instrumen yang belum dinilai oleh dosen.
            </p>

            <div className="mt-7 flex flex-col gap-4 w-full">
              {[
                {
                  title: 'Belum dinilai tampil “—”',
                  desc: 'Rata-rata CPMK dan CPL hanya menghitung peserta dengan komponen lengkap agar grafik tidak terdistorsi.',
                },
                {
                  title: 'Pembekuan otomatis sejak nilai pertama',
                  desc: 'Begitu satu nilai masuk, struktur CPMK dan instrumen terkunci sehingga bobot tidak bisa diubah diam-diam.',
                },
                {
                  title: 'Penutupan & buka ulang beraudit',
                  desc: 'Menutup periode mengunci seluruh paket dan nilai; pembukaan ulang oleh Kaprodi wajib menyertakan alasan tercatat.',
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3.5">
                  <div className="w-8 h-8 rounded-[8px] bg-[#F7EAE1] text-[#9A4213] flex items-center justify-center shrink-0 mt-0.5">
                    <svg
                      viewBox="0 0 20 20"
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M5 10.5l3.2 3.2L15 7" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-[14.5px] font-semibold text-[#15333A]">
                      {item.title}
                    </h3>
                    <p className="text-[13.5px] leading-[1.55] text-[#566B70] mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
