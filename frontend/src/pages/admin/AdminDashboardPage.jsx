import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AdminOverviewBarChart,
  ClassReadinessDonut,
} from '../../components/dashboard/AdminDashboardCharts.jsx';
import RadarCapaianChart, {
  formatIndonesianPercent,
} from '../../components/dashboard/RadarCapaianChart.jsx';
import { LockedPeriodBanner } from '../../components/states/SystemStates.jsx';
import NeuActionButton from '../../components/ui/NeuActionButton.jsx';
import SegmentedControl from '../../components/ui/SegmentedControl.jsx';
import { useAdminWorkspace } from '../../context/AdminWorkspaceContext.jsx';
import {
  fetchAllPages,
  getPaketPreview,
  getProdiReport,
  listAngkatan,
  listAuditLogs,
  listCpl,
  listKelasPeriode,
  listPaketMk,
  listPengguna,
} from '../../lib/adminApi.js';

const CHART_MODE_OPTIONS = [
  { value: 'semester', label: 'Per Semester' },
  { value: 'kelas', label: 'Per Kelas' },
  { value: 'kategori', label: 'Kategori CPL' },
];

const DOSEN_FILTER_OPTIONS = [
  { value: 'all', label: 'Semua' },
  { value: 'attention', label: 'Perlu Lengkapi' },
];

const CPL_CATEGORIES = [
  { key: 'S', label: 'S · Sikap', short: 'S', color: '#1E4D6B' },
  { key: 'KU', label: 'KU · Keterampilan Umum', short: 'KU', color: '#566B70' },
  { key: 'P', label: 'P · Pengetahuan', short: 'P', color: '#1A5C4D' },
  {
    key: 'KK',
    label: 'KK · Keterampilan Khusus',
    short: 'KK',
    color: '#CC6E38',
  },
];

function BarChartIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="w-[15px] h-[15px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 16V10" />
      <path d="M10 16V4" />
      <path d="M16 16V7.5" />
    </svg>
  );
}

function formatAuditTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${formatted} WIB`;
}

function auditActionMeta(aksi) {
  switch (aksi) {
    case 'create':
      return {
        label: 'Tambah',
        cls: 'bg-[#E6F2EE] text-[#1A5C4D] border-[#C6DFD7]',
      };
    case 'update':
      return {
        label: 'Edit',
        cls: 'bg-[#EBF3F7] text-[#1E4D6B] border-[#C7DCE8]',
      };
    case 'delete':
      return {
        label: 'Hapus',
        cls: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]',
      };
    case 'close':
      return {
        label: 'Tutup Periode',
        cls: 'bg-[#F7EAE1] text-[#9A4213] border-[#E8B899]',
      };
    case 'reopen':
      return {
        label: 'Buka Kembali',
        cls: 'bg-[#FDF6EB] text-[#7A4A0B] border-[#ECCD9F]',
      };
    case 'apply_paket':
      return {
        label: 'Terapkan Paket',
        cls: 'bg-[#E6F0EE] text-[#15333A] border-[#C6DFD7]',
      };
    default:
      return {
        label: aksi || 'Aksi',
        cls: 'bg-[#EFECE4] text-[#566B70] border-[#DDD6C7]',
      };
  }
}

function cplCategoryPillClass(kategori) {
  if (kategori === 'S') return 'bg-[#EBF3F7] text-[#1E4D6B] border-[#C7DCE8]';
  if (kategori === 'P') return 'bg-[#E6F2EE] text-[#1A5C4D] border-[#C6DFD7]';
  if (kategori === 'KK') return 'bg-[#F7EAE1] text-[#9A4213] border-[#E8B899]';
  return 'bg-[#F3EFE6] text-[#566B70] border-[#DDD6C7]';
}

function curriculumBadgeClass(status) {
  if (status === 'Aktif') return 'bg-[#E6F2EE] text-[#1A5C4D]';
  if (status === 'Draft') return 'bg-[#F7EAE1] text-[#B55824]';
  return 'bg-[#EFECE4] text-[#566B70]';
}

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const {
    curricula,
    selectedCurriculumId,
    setSelectedCurriculumId,
    selectedCurriculum,
    selectedPeriodId,
    selectedPeriod,
    loadingMeta,
    metaError,
    reloadWorkspaceMeta,
  } = useAdminWorkspace();

  const [users, setUsers] = useState([]);
  const [cohorts, setCohorts] = useState([]);
  const [cpls, setCpls] = useState([]);
  const [paketCourses, setPaketCourses] = useState([]);
  const [periodClasses, setPeriodClasses] = useState([]);
  const [prodiReport, setProdiReport] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [unassignedItems, setUnassignedItems] = useState([]);

  const [chartMode, setChartMode] = useState('semester');
  const [dosenFilter, setDosenFilter] = useState('all');

  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  const loadDashboardData = useCallback(async () => {
    if (loadingMeta) return;
    setLoadingData(true);
    setDataError('');

    try {
      const [
        usersData,
        cohortsData,
        cplsData,
        coursesData,
        classesData,
        reportData,
        auditData,
      ] = await Promise.all([
        fetchAllPages(listPengguna).catch(() => []),
        fetchAllPages(listAngkatan).catch(() => []),
        selectedCurriculumId
          ? fetchAllPages((params) => listCpl(selectedCurriculumId, params))
          : Promise.resolve([]),
        selectedCurriculumId
          ? fetchAllPages((params) => listPaketMk(selectedCurriculumId, params))
          : Promise.resolve([]),
        selectedPeriodId
          ? fetchAllPages((params) => listKelasPeriode(selectedPeriodId, params))
          : Promise.resolve([]),
        selectedPeriodId && selectedCurriculumId
          ? getProdiReport({
              periode_id: selectedPeriodId,
              kurikulum_id: selectedCurriculumId,
            }).catch(() => null)
          : Promise.resolve(null),
        selectedPeriodId
          ? listAuditLogs({ periode_id: selectedPeriodId, limit: 6 }).catch(
              () => [],
            )
          : Promise.resolve([]),
      ]);

      setUsers(usersData);
      setCohorts(cohortsData);
      setCpls(cplsData);
      setPaketCourses(coursesData);
      setPeriodClasses(classesData);
      setProdiReport(reportData);
      setAuditLogs(Array.isArray(auditData) ? auditData : []);

      // Check unassigned lecturer slots across cohorts that have classes in this period
      if (selectedPeriodId && classesData.length > 0 && cohortsData.length > 0) {
        const cohortIds = [...new Set(classesData.map((c) => c.angkatan_id))];
        const cohortById = Object.fromEntries(
          cohortsData.map((c) => [c.id, c]),
        );
        const previews = await Promise.all(
          cohortIds.map(async (angkatanId) => {
            try {
              const preview = await getPaketPreview(
                selectedPeriodId,
                angkatanId,
              );
              return { cohort: cohortById[angkatanId], preview };
            } catch {
              return null;
            }
          }),
        );

        const missing = [];
        for (const item of previews) {
          if (!item?.preview) continue;
          const courseById = Object.fromEntries(
            item.preview.mata_kuliah.map((m) => [m.kurikulum_mk_id, m]),
          );
          const classById = Object.fromEntries(
            item.preview.kelas.map((k) => [k.kelas_periode_id, k]),
          );
          for (const pair of item.preview.penugasan) {
            if (!pair.dosen_id) {
              const mk = courseById[pair.kurikulum_mk_id];
              const klass = classById[pair.kelas_periode_id];
              missing.push({
                id: `${pair.kelas_periode_id}-${pair.kurikulum_mk_id}`,
                kodeMk: mk?.kode_mk || '',
                namaMk: mk?.nama_mk || 'Mata kuliah',
                kelas: klass?.label || 'Kelas',
                angkatan: item.cohort?.tahun_masuk ?? '—',
              });
            }
          }
        }
        setUnassignedItems(missing);
      } else {
        setUnassignedItems([]);
      }
    } catch (err) {
      setDataError(err.message || 'Gagal memuat data dashboard.');
    } finally {
      setLoadingData(false);
    }
  }, [loadingMeta, selectedCurriculumId, selectedPeriodId]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const isBusy = loadingMeta || loadingData;

  // --- Population metrics ---
  const population = useMemo(() => {
    let activeStudents = 0;
    let activeLecturers = 0;
    for (const u of users) {
      if (!u.aktif) continue;
      if (u.role === 'Mahasiswa') activeStudents += 1;
      else if (u.role === 'Dosen') activeLecturers += 1;
    }
    return { activeStudents, activeLecturers };
  }, [users]);

  const curriculumCohorts = useMemo(() => {
    if (!selectedCurriculumId) return cohorts;
    return cohorts.filter((c) => c.kurikulum_id === selectedCurriculumId);
  }, [cohorts, selectedCurriculumId]);

  const regularClasses = useMemo(() => {
    if (curriculumCohorts.length === 0) return periodClasses;
    const cohortIds = new Set(curriculumCohorts.map((c) => c.id));
    const matching = periodClasses.filter((c) => cohortIds.has(c.angkatan_id));
    return matching.length > 0 ? matching : periodClasses;
  }, [curriculumCohorts, periodClasses]);

  // --- Prodi Report breakdowns (all OBE numbers come from backend) ---
  const reportClasses = useMemo(
    () => prodiReport?.kelas || [],
    [prodiReport],
  );
  const rekapCpl = useMemo(
    () => prodiReport?.rekap_cpl || [],
    [prodiReport],
  );

  const classStatusCounts = useMemo(() => {
    let lengkap = 0;
    let proses = 0;
    let belumSiap = 0;
    for (const cls of reportClasses) {
      if (cls.status === 'Lengkap') lengkap += 1;
      else if (cls.siap_dinilai) proses += 1;
      else belumSiap += 1;
    }
    return {
      lengkap,
      proses,
      belumSiap,
      total: reportClasses.length,
      ready: lengkap + proses,
    };
  }, [reportClasses]);

  const totalPeserta = prodiReport?.total_peserta ?? 0;
  const totalPesertaLengkap = prodiReport?.total_peserta_lengkap ?? 0;
  const gradingPct =
    totalPeserta > 0
      ? Math.round((totalPesertaLengkap / totalPeserta) * 100)
      : 0;

  const readyPct =
    classStatusCounts.total > 0
      ? Math.round((classStatusCounts.ready / classStatusCounts.total) * 100)
      : 0;

  const numericCplCount = useMemo(
    () =>
      rekapCpl.filter(
        (item) =>
          item.capaian !== null &&
          item.capaian !== undefined &&
          item.capaian !== '',
      ).length,
    [rekapCpl],
  );

  // --- Main BarChart datasets ---
  const semesterChartData = useMemo(() => {
    const bySemester = new Map();
    for (let s = 1; s <= 8; s += 1) {
      bySemester.set(s, {
        label: `Smt ${s}`,
        tooltipTitle: `Semester ${s}`,
        mk: 0,
        sks: 0,
      });
    }
    for (const course of paketCourses) {
      const sem = Number(course.semester);
      if (!bySemester.has(sem)) continue;
      const entry = bySemester.get(sem);
      entry.mk += 1;
      entry.sks += Number(course.sks || 0);
    }
    return Array.from(bySemester.values()).filter((d) => d.mk > 0 || d.sks > 0);
  }, [paketCourses]);

  const totalCurriculumSks = useMemo(
    () => paketCourses.reduce((acc, c) => acc + Number(c.sks || 0), 0),
    [paketCourses],
  );

  const classChartData = useMemo(() => {
    const map = new Map();
    for (const cls of reportClasses) {
      const key = cls.kelas;
      if (!map.has(key)) {
        map.set(key, {
          label: key,
          tooltipTitle: `Kelas ${key}`,
          lengkap: 0,
          proses: 0,
          belumSiap: 0,
          totalMahasiswa: 0,
          mahasiswaLengkap: 0,
        });
      }
      const entry = map.get(key);
      if (cls.status === 'Lengkap') entry.lengkap += 1;
      else if (cls.siap_dinilai) entry.proses += 1;
      else entry.belumSiap += 1;
      entry.totalMahasiswa += Number(cls.total_mahasiswa || 0);
      entry.mahasiswaLengkap += Number(cls.mahasiswa_lengkap || 0);
    }
    return Array.from(map.values())
      .sort((a, b) => a.label.localeCompare(b.label))
      .map((entry) => ({
        ...entry,
        persenNilai:
          entry.totalMahasiswa > 0
            ? Math.round((entry.mahasiswaLengkap / entry.totalMahasiswa) * 100)
            : 0,
      }));
  }, [reportClasses]);

  const categoryChartData = useMemo(() => {
    const counts = { S: 0, KU: 0, P: 0, KK: 0 };
    for (const cpl of cpls) {
      if (cpl.kategori in counts) counts[cpl.kategori] += 1;
    }
    return CPL_CATEGORIES.map((cat) => ({
      key: cat.key,
      label: cat.short,
      tooltipTitle: cat.label,
      jumlah: counts[cat.key],
      color: cat.color,
    }));
  }, [cpls]);

  const activeBarData =
    chartMode === 'semester'
      ? semesterChartData
      : chartMode === 'kelas'
        ? classChartData
        : categoryChartData;

  // --- Lecturer Progress Monitoring ---
  const lecturerProgress = useMemo(() => {
    const map = new Map();
    for (const cls of reportClasses) {
      if (!map.has(cls.dosen_id)) {
        map.set(cls.dosen_id, {
          dosenId: cls.dosen_id,
          dosenNama: cls.dosen_nama,
          totalKelas: 0,
          siapKelas: 0,
          lengkapKelas: 0,
          totalMhs: 0,
          lengkapMhs: 0,
        });
      }
      const entry = map.get(cls.dosen_id);
      entry.totalKelas += 1;
      if (cls.siap_dinilai) entry.siapKelas += 1;
      if (cls.status === 'Lengkap') entry.lengkapKelas += 1;
      entry.totalMhs += Number(cls.total_mahasiswa || 0);
      entry.lengkapMhs += Number(cls.mahasiswa_lengkap || 0);
    }

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        needsAttention: item.siapKelas < item.totalKelas,
        readyPct:
          item.totalKelas > 0
            ? Math.round((item.siapKelas / item.totalKelas) * 100)
            : 0,
        gradePct:
          item.totalMhs > 0
            ? Math.round((item.lengkapMhs / item.totalMhs) * 100)
            : 0,
      }))
      .sort((a, b) => {
        if (a.needsAttention !== b.needsAttention) {
          return a.needsAttention ? -1 : 1;
        }
        return b.lengkapMhs - a.lengkapMhs || a.dosenNama.localeCompare(b.dosenNama);
      });
  }, [reportClasses]);

  const filteredLecturers = useMemo(() => {
    if (dosenFilter === 'attention') {
      return lecturerProgress.filter((d) => d.needsAttention);
    }
    return lecturerProgress;
  }, [dosenFilter, lecturerProgress]);

  // --- CPL category lookup for grid fallback ---
  const cplCategoryById = useMemo(
    () => Object.fromEntries(cpls.map((c) => [c.id, c.kategori])),
    [cpls],
  );

  // --- Action Queue (Unassigned lecturers + Not-ready designs) ---
  const notReadyClasses = useMemo(
    () => reportClasses.filter((cls) => !cls.siap_dinilai),
    [reportClasses],
  );

  const totalAttentionCount = unassignedItems.length + notReadyClasses.length;

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Header halaman */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
            Dashboard Admin
          </h1>
          <p className="text-[14px] text-[#566B70] mt-2">
            Ringkasan struktur kurikulum, kesiapan pengampu, progres penilaian,
            dan capaian CPL program studi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <label htmlFor="dashboard-kurikulum-select" className="sr-only">
            Pilih versi kurikulum
          </label>
          <select
            id="dashboard-kurikulum-select"
            aria-label="Pilih versi kurikulum"
            value={selectedCurriculumId}
            onChange={(e) => setSelectedCurriculumId(e.target.value)}
            disabled={curricula.length === 0}
            className="min-w-[218px] h-[40px] px-3 rounded-[10px] bg-white border border-[#E4DFD4] text-[12.5px] font-medium text-[#15333A] focus:outline-none focus:border-[#15333A] disabled:opacity-60"
          >
            {curricula.length === 0 ? (
              <option value="">Belum ada kurikulum</option>
            ) : (
              curricula.map((curriculum) => (
                <option key={curriculum.id} value={curriculum.id}>
                  {curriculum.nama} ({curriculum.status})
                </option>
              ))
            )}
          </select>

          <NeuActionButton
            icon={<BarChartIcon />}
            onClick={() => navigate('/admin/laporan')}
          >
            Laporan OBE
          </NeuActionButton>
        </div>
      </div>

      <LockedPeriodBanner period={selectedPeriod} />

      {(metaError || dataError) && (
        <div
          role="alert"
          className="rounded-[10px] bg-[#F7EAE1] border border-[#E8B899] px-4 py-3 flex items-center justify-between gap-4 text-[13px] text-[#9A4213]"
        >
          <span>{metaError || dataError}</span>
          <button
            type="button"
            onClick={metaError ? reloadWorkspaceMeta : loadDashboardData}
            className="h-8 px-3 rounded-[7px] border border-[#E8B899] bg-white text-[12px] font-semibold text-[#9A4213] hover:bg-[#FAF8F3] cursor-pointer shrink-0"
          >
            Refresh
          </button>
        </div>
      )}

      {/* 4 Kartu Ringkas KPI Glassmorphism */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* KPI 1: Progres Input Nilai */}
        <div className="loka-glass-kpi min-h-[126px] p-5 flex flex-col justify-between gap-2">
          <div className="relative flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#566B70]">
              Progres Input Nilai
            </span>
            <span className="text-[11px] font-semibold tabular-nums text-[#1A5C4D]">
              {isBusy ? '' : `${gradingPct}%`}
            </span>
          </div>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {isBusy
              ? '…'
              : totalPeserta > 0
                ? `${totalPesertaLengkap} / ${totalPeserta}`
                : '0'}
          </div>
          <div className="relative flex flex-col gap-1.5">
            <div className="h-1.5 w-full rounded-full bg-[#E6E1D6] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1A5C4D] transition-all duration-300"
                style={{ width: `${gradingPct}%` }}
              />
            </div>
            <span className="text-[11.5px] text-[#566B70]">
              Kursi peserta bernilai lengkap
            </span>
          </div>
        </div>

        {/* KPI 2: Kesiapan Kelas MK */}
        <div className="loka-glass-kpi min-h-[126px] p-5 flex flex-col justify-between gap-2">
          <div className="relative flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#566B70]">
              Kesiapan Kelas MK
            </span>
            <span className="text-[11px] font-semibold tabular-nums text-[#3F756F]">
              {isBusy || classStatusCounts.total === 0 ? '' : `${readyPct}%`}
            </span>
          </div>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {isBusy
              ? '…'
              : `${classStatusCounts.ready} / ${classStatusCounts.total}`}
          </div>
          <span className="relative text-[11.5px] text-[#566B70]">
            {classStatusCounts.belumSiap > 0
              ? `${classStatusCounts.belumSiap} kelas belum siap dinilai`
              : classStatusCounts.total > 0
                ? 'Seluruh rancangan kelas siap 100%'
                : 'Belum ada kelas MK pada periode ini'}
          </span>
        </div>

        {/* KPI 3: Populasi Prodi Aktif */}
        <div className="loka-glass-kpi min-h-[126px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Populasi Prodi Aktif
          </span>
          <div className="relative flex items-baseline gap-2">
            <span className="text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
              {isBusy ? '…' : population.activeStudents}
            </span>
            <span className="text-[12.5px] font-medium text-[#566B70]">
              mahasiswa
            </span>
          </div>
          <span className="relative text-[11.5px] text-[#566B70] tabular-nums">
            {population.activeLecturers} dosen aktif · {regularClasses.length}{' '}
            kelas reguler
          </span>
        </div>

        {/* KPI 4: CPL Terukur & Kurikulum */}
        <div className="loka-glass-kpi min-h-[126px] p-5 flex flex-col justify-between gap-2">
          <div className="relative flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#566B70]">
              CPL Terukur
            </span>
            {selectedCurriculum && (
              <span
                className={[
                  'inline-flex items-center h-5 px-2 rounded-full text-[10.5px] font-semibold',
                  curriculumBadgeClass(selectedCurriculum.status),
                ].join(' ')}
              >
                {selectedCurriculum.status}
              </span>
            )}
          </div>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {isBusy ? '…' : `${numericCplCount} / ${cpls.length}`}
          </div>
          <span className="relative text-[11.5px] text-[#566B70] truncate">
            {selectedCurriculum
              ? `${selectedCurriculum.kode_kurikulum} · ${paketCourses.length} MK (${totalCurriculumSks} SKS)`
              : 'Belum ada versi kurikulum'}
          </span>
        </div>
      </div>

      {/* Baris 1 — Grafik Utama (65%) + Donut Kesiapan (35%) */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)] gap-5">
        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                {chartMode === 'semester'
                  ? 'Sebaran SKS & Mata Kuliah per Semester'
                  : chartMode === 'kelas'
                    ? 'Status Kelas MK per Kelas Reguler'
                    : 'Distribusi Master CPL per Kategori'}
              </h2>
              <p className="text-[12px] text-[#566B70] mt-1">
                {chartMode === 'semester'
                  ? `${selectedCurriculum?.nama || 'Kurikulum'} · ${paketCourses.length} mata kuliah · ${totalCurriculumSks} total SKS`
                  : chartMode === 'kelas'
                    ? `Periode ${selectedPeriod ? `${selectedPeriod.tahun_akademik} ${selectedPeriod.semester}` : '—'} · sorot batang untuk detail nilai`
                    : `${cpls.length} Master CPL terbagi pada Sikap, Keterampilan Umum, Pengetahuan, dan Keterampilan Khusus`}
              </p>
            </div>

            <SegmentedControl
              ariaLabel="Pilih tampilan statistik utama"
              variant="light"
              size="sm"
              value={chartMode}
              onChange={setChartMode}
              options={CHART_MODE_OPTIONS}
            />
          </div>

          {isBusy ? (
            <div className="h-[250px] rounded-[10px] bg-[#EFECE4]/70 animate-pulse" />
          ) : (
            <AdminOverviewBarChart mode={chartMode} data={activeBarData} />
          )}

          {/* Legenda ringkas di bawah grafik */}
          <div className="pt-2 border-t border-[#EFECE4] flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#566B70]">
            {chartMode === 'semester' ? (
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#15333A]" />
                  Total SKS
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#3F756F]" />
                  Jumlah MK
                </span>
              </div>
            ) : chartMode === 'kelas' ? (
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#1A5C4D]" />
                  Lengkap
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#3F756F]" />
                  Siap (Proses Nilai)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#CC6E38]" />
                  Belum Siap
                </span>
              </div>
            ) : (
              <span>
                S: Sikap · KU: Keterampilan Umum · P: Pengetahuan · KK:
                Keterampilan Khusus
              </span>
            )}

            <Link
              to={
                chartMode === 'semester'
                  ? '/admin/mata-kuliah'
                  : chartMode === 'kelas'
                    ? '/admin/laporan'
                    : '/admin/cpl'
              }
              className="font-semibold text-[#15333A] hover:text-[#CC6E38] transition-colors"
            >
              {chartMode === 'semester'
                ? 'Kelola Mata Kuliah →'
                : chartMode === 'kelas'
                  ? 'Buka Rekap Prodi →'
                  : 'Kelola Master CPL →'}
            </Link>
          </div>
        </section>

        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                Status Kelas MK
              </h2>
              <p className="text-[12px] text-[#566B70] mt-1">
                Kesiapan rancangan &amp; kelengkapan nilai periode ini
              </p>
            </div>
          </div>

          {isBusy ? (
            <div className="h-[240px] rounded-[10px] bg-[#EFECE4]/70 animate-pulse" />
          ) : (
            <ClassReadinessDonut
              lengkap={classStatusCounts.lengkap}
              proses={classStatusCounts.proses}
              belumSiap={classStatusCounts.belumSiap}
            />
          )}

          <div className="pt-3 border-t border-[#EFECE4] flex items-center justify-between text-[12px]">
            <span className="text-[#566B70]">
              {selectedPeriod
                ? `${selectedPeriod.tahun_akademik} ${selectedPeriod.semester}`
                : 'Belum ada periode'}
            </span>
            <Link
              to="/admin/paket"
              className="font-semibold text-[#15333A] hover:text-[#CC6E38] transition-colors"
            >
              Paket &amp; Penugasan →
            </Link>
          </div>
        </section>
      </div>

      {/* Baris 2 — Progres Dosen Pengampu (55%) + Ringkasan Capaian CPL (45%) */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-5">
        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                Progres Dosen Pengampu ({lecturerProgress.length})
              </h2>
              <p className="text-[12px] text-[#566B70] mt-0.5">
                Kesiapan rancangan CPMK dan kelengkapan input nilai per dosen
              </p>
            </div>

            <SegmentedControl
              ariaLabel="Filter kesiapan dosen"
              variant="light"
              size="sm"
              value={dosenFilter}
              onChange={setDosenFilter}
              options={DOSEN_FILTER_OPTIONS}
            />
          </div>

          {isBusy ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  className="h-14 rounded-[9px] bg-[#EFECE4]/70 animate-pulse"
                />
              ))}
            </div>
          ) : filteredLecturers.length === 0 ? (
            <div className="rounded-[10px] bg-[#FAF8F3] border border-[#EFECE4] p-6 text-[13px] text-[#566B70]">
              {lecturerProgress.length === 0
                ? 'Belum ada kelas MK dengan dosen pengampu pada periode ini.'
                : 'Seluruh dosen pengampu sudah memiliki rancangan siap dinilai.'}
            </div>
          ) : (
            <div className="divide-y divide-[#EFECE4] max-h-[340px] overflow-y-auto pr-1">
              {filteredLecturers.map((dosen) => (
                <div
                  key={dosen.dosenId}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-semibold text-[#15333A] truncate">
                        {dosen.dosenNama}
                      </span>
                      <span
                        className={[
                          'inline-flex items-center h-5 px-2 rounded-full text-[10.5px] font-semibold shrink-0',
                          dosen.needsAttention
                            ? 'bg-[#F7EAE1] text-[#9A4213]'
                            : 'bg-[#E6F2EE] text-[#1A5C4D]',
                        ].join(' ')}
                      >
                        {dosen.needsAttention ? 'Perlu lengkapi' : 'Siap'}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-3">
                      <div className="flex-1 h-1.5 rounded-full bg-[#EFECE4] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${dosen.readyPct}%`,
                            backgroundColor: dosen.needsAttention
                              ? '#CC6E38'
                              : '#1A5C4D',
                          }}
                        />
                      </div>
                      <span className="text-[11.5px] text-[#566B70] tabular-nums shrink-0">
                        {dosen.siapKelas}/{dosen.totalKelas} kelas siap · nilai{' '}
                        {dosen.lengkapMhs}/{dosen.totalMhs}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                Ringkasan Capaian CPL Prodi
              </h2>
              <p className="text-[12px] text-[#566B70] mt-0.5">
                {numericCplCount >= 3
                  ? `Agregasi aktual ${selectedCurriculum?.kode_kurikulum || ''} tanpa garis target`
                  : `${numericCplCount} dari ${rekapCpl.length || cpls.length} CPL bernilai lengkap`}
              </p>
            </div>
            <Link
              to="/admin/laporan"
              className="text-[12px] font-semibold text-[#15333A] hover:text-[#CC6E38] transition-colors shrink-0"
            >
              Detail →
            </Link>
          </div>

          {isBusy ? (
            <div className="h-[260px] rounded-[10px] bg-[#EFECE4]/70 animate-pulse" />
          ) : numericCplCount >= 3 ? (
            <RadarCapaianChart items={rekapCpl} compact />
          ) : (rekapCpl.length > 0 ? rekapCpl : cpls).length === 0 ? (
            <div className="rounded-[10px] bg-[#FAF8F3] border border-[#EFECE4] p-6 text-[13px] text-[#566B70]">
              Belum ada Master CPL pada kurikulum terpilih.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto pr-0.5">
              {(rekapCpl.length > 0
                ? rekapCpl
                : cpls.map((c) => ({
                    id: c.id,
                    kode: c.kode_cpl,
                    capaian: null,
                    status: 'Belum lengkap',
                    kategori: c.kategori,
                  }))
              ).map((item) => {
                const hasVal =
                  item.capaian !== null &&
                  item.capaian !== undefined &&
                  item.capaian !== '';
                const pct = hasVal
                  ? Math.min(100, Math.max(0, Number(item.capaian)))
                  : 0;
                const kategori = item.kategori || cplCategoryById[item.id];
                return (
                  <div
                    key={item.id}
                    className="rounded-[9px] bg-[#FAF8F3] border border-[#EFECE4] p-3 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[12.5px] font-semibold text-[#15333A]">
                          {item.kode}
                        </span>
                        {kategori && (
                          <span
                            className={[
                              'inline-flex items-center h-4 px-1.5 rounded-full border text-[10px] font-semibold',
                              cplCategoryPillClass(kategori),
                            ].join(' ')}
                          >
                            {kategori}
                          </span>
                        )}
                      </div>
                      <span
                        className={[
                          'text-[11.5px] font-semibold tabular-nums',
                          hasVal ? 'text-[#15333A]' : 'text-[#B55824]',
                        ].join(' ')}
                      >
                        {hasVal
                          ? formatIndonesianPercent(item.capaian)
                          : 'Menunggu nilai'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#E6E1D6] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#15333A]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Baris 3 — Perlu Perhatian (50%) + Aktivitas Audit Terbaru (50%) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                Perlu Perhatian
                {totalAttentionCount > 0 ? ` (${totalAttentionCount})` : ''}
              </h2>
              <p className="text-[12px] text-[#566B70] mt-0.5">
                Penugasan dosen yang kosong atau rancangan penilaian belum siap
              </p>
            </div>
            <Link
              to="/admin/paket"
              className="text-[12px] font-semibold text-[#15333A] hover:text-[#CC6E38] transition-colors shrink-0"
            >
              Kelola Paket →
            </Link>
          </div>

          {isBusy ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="h-12 rounded-[9px] bg-[#EFECE4]/70 animate-pulse"
                />
              ))}
            </div>
          ) : !selectedPeriod ? (
            <p className="text-[13px] text-[#566B70]">
              Pilih atau buat periode akademik terlebih dahulu di menu{' '}
              <Link to="/admin/periode" className="underline text-[#15333A]">
                Periode Akademik
              </Link>
              .
            </p>
          ) : totalAttentionCount === 0 ? (
            <div className="rounded-[10px] bg-[#E6F2EE]/70 border border-[#C6DFD7] p-4 flex items-center justify-between gap-3 text-[13px] text-[#1A5C4D]">
              <span>
                Semua penugasan dosen dan rancangan penilaian kelas MK pada
                periode ini sudah siap.
              </span>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-[#EFECE4]">
              {unassignedItems.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-[12.5px]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#15333A] truncate">
                      {item.namaMk} · {item.kelas}
                    </p>
                    <p className="text-[11.5px] text-[#B55824]">
                      Dosen pengampu belum ditetapkan (Angkatan {item.angkatan})
                    </p>
                  </div>
                  <Link
                    to="/admin/paket"
                    className="h-[28px] px-2.5 rounded-[7px] border border-[#E8B899]/60 bg-[#F7EAE1] hover:bg-[#F0D5C2] text-[11.5px] font-semibold text-[#9A4213] inline-flex items-center shrink-0 transition-colors"
                  >
                    Tetapkan
                  </Link>
                </div>
              ))}

              {notReadyClasses.slice(0, 4).map((cls) => (
                <div
                  key={cls.kelas_mk_id}
                  className="py-2.5 flex items-center justify-between gap-3 text-[12.5px]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#15333A] truncate">
                      {cls.kode_mk} — {cls.nama_mk} ({cls.kelas})
                    </p>
                    <p className="text-[11.5px] text-[#566B70] truncate">
                      Pengampu: {cls.dosen_nama} · Total bobot {cls.total_bobot}%
                    </p>
                  </div>
                  <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#F7EAE1] text-[#9A4213] text-[11px] font-semibold shrink-0">
                    Belum siap
                  </span>
                </div>
              ))}

              {unassignedItems.length + notReadyClasses.length > 8 && (
                <p className="pt-2.5 text-[11.5px] text-[#566B70]">
                  Dan {totalAttentionCount - 8} item lainnya di halaman Laporan
                  / Paket &amp; Penugasan.
                </p>
              )}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                Aktivitas Audit Terbaru
              </h2>
              <p className="text-[12px] text-[#566B70] mt-0.5">
                Catatan perubahan akademik terbaru pada periode terpilih
              </p>
            </div>
            <Link
              to="/admin/laporan"
              className="text-[12px] font-semibold text-[#15333A] hover:text-[#CC6E38] transition-colors shrink-0"
            >
              Semua Log →
            </Link>
          </div>

          {isBusy ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="h-12 rounded-[9px] bg-[#EFECE4]/70 animate-pulse"
                />
              ))}
            </div>
          ) : auditLogs.length === 0 ? (
            <div className="rounded-[10px] bg-[#FAF8F3] border border-[#EFECE4] p-5 text-[13px] text-[#566B70]">
              Belum ada catatan audit pada periode ini.
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-[#EFECE4]">
              {auditLogs.slice(0, 5).map((log) => {
                const badge = auditActionMeta(log.aksi);
                return (
                  <div
                    key={log.id}
                    className="py-2.5 flex items-start justify-between gap-3 text-[12.5px]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={[
                            'inline-flex items-center h-5 px-2 rounded-full border text-[10.5px] font-semibold',
                            badge.cls,
                          ].join(' ')}
                        >
                          {badge.label}
                        </span>
                        <span className="font-semibold text-[#15333A] truncate">
                          {log.entitas}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[#566B70] mt-1 truncate">
                        {log.aktor_nama} ({log.aktor_role})
                        {log.alasan ? ` · ${log.alasan}` : ''}
                      </p>
                    </div>
                    <span className="text-[11px] text-[#7A8C90] tabular-nums whitespace-nowrap shrink-0 mt-0.5">
                      {formatAuditTime(log.waktu)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
