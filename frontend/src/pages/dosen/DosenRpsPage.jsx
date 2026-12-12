import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AnimatedNavIcon from '../../components/icons/AnimatedNavIcon.jsx';
import RpsDocumentView from '../../components/rps/RpsDocumentView.jsx';
import RpsEditModal from '../../components/rps/RpsEditModal.jsx';
import {
  LoadingSkeleton,
  LockedPeriodBanner,
} from '../../components/states/SystemStates.jsx';
import {
  CheckCircleIcon,
  DownloadIcon,
  PencilIcon,
  PlusIcon,
} from '../../components/ui/ActionIcons.jsx';
import NeuActionButton from '../../components/ui/NeuActionButton.jsx';
import SearchInput from '../../components/ui/SearchInput.jsx';
import SegmentedControl from '../../components/ui/SegmentedControl.jsx';
import { useDosenWorkspace } from '../../context/DosenWorkspaceContext.jsx';
import {
  RPS_STATUS_META,
  downloadRancanganRpsPdf,
  formatRpsDate,
  formatRpsWeight,
  getRancanganRps,
  submitRancanganRps,
} from '../../lib/rpsApi.js';

const LIST_STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'BELUM_DIISI', label: 'Belum Diisi' },
  { value: 'Draft', label: 'Draft' },
  { value: 'PROSES', label: 'Proses & Revisi' },
  { value: 'Disahkan', label: 'Disahkan' },
];

function getEffectiveStatusMeta(rps) {
  if (!rps?.tersimpan) {
    return {
      key: 'BELUM_DIISI',
      label: 'Belum Diisi',
      badgeClass: 'bg-[#FAF8F3] border-[#DDD6C7] text-[#566B70]',
    };
  }
  const meta = RPS_STATUS_META[rps.status_rps] || RPS_STATUS_META.Draft;
  return { key: rps.status_rps, ...meta };
}

function computeScheduleStats(pertemuan = []) {
  const covered = new Set();
  const assessedWeeks = new Set();
  let hasUts = false;
  let hasUas = false;
  for (const row of pertemuan) {
    if (row.tipe_pertemuan === 'UTS') hasUts = true;
    if (row.tipe_pertemuan === 'UAS') hasUas = true;
    const start = Number(row.minggu_mulai);
    const end = Number(row.minggu_selesai);
    const hasWeight = Number(row.bobot_penilaian ?? 0) > 0;
    for (let w = start; w <= end; w += 1) {
      covered.add(w);
      if (hasWeight) assessedWeeks.add(w);
    }
  }
  return {
    coveredWeeks: covered.size,
    assessedWeeksCount: assessedWeeks.size,
    unassessedWeeksCount: Math.max(0, covered.size - assessedWeeks.size),
    hasUts,
    hasUas,
  };
}

function RpsStatIcon({ name }) {
  const common = {
    viewBox: '0 0 20 20',
    className: 'w-[16px] h-[16px]',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.7',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
  };

  if (name === 'cpl') {
    return (
      <svg {...common}>
        <path d="M2.5 8 10 4.5 17.5 8 10 11.5 2.5 8Z" />
        <path d="M5.5 9.4v3.8c0 1.2 2 2.3 4.5 2.3s4.5-1.1 4.5-2.3V9.4" />
        <path d="M17.5 8v4.5" />
      </svg>
    );
  }
  if (name === 'cpmk') {
    return (
      <svg {...common}>
        <circle cx="10" cy="10" r="6.75" />
        <circle cx="10" cy="10" r="3.75" />
        <circle cx="10" cy="10" r="1.15" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (name === 'minggu') {
    return (
      <svg {...common}>
        <rect x="3" y="4.5" width="14" height="12.5" rx="2" />
        <path d="M3 8.5h14M6.75 2.75v3M13.25 2.75v3" />
      </svg>
    );
  }
  if (name === 'sub_cpmk') {
    return (
      <svg {...common}>
        <rect x="4.25" y="4" width="11.5" height="13" rx="1.8" />
        <path d="M7.5 4V3a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1" />
        <path d="m7.5 11.2 1.7 1.7 3.3-3.5" />
      </svg>
    );
  }
  if (name === 'bobot') {
    return (
      <svg {...common}>
        <circle cx="10" cy="10" r="6.75" />
        <path d="m7.25 12.75 5.5-5.5" />
        <circle cx="7.5" cy="7.5" r="0.9" fill="currentColor" stroke="none" />
        <circle cx="12.5" cy="12.5" r="0.9" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="7.75" cy="7.25" r="2.5" />
      <path d="M3.25 15.75c.5-2.2 2.25-3.5 4.5-3.5s4 1.3 4.5 3.5" />
      <circle cx="13.75" cy="8" r="1.9" />
      <path d="M13.25 12.5c1.6.15 2.9 1.15 3.5 3.25" />
    </svg>
  );
}

function ChecklistWarningIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="w-[12px] h-[12px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.95"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9.13 3.6a1 1 0 0 1 1.74 0l6.6 11.45A1 1 0 0 1 16.6 16.5H3.4a1 1 0 0 1-.87-1.45l6.6-11.45Z" />
      <path d="M10 7.75v3.6" />
      <circle cx="10" cy="13.9" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

function CollapsibleCard({
  title,
  badge,
  action,
  defaultOpen = true,
  children,
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="bg-white border border-[#E4DFD4] rounded-[12px] overflow-hidden">
      <div className="px-6 py-4 border-b border-[#EFECE4] flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="flex items-center gap-2.5 text-left cursor-pointer group"
        >
          <h2 className="text-[16.5px] font-semibold text-[#15333A] group-hover:text-[#1A5C4D] transition-colors">
            {title}
          </h2>
          {badge}
          <span
            aria-hidden="true"
            className={`text-[11px] text-[#7A8C90] transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          >
            ▾
          </span>
        </button>
        {action && <div className="flex items-center gap-2">{action}</div>}
      </div>
      {open && <div className="p-6 flex flex-col gap-5">{children}</div>}
    </section>
  );
}

export default function DosenRpsPage() {
  const { rancanganId } = useParams();
  const navigate = useNavigate();
  const { periodDesigns, selectedPeriod, loadingWorkspace } =
    useDosenWorkspace();

  // List view states
  const [rpsList, setRpsList] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Detail view states
  const [detailRps, setDetailRps] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  // Modals
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editInitialTab, setEditInitialTab] = useState('identitas');
  const [previewOpen, setPreviewOpen] = useState(false);

  const loadList = useCallback(async () => {
    if (rancanganId) return;
    if (periodDesigns.length === 0) {
      setRpsList([]);
      setLoadingList(false);
      return;
    }
    setLoadingList(true);
    setListError('');
    try {
      const results = await Promise.all(
        periodDesigns.map(async (design) => {
          try {
            return await getRancanganRps(design.id);
          } catch {
            return null;
          }
        }),
      );
      setRpsList(
        results
          .filter(Boolean)
          .sort((a, b) => (a.kode_mk || '').localeCompare(b.kode_mk || '')),
      );
    } catch (err) {
      setListError(err.message || 'Gagal memuat daftar RPS mata kuliah.');
    } finally {
      setLoadingList(false);
    }
  }, [periodDesigns, rancanganId]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const loadDetail = useCallback(async () => {
    if (!rancanganId) {
      setDetailRps(null);
      return;
    }
    setLoadingDetail(true);
    setDetailError('');
    try {
      const data = await getRancanganRps(rancanganId);
      setDetailRps(data);
    } catch (err) {
      setDetailError(err.message || 'Gagal memuat detail dokumen RPS.');
      setDetailRps(null);
    } finally {
      setLoadingDetail(false);
    }
  }, [rancanganId]);

  useEffect(() => {
    setFeedback('');
    setConfirmSubmit(false);
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (!previewOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setPreviewOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewOpen]);

  const openEditModal = (tab = 'identitas') => {
    setEditInitialTab(tab);
    setEditModalOpen(true);
  };

  const handleDownloadPdf = async (doc) => {
    if (!doc || !doc.tersimpan) return;
    setDetailError('');
    setDownloadingPdf(true);
    try {
      await downloadRancanganRpsPdf(doc.rancangan_id, doc.kode_mk);
    } catch (err) {
      setDetailError(err.message || 'Gagal mengunduh PDF RPS.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleSubmitApproval = async () => {
    if (!detailRps) return;
    setDetailError('');
    setFeedback('');
    setSubmitting(true);
    try {
      const submitted = await submitRancanganRps(detailRps.rancangan_id);
      setDetailRps(submitted);
      setConfirmSubmit(false);
      setFeedback('RPS berhasil diajukan ke Ketua Prodi untuk pengesahan.');
    } catch (err) {
      setDetailError(err.message || 'Gagal mengajukan RPS.');
    } finally {
      setSubmitting(false);
    }
  };

  // List KPI & filtering
  const listStats = useMemo(() => {
    let approved = 0;
    let inReview = 0;
    let draftOrEmpty = 0;
    for (const item of rpsList) {
      if (!item.tersimpan || item.status_rps === 'Draft') {
        draftOrEmpty += 1;
      } else if (item.status_rps === 'Disahkan') {
        approved += 1;
      } else {
        inReview += 1;
      }
    }
    return {
      total: rpsList.length,
      approved,
      inReview,
      draftOrEmpty,
    };
  }, [rpsList]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rpsList.filter((item) => {
      if (statusFilter === 'BELUM_DIISI' && item.tersimpan) return false;
      if (
        statusFilter === 'Draft' &&
        (!item.tersimpan || item.status_rps !== 'Draft')
      ) {
        return false;
      }
      if (
        statusFilter === 'PROSES' &&
        (!item.tersimpan ||
          (item.status_rps !== 'Diajukan' &&
            item.status_rps !== 'Perlu Revisi'))
      ) {
        return false;
      }
      if (
        statusFilter === 'Disahkan' &&
        (!item.tersimpan || item.status_rps !== 'Disahkan')
      ) {
        return false;
      }
      if (!q) return true;
      const kelasText = (item.kelas_pengguna || [])
        .map((k) => k.label)
        .join(' ')
        .toLowerCase();
      return (
        (item.kode_mk || '').toLowerCase().includes(q) ||
        (item.nama_mk || '').toLowerCase().includes(q) ||
        kelasText.includes(q)
      );
    });
  }, [rpsList, searchQuery, statusFilter]);

  // =========================================================================
  // DETAIL VIEW (/dosen/rps/:rancanganId)
  // =========================================================================
  if (rancanganId) {
    const statusMeta = detailRps ? getEffectiveStatusMeta(detailRps) : null;
    const scheduleStats = detailRps
      ? computeScheduleStats(detailRps.pertemuan)
      : {
          coveredWeeks: 0,
          assessedWeeksCount: 0,
          unassessedWeeksCount: 0,
          hasUts: false,
          hasUas: false,
        };
    const isSaved = Boolean(detailRps?.tersimpan);
    const effectiveWeight = Number(
      isSaved
        ? (detailRps?.total_bobot_pertemuan ?? 0)
        : (detailRps?.total_bobot_rancangan ?? 0),
    );
    const assessedMeetings = (detailRps?.pertemuan || []).filter(
      (row) => Number(row.bobot_penilaian ?? 0) > 0,
    );
    const syncedSubCpmks = (detailRps?.sub_cpmk_tersedia || []).filter(
      (sub) => Number(sub.bobot_total ?? 0) > 0,
    );
    const checklist = detailRps
      ? [
          {
            label: 'Identitas & Deskripsi MK terisi',
            done: isSaved && Boolean(detailRps.deskripsi_singkat?.trim()),
          },
          {
            label: 'Minimal 1 Pustaka Utama terisi',
            done: isSaved && (detailRps.pustaka_utama?.length || 0) > 0,
          },
          {
            label: 'Jadwal mencakup 16 minggu (termasuk UTS & UAS)',
            done:
              isSaved &&
              scheduleStats.coveredWeeks === 16 &&
              scheduleStats.hasUts &&
              scheduleStats.hasUas,
          },
          {
            label: 'Rancangan Penilaian siap (CPMK–CPL & bobot 100%)',
            done: Boolean(detailRps.rancangan_siap),
          },
        ]
      : [];

    return (
      <div className="w-full flex flex-col gap-6">
        {/* Top bar: Kembali + Breadcrumb + Status */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <Link
              to="/dosen/rps"
              className="h-[36px] px-3 rounded-[9px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[13px] font-medium text-[#15333A] inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <span aria-hidden="true">←</span>
              <span>Kembali</span>
            </Link>
            <div className="flex items-center gap-2 text-[12.5px] text-[#566B70] min-w-0">
              <Link to="/dosen/rps" className="hover:text-[#15333A] shrink-0">
                RPS
              </Link>
              <span aria-hidden="true">›</span>
              <span className="font-semibold text-[#15333A] truncate">
                {detailRps
                  ? `${detailRps.kode_mk} · ${detailRps.nama_mk}`
                  : 'Detail RPS'}
              </span>
            </div>
          </div>

          {statusMeta && (
            <span
              className={[
                'inline-flex items-center h-7 px-3 rounded-full border text-[12px] font-semibold shrink-0',
                statusMeta.badgeClass,
              ].join(' ')}
            >
              {statusMeta.label}
            </span>
          )}
        </div>

        <LockedPeriodBanner period={selectedPeriod} />

        {detailError && (
          <div
            role="alert"
            className="rounded-[10px] bg-[#FEF3F2] border border-[#FECDCA] px-4 py-3 text-[13px] text-[#B42318]"
          >
            {detailError}
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className="rounded-[10px] bg-[#E6F2EE] border border-[#C6DFD7] px-4 py-3 text-[13px] text-[#1A5C4D]"
          >
            {feedback}
          </div>
        )}

        {loadingDetail ? (
          <LoadingSkeleton variant="dashboard" />
        ) : !detailRps ? (
          <div className="bg-white border border-[#E4DFD4] rounded-[12px] p-8 flex flex-col items-start gap-3">
            <p className="text-[14px] font-medium text-[#15333A]">
              Dokumen RPS tidak ditemukan atau Anda tidak memiliki akses.
            </p>
            <Link
              to="/dosen/rps"
              className="h-[36px] px-3.5 rounded-[8px] bg-[#15333A] text-white text-[12.5px] font-semibold inline-flex items-center"
            >
              ← Kembali ke Daftar RPS
            </Link>
          </div>
        ) : (
          <>
            {/* Banner Catatan Revisi Kaprodi */}
            {detailRps.status_rps === 'Perlu Revisi' &&
              detailRps.catatan_revisi && (
                <div className="rounded-[10px] bg-[#F7EAE1] border border-[#E8B899] px-4 py-3.5 flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-[#9A4213]">
                    Catatan Revisi dari Ketua Program Studi
                  </span>
                  <p className="text-[13px] leading-[19px] text-[#7A3410] whitespace-pre-wrap">
                    {detailRps.catatan_revisi}
                  </p>
                </div>
              )}

            {/* Opsi A — Smart Preview Banner saat RPS belum pernah disimpan */}
            {!isSaved && (
              <div className="rounded-[12px] bg-[#FAF5EC] border border-[#E8D5B5] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-col gap-1 max-w-[720px]">
                  <span className="text-[13.5px] font-semibold text-[#8C4517]">
                    RPS Belum Disusun untuk Mata Kuliah Ini
                  </span>
                  <p className="text-[12.5px] leading-[19px] text-[#6B4A2E]">
                    Identitas mata kuliah, daftar CPL, CPMK, dan bobot penilaian
                    di bawah sudah ditarik otomatis dari Rancangan Penilaian.
                    Klik <strong>Buat RPS</strong> untuk melengkapi deskripsi,
                    pustaka, dan jadwal 16 minggu (kerangka awal sudah disiapkan
                    di dalam form).
                  </p>
                </div>
                {detailRps.dapat_diedit && (
                  <button
                    type="button"
                    onClick={() => openEditModal('identitas')}
                    className="loka-glass-btn-green h-[38px] px-4 rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <PlusIcon className="w-[14px] h-[14px]" />
                    <span>Mulai Buat RPS</span>
                  </button>
                )}
              </div>
            )}

            {/* Hero Card Header RPS + 6 Strip Statistik */}
            <section className="loka-glass-kpi p-6 flex flex-col gap-5">
              <div className="relative flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-[44px] h-[44px] rounded-[12px] bg-[#E6F2EE] border border-[#C6DFD7] text-[#15333A] inline-flex items-center justify-center shrink-0 mt-0.5">
                    <AnimatedNavIcon name="rps" active size={20} />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#566B70]">
                      Rencana Pembelajaran Semester
                    </span>
                    <h1 className="text-[24px] sm:text-[26px] font-bold leading-[32px] text-[#15333A] mt-0.5">
                      {detailRps.kode_mk} — {detailRps.nama_mk}
                    </h1>
                    <p className="text-[13px] text-[#566B70] mt-1">
                      {detailRps.prodi_jenjang} {detailRps.prodi_nama} ·{' '}
                      {detailRps.tahun_akademik} {detailRps.semester_periode} ·{' '}
                      {detailRps.sks} SKS · Semester {detailRps.semester_mk}
                    </p>
                  </div>
                </div>
              </div>

              {/* Strip 6 Mini-Statistik */}
              <div className="relative grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                <div className="rounded-[10px] bg-white/85 border border-[#E4DFD4] px-3 py-2.5 flex items-center gap-3 min-w-0">
                  <div className="w-[34px] h-[34px] rounded-[9px] bg-[#F4EFE6] border border-[#E8DFCE] text-[#15333A] inline-flex items-center justify-center shrink-0">
                    <RpsStatIcon name="cpl" />
                  </div>
                  <div className="min-w-0 flex flex-col">
                    <span className="text-[17px] font-bold leading-[22px] tabular-nums text-[#15333A]">
                      {detailRps.cpl_dibebankan.length}
                    </span>
                    <span className="text-[11px] font-medium leading-[15px] text-[#566B70] truncate">
                      CPL
                    </span>
                  </div>
                </div>

                <div className="rounded-[10px] bg-white/85 border border-[#E4DFD4] px-3 py-2.5 flex items-center gap-3 min-w-0">
                  <div className="w-[34px] h-[34px] rounded-[9px] bg-[#F4EFE6] border border-[#E8DFCE] text-[#15333A] inline-flex items-center justify-center shrink-0">
                    <RpsStatIcon name="cpmk" />
                  </div>
                  <div className="min-w-0 flex flex-col">
                    <span className="text-[17px] font-bold leading-[22px] tabular-nums text-[#15333A]">
                      {detailRps.cpmk.length}
                    </span>
                    <span className="text-[11px] font-medium leading-[15px] text-[#566B70] truncate">
                      CPMK
                    </span>
                  </div>
                </div>

                <div className="rounded-[10px] bg-white/85 border border-[#E4DFD4] px-3 py-2.5 flex items-center gap-3 min-w-0">
                  <div className="w-[34px] h-[34px] rounded-[9px] bg-[#F4EFE6] border border-[#E8DFCE] text-[#15333A] inline-flex items-center justify-center shrink-0">
                    <RpsStatIcon name="minggu" />
                  </div>
                  <div className="min-w-0 flex flex-col">
                    <span className="text-[17px] font-bold leading-[22px] tabular-nums text-[#15333A]">
                      {isSaved ? `${scheduleStats.coveredWeeks}/16` : '0/16'}
                    </span>
                    <span className="text-[11px] font-medium leading-[15px] text-[#566B70] truncate">
                      Minggu
                    </span>
                  </div>
                </div>

                <div className="rounded-[10px] bg-white/85 border border-[#E4DFD4] px-3 py-2.5 flex items-center gap-3 min-w-0">
                  <div className="w-[34px] h-[34px] rounded-[9px] bg-[#F4EFE6] border border-[#E8DFCE] text-[#15333A] inline-flex items-center justify-center shrink-0">
                    <RpsStatIcon name="sub_cpmk" />
                  </div>
                  <div className="min-w-0 flex flex-col">
                    <span className="text-[17px] font-bold leading-[22px] tabular-nums text-[#15333A]">
                      {detailRps.sub_cpmk_tersedia.length}
                    </span>
                    <span className="text-[11px] font-medium leading-[15px] text-[#566B70] truncate">
                      Sub-CPMK
                    </span>
                  </div>
                </div>

                <div className="rounded-[10px] bg-white/85 border border-[#E4DFD4] px-3 py-2.5 flex items-center gap-3 min-w-0">
                  <div
                    className={[
                      'w-[34px] h-[34px] rounded-[9px] border inline-flex items-center justify-center shrink-0',
                      Math.abs(effectiveWeight - 100) < 0.01
                        ? 'bg-[#E6F2EE] border-[#C6DFD7] text-[#1A5C4D]'
                        : 'bg-[#FAF5EC] border-[#E8D5B5] text-[#8C4517]',
                    ].join(' ')}
                  >
                    <RpsStatIcon name="bobot" />
                  </div>
                  <div className="min-w-0 flex flex-col">
                    <span className="text-[17px] font-bold leading-[22px] tabular-nums text-[#15333A]">
                      {formatRpsWeight(effectiveWeight)}
                    </span>
                    <span className="text-[11px] font-medium leading-[15px] text-[#566B70] truncate">
                      Total Bobot
                    </span>
                  </div>
                </div>

                <div
                  title={(detailRps.kelas_pengguna || [])
                    .map((k) => k.label)
                    .join(', ')}
                  className="rounded-[10px] bg-white/85 border border-[#E4DFD4] px-3 py-2.5 flex items-center gap-3 min-w-0"
                >
                  <div className="w-[34px] h-[34px] rounded-[9px] bg-[#F4EFE6] border border-[#E8DFCE] text-[#15333A] inline-flex items-center justify-center shrink-0">
                    <RpsStatIcon name="kelas" />
                  </div>
                  <div className="min-w-0 flex flex-col">
                    <span className="text-[14.5px] font-bold leading-[22px] text-[#15333A] truncate">
                      {(detailRps.kelas_pengguna || [])
                        .map((k) => k.label)
                        .join(', ') || '—'}
                    </span>
                    <span className="text-[11px] font-medium leading-[15px] text-[#566B70] truncate">
                      Kelas Pengguna
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                {detailRps.dapat_diedit && (
                  <NeuActionButton
                    icon={isSaved ? <PencilIcon /> : <PlusIcon />}
                    onClick={() => openEditModal('identitas')}
                  >
                    {isSaved ? 'Edit RPS' : 'Buat RPS'}
                  </NeuActionButton>
                )}

                <button
                  type="button"
                  disabled={!isSaved || downloadingPdf}
                  title={
                    isSaved
                      ? 'Unduh dokumen PDF resmi PNL'
                      : 'Simpan draft RPS terlebih dahulu untuk mengunduh PDF'
                  }
                  onClick={() => handleDownloadPdf(detailRps)}
                  className="h-[40px] px-4 rounded-[10px] bg-white border border-[#E4DFD4] hover:border-[#15333A] hover:bg-[#FAF8F3] text-[13px] font-semibold text-[#15333A] inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <DownloadIcon />
                  <span>{downloadingPdf ? 'Mengunduh...' : 'Unduh PDF'}</span>
                </button>

                {isSaved && (
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    className="h-[40px] px-4 rounded-[10px] bg-white border border-[#E4DFD4] hover:border-[#15333A] hover:bg-[#FAF8F3] text-[13px] font-medium text-[#334B51] inline-flex items-center cursor-pointer transition-colors"
                  >
                    Preview Dokumen Resmi
                  </button>
                )}
              </div>

              {isSaved && detailRps.dapat_diajukan && !confirmSubmit && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmSubmit(true)}
                  className="loka-glass-btn-green h-[40px] px-4 rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircleIcon />
                  <span>Ajukan Pengesahan</span>
                </button>
              )}
            </div>

            {confirmSubmit && (
              <div className="rounded-[10px] bg-[#E6F2EE] border border-[#B8DCD0] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[13px] text-[#15333A]">
                  Ajukan dokumen RPS <strong>{detailRps.kode_mk}</strong> ke
                  Ketua Program Studi untuk pengesahan? Selama menunggu
                  pengesahan, dokumen bersifat read-only.
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmSubmit(false)}
                    className="h-[34px] px-3 rounded-[8px] border border-[#C6DFD7] bg-white text-[12.5px] font-medium text-[#334B51] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmitApproval}
                    className="h-[34px] px-3.5 rounded-[8px] bg-[#15333A] hover:bg-[#193A40] text-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Mengajukan...' : 'Ya, Ajukan Sekarang'}
                  </button>
                </div>
              </div>
            )}

            {/* Grid 2 Kolom Utama */}
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-6 items-start">
              {/* KOLOM KIRI */}
              <div className="flex flex-col gap-6">
                {/* 1. Informasi Mata Kuliah */}
                <CollapsibleCard
                  title="Informasi Mata Kuliah"
                  badge={
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#E6F2EE] text-[#1A5C4D] text-[11px] font-semibold">
                      {detailRps.sks} SKS
                    </span>
                  }
                  action={
                    detailRps.dapat_diedit && (
                      <button
                        type="button"
                        onClick={() => openEditModal('identitas')}
                        className="h-[30px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] text-[12px] font-medium text-[#334B51] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <PencilIcon className="w-[13px] h-[13px]" />
                        <span>Edit</span>
                      </button>
                    )
                  }
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-4 text-[13px]">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#7A8C90]">
                        Kode MK
                      </p>
                      <p className="font-mono font-semibold text-[#15333A] mt-0.5">
                        {detailRps.kode_mk}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#7A8C90]">
                        Nama Mata Kuliah
                      </p>
                      <p className="font-semibold text-[#15333A] mt-0.5">
                        {detailRps.nama_mk}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#7A8C90]">
                        Bobot &amp; Jenis
                      </p>
                      <p className="font-medium text-[#15333A] mt-0.5">
                        {detailRps.sks} SKS
                        {detailRps.jam_per_minggu
                          ? ` (${detailRps.jam_per_minggu} jam/mgg)`
                          : ''}{' '}
                        · {detailRps.jenis_mk}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#7A8C90]">
                        Semester
                      </p>
                      <p className="font-medium text-[#15333A] mt-0.5">
                        Semester {detailRps.semester_mk}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#7A8C90]">
                        Program Studi
                      </p>
                      <p className="font-medium text-[#15333A] mt-0.5">
                        {detailRps.prodi_jenjang} {detailRps.prodi_nama}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#7A8C90]">
                        Tahun Akademik
                      </p>
                      <p className="font-medium text-[#15333A] mt-0.5">
                        {detailRps.tahun_akademik} {detailRps.semester_periode}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#7A8C90]">
                        Dosen Pengampu
                      </p>
                      <p className="font-medium text-[#15333A] mt-0.5">
                        {detailRps.dosen_nama}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#7A8C90]">
                        Rumpun MK / Kode Dokumen
                      </p>
                      <p className="font-medium text-[#15333A] mt-0.5">
                        {detailRps.rumpun_mk || '—'}
                        {detailRps.kode_dokumen
                          ? ` · ${detailRps.kode_dokumen}`
                          : ''}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#7A8C90]">
                        MK Prasyarat
                      </p>
                      <p className="font-medium text-[#15333A] mt-0.5">
                        {detailRps.mata_kuliah_syarat || 'Tidak ada'}
                      </p>
                    </div>
                  </div>

                  {/* Deskripsi Singkat */}
                  <div className="rounded-[10px] bg-[#FAF8F3] border border-[#EFECE4] p-4 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[#566B70]">
                        Deskripsi Singkat Mata Kuliah
                      </span>
                      {detailRps.dapat_diedit &&
                        !detailRps.deskripsi_singkat && (
                          <button
                            type="button"
                            onClick={() => openEditModal('deskripsi')}
                            className="text-[12px] font-semibold text-[#15333A] hover:underline cursor-pointer"
                          >
                            + Isi Deskripsi
                          </button>
                        )}
                    </div>
                    {detailRps.deskripsi_singkat ? (
                      <p className="text-[13px] leading-[20px] text-[#15333A] whitespace-pre-wrap">
                        {detailRps.deskripsi_singkat}
                      </p>
                    ) : (
                      <p className="text-[12.5px] italic text-[#7A8C90]">
                        Deskripsi mata kuliah belum diisi.
                      </p>
                    )}
                  </div>

                  {/* Bahan Kajian & Pustaka */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-[10px] bg-[#FAF8F3] border border-[#EFECE4] p-4 flex flex-col gap-2">
                      <span className="text-[12px] font-semibold text-[#566B70]">
                        Bahan Kajian ({detailRps.bahan_kajian?.length || 0})
                      </span>
                      {(detailRps.bahan_kajian || []).length === 0 ? (
                        <p className="text-[12.5px] italic text-[#7A8C90]">
                          Belum ada bahan kajian dicatat.
                        </p>
                      ) : (
                        <ol className="list-decimal pl-4 space-y-1 text-[12.5px] text-[#334B51]">
                          {detailRps.bahan_kajian.map((item, idx) => (
                            <li key={`${idx}-${item.slice(0, 12)}`}>{item}</li>
                          ))}
                        </ol>
                      )}
                    </div>

                    <div className="rounded-[10px] bg-[#FAF8F3] border border-[#EFECE4] p-4 flex flex-col gap-2">
                      <span className="text-[12px] font-semibold text-[#566B70]">
                        Pustaka Utama &amp; Pendukung (
                        {(detailRps.pustaka_utama?.length || 0) +
                          (detailRps.pustaka_pendukung?.length || 0)}
                        )
                      </span>
                      {(detailRps.pustaka_utama || []).length === 0 &&
                      (detailRps.pustaka_pendukung || []).length === 0 ? (
                        <p className="text-[12.5px] italic text-[#7A8C90]">
                          Belum ada daftar pustaka.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-2 text-[12.5px] text-[#334B51]">
                          {(detailRps.pustaka_utama || []).length > 0 && (
                            <div>
                              <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#1A5C4D]">
                                Utama
                              </span>
                              <ol className="list-decimal pl-4 space-y-1 mt-1">
                                {detailRps.pustaka_utama.map((item, idx) => (
                                  <li key={`u-${idx}`}>{item}</li>
                                ))}
                              </ol>
                            </div>
                          )}
                          {(detailRps.pustaka_pendukung || []).length > 0 && (
                            <div>
                              <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#566B70]">
                                Pendukung
                              </span>
                              <ol className="list-decimal pl-4 space-y-1 mt-1">
                                {detailRps.pustaka_pendukung.map(
                                  (item, idx) => (
                                    <li key={`p-${idx}`}>{item}</li>
                                  ),
                                )}
                              </ol>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </CollapsibleCard>

                {/* 2. Capaian Pembelajaran (CPL & CPMK) */}
                <CollapsibleCard
                  title="Capaian Pembelajaran (CPL & CPMK)"
                  badge={
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#FAF8F3] border border-[#E4DFD4] text-[#566B70] text-[11px] font-semibold">
                      Sinkron otomatis
                    </span>
                  }
                  action={
                    <Link
                      to={`/dosen/rancangan/${detailRps.rancangan_id}`}
                      className="text-[12px] font-semibold text-[#15333A] hover:underline"
                    >
                      Kelola di Rancangan Penilaian →
                    </Link>
                  }
                >
                  <div className="flex flex-col gap-3">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#566B70]">
                      CPL Dibebankan pada Mata Kuliah (
                      {detailRps.cpl_dibebankan.length})
                    </span>
                    {detailRps.cpl_dibebankan.length === 0 ? (
                      <p className="text-[12.5px] text-[#7A8C90]">
                        Belum ada CPL yang dibebankan pada kurikulum mata kuliah
                        ini.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#EFECE4] rounded-[10px] border border-[#EFECE4] bg-[#FAF8F3]/60">
                        {detailRps.cpl_dibebankan.map((cpl) => (
                          <div
                            key={cpl.id}
                            className="px-4 py-2.5 flex items-start gap-3 text-[12.5px]"
                          >
                            <span className="font-mono font-semibold text-[#15333A] w-[72px] shrink-0">
                              {cpl.kode_cpl}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#E6F2EE] text-[#1A5C4D] text-[11px] font-semibold shrink-0">
                              {cpl.kategori}
                            </span>
                            <p className="text-[#334B51] leading-[18px]">
                              {cpl.deskripsi}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-3">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#566B70]">
                      CPMK &amp; Sub-CPMK ({detailRps.cpmk.length} CPMK)
                    </span>
                    {detailRps.cpmk.length === 0 ? (
                      <p className="text-[12.5px] text-[#7A8C90]">
                        Belum ada CPMK pada rancangan penilaian. Susun CPMK di
                        menu Rancangan Penilaian terlebih dahulu.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {detailRps.cpmk.map((cpmk) => (
                          <div
                            key={cpmk.id}
                            className="rounded-[10px] border border-[#E4DFD4] bg-white p-4 flex flex-col gap-2.5"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <p className="text-[13.5px] font-semibold text-[#15333A]">
                                <span className="font-mono">
                                  {cpmk.kode_cpmk}
                                </span>{' '}
                                <span className="font-normal text-[#334B51]">
                                  {cpmk.deskripsi}
                                </span>
                              </p>
                              <div className="flex flex-wrap gap-1 shrink-0">
                                {(cpmk.kode_cpl_list || []).map((code) => (
                                  <span
                                    key={code}
                                    className="px-2 py-0.5 rounded bg-[#E6F2EE] text-[#1A5C4D] text-[11px] font-semibold"
                                  >
                                    {code}
                                  </span>
                                ))}
                              </div>
                            </div>

                            {cpmk.sub_cpmk.length > 0 && (
                              <div className="pl-3 border-l-2 border-[#EFECE4] flex flex-col gap-1.5">
                                {cpmk.sub_cpmk.map((sub) => (
                                  <div
                                    key={sub.id}
                                    className="flex items-start justify-between gap-3 text-[12.5px]"
                                  >
                                    <span className="text-[#334B51]">
                                      <strong className="font-mono text-[#15333A]">
                                        {sub.kode_sub}
                                      </strong>{' '}
                                      {sub.deskripsi}
                                    </span>
                                    <span className="font-semibold tabular-nums text-[#566B70] shrink-0">
                                      {formatRpsWeight(sub.bobot_total)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CollapsibleCard>

                {/* 3. Rencana Pembelajaran Mingguan (1–16) */}
                <CollapsibleCard
                  title="Rencana Pembelajaran Mingguan"
                  badge={
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#FAF8F3] border border-[#E4DFD4] text-[#566B70] text-[11px] font-semibold tabular-nums">
                      {isSaved ? `${scheduleStats.coveredWeeks}/16 Minggu` : 'Belum disusun'}
                    </span>
                  }
                  action={
                    detailRps.dapat_diedit && (
                      <button
                        type="button"
                        onClick={() => openEditModal('jadwal')}
                        className="h-[30px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] text-[12px] font-medium text-[#334B51] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <PencilIcon className="w-[13px] h-[13px]" />
                        <span>{isSaved ? 'Edit Jadwal' : 'Susun Jadwal'}</span>
                      </button>
                    )
                  }
                >
                  {!isSaved ? (
                    <div className="rounded-[10px] border border-dashed border-[#D5CEBF] bg-[#FAF8F3]/70 p-6 flex flex-col items-center text-center gap-2.5">
                      <p className="text-[13.5px] font-semibold text-[#15333A]">
                        Jadwal 16 Minggu Belum Disimpan
                      </p>
                      <p className="text-[12.5px] text-[#566B70] max-w-[460px]">
                        Kerangka awal minggu 1–16 (termasuk UTS Minggu 8 &amp;
                        UAS Minggu 16) sudah disiapkan otomatis dari Sub-CPMK
                        Anda. Buka form editor untuk melengkapi materi dan
                        menyimpan RPS.
                      </p>
                      {detailRps.dapat_diedit && (
                        <button
                          type="button"
                          onClick={() => openEditModal('jadwal')}
                          className="mt-1 h-[36px] px-4 rounded-[9px] bg-[#15333A] hover:bg-[#193A40] text-white text-[12.5px] font-semibold cursor-pointer"
                        >
                          Susun Jadwal 16 Minggu →
                        </button>
                      )}
                    </div>
                  ) : detailRps.pertemuan.length === 0 ? (
                    <p className="text-[13px] text-[#566B70]">
                      Belum ada baris pertemuan pada dokumen RPS ini.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {detailRps.pertemuan.map((row) => (
                        <div
                          key={row.id || `${row.urutan}-${row.minggu_mulai}`}
                          className="rounded-[10px] border border-[#E4DFD4] bg-[#FAF8F3]/50 p-4 flex flex-col gap-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={[
                                  'px-2.5 py-0.5 rounded-[6px] text-[11.5px] font-semibold tabular-nums',
                                  row.tipe_pertemuan === 'UTS'
                                    ? 'bg-[#EBF3F7] text-[#1E4D6B]'
                                    : row.tipe_pertemuan === 'UAS'
                                      ? 'bg-[#F7EAE1] text-[#9A4213]'
                                      : 'bg-[#E6F2EE] text-[#1A5C4D]',
                                ].join(' ')}
                              >
                                Minggu {row.minggu_label}
                              </span>
                              {row.kode_sub && (
                                <span className="px-2 py-0.5 rounded-[6px] bg-white border border-[#E4DFD4] font-mono text-[11px] font-semibold text-[#15333A]">
                                  {row.kode_sub}
                                </span>
                              )}
                              {row.tipe_pertemuan !== 'Reguler' && (
                                <span className="text-[11.5px] font-semibold text-[#566B70]">
                                  {row.tipe_pertemuan}
                                </span>
                              )}
                            </div>

                            <span
                              className={[
                                'px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold tabular-nums',
                                Number(row.bobot_penilaian) > 0
                                  ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                                  : 'bg-[#EFECE4] text-[#566B70]',
                              ].join(' ')}
                            >
                              Bobot {formatRpsWeight(row.bobot_penilaian)}
                            </span>
                          </div>

                          <p className="text-[13.5px] font-semibold text-[#15333A]">
                            {row.kemampuan_akhir_tampil || '—'}
                          </p>

                          {row.materi_pembelajaran && (
                            <p className="text-[12.5px] leading-[19px] text-[#334B51]">
                              <strong className="text-[#566B70] font-medium">
                                Materi:
                              </strong>{' '}
                              {row.materi_pembelajaran}
                            </p>
                          )}

                          {(row.metode_scl || []).length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {row.metode_scl.map((method) => (
                                <span
                                  key={method}
                                  className="px-2 py-0.5 rounded-[6px] bg-white border border-[#E4DFD4] text-[11px] font-medium text-[#334B51]"
                                >
                                  {method}
                                </span>
                              ))}
                            </div>
                          )}

                          {(row.indikator || []).length > 0 && (
                            <ul className="list-disc pl-4 space-y-0.5 text-[12px] text-[#566B70]">
                              {row.indikator.map((ind, idx) => (
                                <li key={`${idx}-${ind.slice(0, 10)}`}>
                                  {ind}
                                </li>
                              ))}
                            </ul>
                          )}

                          {(row.kriteria_bentuk ||
                            row.estimasi_waktu ||
                            row.media_daring) && (
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 border-t border-[#EFECE4] text-[11.5px] text-[#566B70]">
                              {row.kriteria_bentuk && (
                                <span>Kriteria: {row.kriteria_bentuk}</span>
                              )}
                              {row.estimasi_waktu && (
                                <span>Waktu: {row.estimasi_waktu}</span>
                              )}
                              {row.media_daring && (
                                <span>Media: {row.media_daring}</span>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CollapsibleCard>
              </div>

              {/* KOLOM KANAN (STICKY) */}
              <div className="xl:sticky xl:top-6 flex flex-col gap-5">
                {/* Kartu Rencana Penilaian (terinspirasi kolom kanan referensi) */}
                <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[16px] font-semibold text-[#15333A]">
                      Rencana Penilaian
                    </h2>
                    <span
                      className={[
                        'px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold tabular-nums',
                        effectiveWeight === 100
                          ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                          : 'bg-[#F7EAE1] text-[#9A4213]',
                      ].join(' ')}
                    >
                      {formatRpsWeight(effectiveWeight)}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="text-[#566B70]">Total Bobot</span>
                      <span className="font-semibold tabular-nums text-[#15333A]">
                        {formatRpsWeight(effectiveWeight)}
                      </span>
                    </div>
                    <div className="h-[7px] w-full rounded-full bg-[#EFECE4] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1A5C4D] transition-all"
                        style={{
                          width: `${Math.min(100, Math.max(0, effectiveWeight))}%`,
                        }}
                      />
                    </div>
                  </div>

                  {isSaved ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-[10px] bg-[#E6F2EE]/70 border border-[#C6DFD7] p-3 text-center">
                        <div className="text-[20px] font-bold tabular-nums text-[#1A5C4D]">
                          {scheduleStats.assessedWeeksCount}
                        </div>
                        <div className="text-[11px] font-medium text-[#1A5C4D]">
                          Minggu dengan Penilaian
                        </div>
                      </div>
                      <div className="rounded-[10px] bg-[#FAF8F3] border border-[#E4DFD4] p-3 text-center">
                        <div className="text-[20px] font-bold tabular-nums text-[#334B51]">
                          {scheduleStats.unassessedWeeksCount}
                        </div>
                        <div className="text-[11px] font-medium text-[#566B70]">
                          Minggu Materi
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-[10px] bg-[#E6F2EE]/70 border border-[#C6DFD7] p-3 text-center">
                        <div className="text-[20px] font-bold tabular-nums text-[#1A5C4D]">
                          {detailRps.cpmk.length}
                        </div>
                        <div className="text-[11px] font-medium text-[#1A5C4D]">
                          CPMK Rancangan
                        </div>
                      </div>
                      <div className="rounded-[10px] bg-[#FAF8F3] border border-[#E4DFD4] p-3 text-center">
                        <div className="text-[20px] font-bold tabular-nums text-[#334B51]">
                          {detailRps.sub_cpmk_tersedia.length}
                        </div>
                        <div className="text-[11px] font-medium text-[#566B70]">
                          Sub-CPMK Siap Taut
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col gap-2 max-h-[340px] overflow-y-auto pr-0.5">
                    {isSaved ? (
                      assessedMeetings.length === 0 ? (
                        <p className="text-[12px] text-[#7A8C90]">
                          Belum ada blok minggu yang memiliki bobot penilaian.
                        </p>
                      ) : (
                        assessedMeetings.map((row) => (
                          <div
                            key={row.id || row.urutan}
                            className="rounded-[9px] bg-[#FAF8F3] border border-[#EFECE4] p-3 flex items-start justify-between gap-2.5"
                          >
                            <div className="min-w-0">
                              <p className="text-[12.5px] font-medium text-[#15333A] line-clamp-2 leading-[17px]">
                                {row.kemampuan_akhir_tampil}
                              </p>
                              <span className="text-[11px] text-[#566B70] mt-0.5 inline-block">
                                Minggu {row.minggu_label}
                                {row.kode_sub ? ` · ${row.kode_sub}` : ''}
                              </span>
                            </div>
                            <span className="px-2 py-0.5 rounded-[6px] bg-white border border-[#E4DFD4] text-[11.5px] font-semibold tabular-nums text-[#15333A] shrink-0">
                              {formatRpsWeight(row.bobot_penilaian)}
                            </span>
                          </div>
                        ))
                      )
                    ) : syncedSubCpmks.length === 0 ? (
                      <p className="text-[12px] text-[#7A8C90]">
                        Belum ada bobot instrumen pada Rancangan Penilaian.
                      </p>
                    ) : (
                      syncedSubCpmks.map((sub) => (
                        <div
                          key={sub.id}
                          className="rounded-[9px] bg-[#FAF8F3] border border-[#EFECE4] p-3 flex items-start justify-between gap-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-[12.5px] font-medium text-[#15333A] line-clamp-2 leading-[17px]">
                              {sub.deskripsi}
                            </p>
                            <span className="text-[11px] font-mono text-[#566B70] mt-0.5 inline-block">
                              {sub.kode_sub} · {sub.kode_cpmk}
                            </span>
                          </div>
                          <span className="px-2 py-0.5 rounded-[6px] bg-white border border-[#E4DFD4] text-[11.5px] font-semibold tabular-nums text-[#15333A] shrink-0">
                            {formatRpsWeight(sub.bobot_total)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* Kartu Kelengkapan & Pengesahan */}
                <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-5 flex flex-col gap-3.5">
                  <h2 className="text-[16px] font-semibold text-[#15333A]">
                    Kelengkapan &amp; Pengesahan
                  </h2>

                  <ul className="flex flex-col gap-2.5">
                    {checklist.map((item) => (
                      <li
                        key={item.label}
                        className="flex items-start gap-2.5 text-[12.5px]"
                      >
                        <span
                          className={[
                            'w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0 mt-[1px]',
                            item.done
                              ? 'bg-[#E6F2EE] text-[#1A5C4D] text-[11px] font-bold'
                              : 'bg-[#FBF3DA] border border-[#EED89A] text-[#9A6B10]',
                          ].join(' ')}
                        >
                          {item.done ? '✓' : <ChecklistWarningIcon />}
                        </span>
                        <span
                          className={
                            item.done
                              ? 'text-[#15333A] leading-[20px]'
                              : 'text-[#7C560D] font-medium leading-[20px]'
                          }
                        >
                          {item.label}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-3 border-t border-[#EFECE4] text-[12px] text-[#566B70] flex flex-col gap-1">
                    {detailRps.status_rps === 'Disahkan' ? (
                      <>
                        <span className="font-semibold text-[#1A5C4D]">
                          Disahkan oleh {detailRps.disahkan_oleh_nama || 'Kaprodi'}
                        </span>
                        <span>
                          Tanggal pengesahan:{' '}
                          {formatRpsDate(detailRps.disahkan_pada)}
                        </span>
                      </>
                    ) : isSaved ? (
                      <span>
                        Terakhir diperbarui:{' '}
                        {formatRpsDate(detailRps.diperbarui_pada)}
                      </span>
                    ) : (
                      <span>Belum pernah disimpan sebagai dokumen RPS.</span>
                    )}
                  </div>
                </section>
              </div>
            </div>
          </>
        )}

        {/* Popup Modal Editor RPS */}
        <RpsEditModal
          open={editModalOpen}
          rps={detailRps}
          initialTab={editInitialTab}
          onClose={() => setEditModalOpen(false)}
          onSaved={(savedDoc) => {
            setDetailRps(savedDoc);
            setFeedback('Dokumen RPS berhasil disimpan.');
          }}
        />

        {/* Modal Preview Dokumen Resmi Siap Print */}
        {previewOpen && detailRps && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-rps-preview-title"
            onClick={() => setPreviewOpen(false)}
            className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[1160px] max-h-[92vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-4"
            >
              <div className="rps-no-print flex items-start justify-between gap-4">
                <div>
                  <h2
                    id="modal-rps-preview-title"
                    className="text-[18px] font-semibold text-[#15333A]"
                  >
                    Preview Dokumen Resmi RPS · {detailRps.kode_mk}
                  </h2>
                  <p className="text-[12.5px] text-[#566B70] mt-0.5">
                    Format resmi Kurikulum TI 2024 PNL (A4 Landscape).
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Tutup preview"
                  onClick={() => setPreviewOpen(false)}
                  className="w-8 h-8 rounded-[8px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>

              <RpsDocumentView
                rps={detailRps}
                onDownloadPdf={() => handleDownloadPdf(detailRps)}
                downloadingPdf={downloadingPdf}
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // LIST VIEW (/dosen/rps)
  // =========================================================================
  return (
    <div className="w-full flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
          Rencana Pembelajaran Semester (RPS)
        </h1>
        <p className="text-[14px] text-[#566B70] mt-2">
          Pilih mata kuliah yang Anda ampu pada periode terpilih untuk melihat,
          menyusun, mengunduh PDF, atau mengajukan pengesahan dokumen RPS.
        </p>
      </div>

      <LockedPeriodBanner period={selectedPeriod} />

      {/* 4 Kartu KPI Glassmorphism */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Total Mata Kuliah
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loadingWorkspace || loadingList ? '…' : listStats.total}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            {selectedPeriod
              ? `${selectedPeriod.tahun_akademik} ${selectedPeriod.semester}`
              : 'Periode terpilih'}
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            RPS Disahkan
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#1A5C4D]">
            {loadingWorkspace || loadingList ? '…' : listStats.approved}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Telah disetujui Ketua Prodi
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Menunggu / Revisi
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loadingWorkspace || loadingList ? '…' : listStats.inReview}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Menunggu pengesahan atau perbaikan
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Belum Diisi / Draft
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loadingWorkspace || loadingList ? '…' : listStats.draftOrEmpty}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Perlu dilengkapi &amp; diajukan
          </span>
        </div>
      </div>

      {listError && (
        <div
          role="alert"
          className="rounded-[10px] bg-[#FEF3F2] border border-[#FECDCA] px-4 py-3 text-[13px] text-[#B42318]"
        >
          {listError}
        </div>
      )}

      {loadingWorkspace || loadingList ? (
        <LoadingSkeleton variant="table" />
      ) : (
        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[17px] font-semibold text-[#15333A]">
              Daftar RPS Mata Kuliah
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <SegmentedControl
                ariaLabel="Filter status RPS"
                variant="light"
                size="sm"
                value={statusFilter}
                onChange={setStatusFilter}
                options={LIST_STATUS_FILTER_OPTIONS}
              />
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Cari kode, nama MK, kelas..."
                ariaLabel="Cari mata kuliah RPS"
                className="w-[230px]"
              />
            </div>
          </div>

          {rpsList.length === 0 ? (
            <p className="py-6 text-[13px] text-[#566B70]">
              Anda belum memiliki penugasan mata kuliah pada periode ini.
            </p>
          ) : filteredList.length === 0 ? (
            <p className="py-6 text-[13px] text-[#566B70]">
              Tidak ada mata kuliah yang cocok dengan filter saat ini.
            </p>
          ) : (
            <div className="divide-y divide-[#EFECE4]">
              {filteredList.map((item) => {
                const statusMeta = getEffectiveStatusMeta(item);
                const stats = computeScheduleStats(item.pertemuan);
                const kelasLabels = (item.kelas_pengguna || [])
                  .map((k) => k.label)
                  .join(', ');
                return (
                  <div
                    key={item.rancangan_id}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(`/dosen/rps/${item.rancangan_id}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/dosen/rps/${item.rancangan_id}`);
                      }
                    }}
                    className="py-4 px-2 -mx-2 rounded-[10px] hover:bg-[#FAF8F3] transition-colors cursor-pointer flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[12px] font-semibold text-[#CC6E38]">
                          {item.kode_mk}
                        </span>
                        <span className="text-[15px] font-semibold text-[#15333A]">
                          {item.nama_mk}
                        </span>
                        <span
                          className={[
                            'inline-flex items-center h-6 px-2.5 rounded-full border text-[11px] font-semibold',
                            statusMeta.badgeClass,
                          ].join(' ')}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#566B70]">
                        <span>
                          {item.sks} SKS · Semester {item.semester_mk}
                        </span>
                        {kelasLabels && <span>· Kelas {kelasLabels}</span>}
                        <span>
                          · {item.cpl_dibebankan.length} CPL ·{' '}
                          {item.cpmk.length} CPMK ·{' '}
                          {item.tersimpan ? `${stats.coveredWeeks}/16` : '0/16'}{' '}
                          Minggu
                        </span>
                        <span className="tabular-nums">
                          · Bobot{' '}
                          {formatRpsWeight(
                            item.tersimpan
                              ? item.total_bobot_pertemuan
                              : item.total_bobot_rancangan,
                          )}
                        </span>
                      </div>

                      {item.status_rps === 'Perlu Revisi' &&
                        item.catatan_revisi && (
                          <p className="text-[12px] text-[#9A4213] line-clamp-1 mt-0.5">
                            Revisi: {item.catatan_revisi}
                          </p>
                        )}
                    </div>

                    <span className="text-[12.5px] font-semibold text-[#15333A] shrink-0">
                      {item.tersimpan ? 'Lihat RPS →' : 'Buat RPS →'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
