import { useEffect, useRef, useState } from 'react';
import Reveal from './Reveal.jsx';

const BASE_ASSIGNED_CPLS = [
  { id: 'CPL-02', cat: 'P', text: 'Konsep Komputasi & Pemodelan Data' },
  { id: 'CPL-06', cat: 'KK', text: 'Perancangan & Implementasi Basis Data' },
];

const BANK_CPL = {
  id: 'CPL-07',
  cat: 'KU',
  text: 'Analisis & Pemecahan Masalah',
};

function MatriksDragDropDemo() {
  const [items, setItems] = useState(BASE_ASSIGNED_CPLS);
  const [phase, setPhase] = useState('idle'); // 'idle' | 'lifting' | 'dropped' | 'swapped'
  const [paused, setPaused] = useState(false);
  const [userControlled, setUserControlled] = useState(false);
  const [draggedId, setDraggedId] = useState('');
  const [dragOverId, setDragOverId] = useState('');
  const stepRef = useRef(0);

  // Auto-playing smooth choreography when user is not interacting
  useEffect(() => {
    if (paused || userControlled) return undefined;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return undefined;
    }

    const sequence = ['idle', 'lifting', 'dropped', 'swapped'];
    const interval = setInterval(() => {
      stepRef.current = (stepRef.current + 1) % sequence.length;
      const next = sequence[stepRef.current];
      setPhase(next);
      if (next === 'idle' || next === 'lifting') {
        setItems(BASE_ASSIGNED_CPLS);
      } else if (next === 'dropped') {
        setItems([BASE_ASSIGNED_CPLS[0], BANK_CPL, BASE_ASSIGNED_CPLS[1]]);
      } else if (next === 'swapped') {
        setItems([BANK_CPL, BASE_ASSIGNED_CPLS[0], BASE_ASSIGNED_CPLS[1]]);
      }
    }, 2100);

    return () => clearInterval(interval);
  }, [paused, userControlled]);

  const hasBankItem = items.some((i) => i.id === BANK_CPL.id);

  const handleToggleBankItem = () => {
    setUserControlled(true);
    setPhase('idle');
    setItems((prev) =>
      prev.some((i) => i.id === BANK_CPL.id)
        ? prev.filter((i) => i.id !== BANK_CPL.id)
        : [...prev, BANK_CPL],
    );
  };

  const handleMove = (index, delta) => {
    setUserControlled(true);
    setPhase('idle');
    setItems((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleDropOnCard = (targetId) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId('');
      setDragOverId('');
      return;
    }
    setUserControlled(true);
    setPhase('idle');
    setItems((prev) => {
      const list = prev.some((i) => i.id === draggedId)
        ? [...prev]
        : [...prev, BANK_CPL];
      const fromIdx = list.findIndex((i) => i.id === draggedId);
      const toIdx = list.findIndex((i) => i.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return list;
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return list;
    });
    setDraggedId('');
    setDragOverId('');
  };

  const handleDropOnZone = () => {
    if (draggedId === BANK_CPL.id && !hasBankItem) {
      setUserControlled(true);
      setPhase('idle');
      setItems((prev) => [...prev, BANK_CPL]);
    }
    setDraggedId('');
    setDragOverId('');
  };

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="rounded-[12px] bg-[#FAF8F3] border border-[#EFECE4] p-4 flex flex-col gap-2.5 relative overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#566B70]">
        <span className="font-mono font-semibold text-[#15333A]">
          TI-24103 · Basis Data
        </span>
        <div className="flex items-center gap-1.5">
          {userControlled && (
            <button
              type="button"
              onClick={() => {
                setUserControlled(false);
                stepRef.current = 0;
                setPhase('idle');
                setItems(BASE_ASSIGNED_CPLS);
              }}
              className="text-[10.5px] text-[#687C80] hover:text-[#15333A] underline cursor-pointer"
            >
              Putar demo
            </button>
          )}
          <span className="px-2 py-0.5 rounded-full bg-[#E6F2EE] text-[#1A5C4D] font-semibold text-[10.5px] tabular-nums transition-all">
            {items.length} CPL dibebankan
          </span>
        </div>
      </div>

      {/* Assigned CPL Cards (Interactive Drag + Auto Demo) */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDropOnZone}
        className="flex flex-col gap-2"
      >
        {items.map((item, idx) => {
          const isDemoHighlight =
            !userControlled &&
            ((phase === 'dropped' && item.id === BANK_CPL.id) ||
              (phase === 'swapped' && item.id === BANK_CPL.id));
          const isBeingDragged = draggedId === item.id;
          const isDropTarget = dragOverId === item.id && draggedId !== item.id;

          return (
            <div
              key={item.id}
              draggable
              onDragStart={() => {
                setDraggedId(item.id);
                setUserControlled(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverId(item.id);
              }}
              onDragLeave={() => setDragOverId('')}
              onDrop={(e) => {
                e.stopPropagation();
                handleDropOnCard(item.id);
              }}
              onDragEnd={() => {
                setDraggedId('');
                setDragOverId('');
              }}
              className={[
                'rounded-[9px] bg-white border px-3 py-2 flex items-center justify-between gap-2 text-[12px] cursor-grab active:cursor-grabbing transition-all duration-300',
                isBeingDragged
                  ? 'opacity-45 scale-[0.98] border-[#1A5C4D]/40'
                  : isDropTarget
                    ? 'border-[#1A5C4D] bg-[#E6F2EE]/35 translate-y-0.5'
                    : isDemoHighlight
                      ? 'border-[#1A5C4D]/60 bg-[#E6F2EE]/30 shadow-[0_6px_16px_rgba(26,92,77,0.12)]'
                      : 'border-[#E4DFD4] shadow-[0_2px_6px_rgba(21,51,58,0.04)] hover:border-[#C5BEB0]',
              ].join(' ')}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="text-[#9AA8AA] select-none shrink-0"
                  aria-hidden="true"
                >
                  ⋮⋮
                </span>
                <span className="w-5 h-5 rounded-full bg-[#15333A] text-white text-[10px] font-bold inline-flex items-center justify-center shrink-0 tabular-nums">
                  #{idx + 1}
                </span>
                <span className="font-mono font-semibold text-[#15333A] shrink-0">
                  {item.id}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#EDF2F1] text-[#2B4C54] text-[10px] font-semibold shrink-0">
                  {item.cat}
                </span>
                <span className="text-[#566B70] truncate">{item.text}</span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label={`Naikkan ${item.id}`}
                  disabled={idx === 0}
                  onClick={() => handleMove(idx, -1)}
                  className="w-5 h-5 rounded-[5px] text-[#687C80] hover:bg-[#FAF8F3] hover:text-[#15333A] disabled:opacity-25 inline-flex items-center justify-center text-[11px] cursor-pointer"
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label={`Turunkan ${item.id}`}
                  disabled={idx === items.length - 1}
                  onClick={() => handleMove(idx, 1)}
                  className="w-5 h-5 rounded-[5px] text-[#687C80] hover:bg-[#FAF8F3] hover:text-[#15333A] disabled:opacity-25 inline-flex items-center justify-center text-[11px] cursor-pointer"
                >
                  ↓
                </button>
              </div>
            </div>
          );
        })}

        {/* Animated Drop Target Indicator during auto-lift */}
        {!userControlled && phase === 'lifting' && (
          <div className="h-9 rounded-[9px] border-2 border-dashed border-[#1A5C4D]/65 bg-[#E6F2EE]/55 px-3 flex items-center justify-between text-[11.5px] font-medium text-[#1A5C4D] animate-pulse">
            <span>Lepaskan di urutan #2…</span>
            <span className="font-mono text-[10.5px]">Urutan RPS</span>
          </div>
        )}
      </div>

      {/* Mini Bank CPL / Interactive Drop Bar */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDropOnZone}
        className={[
          'rounded-[9px] border border-dashed px-3 py-2 flex items-center justify-between gap-2 text-[11.5px] transition-all duration-300',
          !userControlled && phase === 'lifting'
            ? 'border-[#1A5C4D] bg-white loka-dnd-overlay -translate-y-2 -rotate-[0.8deg] scale-[1.02]'
            : 'border-[#C7BFA9] bg-white/60 text-[#687C80]',
        ].join(' ')}
      >
        {!hasBankItem ? (
          <div
            draggable
            onDragStart={() => {
              setDraggedId(BANK_CPL.id);
              setUserControlled(true);
            }}
            onDragEnd={() => {
              setDraggedId('');
              setDragOverId('');
            }}
            className="w-full flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[#1A5C4D] font-bold">⋮⋮</span>
              <span className="font-mono font-semibold text-[#15333A]">
                {BANK_CPL.id}
              </span>
              <span className="text-[#486065] truncate">{BANK_CPL.text}</span>
            </div>
            <button
              type="button"
              onClick={handleToggleBankItem}
              className="px-2 py-0.5 rounded-full bg-[#E6F2EE] text-[#1A5C4D] font-semibold text-[10.5px] hover:bg-[#D5EAE2] cursor-pointer shrink-0 transition-colors"
            >
              {!userControlled && phase === 'lifting'
                ? 'Menyeret…'
                : '+ Seret / Tambah'}
            </button>
          </div>
        ) : (
          <>
            <span className="truncate">
              Seret kartu di atas atau klik ↑↓ untuk ubah urutan RPS
            </span>
            <button
              type="button"
              onClick={handleToggleBankItem}
              className="text-[11px] font-semibold text-[#9A4213] hover:underline cursor-pointer shrink-0"
            >
              Keluarkan {BANK_CPL.id}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function FeaturesBentoSection() {
  return (
    <section
      id="fitur"
      data-landing-section
      className="w-full py-20 sm:py-28 px-5 sm:px-8 border-t border-[#EFECE4]"
    >
      <div className="max-w-[1160px] mx-auto">
        {/* Centered Header (Highseat Analysis-style) */}
        <Reveal className="max-w-[640px] mx-auto text-center">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#E6F2EE] text-[#1A5C4D] text-[12px] font-semibold">
            Fitur Terintegrasi
          </span>
          <h2 className="mt-4 text-[30px] sm:text-[40px] font-semibold leading-[1.12] tracking-[-0.025em] text-[#15333A]">
            Kurikulum, RPS, radar, laporan.
            <br />
            <span className="text-[#687C80]">Terhubung dalam satu sistem.</span>
          </h2>
          <p className="mt-4 text-[15px] leading-[1.6] text-[#486065]">
            Dirancang khusus untuk kebutuhan operasional harian Program Studi
            Teknik Informatika — dari penyusunan matriks hingga berkas cetak
            akreditasi.
          </p>
        </Reveal>

        {/* Bento Grid: Row 1 (2 col) -> Row 2 (3 col) -> Row 3 (2 col) */}
        <div className="mt-12 flex flex-col gap-4">
          {/* Row 1: 2 Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Card 1: KRS Paket & Kelas A-E */}
            <Reveal delay={40}>
              <article className="h-full loka-card-lift rounded-[16px] bg-white border border-[#E4DFD4] p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-[#CFC8B9]">
                <div className="rounded-[12px] bg-[#FAF8F3] border border-[#EFECE4] p-4 flex flex-col gap-2.5">
                  {[
                    { step: 'TI-1A · Semester 1', sub: '10 MK Paket · 30 Mahasiswa', pct: 100 },
                    { step: 'TI-1B · Semester 1', sub: '10 MK Paket · 30 Mahasiswa', pct: 86 },
                    { step: 'TI-1C · Semester 1', sub: '10 MK Paket · 30 Mahasiswa', pct: 74 },
                    { step: 'TI-1D · Semester 1', sub: '10 MK Paket · 30 Mahasiswa', pct: 64 },
                  ].map((bar) => (
                    <div
                      key={bar.step}
                      className="relative h-9 rounded-[8px] bg-white border border-[#EFECE4] overflow-hidden flex items-center justify-between px-3 text-[12px]"
                    >
                      <div
                        className="absolute inset-y-0 left-0 bg-[#E6F2EE]/80 transition-all duration-500"
                        style={{ width: `${bar.pct}%` }}
                        aria-hidden="true"
                      />
                      <span className="relative z-10 font-semibold text-[#15333A]">
                        {bar.step}
                      </span>
                      <span className="relative z-10 text-[#486065] text-[11.5px]">
                        {bar.sub}
                      </span>
                    </div>
                  ))}
                </div>
                <div>
                  <h3 className="text-[16px] font-semibold text-[#15333A]">
                    KRS Paket Terpusat (Kelas A–E)
                  </h3>
                  <p className="mt-1 text-[13.5px] leading-[1.55] text-[#566B70]">
                    Admin menerapkan paket mata kuliah per angkatan secara massal
                    dan langsung menugaskan satu dosen pengampu per kelas MK.
                  </p>
                </div>
              </article>
            </Reveal>

            {/* Card 2: Matriks Pembebanan MK-CPL Drag & Drop (Simulasi Interaktif + Auto Loop) */}
            <Reveal delay={110}>
              <article className="h-full loka-card-lift rounded-[16px] bg-white border border-[#E4DFD4] p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-[#CFC8B9]">
                <MatriksDragDropDemo />
                <div>
                  <h3 className="text-[16px] font-semibold text-[#15333A]">
                    Matriks Pembebanan Drag &amp; Drop
                  </h3>
                  <p className="mt-1 text-[13.5px] leading-[1.55] text-[#566B70]">
                    Susun pemetaan MK–CPL secara visual dan urutkan prioritasnya
                    langsung untuk sinkronisasi otomatis ke dokumen RPS. Coba
                    seret kartu atau klik ↑↓ pada pratinjau di atas.
                  </p>
                </div>
              </article>
            </Reveal>
          </div>

          {/* Row 2: 3 Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Card 3: Radar Capaian CPL & CPMK */}
            <Reveal delay={40}>
              <article className="h-full loka-card-lift rounded-[16px] bg-white border border-[#E4DFD4] p-5 flex flex-col justify-between gap-5 hover:border-[#CFC8B9]">
                <div className="h-[156px] rounded-[12px] bg-[#FAF8F3] border border-[#EFECE4] flex items-center justify-center p-3">
                  <svg
                    viewBox="0 0 180 140"
                    className="w-full h-full max-w-[180px]"
                    aria-hidden="true"
                  >
                    {[48, 34, 20].map((r) => (
                      <polygon
                        key={r}
                        points={`90,${70 - r} ${90 + r * 0.95},${70 - r * 0.31} ${90 + r * 0.59},${70 + r * 0.81} ${90 - r * 0.59},${70 + r * 0.81} ${90 - r * 0.95},${70 - r * 0.31}`}
                        fill="none"
                        stroke="#E4DFD4"
                        strokeWidth="1"
                      />
                    ))}
                    <polygon
                      points="90,26 130,57 114,104 64,98 52,55"
                      fill="#1A5C4D"
                      fillOpacity="0.18"
                      stroke="#1A5C4D"
                      strokeWidth="2"
                    />
                    {[
                      [90, 26],
                      [130, 57],
                      [114, 104],
                      [64, 98],
                      [52, 55],
                    ].map(([cx, cy]) => (
                      <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3" fill="#15333A" />
                    ))}
                    <text x="90" y="14" textAnchor="middle" fontSize="9" fill="#566B70" fontWeight="600">CPL-01</text>
                    <text x="150" y="59" textAnchor="middle" fontSize="9" fill="#566B70" fontWeight="600">CPL-02</text>
                    <text x="124" y="124" textAnchor="middle" fontSize="9" fill="#566B70" fontWeight="600">CPL-04</text>
                    <text x="56" y="124" textAnchor="middle" fontSize="9" fill="#566B70" fontWeight="600">CPL-06</text>
                    <text x="29" y="59" textAnchor="middle" fontSize="9" fill="#566B70" fontWeight="600">CPL-11</text>
                  </svg>
                </div>
                <div>
                  <h3 className="text-[15.5px] font-semibold text-[#15333A]">
                    Grafik Radar CPL &amp; CPMK
                  </h3>
                  <p className="mt-1 text-[13px] leading-[1.55] text-[#566B70]">
                    Visualisasi capaian per periode dan kumulatif untuk mahasiswa,
                    kelas dosen, maupun rekap prodi.
                  </p>
                </div>
              </article>
            </Reveal>

            {/* Card 4: Dokumen RPS A4 Landscape */}
            <Reveal delay={110}>
              <article className="h-full loka-card-lift rounded-[16px] bg-white border border-[#E4DFD4] p-5 flex flex-col justify-between gap-5 hover:border-[#CFC8B9]">
                <div className="h-[156px] rounded-[12px] bg-[#FAF8F3] border border-[#EFECE4] p-3.5 flex flex-col justify-between">
                  <div className="flex items-center justify-between border-b border-[#E4DFD4] pb-2">
                    <span className="text-[11px] font-semibold text-[#15333A]">
                      RPS · Kurikulum TI-2024
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#E6F2EE] text-[#1A5C4D] text-[10px] font-semibold">
                      Disetujui
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                    <div className="col-span-2 rounded bg-white border border-[#EFECE4] p-2">
                      <div className="text-[#7A8C90]">Minggu 1–7</div>
                      <div className="font-semibold text-[#15333A] mt-0.5">CPMK-01 &amp; 02</div>
                    </div>
                    <div className="col-span-2 rounded bg-white border border-[#EFECE4] p-2">
                      <div className="text-[#7A8C90]">Minggu 9–15</div>
                      <div className="font-semibold text-[#15333A] mt-0.5">CPMK-03 &amp; 04</div>
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-[#687C80] flex items-center justify-between">
                    <span>Format A4 Landscape</span>
                    <span className="text-[#1A5C4D] font-semibold">Siap cetak</span>
                  </div>
                </div>
                <div>
                  <h3 className="text-[15.5px] font-semibold text-[#15333A]">
                    Editor &amp; Review RPS Resmi
                  </h3>
                  <p className="mt-1 text-[13px] leading-[1.55] text-[#566B70]">
                    Dosen menyusun RPS mingguan terhubung ke CPMK, lalu Kaprodi
                    meninjau dan menyetujui untuk cetak A4 Landscape.
                  </p>
                </div>
              </article>
            </Reveal>

            {/* Card 5: Input Nilai Grid Terpadu */}
            <Reveal delay={180}>
              <article className="h-full loka-card-lift rounded-[16px] bg-white border border-[#E4DFD4] p-5 flex flex-col justify-between gap-5 hover:border-[#CFC8B9]">
                <div className="h-[156px] rounded-[12px] bg-[#FAF8F3] border border-[#EFECE4] p-3 flex flex-col justify-between text-[11px]">
                  <div className="grid grid-cols-5 gap-1 font-semibold text-[#687C80] px-1">
                    <span>Tgs</span>
                    <span>Kuis</span>
                    <span>UTS</span>
                    <span>UAS</span>
                    <span className="text-right">Huruf</span>
                  </div>
                  {[
                    ['84', '78', '80', '86', 'A'],
                    ['76', '72', '70', '74', 'B'],
                    ['62', '58', '54', '60', 'C'],
                  ].map((vals, i) => (
                    <div
                      key={i}
                      className="grid grid-cols-5 gap-1 items-center rounded-[7px] bg-white border border-[#EFECE4] px-2 py-1.5 tabular-nums"
                    >
                      {vals.slice(0, 4).map((v, idx) => (
                        <span key={idx} className="text-[#15333A] font-medium">
                          {v}
                        </span>
                      ))}
                      <span
                        className={[
                          'text-right font-bold',
                          vals[4] === 'C' ? 'text-[#B55824]' : 'text-[#1A5C4D]',
                        ].join(' ')}
                      >
                        {vals[4]}
                      </span>
                    </div>
                  ))}
                </div>
                <div>
                  <h3 className="text-[15.5px] font-semibold text-[#15333A]">
                    Grid Input 4 Komponen Sekaligus
                  </h3>
                  <p className="mt-1 text-[13px] leading-[1.55] text-[#566B70]">
                    Tugas, Kuis, UTS, dan UAS berada dalam satu tabel terpadu
                    dengan kalkulasi nilai huruf otomatis seketika.
                  </p>
                </div>
              </article>
            </Reveal>
          </div>

          {/* Row 3: 2 Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Card 6: Ekspor PDF Ber-Kop & CSV */}
            <Reveal delay={40}>
              <article className="h-full loka-card-lift rounded-[16px] bg-white border border-[#E4DFD4] p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-[#CFC8B9]">
                <div className="rounded-[12px] bg-[#FAF8F3] border border-[#EFECE4] p-4 flex flex-col gap-2">
                  {[
                    { file: 'laporan-cpl-prodi-ti-2026-ganjil.pdf', tag: 'PDF Resmi' },
                    { file: 'rekap-cpmk-ti-1b-basis-data.csv', tag: 'CSV' },
                    { file: 'capaian-cpl-pribadi-mahasiswa.pdf', tag: 'PDF Resmi' },
                  ].map((doc) => (
                    <div
                      key={doc.file}
                      className="rounded-[8px] bg-white border border-[#EFECE4] px-3 py-2 flex items-center justify-between gap-3 text-[12px]"
                    >
                      <span className="font-mono text-[11.5px] text-[#15333A] truncate">
                        {doc.file}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E6F2EE] text-[#1A5C4D] text-[10.5px] font-semibold shrink-0">
                        {doc.tag}
                      </span>
                    </div>
                  ))}
                </div>
                <div>
                  <h3 className="text-[16px] font-semibold text-[#15333A]">
                    Ekspor PDF Ber-Kop Resmi &amp; CSV
                  </h3>
                  <p className="mt-1 text-[13.5px] leading-[1.55] text-[#566B70]">
                    Unduh rekap kelas, laporan CPL prodi, dan transkrip capaian
                    pribadi dalam format CSV mentah maupun PDF ber-kop institusi.
                  </p>
                </div>
              </article>
            </Reveal>

            {/* Card 7: Riwayat Kurikulum Berversi */}
            <Reveal delay={110}>
              <article className="h-full loka-card-lift rounded-[16px] bg-white border border-[#E4DFD4] p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-[#CFC8B9]">
                <div className="rounded-[12px] bg-[#FAF8F3] border border-[#EFECE4] p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between text-[11.5px] text-[#566B70]">
                    <span className="font-semibold text-[#15333A]">
                      Garis Waktu Periode &amp; Kurikulum
                    </span>
                    <span>2024 – 2027</span>
                  </div>
                  <div className="grid grid-cols-6 gap-2 items-end h-[88px] pt-2">
                    {[
                      { label: '24/1', h: 58, active: false },
                      { label: '24/2', h: 66, active: false },
                      { label: '25/1', h: 72, active: false },
                      { label: '25/2', h: 78, active: false },
                      { label: '26/1', h: 88, active: true },
                      { label: '26/2', h: 42, active: false, draft: true },
                    ].map((col) => (
                      <div
                        key={col.label}
                        className="flex flex-col items-center gap-1.5 h-full justify-end"
                      >
                        <div
                          className={[
                            'w-full rounded-t-[6px] transition-all duration-300',
                            col.active
                              ? 'bg-[#1A5C4D]'
                              : col.draft
                                ? 'bg-[#EFECE4] border border-dashed border-[#C7BFA9]'
                                : 'bg-[#DCE7E3]',
                          ].join(' ')}
                          style={{ height: `${col.h}%` }}
                        />
                        <span className="font-mono text-[10px] text-[#687C80]">
                          {col.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="text-[16px] font-semibold text-[#15333A]">
                    Riwayat Terjaga Lintas Periode
                  </h3>
                  <p className="mt-1 text-[13.5px] leading-[1.55] text-[#566B70]">
                    Salin rancangan periode lalu sebagai draft baru tanpa membawa
                    nilai lama; perubahan baru tidak pernah merambat ke arsip
                    periode sebelumnya.
                  </p>
                </div>
              </article>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
