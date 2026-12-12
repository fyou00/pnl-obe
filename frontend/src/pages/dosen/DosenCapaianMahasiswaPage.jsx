import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import RadarCapaianChart, {
  formatIndonesianPercent,
} from '../../components/dashboard/RadarCapaianChart.jsx';
import {
  LoadingSkeleton,
  LockedPeriodBanner,
} from '../../components/states/SystemStates.jsx';
import SearchInput from '../../components/ui/SearchInput.jsx';
import SegmentedControl from '../../components/ui/SegmentedControl.jsx';
import UnderlineTabs from '../../components/ui/UnderlineTabs.jsx';
import { useDosenWorkspace } from '../../context/DosenWorkspaceContext.jsx';
import { getKelasMkCapaian, getKelasMkNilai } from '../../lib/adminApi.js';
import {
  getKelasMkPesertaDetail,
  getKelasRancangan,
} from '../../lib/dosenApi.js';
import {
  cancelClassFollowup,
  createClassFollowup,
  listClassFollowups,
  reviewClassFollowup,
} from '../../lib/followupApi.js';
import {
  getGradeBadgeClass,
  getGradeLetter,
  getInstrumentKindMeta,
} from '../../lib/gradeScale.js';

const THRESHOLD_PCT = 65;

const KIND_ORDER = {
  Tugas: 0,
  Kuis: 1,
  UTS: 2,
  UAS: 3,
};

const CHART_KIND_OPTIONS = [
  { value: 'CPMK', label: 'CPMK' },
  { value: 'CPL', label: 'CPL' },
];

const LIST_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'NEEDS_ATTENTION', label: 'Perlu Perhatian' },
  { value: 'IN_PROGRESS', label: 'Dalam Perbaikan' },
  { value: 'COMPLETE', label: 'Lengkap' },
];

const NODE_KIND_ORDER = {
  'Sub-CPMK': 0,
  CPMK: 1,
  CPL: 2,
  'Mata kuliah': 3,
};

function formatScoreNumber(val) {
  if (val === null || val === undefined || val === '') return '—';
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return num.toFixed(2).replace('.', ',');
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function StatusBadge({ status }) {
  if (status === 'Lengkap') {
    return (
      <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#E6F2EE] text-[#1A5C4D] text-[11.5px] font-semibold whitespace-nowrap">
        Lengkap
      </span>
    );
  }
  return (
    <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#F7EAE1] text-[#B55824] text-[11.5px] font-semibold whitespace-nowrap">
      {status || 'Belum lengkap'}
    </span>
  );
}

function FollowupStatusBadge({ status }) {
  if (status === 'Diserahkan') {
    return (
      <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#FDF6EB] border border-[#ECCD9F] text-[#9A4213] text-[11.5px] font-semibold whitespace-nowrap">
        Perlu review
      </span>
    );
  }
  if (status === 'Dikirim') {
    return (
      <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#E6F0EE] text-[#15333A] text-[11.5px] font-semibold whitespace-nowrap">
        Menunggu mahasiswa
      </span>
    );
  }
  if (status === 'Selesai') {
    return (
      <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#E6F2EE] text-[#1A5C4D] text-[11.5px] font-semibold whitespace-nowrap">
        Selesai
      </span>
    );
  }
  return (
    <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#EFECE4] text-[#566B70] text-[11.5px] font-semibold whitespace-nowrap">
      {status}
    </span>
  );
}

export default function DosenCapaianMahasiswaPage() {
  const { kelasMkId, mahasiswaId } = useParams();
  const navigate = useNavigate();
  const { classes, selectedPeriod, loadingWorkspace } = useDosenWorkspace();

  const activeClassId =
    (kelasMkId && classes.some((c) => c.id === kelasMkId)
      ? kelasMkId
      : classes[0]?.id) || '';
  const activeClass =
    classes.find((c) => c.id === activeClassId) || classes[0] || null;
  const isPeriodLocked = selectedPeriod?.status === 'Ditutup';

  const [participants, setParticipants] = useState([]);
  const [attainment, setAttainment] = useState(null);
  const [design, setDesign] = useState(null);
  const [grades, setGrades] = useState([]);
  const [followups, setFollowups] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Filter & search on list view
  const [searchTerm, setSearchTerm] = useState('');
  const [listFilter, setListFilter] = useState('ALL');
  // Detail view UI states
  const [chartKind, setChartKind] = useState('CPMK');
  const [detailTab, setDetailTab] = useState('tindak-lanjut');

  // Create Follow-Up modal state
  const [createTarget, setCreateTarget] = useState(null);
  const [createForm, setCreateForm] = useState({
    cpmk_id: '',
    instrumen_id: '',
    judul: '',
    instruksi: '',
    tautan_referensi: '',
    tenggat: '',
  });
  const [createModalError, setCreateModalError] = useState('');
  const [submittingCreate, setSubmittingCreate] = useState(false);

  // Review Follow-Up modal state
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewForm, setReviewForm] = useState({
    instrumen_id: '',
    nilai_sesudah: '',
    catatan_dosen: '',
  });
  const [reviewModalError, setReviewModalError] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [busyFollowupId, setBusyFollowupId] = useState('');

  const loadClassData = useCallback(async () => {
    if (!activeClassId) {
      setParticipants([]);
      setAttainment(null);
      setDesign(null);
      setGrades([]);
      setFollowups([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [
        participantRows,
        attainmentData,
        designData,
        gradeRows,
        followupRows,
      ] = await Promise.all([
        getKelasMkPesertaDetail(activeClassId),
        getKelasMkCapaian(activeClassId),
        getKelasRancangan(activeClassId),
        getKelasMkNilai(activeClassId),
        listClassFollowups(activeClassId),
      ]);
      setParticipants(participantRows);
      setAttainment(attainmentData);
      setDesign(designData);
      setGrades(gradeRows);
      setFollowups(followupRows);
    } catch (err) {
      setError(err.message || 'Gagal memuat capaian mahasiswa.');
      setParticipants([]);
      setAttainment(null);
      setDesign(null);
      setGrades([]);
      setFollowups([]);
    } finally {
      setLoading(false);
    }
  }, [activeClassId]);

  useEffect(() => {
    loadClassData();
  }, [loadClassData]);

  useEffect(() => {
    if (!createTarget && !reviewTarget) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (createTarget && !submittingCreate) {
        setCreateTarget(null);
        setCreateModalError('');
      }
      if (reviewTarget && !submittingReview) {
        setReviewTarget(null);
        setReviewModalError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [createTarget, reviewTarget, submittingCreate, submittingReview]);

  const rekap = attainment?.rekap || [];
  const mkSummary = useMemo(
    () => rekap.find((item) => item.jenis === 'Mata kuliah') || null,
    [rekap],
  );

  const participantById = useMemo(
    () => Object.fromEntries(participants.map((p) => [p.mahasiswa_id, p])),
    [participants],
  );

  const attainmentByStudentId = useMemo(
    () =>
      Object.fromEntries(
        (attainment?.peserta || []).map((row) => [row.mahasiswa_id, row.hasil]),
      ),
    [attainment],
  );

  const followupsByStudentId = useMemo(() => {
    const map = {};
    for (const item of followups) {
      if (!map[item.mahasiswa_id]) map[item.mahasiswa_id] = [];
      map[item.mahasiswa_id].push(item);
    }
    return map;
  }, [followups]);

  const designInstruments = useMemo(() => {
    if (!design) return [];
    const cplCodeById = Object.fromEntries(
      (design.cpl_tersedia || []).map((c) => [c.id, c.kode_cpl]),
    );
    const list = [];
    for (const cpmk of design.cpmk || []) {
      const cplKodes = (cpmk.cpl_ids || [])
        .map((cid) => cplCodeById[cid])
        .filter(Boolean);
      for (const sub of cpmk.sub_cpmk || []) {
        for (const inst of sub.instrumen || []) {
          list.push({
            ...inst,
            cpmk_id: cpmk.id,
            kode_sub: sub.kode_sub,
            deskripsi_sub: sub.deskripsi,
            kode_cpmk: cpmk.kode_cpmk,
            deskripsi_cpmk: cpmk.deskripsi,
            cpl_kodes: cplKodes,
          });
        }
      }
    }
    list.sort((a, b) => {
      const oa = KIND_ORDER[a.jenis_instrumen] ?? 99;
      const ob = KIND_ORDER[b.jenis_instrumen] ?? 99;
      if (oa !== ob) return oa - ob;
      return a.nama_instrumen.localeCompare(b.nama_instrumen, 'id');
    });
    return list;
  }, [design]);

  const gradeByStudentAndInstrument = useMemo(() => {
    const map = {};
    for (const g of grades) {
      map[`${g.mahasiswa_id}:${g.instrumen_id}`] = g;
    }
    return map;
  }, [grades]);

  const studentRows = useMemo(() => {
    const orderedIds =
      participants.length > 0
        ? participants.map((p) => p.mahasiswa_id)
        : (attainment?.peserta || []).map((p) => p.mahasiswa_id);

    return orderedIds.map((studentId, index) => {
      const info = participantById[studentId] || {
        mahasiswa_id: studentId,
        nim_nidn: '—',
        nama: `Peserta #${index + 1}`,
      };
      const hasil = attainmentByStudentId[studentId] || [];
      const mkNode = hasil.find((h) => h.jenis === 'Mata kuliah') || null;
      const cpmkList = hasil.filter((h) => h.jenis === 'CPMK');
      const cplList = hasil.filter((h) => h.jenis === 'CPL');
      const lowCpmks = cpmkList.filter(
        (c) =>
          c.capaian !== null &&
          c.capaian !== undefined &&
          Number(c.capaian) < THRESHOLD_PCT,
      );
      const completeCpmkCount = cpmkList.filter(
        (c) => c.status === 'Lengkap',
      ).length;
      const mkCapaian = mkNode?.capaian ?? null;
      const grade =
        mkCapaian !== null && mkCapaian !== undefined
          ? getGradeLetter(mkCapaian)
          : null;
      const status = mkNode?.status || 'Belum lengkap';
      const studentFollowups = followupsByStudentId[studentId] || [];
      const pendingReview =
        studentFollowups.find((f) => f.status === 'Diserahkan') || null;
      const activeFollowup =
        pendingReview ||
        studentFollowups.find((f) => f.status === 'Dikirim') ||
        studentFollowups.find((f) => f.status === 'Selesai') ||
        null;
      const hasActiveFollowup = studentFollowups.some(
        (f) => f.status === 'Dikirim' || f.status === 'Diserahkan',
      );
      const needsAttention =
        lowCpmks.length > 0 ||
        (mkCapaian !== null &&
          mkCapaian !== undefined &&
          Number(mkCapaian) < THRESHOLD_PCT);

      return {
        mahasiswa_id: studentId,
        nim_nidn: info.nim_nidn,
        nama: info.nama,
        hasil,
        mkNode,
        cpmkList,
        cplList,
        lowCpmks,
        completeCpmkCount,
        mkCapaian,
        grade,
        status,
        studentFollowups,
        pendingReview,
        activeFollowup,
        hasActiveFollowup,
        needsAttention,
      };
    });
  }, [
    attainment,
    attainmentByStudentId,
    followupsByStudentId,
    participantById,
    participants,
  ]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return studentRows.filter((row) => {
      if (listFilter === 'NEEDS_ATTENTION' && !row.needsAttention) return false;
      if (listFilter === 'IN_PROGRESS' && !row.hasActiveFollowup) return false;
      if (listFilter === 'COMPLETE' && row.status !== 'Lengkap') return false;
      if (!q) return true;
      return (
        row.nama.toLowerCase().includes(q) ||
        row.nim_nidn.toLowerCase().includes(q)
      );
    });
  }, [listFilter, searchTerm, studentRows]);

  const needsAttentionCount = useMemo(
    () => studentRows.filter((r) => r.needsAttention).length,
    [studentRows],
  );
  const pendingReviewCount = useMemo(
    () => followups.filter((f) => f.status === 'Diserahkan').length,
    [followups],
  );
  const openFollowupCount = useMemo(
    () =>
      followups.filter((f) => f.status === 'Dikirim' || f.status === 'Diserahkan')
        .length,
    [followups],
  );
  const completeCount = useMemo(
    () => studentRows.filter((r) => r.status === 'Lengkap').length,
    [studentRows],
  );

  const openCreateFollowupModal = (studentRow, presetCpmkId = '') => {
    if (!design || !(design.cpmk || []).length) {
      setError('Rancangan CPMK belum tersedia pada kelas ini.');
      return;
    }
    const chosenCpmkId =
      presetCpmkId ||
      studentRow.lowCpmks[0]?.id ||
      design.cpmk[0]?.id ||
      '';
    const cpmkObj = (design.cpmk || []).find((c) => c.id === chosenCpmkId);
    const matchingInstruments = designInstruments.filter(
      (i) => i.cpmk_id === chosenCpmkId,
    );
    // Pick lowest-scored instrument under this CPMK by default
    let defaultInstrumenId = matchingInstruments[0]?.id || '';
    let lowestScore = Infinity;
    for (const inst of matchingInstruments) {
      const saved =
        gradeByStudentAndInstrument[`${studentRow.mahasiswa_id}:${inst.id}`];
      const val = saved ? Number(saved.nilai_mentah) : -1;
      if (val < lowestScore) {
        lowestScore = val;
        defaultInstrumenId = inst.id;
      }
    }

    setCreateModalError('');
    setFeedback('');
    setCreateTarget(studentRow);
    setCreateForm({
      cpmk_id: chosenCpmkId,
      instrumen_id: defaultInstrumenId,
      judul: cpmkObj
        ? `Tugas Tambahan ${cpmkObj.kode_cpmk}`
        : 'Tugas Tambahan Perbaikan',
      instruksi: '',
      tautan_referensi: '',
      tenggat: '',
    });
  };

  const handleCreateCpmkChange = (nextCpmkId) => {
    const cpmkObj = (design?.cpmk || []).find((c) => c.id === nextCpmkId);
    const matchingInstruments = designInstruments.filter(
      (i) => i.cpmk_id === nextCpmkId,
    );
    setCreateForm((prev) => ({
      ...prev,
      cpmk_id: nextCpmkId,
      instrumen_id: matchingInstruments[0]?.id || '',
      judul:
        !prev.judul || prev.judul.startsWith('Tugas Tambahan ')
          ? cpmkObj
            ? `Tugas Tambahan ${cpmkObj.kode_cpmk}`
            : prev.judul
          : prev.judul,
    }));
  };

  const handleSubmitCreateFollowup = async (e) => {
    e.preventDefault();
    if (!createTarget || !activeClassId) return;
    setCreateModalError('');
    setSubmittingCreate(true);
    try {
      await createClassFollowup(activeClassId, {
        mahasiswa_id: createTarget.mahasiswa_id,
        cpmk_id: createForm.cpmk_id,
        instrumen_id: createForm.instrumen_id || null,
        judul: createForm.judul.trim(),
        instruksi: createForm.instruksi.trim(),
        tautan_referensi: createForm.tautan_referensi.trim() || null,
        tenggat: createForm.tenggat
          ? new Date(createForm.tenggat).toISOString()
          : null,
      });
      const studentName = createTarget.nama;
      setCreateTarget(null);
      setFeedback(
        `Tugas tambahan berhasil dikirim ke ${studentName} beserta notifikasi ke akun mahasiswa.`,
      );
      await loadClassData();
    } catch (err) {
      setCreateModalError(err.message || 'Gagal mengirim tugas tambahan.');
    } finally {
      setSubmittingCreate(false);
    }
  };

  const openReviewModal = (item) => {
    const matchingInstruments = designInstruments.filter(
      (i) => i.cpmk_id === item.cpmk_id,
    );
    const targetInstrumenId =
      item.instrumen_id || matchingInstruments[0]?.id || '';
    const saved = targetInstrumenId
      ? gradeByStudentAndInstrument[`${item.mahasiswa_id}:${targetInstrumenId}`]
      : null;

    setReviewModalError('');
    setFeedback('');
    setReviewTarget(item);
    setReviewForm({
      instrumen_id: targetInstrumenId,
      nilai_sesudah: saved ? String(Number(saved.nilai_mentah)) : '',
      catatan_dosen: item.catatan_dosen || '',
    });
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setReviewModalError('');
    setSubmittingReview(true);
    try {
      const scoreRaw = String(reviewForm.nilai_sesudah ?? '').trim();
      const payload = {
        instrumen_id: reviewForm.instrumen_id || null,
        nilai_sesudah:
          scoreRaw === ''
            ? null
            : Number(scoreRaw.replace(',', '.')).toFixed(2),
        catatan_dosen: reviewForm.catatan_dosen.trim() || null,
      };
      await reviewClassFollowup(reviewTarget.id, payload);
      const studentName = reviewTarget.mahasiswa_nama;
      setReviewTarget(null);
      setFeedback(
        payload.nilai_sesudah !== null
          ? `Review selesai & nilai perbaikan untuk ${studentName} berhasil diperbarui.`
          : `Review tugas tambahan untuk ${studentName} telah disimpan.`,
      );
      await loadClassData();
    } catch (err) {
      setReviewModalError(err.message || 'Gagal menyimpan review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleCancelFollowup = async (item) => {
    setError('');
    setFeedback('');
    setBusyFollowupId(item.id);
    try {
      await cancelClassFollowup(item.id);
      setFeedback(`Tugas tambahan "${item.judul}" dibatalkan.`);
      await loadClassData();
    } catch (err) {
      setError(err.message || 'Gagal membatalkan tugas tambahan.');
    } finally {
      setBusyFollowupId('');
    }
  };

  const createInstrumentsForSelectedCpmk = useMemo(
    () => designInstruments.filter((i) => i.cpmk_id === createForm.cpmk_id),
    [createForm.cpmk_id, designInstruments],
  );

  const reviewInstrumentsForTarget = useMemo(
    () =>
      reviewTarget
        ? designInstruments.filter((i) => i.cpmk_id === reviewTarget.cpmk_id)
        : [],
    [designInstruments, reviewTarget],
  );

  const renderModals = () => (
    <>
      {/* Modal Beri Tugas Tambahan */}
      {createTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-tugas-tambahan-title"
          onClick={() => {
            if (!submittingCreate) {
              setCreateTarget(null);
              setCreateModalError('');
            }
          }}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[500px] max-h-[90vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-tugas-tambahan-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  Beri Tugas Tambahan
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-1">
                  Kirim penugasan perbaikan untuk{' '}
                  <strong className="text-[#15333A]">{createTarget.nama}</strong>{' '}
                  ({createTarget.nim_nidn}). Notifikasi otomatis masuk ke akun
                  mahasiswa.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup"
                disabled={submittingCreate}
                onClick={() => {
                  setCreateTarget(null);
                  setCreateModalError('');
                }}
                className="w-7 h-7 rounded-[7px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {createModalError && (
              <div
                role="alert"
                className="rounded-[9px] bg-[#FEF3F2] border border-[#FECDCA] px-3.5 py-2.5 text-[12.5px] text-[#B42318]"
              >
                {createModalError}
              </div>
            )}

            <form
              onSubmit={handleSubmitCreateFollowup}
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="fu-cpmk"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Target CPMK
                </label>
                <select
                  id="fu-cpmk"
                  required
                  value={createForm.cpmk_id}
                  onChange={(e) => handleCreateCpmkChange(e.target.value)}
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A]"
                >
                  {(design?.cpmk || []).map((cpmk) => {
                    const node = createTarget.cpmkList.find(
                      (c) => c.id === cpmk.id,
                    );
                    const pctText =
                      node?.capaian !== null && node?.capaian !== undefined
                        ? ` (${formatIndonesianPercent(node.capaian)})`
                        : '';
                    return (
                      <option key={cpmk.id} value={cpmk.id}>
                        {cpmk.kode_cpmk}
                        {pctText} — {cpmk.deskripsi.slice(0, 60)}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="fu-instrumen"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Komponen Nilai yang Akan Diperbarui
                </label>
                <select
                  id="fu-instrumen"
                  value={createForm.instrumen_id}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      instrumen_id: e.target.value,
                    }))
                  }
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A]"
                >
                  <option value="">
                    — Pilih nanti saat review (hanya instruksi) —
                  </option>
                  {createInstrumentsForSelectedCpmk.map((inst) => {
                    const saved =
                      gradeByStudentAndInstrument[
                        `${createTarget.mahasiswa_id}:${inst.id}`
                      ];
                    const scoreInfo = saved
                      ? `Nilai saat ini: ${formatScoreNumber(saved.nilai_mentah)}`
                      : 'Belum dinilai';
                    return (
                      <option key={inst.id} value={inst.id}>
                        {inst.jenis_instrumen} · {inst.nama_instrumen} (
                        {scoreInfo})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="fu-judul"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Judul Tugas Tambahan
                </label>
                <input
                  id="fu-judul"
                  type="text"
                  required
                  maxLength={160}
                  value={createForm.judul}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      judul: e.target.value,
                    }))
                  }
                  placeholder="Contoh: Perbaikan Studi Kasus Normalisasi CPMK-2"
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="fu-instruksi"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Instruksi Pengerjaan
                </label>
                <textarea
                  id="fu-instruksi"
                  required
                  rows={3}
                  value={createForm.instruksi}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      instruksi: e.target.value,
                    }))
                  }
                  placeholder="Jelaskan materi yang perlu diperbaiki dan format hasil yang harus dikumpulkan (mis. link Google Drive / GitHub)..."
                  className="loka-field px-3 py-2.5 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="fu-ref"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Tautan Soal / Materi Referensi (opsional)
                </label>
                <input
                  id="fu-ref"
                  type="url"
                  value={createForm.tautan_referensi}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      tautan_referensi: e.target.value,
                    }))
                  }
                  placeholder="https://drive.google.com/..."
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="fu-tenggat"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Tenggat Pengumpulan (opsional)
                </label>
                <input
                  id="fu-tenggat"
                  type="datetime-local"
                  value={createForm.tenggat}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      tenggat: e.target.value,
                    }))
                  }
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={submittingCreate}
                  onClick={() => {
                    setCreateTarget(null);
                    setCreateModalError('');
                  }}
                  className="h-[38px] px-4 rounded-[9px] border border-[#E4DFD4] bg-white text-[13px] font-medium text-[#334B51] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingCreate}
                  className="loka-glass-btn-green h-[38px] px-4 rounded-[9px] text-[13px] font-semibold cursor-pointer"
                >
                  {submittingCreate
                    ? 'Mengirim...'
                    : 'Kirim Tugas & Notifikasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Review & Perbarui Nilai */}
      {reviewTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-review-tugas-title"
          onClick={() => {
            if (!submittingReview) {
              setReviewTarget(null);
              setReviewModalError('');
            }
          }}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[500px] max-h-[90vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-review-tugas-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  Review &amp; Perbarui Nilai
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-1">
                  {reviewTarget.mahasiswa_nama} ({reviewTarget.mahasiswa_nim}) ·{' '}
                  <strong className="text-[#15333A]">
                    {reviewTarget.kode_cpmk}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup"
                disabled={submittingReview}
                onClick={() => {
                  setReviewTarget(null);
                  setReviewModalError('');
                }}
                className="w-7 h-7 rounded-[7px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="rounded-[10px] bg-[#FAF8F3] border border-[#E4DFD4] p-4 flex flex-col gap-2 text-[12.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#15333A]">
                  {reviewTarget.judul}
                </span>
                <FollowupStatusBadge status={reviewTarget.status} />
              </div>
              {reviewTarget.tautan_hasil ? (
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11.5px] font-medium text-[#566B70]">
                    Tautan hasil mahasiswa:
                  </span>
                  <a
                    href={reviewTarget.tautan_hasil}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#1A5C4D] hover:underline break-all font-medium"
                  >
                    {reviewTarget.tautan_hasil} ↗
                  </a>
                </div>
              ) : null}
              {reviewTarget.catatan_mahasiswa ? (
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11.5px] font-medium text-[#566B70]">
                    Catatan mahasiswa:
                  </span>
                  <p className="text-[#334B51] whitespace-pre-wrap">
                    {reviewTarget.catatan_mahasiswa}
                  </p>
                </div>
              ) : (
                <p className="text-[#7A8C90] italic">
                  Mahasiswa belum mengirim tautan/catatan lewat aplikasi (tetap
                  bisa diselesaikan jika diserahkan langsung).
                </p>
              )}
            </div>

            {reviewModalError && (
              <div
                role="alert"
                className="rounded-[9px] bg-[#FEF3F2] border border-[#FECDCA] px-3.5 py-2.5 text-[12.5px] text-[#B42318]"
              >
                {reviewModalError}
              </div>
            )}

            <form onSubmit={handleSubmitReview} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="rv-instrumen"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Instrumen Target ({reviewTarget.kode_cpmk})
                </label>
                <select
                  id="rv-instrumen"
                  value={reviewForm.instrumen_id}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const saved = nextId
                      ? gradeByStudentAndInstrument[
                          `${reviewTarget.mahasiswa_id}:${nextId}`
                        ]
                      : null;
                    setReviewForm((prev) => ({
                      ...prev,
                      instrumen_id: nextId,
                      nilai_sesudah: saved
                        ? String(Number(saved.nilai_mentah))
                        : prev.nilai_sesudah,
                    }));
                  }}
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A]"
                >
                  <option value="">— Tanpa ubah nilai instrumen —</option>
                  {reviewInstrumentsForTarget.map((inst) => {
                    const saved =
                      gradeByStudentAndInstrument[
                        `${reviewTarget.mahasiswa_id}:${inst.id}`
                      ];
                    return (
                      <option key={inst.id} value={inst.id}>
                        {inst.jenis_instrumen} · {inst.nama_instrumen} (Saat
                        ini:{' '}
                        {saved ? formatScoreNumber(saved.nilai_mentah) : '—'})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="rv-nilai"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Nilai Perbaikan Baru (0–100, opsional)
                </label>
                <input
                  id="rv-nilai"
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={reviewForm.nilai_sesudah}
                  onChange={(e) =>
                    setReviewForm((prev) => ({
                      ...prev,
                      nilai_sesudah: e.target.value,
                    }))
                  }
                  placeholder="Kosongkan jika tidak mengubah nilai"
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] tabular-nums placeholder:text-[#7A8C90]"
                />
                <span className="text-[11.5px] text-[#566B70]">
                  Mengisi nilai akan langsung memperbarui nilai instrumen
                  mahasiswa, menghitung ulang CPMK &amp; CPL, dan tercatat di
                  audit log.
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="rv-catatan"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Catatan / Feedback Dosen (opsional)
                </label>
                <textarea
                  id="rv-catatan"
                  rows={2}
                  value={reviewForm.catatan_dosen}
                  onChange={(e) =>
                    setReviewForm((prev) => ({
                      ...prev,
                      catatan_dosen: e.target.value,
                    }))
                  }
                  placeholder="Contoh: Solusi sudah tepat, pertahankan di evaluasi berikutnya."
                  className="loka-field px-3 py-2 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={submittingReview}
                  onClick={() => {
                    setReviewTarget(null);
                    setReviewModalError('');
                  }}
                  className="h-[38px] px-4 rounded-[9px] border border-[#E4DFD4] bg-white text-[13px] font-medium text-[#334B51] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="loka-glass-btn-green h-[38px] px-4 rounded-[9px] text-[13px] font-semibold cursor-pointer"
                >
                  {submittingReview
                    ? 'Menyimpan...'
                    : 'Selesaikan & Simpan Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );

  // DETAIL VIEW (/dosen/mahasiswa/:kelasMkId/:mahasiswaId)
  if (mahasiswaId) {
    const selectedStudent =
      studentRows.find((r) => r.mahasiswa_id === mahasiswaId) || null;
    const selectedIndex = studentRows.findIndex(
      (r) => r.mahasiswa_id === mahasiswaId,
    );
    const prevStudent = selectedIndex > 0 ? studentRows[selectedIndex - 1] : null;
    const nextStudent =
      selectedIndex >= 0 && selectedIndex < studentRows.length - 1
        ? studentRows[selectedIndex + 1]
        : null;

    const studentGradeMap = {};
    for (const row of grades) {
      if (row.mahasiswa_id === mahasiswaId) {
        studentGradeMap[row.instrumen_id] = row;
      }
    }

    const studentCpmkItems = selectedStudent ? selectedStudent.cpmkList : [];
    const studentCplItems = selectedStudent ? selectedStudent.cplList : [];
    const studentFollowups = selectedStudent
      ? selectedStudent.studentFollowups
      : [];
    const sortedHasil = selectedStudent
      ? [...selectedStudent.hasil].sort((a, b) => {
          const oa = NODE_KIND_ORDER[a.jenis] ?? 99;
          const ob = NODE_KIND_ORDER[b.jenis] ?? 99;
          if (oa !== ob) return oa - ob;
          return a.kode.localeCompare(b.kode, 'id');
        })
      : [];

    return (
      <div className="w-full flex flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <Link
              to={`/dosen/mahasiswa/${activeClassId}`}
              className="mt-1 h-[36px] px-3 rounded-[8px] border border-[#E4DFD4] bg-white hover:bg-[#FAF8F3] text-[13px] font-medium text-[#15333A] inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <span aria-hidden="true">←</span>
              <span>Kembali</span>
            </Link>

            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
                  {selectedStudent ? selectedStudent.nama : 'Detail Mahasiswa'}
                </h1>
                {selectedStudent && (
                  <StatusBadge status={selectedStudent.status} />
                )}
                {selectedStudent?.grade && (
                  <span
                    title={`Bobot nilai ${selectedStudent.grade.bobot}`}
                    className={`inline-flex items-center justify-center h-6 px-2.5 rounded-[6px] text-[12px] font-semibold ${getGradeBadgeClass(selectedStudent.grade.tone)}`}
                  >
                    Huruf {selectedStudent.grade.huruf}
                  </span>
                )}
              </div>
              <p className="text-[14px] text-[#566B70]">
                {selectedStudent ? `${selectedStudent.nim_nidn} | ` : ''}
                {activeClass
                  ? `${activeClass.kode_mk} - ${activeClass.nama_mk} | ${activeClass.kelas}`
                  : 'Memuat data kelas...'}
                {selectedPeriod
                  ? ` · ${selectedPeriod.tahun_akademik} ${selectedPeriod.semester}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {selectedStudent && !isPeriodLocked && (
              <button
                type="button"
                onClick={() => openCreateFollowupModal(selectedStudent)}
                className="loka-glass-btn-green h-[36px] px-3.5 rounded-[9px] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>+ Tugas Tambahan</span>
              </button>
            )}
            {studentRows.length > 1 && (
              <>
                <button
                  type="button"
                  disabled={!prevStudent}
                  onClick={() =>
                    prevStudent &&
                    navigate(
                      `/dosen/mahasiswa/${activeClassId}/${prevStudent.mahasiswa_id}`,
                    )
                  }
                  className="h-[36px] px-3 rounded-[8px] border border-[#E4DFD4] bg-white hover:bg-[#FAF8F3] text-[12.5px] font-medium text-[#15333A] disabled:opacity-40 cursor-pointer"
                >
                  ‹ Sebelumnya
                </button>
                <select
                  aria-label="Pindah ke mahasiswa lain"
                  value={mahasiswaId}
                  onChange={(e) =>
                    navigate(
                      `/dosen/mahasiswa/${activeClassId}/${e.target.value}`,
                    )
                  }
                  className="min-w-[220px] h-[36px] px-3 rounded-[8px] bg-white border border-[#E4DFD4] text-[12.5px] font-semibold text-[#15333A] focus:outline-none focus:border-[#15333A]"
                >
                  {studentRows.map((row) => (
                    <option key={row.mahasiswa_id} value={row.mahasiswa_id}>
                      {row.nim_nidn} · {row.nama}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!nextStudent}
                  onClick={() =>
                    nextStudent &&
                    navigate(
                      `/dosen/mahasiswa/${activeClassId}/${nextStudent.mahasiswa_id}`,
                    )
                  }
                  className="h-[36px] px-3 rounded-[8px] border border-[#E4DFD4] bg-white hover:bg-[#FAF8F3] text-[12.5px] font-medium text-[#15333A] disabled:opacity-40 cursor-pointer"
                >
                  Berikutnya ›
                </button>
              </>
            )}
          </div>
        </div>

        <LockedPeriodBanner period={selectedPeriod} />

        {error && (
          <div
            role="alert"
            className="rounded-[10px] bg-[#FEF3F2] border border-[#FECDCA] px-4 py-3 text-[13px] text-[#B42318]"
          >
            {error}
          </div>
        )}

        {feedback && (
          <div className="rounded-[10px] bg-[#E6F2EE] border border-[#B8DCD0] px-4 py-3 text-[13px] text-[#1A5C4D]">
            {feedback}
          </div>
        )}

        {loadingWorkspace || loading ? (
          <LoadingSkeleton variant="dashboard" />
        ) : !selectedStudent ? (
          <div className="bg-white border border-[#E4DFD4] rounded-[12px] p-8 flex flex-col items-start gap-3">
            <p className="text-[14px] font-medium text-[#15333A]">
              Mahasiswa tidak ditemukan pada kelas penugasan ini.
            </p>
            <Link
              to={`/dosen/mahasiswa/${activeClassId}`}
              className="h-[36px] px-3.5 rounded-[8px] bg-[#15333A] text-white text-[12.5px] font-semibold inline-flex items-center"
            >
              ← Kembali ke Daftar Mahasiswa
            </Link>
          </div>
        ) : (
          <>
            {/* 4 Ringkasan KPI Individu (Glassmorphism) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="loka-glass-kpi min-h-[116px] p-5 flex flex-col justify-between gap-2">
                <span className="relative text-[12.5px] font-medium text-[#566B70]">
                  Capaian Akhir MK
                </span>
                <div className="relative flex items-center gap-2.5">
                  <span className="text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
                    {formatIndonesianPercent(selectedStudent.mkCapaian)}
                  </span>
                  {selectedStudent.grade && (
                    <span
                      className={`inline-flex items-center justify-center h-6 px-2.5 rounded-[6px] text-[12px] font-semibold ${getGradeBadgeClass(selectedStudent.grade.tone)}`}
                    >
                      {selectedStudent.grade.huruf}
                    </span>
                  )}
                </div>
                <span className="relative text-[12px] text-[#566B70]">
                  Rata-rata kelas: {formatIndonesianPercent(mkSummary?.capaian)}
                </span>
              </div>

              <div className="loka-glass-kpi min-h-[116px] p-5 flex flex-col justify-between gap-2">
                <span className="relative text-[12.5px] font-medium text-[#566B70]">
                  Kelengkapan Instrumen
                </span>
                <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
                  {selectedStudent.mkNode?.instrumen_lengkap ?? 0} /{' '}
                  {selectedStudent.mkNode?.total_instrumen ??
                    designInstruments.length}
                </div>
                <span className="relative text-[12px] text-[#566B70]">
                  Status: {selectedStudent.status}
                </span>
              </div>

              <div className="loka-glass-kpi min-h-[116px] p-5 flex flex-col justify-between gap-2">
                <span className="relative text-[12.5px] font-medium text-[#566B70]">
                  CPMK Perlu Perhatian
                </span>
                <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
                  {selectedStudent.lowCpmks.length} / {studentCpmkItems.length}
                </div>
                <span className="relative text-[12px] text-[#566B70]">
                  Ambang tuntas ≥ {THRESHOLD_PCT}%
                </span>
              </div>

              <div className="loka-glass-kpi min-h-[116px] p-5 flex flex-col justify-between gap-2">
                <span className="relative text-[12.5px] font-medium text-[#566B70]">
                  Tindak Lanjut
                </span>
                <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
                  {studentFollowups.filter((f) => f.status !== 'Dibatalkan').length}
                </div>
                <span className="relative text-[12px] text-[#566B70]">
                  {selectedStudent.pendingReview
                    ? '1 menunggu review dosen'
                    : selectedStudent.hasActiveFollowup
                      ? 'Menunggu pengerjaan mahasiswa'
                      : 'Tidak ada tugas aktif'}
                </span>
              </div>
            </div>

            {/* 2 Kolom: Radar Individu + Diagnosis CPMK Interaktif */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
              <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-[17px] font-semibold text-[#15333A]">
                      Grafik Radar Individu
                    </h2>
                    <p className="text-[12px] text-[#566B70] mt-0.5">
                      Capaian aktual {selectedStudent.nama} pada{' '}
                      {activeClass?.kode_mk}.
                    </p>
                  </div>

                  <SegmentedControl
                    ariaLabel="Jenis grafik radar individu"
                    variant="light"
                    size="sm"
                    value={chartKind}
                    onChange={setChartKind}
                    options={CHART_KIND_OPTIONS}
                  />
                </div>

                <RadarCapaianChart
                  items={
                    chartKind === 'CPMK' ? studentCpmkItems : studentCplItems
                  }
                />

                {studentCplItems.length > 0 && (
                  <div className="border-t border-[#EFECE4] pt-4 flex flex-col gap-2.5 mt-auto">
                    <p className="text-[12px] font-semibold text-[#15333A]">
                      Kontribusi CPL pada MK Ini
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {studentCplItems.map((cpl) => (
                        <span
                          key={cpl.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#FAF8F3] border border-[#E4DFD4] text-[12px]"
                        >
                          <span className="font-semibold text-[#15333A]">
                            {cpl.kode}
                          </span>
                          <span className="text-[#566B70] tabular-nums">
                            {formatIndonesianPercent(cpl.capaian)}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
                <div>
                  <h2 className="text-[17px] font-semibold text-[#15333A]">
                    Diagnosis CPMK &amp; Aksi Perbaikan
                  </h2>
                  <p className="text-[12px] text-[#566B70] mt-0.5">
                    Persentase tiap CPMK dibandingkan ambang {THRESHOLD_PCT}%.
                    Berikan tugas tambahan tepat pada CPMK yang masih rendah.
                  </p>
                </div>

                {studentCpmkItems.length === 0 ? (
                  <p className="text-[13px] text-[#566B70]">
                    Belum ada CPMK pada rancangan MK ini.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {studentCpmkItems.map((cpmk) => {
                      const hasVal =
                        cpmk.capaian !== null && cpmk.capaian !== undefined;
                      const numVal = hasVal ? Number(cpmk.capaian) : null;
                      const isLow = hasVal && numVal < THRESHOLD_PCT;
                      const pct = hasVal
                        ? Math.min(100, Math.max(0, numVal))
                        : 0;

                      return (
                        <div
                          key={cpmk.id}
                          className={[
                            'p-4 rounded-[10px] border flex flex-col gap-2.5',
                            isLow
                              ? 'bg-[#FDF6EB]/65 border-[#E8B899]'
                              : 'bg-[#FAF8F3]/75 border-[#EFECE4]',
                          ].join(' ')}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[13.5px] font-semibold text-[#15333A]">
                                  {cpmk.kode}
                                </span>
                                {hasVal ? (
                                  <span
                                    className={[
                                      'inline-flex items-center h-5 px-2 rounded-full text-[11px] font-semibold',
                                      isLow
                                        ? 'bg-[#F7EAE1] text-[#9A4213]'
                                        : 'bg-[#E6F2EE] text-[#1A5C4D]',
                                    ].join(' ')}
                                  >
                                    {isLow ? 'Perlu perhatian' : 'Tuntas'}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center h-5 px-2 rounded-full bg-[#EFECE4] text-[#566B70] text-[11px] font-medium">
                                    Belum lengkap ({cpmk.instrumen_lengkap}/
                                    {cpmk.total_instrumen})
                                  </span>
                                )}
                              </div>
                              <p className="text-[12px] text-[#566B70] mt-1 line-clamp-2">
                                {cpmk.label}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[15px] font-bold tabular-nums text-[#15333A]">
                                {formatIndonesianPercent(cpmk.capaian)}
                              </span>
                              {!isPeriodLocked && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openCreateFollowupModal(
                                      selectedStudent,
                                      cpmk.id,
                                    )
                                  }
                                  className={[
                                    'h-[30px] px-2.5 rounded-[7px] text-[12px] font-semibold cursor-pointer transition-colors',
                                    isLow
                                      ? 'bg-[#F7EAE1] hover:bg-[#F0D5C2] text-[#9A4213] border border-[#E8B899]/70'
                                      : 'border border-[#E4DFD4] bg-white hover:border-[#15333A] text-[#334B51]',
                                  ].join(' ')}
                                >
                                  + Tugas
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="h-2 rounded-full bg-[#E8E4DA] overflow-hidden">
                            <div
                              className={[
                                'h-full rounded-full transition-all',
                                isLow ? 'bg-[#CC6E38]' : 'bg-[#1A5C4D]',
                              ].join(' ')}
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

            {/* UnderlineTabs untuk Detail Tindak Lanjut, Instrumen & Bottom-Up */}
            <div className="flex flex-col gap-4">
              <UnderlineTabs
                ariaLabel="Detail capaian mahasiswa"
                value={detailTab}
                onChange={setDetailTab}
                options={[
                  {
                    value: 'tindak-lanjut',
                    label: 'Tindak Lanjut & Tugas',
                    count: studentFollowups.length,
                  },
                  {
                    value: 'instrumen',
                    label: 'Detail Instrumen',
                    count: designInstruments.length,
                  },
                  {
                    value: 'bottom-up',
                    label: 'Agregasi Bottom-Up',
                  },
                ]}
              />

              {detailTab === 'tindak-lanjut' && (
                <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-[17px] font-semibold text-[#15333A]">
                        Riwayat Tugas Tambahan &amp; Perbaikan
                      </h2>
                      <p className="text-[12px] text-[#566B70] mt-0.5">
                        Seluruh tugas tambahan yang dikirim ke{' '}
                        {selectedStudent.nama} beserta status pengumpulan dan
                        perubahan nilai.
                      </p>
                    </div>
                    {!isPeriodLocked && (
                      <button
                        type="button"
                        onClick={() => openCreateFollowupModal(selectedStudent)}
                        className="loka-glass-btn-green h-[34px] px-3.5 rounded-[9px] text-[12.5px] font-semibold cursor-pointer"
                      >
                        + Beri Tugas Tambahan
                      </button>
                    )}
                  </div>

                  {studentFollowups.length === 0 ? (
                    <div className="rounded-[10px] bg-[#FAF8F3] border border-[#EFECE4] p-6 text-[13px] text-[#566B70]">
                      Belum ada tugas tambahan untuk mahasiswa ini. Klik{' '}
                      <strong>+ Beri Tugas Tambahan</strong> pada CPMK yang
                      membutuhkan perbaikan.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {studentFollowups.map((item) => {
                        const canReview =
                          !isPeriodLocked &&
                          (item.status === 'Dikirim' ||
                            item.status === 'Diserahkan');
                        return (
                          <article
                            key={item.id}
                            className="rounded-[11px] border border-[#E4DFD4] bg-[#FAF8F3]/40 p-4 flex flex-col gap-3"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="flex flex-col gap-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="px-2 py-0.5 rounded-[6px] bg-[#E6F0EE] text-[11.5px] font-semibold text-[#15333A]">
                                    {item.kode_cpmk}
                                  </span>
                                  {item.instrumen_nama && (
                                    <span className="text-[12px] font-medium text-[#566B70]">
                                      {item.instrumen_jenis} ·{' '}
                                      {item.instrumen_nama}
                                    </span>
                                  )}
                                  <FollowupStatusBadge status={item.status} />
                                </div>
                                <h3 className="text-[15px] font-semibold text-[#15333A]">
                                  {item.judul}
                                </h3>
                                <p className="text-[12.5px] text-[#334B51] whitespace-pre-wrap">
                                  {item.instruksi}
                                </p>
                                <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[#566B70] mt-1">
                                  <span>
                                    Dibuat: {formatDateTime(item.created_at)}
                                  </span>
                                  {item.tenggat && (
                                    <span>
                                      Tenggat: {formatDateTime(item.tenggat)}
                                    </span>
                                  )}
                                  {item.tautan_referensi && (
                                    <a
                                      href={item.tautan_referensi}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-[#1A5C4D] font-medium hover:underline"
                                    >
                                      Lihat referensi ↗
                                    </a>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {canReview && (
                                  <button
                                    type="button"
                                    onClick={() => openReviewModal(item)}
                                    className="loka-glass-btn-green h-[32px] px-3 rounded-[8px] text-[12px] font-semibold cursor-pointer"
                                  >
                                    Review &amp; Nilai
                                  </button>
                                )}
                                {canReview && (
                                  <button
                                    type="button"
                                    disabled={busyFollowupId === item.id}
                                    onClick={() => handleCancelFollowup(item)}
                                    className="h-[32px] px-2.5 rounded-[8px] border border-[#E4DFD4] bg-white hover:border-[#FECDCA] hover:bg-[#FEF3F2] text-[12px] font-medium text-[#566B70] hover:text-[#B42318] cursor-pointer disabled:opacity-50"
                                  >
                                    Batalkan
                                  </button>
                                )}
                              </div>
                            </div>

                            {(item.tautan_hasil || item.catatan_mahasiswa) && (
                              <div className="rounded-[9px] bg-white border border-[#E4DFD4] p-3 text-[12.5px] flex flex-col gap-1">
                                <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#566B70]">
                                  Kiriman Mahasiswa (
                                  {formatDateTime(item.waktu_serah)})
                                </span>
                                {item.tautan_hasil && (
                                  <a
                                    href={item.tautan_hasil}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#1A5C4D] font-medium hover:underline break-all"
                                  >
                                    {item.tautan_hasil} ↗
                                  </a>
                                )}
                                {item.catatan_mahasiswa && (
                                  <p className="text-[#334B51] whitespace-pre-wrap">
                                    {item.catatan_mahasiswa}
                                  </p>
                                )}
                              </div>
                            )}

                            {(item.nilai_sesudah !== null ||
                              item.catatan_dosen) && (
                              <div className="rounded-[9px] bg-[#E6F2EE]/55 border border-[#C6DFD7] p-3 text-[12.5px] flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-col gap-0.5">
                                  <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#1A5C4D]">
                                    Hasil Review (
                                    {formatDateTime(item.waktu_review)})
                                  </span>
                                  {item.catatan_dosen && (
                                    <p className="text-[#15333A]">
                                      {item.catatan_dosen}
                                    </p>
                                  )}
                                </div>
                                {item.nilai_sesudah !== null && (
                                  <div className="px-3 py-1.5 rounded-[8px] bg-white border border-[#B8DCD0] text-[12.5px] font-semibold text-[#15333A] tabular-nums">
                                    Nilai:{' '}
                                    {formatScoreNumber(item.nilai_sebelum)} →{' '}
                                    <span className="text-[#1A5C4D]">
                                      {formatScoreNumber(item.nilai_sesudah)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {detailTab === 'instrumen' && (
                <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-[17px] font-semibold text-[#15333A]">
                        Detail Nilai Instrumen
                      </h2>
                      <p className="text-[12px] text-[#566B70] mt-0.5">
                        Nilai mentah per komponen penilaian beserta
                        keterkaitannya ke Sub-CPMK, CPMK, dan CPL.
                      </p>
                    </div>
                    <Link
                      to={`/dosen/nilai/${activeClassId}`}
                      className="h-[34px] px-3.5 rounded-[8px] border border-[#E4DFD4] bg-white hover:border-[#15333A] text-[12.5px] font-semibold text-[#15333A] inline-flex items-center transition-colors"
                    >
                      Buka Input Nilai →
                    </Link>
                  </div>

                  {designInstruments.length === 0 ? (
                    <p className="text-[13px] text-[#566B70]">
                      Belum ada instrumen penilaian pada rancangan MK ini.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[#E4DFD4] text-[11.5px] font-semibold text-[#566B70]">
                            <th className="py-3 pr-4">Instrumen</th>
                            <th className="py-3 pr-4">Jenis</th>
                            <th className="py-3 pr-4">Bobot</th>
                            <th className="py-3 pr-4">Sub-CPMK / CPMK</th>
                            <th className="py-3 pr-4">CPL</th>
                            <th className="py-3 pr-4">Status</th>
                            <th className="py-3 text-right">Nilai Mentah</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFECE4] text-[13px]">
                          {designInstruments.map((inst) => {
                            const saved = studentGradeMap[inst.id];
                            const kindMeta = getInstrumentKindMeta(
                              inst.jenis_instrumen,
                            );
                            return (
                              <tr
                                key={inst.id}
                                className="hover:bg-[#FAF8F3]/70 transition-colors"
                              >
                                <td className="py-3 pr-4 font-semibold text-[#15333A]">
                                  {inst.nama_instrumen}
                                </td>
                                <td className="py-3 pr-4">
                                  <span className="px-2 py-0.5 rounded-[6px] bg-[#E6F0EE] text-[11.5px] font-medium text-[#15333A]">
                                    {kindMeta.label}
                                  </span>
                                </td>
                                <td className="py-3 pr-4 tabular-nums text-[#334B51]">
                                  {formatIndonesianPercent(
                                    inst.bobot_persentase,
                                  )}
                                </td>
                                <td className="py-3 pr-4 text-[#334B51] whitespace-nowrap">
                                  {inst.kode_sub} · {inst.kode_cpmk}
                                </td>
                                <td className="py-3 pr-4">
                                  <div className="flex flex-wrap gap-1">
                                    {inst.cpl_kodes.length > 0 ? (
                                      inst.cpl_kodes.map((kode) => (
                                        <span
                                          key={kode}
                                          className="px-2 py-0.5 rounded bg-[#FAF8F3] border border-[#E4DFD4] text-[11px] font-medium text-[#334B51]"
                                        >
                                          {kode}
                                        </span>
                                      ))
                                    ) : (
                                      <span className="text-[#7A8C90]">—</span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-3 pr-4 whitespace-nowrap">
                                  <span
                                    className={[
                                      'inline-flex items-center h-6 px-2.5 rounded-full text-[11.5px] font-semibold',
                                      saved
                                        ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                                        : 'bg-[#F7EAE1] text-[#B55824]',
                                    ].join(' ')}
                                  >
                                    {saved ? 'Sudah diinput' : 'Belum diinput'}
                                  </span>
                                </td>
                                <td className="py-3 text-right font-semibold tabular-nums text-[#15333A]">
                                  {saved
                                    ? formatScoreNumber(saved.nilai_mentah)
                                    : '—'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {detailTab === 'bottom-up' && (
                <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
                  <h2 className="text-[17px] font-semibold text-[#15333A]">
                    Rekap Agregasi Bottom-Up Individu
                  </h2>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E4DFD4] text-[11.5px] font-semibold text-[#566B70]">
                          <th className="py-3 pr-4">Tingkat</th>
                          <th className="py-3 pr-4">Kode</th>
                          <th className="py-3 pr-4">Uraian</th>
                          <th className="py-3 pr-4">Kelengkapan</th>
                          <th className="py-3 pr-4">Status</th>
                          <th className="py-3 text-right">Capaian Aktual</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE4] text-[13px]">
                        {sortedHasil.map((row) => (
                          <tr
                            key={`${row.jenis}-${row.id}`}
                            className="hover:bg-[#FAF8F3]/70 transition-colors"
                          >
                            <td className="py-3 pr-4 text-[#566B70] whitespace-nowrap">
                              {row.jenis}
                            </td>
                            <td className="py-3 pr-4 font-semibold text-[#15333A] whitespace-nowrap">
                              {row.kode}
                            </td>
                            <td className="py-3 pr-4 text-[#334B51]">
                              <div
                                className="max-w-[460px] truncate"
                                title={row.label}
                              >
                                {row.label}
                              </div>
                            </td>
                            <td className="py-3 pr-4 tabular-nums text-[#334B51] whitespace-nowrap">
                              {row.instrumen_lengkap} / {row.total_instrumen}
                            </td>
                            <td className="py-3 pr-4 whitespace-nowrap">
                              <StatusBadge status={row.status} />
                            </td>
                            <td className="py-3 text-right font-semibold tabular-nums text-[#15333A] whitespace-nowrap">
                              {formatIndonesianPercent(row.capaian)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          </>
        )}

        {renderModals()}
      </div>
    );
  }

  // LIST VIEW (/dosen/mahasiswa & /dosen/mahasiswa/:kelasMkId)
  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
            Capaian Mahasiswa
          </h1>
          <p className="text-[14px] text-[#566B70] mt-1.5">
            Pantau diagnosis CPMK tiap mahasiswa, identifikasi capaian di bawah{' '}
            {THRESHOLD_PCT}%, dan berikan tugas tambahan yang ternotifikasi
            langsung ke akun mahasiswa.
          </p>
        </div>

        <select
          aria-label="Pilih kelas mata kuliah"
          value={activeClassId}
          onChange={(e) => navigate(`/dosen/mahasiswa/${e.target.value}`)}
          disabled={classes.length === 0}
          className="min-w-[260px] h-[40px] px-3 rounded-[10px] bg-white border border-[#E4DFD4] text-[12.5px] font-semibold text-[#15333A] focus:outline-none focus:border-[#15333A]"
        >
          {classes.length === 0 ? (
            <option value="">Belum ada kelas diampu</option>
          ) : (
            classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.kelas} · {cls.kode_mk} - {cls.nama_mk}
              </option>
            ))
          )}
        </select>
      </div>

      <LockedPeriodBanner period={selectedPeriod} />

      {error && (
        <div
          role="alert"
          className="rounded-[10px] bg-[#FEF3F2] border border-[#FECDCA] px-4 py-3 text-[13px] text-[#B42318]"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div className="rounded-[10px] bg-[#E6F2EE] border border-[#B8DCD0] px-4 py-3 text-[13px] text-[#1A5C4D]">
          {feedback}
        </div>
      )}

      {classes.length === 0 ? (
        <div className="bg-white border border-[#E4DFD4] rounded-[12px] p-8 text-[13px] text-[#566B70]">
          Anda belum memiliki penugasan kelas MK pada periode ini.
        </div>
      ) : loadingWorkspace || loading ? (
        <LoadingSkeleton variant="dashboard" />
      ) : (
        <>
          {/* 4 KPI Ringkasan Kelas (Glassmorphism) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="loka-glass-kpi min-h-[116px] p-5 flex flex-col justify-between gap-2">
              <span className="relative text-[12.5px] font-medium text-[#566B70]">
                Total Mahasiswa
              </span>
              <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
                {studentRows.length}
              </div>
              <span className="relative text-[12px] text-[#566B70] truncate">
                {completeCount} selesai dinilai ·{' '}
                {activeClass ? activeClass.kelas : '—'}
              </span>
            </div>

            <div className="loka-glass-kpi min-h-[116px] p-5 flex flex-col justify-between gap-2">
              <span className="relative text-[12.5px] font-medium text-[#566B70]">
                Perlu Perhatian (&lt; {THRESHOLD_PCT}%)
              </span>
              <div className="relative flex items-center gap-2">
                <span className="text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
                  {needsAttentionCount}
                </span>
                {needsAttentionCount > 0 && (
                  <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#F7EAE1] text-[#9A4213] text-[11px] font-semibold">
                    Prioritas
                  </span>
                )}
              </div>
              <span className="relative text-[12px] text-[#566B70]">
                Memiliki CPMK / nilai di bawah batas
              </span>
            </div>

            <div className="loka-glass-kpi min-h-[116px] p-5 flex flex-col justify-between gap-2">
              <span className="relative text-[12.5px] font-medium text-[#566B70]">
                Tindak Lanjut Aktif
              </span>
              <div className="relative flex items-center gap-2">
                <span className="text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
                  {openFollowupCount}
                </span>
                {pendingReviewCount > 0 && (
                  <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#FDF6EB] border border-[#ECCD9F] text-[#9A4213] text-[11px] font-semibold">
                    {pendingReviewCount} perlu review
                  </span>
                )}
              </div>
              <span className="relative text-[12px] text-[#566B70]">
                Tugas tambahan berjalan pada kelas ini
              </span>
            </div>

            <div className="loka-glass-kpi min-h-[116px] p-5 flex flex-col justify-between gap-2">
              <span className="relative text-[12.5px] font-medium text-[#566B70]">
                Rata-rata Capaian MK
              </span>
              <div className="relative flex items-center gap-2.5">
                <span className="text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
                  {formatIndonesianPercent(mkSummary?.capaian)}
                </span>
                {mkSummary?.capaian !== null &&
                  mkSummary?.capaian !== undefined &&
                  (() => {
                    const avgGrade = getGradeLetter(mkSummary.capaian);
                    return avgGrade ? (
                      <span
                        className={`inline-flex items-center justify-center h-6 px-2.5 rounded-[6px] text-[12px] font-semibold ${getGradeBadgeClass(avgGrade.tone)}`}
                      >
                        {avgGrade.huruf}
                      </span>
                    ) : null;
                  })()}
              </div>
              <span className="relative text-[12px] text-[#566B70]">
                Dari {mkSummary?.mahasiswa_lengkap ?? 0} mahasiswa lengkap
              </span>
            </div>
          </div>

          {/* Tabel Ringkas Diagnosis Capaian Per Mahasiswa */}
          <section className="bg-white border border-[#E4DFD4] rounded-[12px] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4DFD4] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-semibold text-[#15333A]">
                  Daftar Capaian Mahasiswa ({filteredRows.length})
                </h2>
                <p className="text-[12px] text-[#566B70] mt-0.5">
                  Klik chip CPMK rendah atau tombol + Tugas untuk mengirim tugas
                  tambahan; klik baris untuk membuka radar individu.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <SearchInput
                  value={searchTerm}
                  onChange={setSearchTerm}
                  placeholder="Cari NIM atau nama mahasiswa..."
                  ariaLabel="Cari NIM atau nama mahasiswa"
                  className="w-[240px]"
                />
                <SegmentedControl
                  ariaLabel="Filter status mahasiswa"
                  variant="light"
                  size="sm"
                  value={listFilter}
                  onChange={setListFilter}
                  options={LIST_FILTER_OPTIONS}
                />
              </div>
            </div>

            {filteredRows.length === 0 ? (
              <div className="p-8 text-[13px] text-[#566B70]">
                {studentRows.length === 0
                  ? 'Belum ada mahasiswa terdaftar pada kelas ini.'
                  : 'Tidak ada mahasiswa yang cocok dengan filter saat ini.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF8F3] border-b border-[#E4DFD4] text-[11px] font-semibold tracking-[0.05em] uppercase text-[#566B70]">
                      <th className="py-3 pl-6 pr-3 w-[48px]">NO</th>
                      <th className="py-3 px-3 min-w-[210px]">MAHASISWA</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap w-[115px]">
                        CAPAIAN MK
                      </th>
                      <th className="py-3 px-3 text-center whitespace-nowrap w-[78px]">
                        HURUF
                      </th>
                      <th className="py-3 px-3 min-w-[230px]">
                        DIAGNOSIS CPMK
                      </th>
                      <th className="py-3 px-3 whitespace-nowrap w-[155px]">
                        TINDAK LANJUT
                      </th>
                      <th className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                        AKSI
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4] text-[13px]">
                    {filteredRows.map((row, idx) => (
                      <tr
                        key={row.mahasiswa_id}
                        onClick={() =>
                          navigate(
                            `/dosen/mahasiswa/${activeClassId}/${row.mahasiswa_id}`,
                          )
                        }
                        className="hover:bg-[#FAF8F3] cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 pl-6 pr-3 text-[#566B70] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-semibold text-[#15333A]">
                            {row.nama}
                          </div>
                          <div className="font-mono text-[11.5px] text-[#566B70]">
                            {row.nim_nidn}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right font-semibold tabular-nums text-[#15333A] whitespace-nowrap">
                          {formatIndonesianPercent(row.mkCapaian)}
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          {row.grade ? (
                            <span
                              className={`inline-flex items-center justify-center min-w-[34px] h-[26px] px-2 rounded-[6px] text-[12px] font-semibold ${getGradeBadgeClass(row.grade.tone)}`}
                            >
                              {row.grade.huruf}
                            </span>
                          ) : (
                            <span className="text-[#7A8C90]">—</span>
                          )}
                        </td>
                        <td
                          className="py-3.5 px-3"
                          onClick={(e) => {
                            if (row.lowCpmks.length > 0) e.stopPropagation();
                          }}
                        >
                          {row.lowCpmks.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {row.lowCpmks.map((c) => (
                                <button
                                  key={c.id}
                                  type="button"
                                  disabled={isPeriodLocked}
                                  title={
                                    isPeriodLocked
                                      ? `${c.kode}: ${formatIndonesianPercent(c.capaian)}`
                                      : `Klik untuk beri tugas tambahan ${c.kode}`
                                  }
                                  onClick={() =>
                                    !isPeriodLocked &&
                                    openCreateFollowupModal(row, c.id)
                                  }
                                  className="inline-flex items-center gap-1 h-6 px-2 rounded-[6px] bg-[#F7EAE1] hover:bg-[#F0D5C2] border border-[#E8B899]/70 text-[11.5px] font-semibold text-[#9A4213] tabular-nums cursor-pointer disabled:cursor-default transition-colors"
                                >
                                  <span>{c.kode}</span>
                                  <span>·</span>
                                  <span>
                                    {formatIndonesianPercent(c.capaian)}
                                  </span>
                                </button>
                              ))}
                            </div>
                          ) : row.cpmkList.length > 0 &&
                            row.completeCpmkCount === row.cpmkList.length ? (
                            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1A5C4D]">
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-[#1A5C4D]"
                                aria-hidden="true"
                              />
                              Tuntas ({row.cpmkList.length}/
                              {row.cpmkList.length})
                            </span>
                          ) : (
                            <span className="text-[12px] text-[#7A8C90]">
                              Menunggu nilai ({row.completeCpmkCount}/
                              {row.cpmkList.length} CPMK)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          {row.activeFollowup ? (
                            <FollowupStatusBadge
                              status={row.activeFollowup.status}
                            />
                          ) : (
                            <span className="text-[12px] text-[#9AA8AB]">—</span>
                          )}
                        </td>
                        <td
                          className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {row.pendingReview && !isPeriodLocked && (
                              <button
                                type="button"
                                onClick={() =>
                                  openReviewModal(row.pendingReview)
                                }
                                className="loka-glass-btn-green h-[30px] px-2.5 rounded-[7px] text-[12px] font-semibold cursor-pointer"
                              >
                                Review
                              </button>
                            )}
                            {!isPeriodLocked &&
                              !row.pendingReview &&
                              row.needsAttention && (
                                <button
                                  type="button"
                                  onClick={() => openCreateFollowupModal(row)}
                                  className="h-[30px] px-2.5 rounded-[7px] bg-[#F7EAE1] hover:bg-[#F0D5C2] border border-[#E8B899]/60 text-[12px] font-semibold text-[#9A4213] cursor-pointer transition-colors"
                                >
                                  + Tugas
                                </button>
                              )}
                            <Link
                              to={`/dosen/mahasiswa/${activeClassId}/${row.mahasiswa_id}`}
                              className="inline-flex items-center h-[30px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] text-[12px] font-semibold text-[#15333A] transition-colors"
                            >
                              Detail →
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {renderModals()}
    </div>
  );
}
