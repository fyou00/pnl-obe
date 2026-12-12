import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import heroScenicImg from '../../assets/hero-scenic-landscape.jpg';
import {
  heroDashboardPeriods,
  heroDashboardScopes,
  heroDashboardSnapshots,
} from '../../data/landingContent.js';
import SegmentedControl from '../ui/SegmentedControl.jsx';
import LandingNavbar from './LandingNavbar.jsx';

const COURSE_TAB_OPTIONS = [
  { value: 'top', label: 'Tertinggi' },
  { value: 'attention', label: 'Perlu Perhatian' },
  { value: 'all', label: 'Semua' },
];

const CPL_TAB_OPTIONS = [
  { value: 'all', label: 'Semua' },
  { value: 'sku', label: 'S & KU' },
  { value: 'pkk', label: 'P & KK' },
];

const CATEGORY_BADGE_STYLES = {
  S: 'bg-[#E6F2EE] text-[#1A5C4D]',
  KU: 'bg-[#EDF2F1] text-[#2B4C54]',
  P: 'bg-[#FDF6EB] text-[#8A5316]',
  KK: 'bg-[#F7EAE1] text-[#9A4213]',
};

function MockChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const cpl = payload.find((p) => p.dataKey === 'cpl')?.value;
  const kelengkapan = payload.find((p) => p.dataKey === 'kelengkapan')?.value;
  return (
    <div className="rounded-[9px] bg-white border border-[#E4DFD4] px-3 py-2 shadow-[0_8px_20px_rgba(21,51,58,0.10)] text-[11.5px]">
      <div className="font-semibold text-[#15333A] font-mono mb-1">{label}</div>
      <div className="flex items-center justify-between gap-4 text-[#486065]">
        <span>Rata-rata CPL</span>
        <strong className="text-[#15333A] tabular-nums">{cpl}%</strong>
      </div>
      <div className="flex items-center justify-between gap-4 text-[#486065]">
        <span>Kelengkapan nilai</span>
        <strong className="text-[#1A5C4D] tabular-nums">{kelengkapan}%</strong>
      </div>
    </div>
  );
}

export default function HeroSection() {
  const [periodId, setPeriodId] = useState('2026-ganjil');
  const [scopeId, setScopeId] = useState('all');
  const [activeKpiId, setActiveKpiId] = useState('mhs');
  const [courseTab, setCourseTab] = useState('top');
  const [cplTab, setCplTab] = useState('all');

  const snapshot = useMemo(() => {
    const base =
      heroDashboardSnapshots[`${periodId}:all`] ||
      heroDashboardSnapshots['2026-ganjil:all'];
    if (scopeId === 'all') return base;
    const factor = scopeId === 'ti-1' ? 1.02 : 0.97;
    return {
      ...base,
      kpis: base.kpis.map((item) => {
        if (item.id === 'mhs') {
          return {
            ...item,
            value: scopeId === 'ti-1' ? '75' : '75',
            delta: scopeId === 'ti-1' ? 'TI-1A–1E' : 'TI-2A–2E',
          };
        }
        if (item.id === 'perhatian') {
          return {
            ...item,
            value: scopeId === 'ti-1' ? '6 mhs' : '8 mhs',
          };
        }
        return item;
      }),
      chart: base.chart.map((point) => ({
        ...point,
        cpl: Math.min(98, Math.round(point.cpl * factor)),
      })),
    };
  }, [periodId, scopeId]);

  const activeCourses = snapshot.courses[courseTab] || snapshot.courses.top;
  const activeCpls = snapshot.cpls[cplTab] || snapshot.cpls.all;

  const handleJump = (event, id) => {
    event.preventDefault();
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section
      id="top"
      className="relative w-full overflow-hidden bg-[#FAF8F3] pb-16 sm:pb-24"
    >
      <LandingNavbar />

      {/* Latar pemandangan lembut yang memudar ke kanvas #FAF8F3 */}
      <div
        className="absolute inset-x-0 top-0 h-[760px] pointer-events-none select-none overflow-hidden"
        aria-hidden="true"
      >
        <img
          src={heroScenicImg}
          alt=""
          className="w-full h-full object-cover object-center opacity-85"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(250,248,243,0.72) 0%, rgba(250,248,243,0.44) 38%, rgba(250,248,243,0.82) 76%, #FAF8F3 100%)',
          }}
        />
      </div>

      {/* Konten Hero Tengah */}
      <div className="relative z-10 max-w-[1160px] mx-auto px-5 sm:px-8 pt-28 sm:pt-36">
        <div className="loka-hero-enter max-w-[740px] mx-auto text-center flex flex-col items-center">
          <a
            href="#fitur"
            onClick={(e) => handleJump(e, 'fitur')}
            className="inline-flex items-center gap-2 rounded-full bg-white/85 backdrop-blur-md border border-[#E4DFD4] px-3 py-1.5 text-[12px] font-medium text-[#334B51] shadow-[0_2px_10px_rgba(21,51,58,0.05)] hover:border-[#1A5C4D]/40 transition-colors"
          >
            <span className="px-2 py-0.5 rounded-full bg-[#E6F2EE] text-[#1A5C4D] text-[11px] font-semibold">
              Baru
            </span>
            <span>Tindak lanjut nilai &lt; 65% &amp; notifikasi in-app</span>
            <span aria-hidden="true" className="text-[#7A8C90]">
              →
            </span>
          </a>

          <h1 className="mt-6 text-[40px] sm:text-[56px] font-semibold leading-[1.08] tracking-[-0.03em] text-[#15333A]">
            Ukur capaian lulusan
            <br />
            <span className="text-[#5F7478]">dari setiap nilai kuliah.</span>
          </h1>

          <p className="mt-5 max-w-[560px] text-[15.5px] sm:text-[17px] leading-[1.6] text-[#486065]">
            Sistem pengukuran OBE berbasis KRS paket untuk Program Studi Teknik
            Informatika PNL. Telusuri Tugas, Kuis, UTS, dan UAS menjadi capaian
            CPMK hingga CPL secara jujur dan teraudit.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/login"
              className="loka-glass-btn-green h-11 px-6 rounded-full inline-flex items-center gap-2 text-[14px] font-semibold"
            >
              <span>Masuk ke LOKA</span>
              <span aria-hidden="true" className="text-white/80">
                ↗
              </span>
            </Link>

            <a
              href="#simulasi"
              onClick={(e) => handleJump(e, 'simulasi')}
              className="h-11 px-6 rounded-full bg-white/88 hover:bg-white border border-[#DCD6C8] hover:border-[#15333A]/35 text-[14px] font-medium text-[#15333A] inline-flex items-center gap-2 shadow-[0_2px_8px_rgba(21,51,58,0.04)] transition-all"
            >
              <span>Coba Simulasi OBE</span>
              <span aria-hidden="true" className="text-[#687C80]">
                ↓
              </span>
            </a>
          </div>

          <p className="mt-4 text-[12px] text-[#566B70]">
            Politeknik Negeri Lhokseumawe · Kurikulum TI-2024 ·{' '}
            <a
              href="#alur-obe"
              onClick={(e) => handleJump(e, 'alur-obe')}
              className="underline decoration-[#BDB3A1] underline-offset-4 hover:text-[#15333A] transition-colors"
            >
              Lihat alur bottom-up OBE
            </a>
          </p>
        </div>

        {/* Floating Browser-Window Dashboard Preview (Referensi Gambar 1) */}
        <div
          id="ringkasan"
          data-landing-section
          className="loka-hero-enter-delay-1 mt-12 sm:mt-14 rounded-[20px] bg-white/95 border border-[#E4DFD4] shadow-[0_24px_64px_rgba(21,51,58,0.10),0_4px_16px_rgba(21,51,58,0.04)] overflow-hidden"
        >
          {/* macOS Browser Chrome */}
          <div className="h-11 px-4 border-b border-[#EFECE4] bg-[#FAF8F3]/85 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-[#DDD7CA]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#DDD7CA]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#DDD7CA]" />
            </div>

            <div className="px-3.5 py-1 rounded-[7px] bg-white border border-[#E4DFD4] text-[11.5px] font-medium text-[#566B70] inline-flex items-center gap-1.5 max-w-[70%] truncate">
              <svg
                viewBox="0 0 16 16"
                className="w-3 h-3 text-[#1A5C4D] shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" />
                <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
              </svg>
              <span className="truncate font-mono text-[11px]">
                loka.ti.pnl.ac.id/rekap-obe/ti-2024
              </span>
            </div>

            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-[#F5F2EB] text-[#687C80] text-[10.5px] font-medium">
              Data ilustrasi
            </span>
          </div>

          <div className="p-4 sm:p-6 flex flex-col gap-5 bg-[#FCFBF8]">
            {/* Toolbar Filter */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="inline-flex items-center gap-2 h-8 px-3 rounded-[8px] bg-white border border-[#E4DFD4] text-[12px] font-medium text-[#334B51]">
                <svg
                  viewBox="0 0 16 16"
                  className="w-3.5 h-3.5 text-[#687C80]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M2.5 4h11M4.5 8h7M6.5 12h3" />
                </svg>
                <span>Kurikulum TI-2024</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Pilih periode ilustrasi"
                  value={periodId}
                  onChange={(e) => setPeriodId(e.target.value)}
                  className="h-8 px-2.5 rounded-[8px] bg-white border border-[#E4DFD4] text-[12px] font-medium text-[#15333A] cursor-pointer focus:outline-none focus:border-[#1A5C4D]"
                >
                  {heroDashboardPeriods.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Pilih cakupan kelas ilustrasi"
                  value={scopeId}
                  onChange={(e) => setScopeId(e.target.value)}
                  className="h-8 px-2.5 rounded-[8px] bg-white border border-[#E4DFD4] text-[12px] font-medium text-[#15333A] cursor-pointer focus:outline-none focus:border-[#1A5C4D]"
                >
                  {heroDashboardScopes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 6-Column KPI Row + Combined Chart Container */}
            <div className="rounded-[12px] bg-white border border-[#E4DFD4] overflow-hidden">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-[#EFECE4] border-b border-[#EFECE4]">
                {snapshot.kpis.map((kpi) => {
                  const selected = activeKpiId === kpi.id;
                  return (
                    <button
                      key={kpi.id}
                      type="button"
                      onClick={() => setActiveKpiId(kpi.id)}
                      className={[
                        'text-left px-4 py-3.5 transition-colors cursor-pointer',
                        selected
                          ? 'bg-[#F5F2EB]/90'
                          : 'bg-white hover:bg-[#FAF8F3]/70',
                      ].join(' ')}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11.5px] font-medium text-[#566B70] truncate">
                          {kpi.label}
                        </span>
                        <span
                          className={[
                            'text-[10.5px] font-semibold tabular-nums whitespace-nowrap',
                            kpi.tone === 'up'
                              ? 'text-[#1A5C4D]'
                              : kpi.tone === 'warn'
                                ? 'text-[#CC6E38]'
                                : 'text-[#687C80]',
                          ].join(' ')}
                        >
                          {kpi.delta}
                        </span>
                      </div>
                      <div className="mt-1.5 text-[22px] font-bold tracking-[-0.02em] text-[#15333A] tabular-nums">
                        {kpi.value}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Dual-Axis Area + Bar Chart */}
              <div className="px-3 sm:px-5 pt-5 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-2 mb-2 text-[11.5px] text-[#687C80]">
                  <span className="font-medium text-[#334B51]">
                    Rata-rata Capaian CPL vs Kelengkapan Input Nilai per MK
                  </span>
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#3A6570]" />
                      <span>Capaian CPL (%)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-[3px] bg-[#1A5C4D]/75" />
                      <span>Kelengkapan (%)</span>
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rotate-45 bg-[#CC6E38]" />
                      <span>Tindak lanjut &lt; 65%</span>
                    </span>
                  </div>
                </div>

                <div className="w-full h-[220px] sm:h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={snapshot.chart}
                      margin={{ top: 10, right: 8, left: -18, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient id="lokaHeroArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3A6570" stopOpacity={0.22} />
                          <stop offset="100%" stopColor="#3A6570" stopOpacity={0.01} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#EFECE4"
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10.5, fill: '#7A8C90' }}
                        axisLine={{ stroke: '#E4DFD4' }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        ticks={[0, 25, 50, 75, 100]}
                        tickFormatter={(v) => `${v}%`}
                        tick={{ fontSize: 10.5, fill: '#7A8C90' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<MockChartTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="cpl"
                        stroke="#2E5661"
                        strokeWidth={2}
                        fill="url(#lokaHeroArea)"
                        dot={(props) => {
                          const { cx, cy, payload } = props;
                          if (!payload?.followup || cx == null || cy == null) {
                            return null;
                          }
                          return (
                            <rect
                              key={payload.label}
                              x={cx - 3.5}
                              y={cy - 3.5}
                              width={7}
                              height={7}
                              rx={1}
                              transform={`rotate(45 ${cx} ${cy})`}
                              fill="#CC6E38"
                              stroke="#ffffff"
                              strokeWidth={1.2}
                            />
                          );
                        }}
                      />
                      <Bar
                        dataKey="kelengkapan"
                        barSize={14}
                        radius={[4, 4, 0, 0]}
                        fill="#1A5C4D"
                        fillOpacity={0.72}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Bottom 2-Column Cards: Capaian Mata Kuliah & Capaian CPL Prodi */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Kiri: Capaian Mata Kuliah (pengganti Pages) */}
              <div className="rounded-[12px] bg-white border border-[#E4DFD4] p-4 sm:p-5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-[#15333A]">
                    Capaian Mata Kuliah
                  </h3>
                  <SegmentedControl
                    ariaLabel="Filter capaian mata kuliah"
                    size="xs"
                    value={courseTab}
                    onChange={setCourseTab}
                    options={COURSE_TAB_OPTIONS}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] font-medium text-[#7A8C90] px-2 pt-1">
                  <span>Mata Kuliah</span>
                  <div className="flex items-center gap-6">
                    <span>Rata-rata</span>
                    <span className="w-12 text-right">Peserta</span>
                  </div>
                </div>

                <div key={`courses-${periodId}-${courseTab}`} className="loka-tab-fade flex flex-col gap-1.5">
                  {activeCourses.map((row) => (
                    <div
                      key={row.code}
                      className="relative h-9 rounded-[7px] overflow-hidden flex items-center justify-between px-2.5 text-[12.5px]"
                    >
                      <div
                        className={[
                          'absolute inset-y-0 left-0 rounded-[7px] transition-all duration-300',
                          row.warn ? 'bg-[#F7EAE1]/70' : 'bg-[#F3F0E8]',
                        ].join(' ')}
                        style={{ width: `${Math.max(22, row.pct * 0.72)}%` }}
                        aria-hidden="true"
                      />
                      <div className="relative z-10 flex items-center gap-2 min-w-0 pr-3">
                        <span className="font-mono text-[11px] text-[#687C80] shrink-0">
                          {row.code}
                        </span>
                        <span className="font-medium text-[#15333A] truncate">
                          {row.name}
                        </span>
                      </div>
                      <div className="relative z-10 flex items-center gap-6 shrink-0 tabular-nums">
                        <span
                          className={[
                            'font-semibold',
                            row.warn ? 'text-[#B55824]' : 'text-[#1A5C4D]',
                          ].join(' ')}
                        >
                          {row.avgText}
                        </span>
                        <span className="w-12 text-right text-[#566B70]">
                          {row.peserta}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Kanan: Capaian CPL Prodi (pengganti Sources) */}
              <div className="rounded-[12px] bg-white border border-[#E4DFD4] p-4 sm:p-5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-[#15333A]">
                    Capaian CPL Prodi
                  </h3>
                  <SegmentedControl
                    ariaLabel="Filter kategori CPL prodi"
                    size="xs"
                    value={cplTab}
                    onChange={setCplTab}
                    options={CPL_TAB_OPTIONS}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] font-medium text-[#7A8C90] px-2 pt-1">
                  <span>Kode &amp; Aspek CPL</span>
                  <div className="flex items-center gap-6">
                    <span>Capaian</span>
                    <span className="w-12 text-right">Beban</span>
                  </div>
                </div>

                <div key={`cpls-${periodId}-${cplTab}`} className="loka-tab-fade flex flex-col gap-1.5">
                  {activeCpls.map((row) => (
                    <div
                      key={row.code}
                      className="relative h-9 rounded-[7px] overflow-hidden flex items-center justify-between px-2.5 text-[12.5px]"
                    >
                      <div
                        className="absolute inset-y-0 left-0 rounded-[7px] bg-[#F3F0E8] transition-all duration-300"
                        style={{ width: `${Math.max(24, row.pct * 0.72)}%` }}
                        aria-hidden="true"
                      />
                      <div className="relative z-10 flex items-center gap-2 min-w-0 pr-3">
                        <span
                          className={[
                            'inline-flex items-center justify-center min-w-[26px] h-5 px-1.5 rounded-[5px] text-[10px] font-bold shrink-0',
                            CATEGORY_BADGE_STYLES[row.category] ||
                              'bg-[#EDF2F1] text-[#2B4C54]',
                          ].join(' ')}
                        >
                          {row.category}
                        </span>
                        <span className="font-mono text-[11.5px] font-semibold text-[#15333A] shrink-0">
                          {row.code}
                        </span>
                        <span className="text-[#486065] truncate">
                          {row.label}
                        </span>
                      </div>
                      <div className="relative z-10 flex items-center gap-6 shrink-0 tabular-nums">
                        <span className="font-semibold text-[#1A5C4D]">
                          {row.score}
                        </span>
                        <span className="w-12 text-right text-[#566B70]">
                          {row.mkCount}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
