import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { gradeComponents, gradeScaleTiers } from '../../data/landingContent.js';
import SegmentedControl from '../ui/SegmentedControl.jsx';
import Reveal from './Reveal.jsx';

const TICKS = [0, 20, 40, 55, 65, 75, 85, 100];

const RIGHT_MODE_OPTIONS = [
  { value: 'huruf', label: 'Nilai Huruf' },
  { value: 'status', label: 'Status OBE' },
];

function evaluateGrade(score) {
  if (score >= 85) return { letter: 'A', point: '4,0', tuntas: true };
  if (score >= 75) return { letter: 'AB', point: '3,5', tuntas: true };
  if (score >= 65) return { letter: 'B', point: '3,0', tuntas: true };
  if (score >= 55) return { letter: 'C', point: '2,5', tuntas: false };
  if (score >= 40) return { letter: 'D', point: '2,0', tuntas: false };
  return { letter: 'E', point: '0,0', tuntas: false };
}

export default function ObeSimulatorSection() {
  const [scores, setScores] = useState({
    tugas: 84,
    kuis: 76,
    uts: 78,
    uas: 80,
  });
  const [activeKey, setActiveKey] = useState('uas');
  const [rightMode, setRightMode] = useState('huruf');
  const [showAllTiers, setShowAllTiers] = useState(false);

  const activeComponent =
    gradeComponents.find((c) => c.key === activeKey) || gradeComponents[3];
  const activeValue = scores[activeComponent.key];

  const finalScore = useMemo(() => {
    const weighted =
      scores.tugas * 0.1 +
      scores.kuis * 0.15 +
      scores.uts * 0.35 +
      scores.uas * 0.4;
    return Number(weighted.toFixed(2));
  }, [scores]);

  const gradeInfo = useMemo(() => evaluateGrade(finalScore), [finalScore]);

  const applyPreset = (preset) => {
    if (preset === 'tuntas') {
      setScores({ tugas: 84, kuis: 76, uts: 78, uas: 80 });
    } else {
      setScores({ tugas: 68, kuis: 60, uts: 56, uas: 58 });
    }
  };

  const trackBg = `linear-gradient(90deg, ${
    gradeInfo.tuntas ? '#15333A' : '#CC6E38'
  } 0%, ${gradeInfo.tuntas ? '#15333A' : '#CC6E38'} ${activeValue}%, #E8E3D8 ${activeValue}%, #E8E3D8 100%)`;

  return (
    <section
      id="simulasi"
      data-landing-section
      className="w-full py-20 sm:py-28 px-5 sm:px-8 border-t border-[#EFECE4]"
    >
      <div className="max-w-[1060px] mx-auto">
        {/* Centered Header (Referensi Gambar 2) */}
        <Reveal className="max-w-[660px] mx-auto text-center">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#F7EAE1] text-[#9A4213] text-[12px] font-semibold">
            Simulasi OBE
          </span>
          <h2 className="mt-4 text-[30px] sm:text-[42px] font-semibold leading-[1.12] tracking-[-0.025em] text-[#15333A]">
            Uji bobot 4 komponen tetap.
            <br />
            <span className="text-[#687C80]">
              Lihat konversi huruf &amp; status CPMK seketika.
            </span>
          </h2>
          <p className="mt-4 text-[15px] leading-[1.6] text-[#486065]">
            Geser nilai Tugas (10%), Kuis (15%), UTS (35%), atau UAS (40%) di
            bawah ini. Sistem otomatis mendeteksi batas aman tuntas ≥ 65% atau
            kondisi perlu tindak lanjut.
          </p>
        </Reveal>

        {/* 2-Column Interactive Slider Card (Highseat Gambar 2) */}
        <Reveal variant="scale" delay={90} className="mt-12 rounded-[22px] bg-white border border-[#E4DFD4] shadow-[0_14px_40px_rgba(21,51,58,0.06)] overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#EFECE4]">
            {/* Left Column: Big Readout + Component Selector + Interactive Slider */}
            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-7">
              <div>
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-[46px] sm:text-[54px] font-semibold leading-none tracking-[-0.03em] text-[#15333A] tabular-nums">
                    {finalScore.toFixed(2).replace('.', ',')}
                  </span>
                  <span className="text-[15px] text-[#687C80]">
                    skor akhir berbobot / 100
                  </span>
                </div>
                <p className="mt-2.5 text-[13.5px] leading-[1.55] text-[#566B70]">
                  Pilih salah satu komponen lalu geser slider untuk melihat
                  dampaknya terhadap capaian akhir mata kuliah dan ambang
                  tindak lanjut &lt; 65%.
                </p>

                {/* Component selector pills */}
                <div className="mt-5 flex flex-wrap gap-2">
                  {gradeComponents.map((comp) => {
                    const selected = comp.key === activeKey;
                    return (
                      <button
                        key={comp.key}
                        type="button"
                        onClick={() => setActiveKey(comp.key)}
                        className={[
                          'px-3 py-1.5 rounded-[9px] text-[12.5px] font-semibold border transition-all cursor-pointer tabular-nums',
                          selected
                            ? 'bg-[#15333A] text-white border-[#15333A] shadow-[0_2px_6px_rgba(21,51,58,0.16)]'
                            : 'bg-[#FAF8F3] text-[#334B51] border-[#E4DFD4] hover:border-[#15333A]/40',
                        ].join(' ')}
                      >
                        {comp.label} ({comp.weight}%) · {scores[comp.key]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interactive Range Slider */}
              <div className="pt-1">
                <div className="flex items-center justify-between text-[12.5px] mb-3">
                  <span className="font-medium text-[#486065]">
                    Mengatur nilai{' '}
                    <strong className="text-[#15333A]">
                      {activeComponent.label} ({activeComponent.weight}%)
                    </strong>
                  </span>
                  <span className="font-mono font-bold text-[#15333A] tabular-nums">
                    {activeValue} / 100
                  </span>
                </div>

                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  aria-label={`Skor ${activeComponent.label}`}
                  value={activeValue}
                  onChange={(e) =>
                    setScores((prev) => ({
                      ...prev,
                      [activeComponent.key]: Number(e.target.value),
                    }))
                  }
                  className="loka-range-slider"
                  style={{ background: trackBg }}
                />

                <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-[#7A8C90] select-none">
                  {TICKS.map((tick) => (
                    <button
                      key={tick}
                      type="button"
                      onClick={() =>
                        setScores((prev) => ({
                          ...prev,
                          [activeComponent.key]: tick,
                        }))
                      }
                      className={[
                        'flex flex-col items-center gap-1 cursor-pointer hover:text-[#15333A] transition-colors',
                        tick === 65 ? 'text-[#9A4213] font-bold' : '',
                      ].join(' ')}
                    >
                      <span className="w-px h-1.5 bg-[#D4CEC0]" />
                      <span>{tick}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Bottom toggles (matching "Show every tier v") */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-[12.5px]">
                <button
                  type="button"
                  onClick={() => setShowAllTiers((prev) => !prev)}
                  aria-expanded={showAllTiers}
                  className="font-semibold text-[#15333A] hover:text-[#1A5C4D] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>
                    {showAllTiers
                      ? 'Sembunyikan skala huruf'
                      : 'Lihat skala huruf & bobot lengkap'}
                  </span>
                  <span
                    className={[
                      'inline-block transition-transform duration-200',
                      showAllTiers ? 'rotate-180' : '',
                    ].join(' ')}
                    aria-hidden="true"
                  >
                    ⌄
                  </span>
                </button>

                <div className="flex items-center gap-2 text-[#687C80]">
                  <span>Contoh cepat:</span>
                  <button
                    type="button"
                    onClick={() => applyPreset('tuntas')}
                    className="underline decoration-[#C7BFA9] underline-offset-4 hover:text-[#1A5C4D] cursor-pointer"
                  >
                    Tuntas
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => applyPreset('perhatian')}
                    className="underline decoration-[#C7BFA9] underline-offset-4 hover:text-[#CC6E38] cursor-pointer"
                  >
                    Perlu perhatian
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Live Output Card */}
            <div className="lg:col-span-5 p-6 sm:p-10 bg-[#FAF8F3]/75 flex flex-col items-center justify-center text-center gap-5">
              {/* Segmented Toggle (Sliding Pill Smooth) */}
              <div className="flex items-center gap-2">
                <SegmentedControl
                  ariaLabel="Pilih tampilan hasil simulasi OBE"
                  size="sm"
                  value={rightMode}
                  onChange={setRightMode}
                  options={RIGHT_MODE_OPTIONS}
                />
                <span
                  className={[
                    'px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums transition-colors duration-200',
                    gradeInfo.tuntas
                      ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                      : 'bg-[#F7EAE1] text-[#9A4213]',
                  ].join(' ')}
                >
                  {gradeInfo.tuntas ? '≥ 65%' : '< 65%'}
                </span>
              </div>

              {/* Big Readout */}
              {rightMode === 'huruf' ? (
                <div key="mode-huruf" className="loka-tab-fade flex flex-col items-center">
                  <div className="flex items-baseline gap-2">
                    <span
                      className={[
                        'text-[52px] font-bold leading-none tracking-[-0.03em] tabular-nums transition-colors duration-200',
                        gradeInfo.tuntas ? 'text-[#15333A]' : 'text-[#B55824]',
                      ].join(' ')}
                    >
                      {gradeInfo.letter}
                    </span>
                    <span className="text-[16px] text-[#687C80] font-medium tabular-nums">
                      / bobot {gradeInfo.point}
                    </span>
                  </div>
                  <p className="mt-2.5 text-[13px] text-[#566B70]">
                    {gradeInfo.tuntas
                      ? 'Memenuhi batas aman capaian CPMK (≥ 65,00).'
                      : 'Di bawah nilai B (< 65,00) — masuk daftar perlu perhatian dosen.'}
                  </p>
                </div>
              ) : (
                <div key="mode-status" className="loka-tab-fade flex flex-col items-center">
                  <span
                    className={[
                      'px-4 py-1.5 rounded-full text-[15px] font-bold',
                      gradeInfo.tuntas
                        ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                        : 'bg-[#F7EAE1] text-[#9A4213]',
                    ].join(' ')}
                  >
                    {gradeInfo.tuntas
                      ? 'Tuntas · Capaian Aman'
                      : 'Perlu Tindak Lanjut (< 65%)'}
                  </span>
                  <p className="mt-3 text-[13px] text-[#566B70] max-w-[280px]">
                    {gradeInfo.tuntas
                      ? `Skor ${finalScore.toFixed(2).replace('.', ',')} setara huruf ${gradeInfo.letter} (${gradeInfo.point}) dan langsung teragregasi ke CPL.`
                      : 'Dosen dapat mengirim tugas tambahan perbaikan dan mahasiswa menerima notifikasi langsung.'}
                  </p>
                </div>
              )}

              {/* Full-width Pill CTA */}
              <Link
                to="/login"
                className="loka-glass-btn-green w-full max-w-[290px] h-11 rounded-full inline-flex items-center justify-center gap-2 text-[13.5px] font-semibold"
              >
                <span>Buka Ruang Penilaian LOKA</span>
                <span aria-hidden="true" className="text-white/80">
                  ↗
                </span>
              </Link>

              <p className="text-[12px] text-[#687C80]">
                Kalkulasi resmi dijalankan di server dengan presisi Decimal.
              </p>
            </div>
          </div>

          {/* Expandable Full Grade Scale Table */}
          <div
            className={[
              'grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
              showAllTiers
                ? 'grid-rows-[1fr] opacity-100'
                : 'grid-rows-[0fr] opacity-0',
            ].join(' ')}
          >
            <div className="overflow-hidden">
              <div className="border-t border-[#EFECE4] bg-[#FCFBF8] p-5 sm:p-7">
                <div className="text-[12px] font-semibold uppercase tracking-[0.05em] text-[#687C80] mb-3">
                  Skala Konversi Nilai Huruf &amp; Ambang OBE Prodi TI PNL
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-[#E4DFD4] text-[11.5px] font-semibold text-[#687C80]">
                        <th className="py-2 pr-4">Huruf</th>
                        <th className="py-2 pr-4">Bobot</th>
                        <th className="py-2 pr-4">Rentang Skor</th>
                        <th className="py-2">Status OBE</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE4]">
                      {gradeScaleTiers.map((tier) => (
                        <tr key={tier.letter}>
                          <td className="py-2.5 pr-4 font-bold text-[#15333A]">
                            {tier.letter}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-[#334B51]">
                            {tier.weight}
                          </td>
                          <td className="py-2.5 pr-4 tabular-nums text-[#486065]">
                            {tier.range}
                          </td>
                          <td className="py-2.5">
                            <span
                              className={[
                                'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold',
                                ['A', 'AB', 'B'].includes(tier.letter)
                                  ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                                  : 'bg-[#F7EAE1] text-[#9A4213]',
                              ].join(' ')}
                            >
                              {tier.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        {/* 3x2 Included Guarantees Strip Below Card */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3.5 px-2 text-[13px] text-[#486065]">
          {[
            'Pembagian bobot otomatis per kategori',
            'Tanpa input bobot manual per instrumen',
            'Nilai kosong tampil “—”, bukan 0',
            'Struktur terkunci sejak nilai pertama',
            'Tindak lanjut otomatis untuk skor < 65%',
            'Ekspor laporan PDF ber-kop & CSV',
          ].map((feat) => (
            <div key={feat} className="flex items-center gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#E6F2EE] text-[#1A5C4D] inline-flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 16 16"
                  className="w-3 h-3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3.5 8.5l2.8 2.8L12.5 5" />
                </svg>
              </span>
              <span>{feat}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
