import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  LoadingSkeleton,
  LockedPeriodBanner,
} from '../../components/states/SystemStates.jsx';
import {
  PencilIcon,
  PlusIcon,
  RequiredStar,
  TrashIcon,
} from '../../components/ui/ActionIcons.jsx';
import NeuActionButton from '../../components/ui/NeuActionButton.jsx';
import SegmentedControl from '../../components/ui/SegmentedControl.jsx';
import { useDosenWorkspace } from '../../context/DosenWorkspaceContext.jsx';
import {
  copyRancangan,
  createCpmk,
  createInstrumen,
  createSubCpmk,
  deleteCpmk,
  deleteInstrumen,
  deleteSubCpmk,
  getRancanganDetail,
  replaceCpmkCpl,
  updateCpmk,
  updateInstrumen,
  updateSubCpmk,
} from '../../lib/dosenApi.js';
import {
  STANDARD_INSTRUMENT_KINDS,
  getInstrumentKindMeta,
} from '../../lib/gradeScale.js';

function formatWeight(value) {
  const num = Number(value ?? 0);
  return `${num.toFixed(2).replace('.', ',')}%`;
}

const INSTRUMENT_KIND_SEGMENT_OPTIONS = STANDARD_INSTRUMENT_KINDS.map((k) => ({
  value: k.value,
  label: `${k.label} ${k.defaultWeight}%`,
}));

export default function DosenRancanganPage() {
  const { rancanganId } = useParams();
  const navigate = useNavigate();
  const {
    allDesigns,
    periodDesigns,
    selectedPeriod,
    classes,
    refreshDosenWorkspace,
  } = useDosenWorkspace();

  const activeId = rancanganId || periodDesigns[0]?.id || '';

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null); // { type: 'cpmk'|'sub'|'inst', id }

  // Modal Tambah / Ubah CPMK
  const [cpmkModalMode, setCpmkModalMode] = useState(''); // '' | 'create' | 'edit'
  const [editingCpmkId, setEditingCpmkId] = useState('');
  const [cpmkModalError, setCpmkModalError] = useState('');
  const [cpmkForm, setCpmkForm] = useState({
    kode_cpmk: '',
    deskripsi: '',
    cpl_ids: [],
  });

  // Form Sub-CPMK & Instrumen inline
  const [addingSubForCpmkId, setAddingSubForCpmkId] = useState('');
  const [subForm, setSubForm] = useState({ kode_sub: '', deskripsi: '' });
  const [editingSubId, setEditingSubId] = useState('');
  const [editSubForm, setEditSubForm] = useState({
    kode_sub: '',
    deskripsi: '',
  });

  const [addingInstForSubId, setAddingInstForSubId] = useState('');
  const [instForm, setInstForm] = useState({
    nama_instrumen: '',
    jenis_instrumen: 'Tugas',
  });
  const [editingInstId, setEditingInstId] = useState('');
  const [editInstForm, setEditInstForm] = useState({
    nama_instrumen: '',
    jenis_instrumen: 'Tugas',
  });

  const [copySourceId, setCopySourceId] = useState('');
  const [chosenClassId, setChosenClassId] = useState('');

  const cpmkModalOpen =
    cpmkModalMode === 'create' || cpmkModalMode === 'edit';

  const loadDetail = useCallback(async () => {
    if (!activeId) {
      setDetail(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await getRancanganDetail(activeId);
      setDetail(data);
      setChosenClassId((prev) =>
        prev && data.kelas_pengguna.some((k) => k.kelas_mk_id === prev)
          ? prev
          : data.kelas_pengguna[0]?.kelas_mk_id || '',
      );
    } catch (err) {
      setError(err.message || 'Gagal memuat detail rancangan penilaian.');
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [activeId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    setError('');
    setFeedback('');
    setConfirmDelete(null);
    setCpmkModalMode('');
    setEditingCpmkId('');
    setCpmkModalError('');
    setAddingSubForCpmkId('');
    setEditingSubId('');
    setAddingInstForSubId('');
    setEditingInstId('');
  }, [activeId]);

  useEffect(() => {
    if (!cpmkModalOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && busyKey !== 'cpmk-submit') {
        setCpmkModalMode('');
        setEditingCpmkId('');
        setCpmkModalError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busyKey, cpmkModalOpen]);

  const mkNameByDesignId = useMemo(() => {
    const map = {};
    for (const cls of classes) {
      map[cls.rancangan_id] = cls.nama_mk;
    }
    return map;
  }, [classes]);

  const copyCandidates = useMemo(() => {
    if (!detail) return [];
    return allDesigns.filter(
      (d) =>
        d.id !== detail.id &&
        d.kurikulum_mk_id === detail.kurikulum_mk_id &&
        Number(d.total_bobot) > 0,
    );
  }, [allDesigns, detail]);

  useEffect(() => {
    if (!copySourceId && copyCandidates[0]?.id) {
      setCopySourceId(copyCandidates[0].id);
    }
  }, [copyCandidates, copySourceId]);

  const cplById = useMemo(
    () =>
      Object.fromEntries((detail?.cpl_tersedia || []).map((c) => [c.id, c])),
    [detail?.cpl_tersedia],
  );

  const afterMutation = async (message) => {
    setFeedback(message);
    await Promise.all([loadDetail(), refreshDosenWorkspace()]);
  };

  const openCreateCpmkModal = () => {
    setError('');
    setFeedback('');
    setConfirmDelete(null);
    setCpmkModalError('');
    setEditingCpmkId('');
    setCpmkForm({ kode_cpmk: '', deskripsi: '', cpl_ids: [] });
    setCpmkModalMode('create');
  };

  const openEditCpmkModal = (cpmk) => {
    setError('');
    setFeedback('');
    setConfirmDelete(null);
    setCpmkModalError('');
    setEditingCpmkId(cpmk.id);
    setCpmkForm({
      kode_cpmk: cpmk.kode_cpmk,
      deskripsi: cpmk.deskripsi,
      cpl_ids: cpmk.cpl_ids || [],
    });
    setCpmkModalMode('edit');
  };

  const closeCpmkModal = () => {
    if (busyKey === 'cpmk-submit') return;
    setCpmkModalMode('');
    setEditingCpmkId('');
    setCpmkModalError('');
  };

  const handleCopyDesign = async () => {
    if (!detail || !copySourceId) return;
    setError('');
    setFeedback('');
    setBusyKey('copy');
    try {
      await copyRancangan(detail.id, copySourceId);
      await afterMutation(
        'Draft rancangan berhasil disalin dari periode sebelumnya.',
      );
    } catch (err) {
      setError(err.message || 'Gagal menyalin rancangan.');
    } finally {
      setBusyKey('');
    }
  };

  const handleCpmkModalSubmit = async (e) => {
    e.preventDefault();
    if (!detail) return;
    setCpmkModalError('');
    setError('');
    setFeedback('');
    setBusyKey('cpmk-submit');
    try {
      if (cpmkModalMode === 'create') {
        await createCpmk(detail.id, {
          kode_cpmk: cpmkForm.kode_cpmk.trim(),
          deskripsi: cpmkForm.deskripsi.trim(),
          cpl_ids: cpmkForm.cpl_ids,
        });
        setCpmkModalMode('');
        setEditingCpmkId('');
        await afterMutation('CPMK baru berhasil ditambahkan.');
      } else {
        await updateCpmk(detail.id, editingCpmkId, {
          kode_cpmk: cpmkForm.kode_cpmk.trim(),
          deskripsi: cpmkForm.deskripsi.trim(),
        });
        setCpmkModalMode('');
        setEditingCpmkId('');
        await afterMutation('CPMK berhasil diperbarui.');
      }
    } catch (err) {
      setCpmkModalError(
        err.message ||
          (cpmkModalMode === 'create'
            ? 'Gagal menambah CPMK.'
            : 'Gagal memperbarui CPMK.'),
      );
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteCpmk = async (cpmk) => {
    setError('');
    setFeedback('');
    setBusyKey(cpmk.id);
    try {
      await deleteCpmk(detail.id, cpmk.id);
      setConfirmDelete(null);
      await afterMutation(`CPMK ${cpmk.kode_cpmk} dihapus.`);
    } catch (err) {
      setError(err.message || 'Gagal menghapus CPMK.');
    } finally {
      setBusyKey('');
    }
  };

  const handleToggleCpmkCpl = async (cpmk, cplId) => {
    if (detail.struktur_terkunci) return;
    setError('');
    setFeedback('');
    setBusyKey(`cpl-${cpmk.id}`);
    const exists = cpmk.cpl_ids.includes(cplId);
    const nextIds = exists
      ? cpmk.cpl_ids.filter((id) => id !== cplId)
      : [...cpmk.cpl_ids, cplId];
    try {
      await replaceCpmkCpl(detail.id, cpmk.id, nextIds);
      await afterMutation(`Pemetaan CPL untuk ${cpmk.kode_cpmk} diperbarui.`);
    } catch (err) {
      setError(err.message || 'Gagal memperbarui pemetaan CPL.');
    } finally {
      setBusyKey('');
    }
  };

  const handleCreateSub = async (e, cpmkId) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setBusyKey(`sub-add-${cpmkId}`);
    try {
      await createSubCpmk(detail.id, cpmkId, subForm);
      setSubForm({ kode_sub: '', deskripsi: '' });
      setAddingSubForCpmkId('');
      await afterMutation('Sub-CPMK ditambahkan.');
    } catch (err) {
      setError(err.message || 'Gagal menambah Sub-CPMK.');
    } finally {
      setBusyKey('');
    }
  };

  const handleUpdateSub = async (e, cpmkId, subId) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setBusyKey(subId);
    try {
      await updateSubCpmk(detail.id, cpmkId, subId, editSubForm);
      setEditingSubId('');
      await afterMutation('Sub-CPMK diperbarui.');
    } catch (err) {
      setError(err.message || 'Gagal memperbarui Sub-CPMK.');
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteSub = async (cpmkId, sub) => {
    setError('');
    setFeedback('');
    setBusyKey(sub.id);
    try {
      await deleteSubCpmk(detail.id, cpmkId, sub.id);
      setConfirmDelete(null);
      await afterMutation(`Sub-CPMK ${sub.kode_sub} dihapus.`);
    } catch (err) {
      setError(err.message || 'Gagal menghapus Sub-CPMK.');
    } finally {
      setBusyKey('');
    }
  };

  const handleCreateInst = async (e, cpmkId, subId) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setBusyKey(`inst-add-${subId}`);
    try {
      await createInstrumen(detail.id, cpmkId, subId, instForm);
      setInstForm({
        nama_instrumen: '',
        jenis_instrumen: 'Tugas',
      });
      setAddingInstForSubId('');
      await afterMutation('Instrumen penilaian ditambahkan.');
    } catch (err) {
      setError(err.message || 'Gagal menambah instrumen.');
    } finally {
      setBusyKey('');
    }
  };

  const handleUpdateInst = async (e, cpmkId, subId, instId) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setBusyKey(instId);
    try {
      await updateInstrumen(detail.id, cpmkId, subId, instId, editInstForm);
      setEditingInstId('');
      await afterMutation('Instrumen penilaian diperbarui.');
    } catch (err) {
      setError(err.message || 'Gagal memperbarui instrumen.');
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteInst = async (cpmkId, subId, inst) => {
    setError('');
    setFeedback('');
    setBusyKey(inst.id);
    try {
      await deleteInstrumen(detail.id, cpmkId, subId, inst.id);
      setConfirmDelete(null);
      await afterMutation(`Instrumen "${inst.nama_instrumen}" dihapus.`);
    } catch (err) {
      setError(err.message || 'Gagal menghapus instrumen.');
    } finally {
      setBusyKey('');
    }
  };

  const totalWeightNum = Number(detail?.total_bobot ?? 0);
  const structureStats = useMemo(() => {
    const kinds = new Set();
    let subCount = 0;
    let instCount = 0;
    for (const cpmk of detail?.cpmk ?? []) {
      for (const sub of cpmk.sub_cpmk ?? []) {
        subCount += 1;
        for (const inst of sub.instrumen ?? []) {
          instCount += 1;
          kinds.add(inst.jenis_instrumen);
        }
      }
    }
    return {
      cpmkCount: detail?.cpmk?.length ?? 0,
      subCount,
      instCount,
      coveredKinds: kinds,
    };
  }, [detail]);

  const missingKinds = useMemo(
    () =>
      STANDARD_INSTRUMENT_KINDS.filter(
        (kind) => !structureStats.coveredKinds.has(kind.value),
      ),
    [structureStats.coveredKinds],
  );

  const activeMkName = detail ? mkNameByDesignId[detail.id] || 'Mata kuliah' : '';

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Link
            to="/dosen"
            className="mt-1 h-[36px] px-3 rounded-[9px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[13px] font-medium text-[#15333A] inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <span aria-hidden="true">←</span>
            <span>Dashboard</span>
          </Link>

          <div className="flex flex-col gap-1">
            <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
              Rancangan Penilaian
            </h1>
            <p className="text-[14px] text-[#566B70]">
              {detail
                ? `${activeMkName} · ${detail.tahun_akademik} ${detail.semester} · ${detail.kelas_pengguna.map((k) => k.label).join(', ')}`
                : 'Susun CPMK, pemetaan CPL, Sub-CPMK, dan instrumen penilaian.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {periodDesigns.length > 1 && (
            <select
              aria-label="Pilih rancangan mata kuliah"
              value={activeId}
              onChange={(e) => navigate(`/dosen/rancangan/${e.target.value}`)}
              className="min-w-[240px] h-[40px] px-3 rounded-[10px] bg-white border border-[#E4DFD4] text-[12.5px] font-semibold text-[#15333A]"
            >
              {periodDesigns.map((d) => (
                <option key={d.id} value={d.id}>
                  {mkNameByDesignId[d.id] || 'Mata kuliah'} (
                  {d.kelas_pengguna.map((k) => k.label).join(', ')})
                </option>
              ))}
            </select>
          )}

          {detail && (
            <Link
              to={`/dosen/rps/${detail.id}`}
              className="h-[40px] px-3.5 rounded-[10px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[12.5px] font-semibold text-[#15333A] inline-flex items-center gap-1.5 transition-colors shrink-0"
            >
              <span>Buka Dokumen RPS →</span>
            </Link>
          )}

          {detail && !detail.struktur_terkunci && (
            <NeuActionButton onClick={openCreateCpmkModal}>
              Tambah CPMK
            </NeuActionButton>
          )}
        </div>
      </div>

      <LockedPeriodBanner period={selectedPeriod} />

      {/* 3 Kartu KPI Glassmorphism */}
      {detail && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="loka-glass-kpi min-h-[116px] p-5 flex flex-col justify-between gap-2">
            <span className="relative text-[12.5px] font-medium text-[#566B70]">
              Status Rancangan
            </span>
            <div className="relative flex flex-wrap items-center gap-2">
              <span className="text-[22px] font-bold leading-[28px] text-[#15333A]">
                {detail.struktur_terkunci
                  ? 'Struktur Terkunci'
                  : detail.siap_dinilai
                    ? 'Siap Dinilai'
                    : 'Draft Belum Siap'}
              </span>
              <span
                className={[
                  'inline-flex items-center h-6 px-2.5 rounded-full text-[11px] font-semibold',
                  detail.siap_dinilai
                    ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                    : 'bg-[#F7EAE1] text-[#B55824]',
                ].join(' ')}
              >
                {detail.struktur_terkunci
                  ? 'Terkunci'
                  : detail.siap_dinilai
                    ? 'Lengkap'
                    : 'Draft'}
              </span>
            </div>
            <span className="relative text-[12px] text-[#566B70] truncate">
              {detail.struktur_terkunci
                ? detail.alasan_terkunci || 'Nilai pertama sudah masuk'
                : detail.siap_dinilai
                  ? 'Seluruh CPMK terpetakan & bobot 100%'
                  : detail.alasan_belum_siap[0] || 'Lengkapi struktur CPMK'}
            </span>
          </div>

          <div className="loka-glass-kpi min-h-[116px] p-5 flex flex-col justify-between gap-2">
            <span className="relative text-[12.5px] font-medium text-[#566B70]">
              Total Bobot Instrumen
            </span>
            <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
              {totalWeightNum.toFixed(0)} / 100%
            </div>
            <span className="relative text-[12px] text-[#566B70] truncate">
              {structureStats.coveredKinds.size} / 4 komponen (Tugas, Quiz, UTS,
              UAS)
            </span>
          </div>

          <div className="loka-glass-kpi min-h-[116px] p-5 flex flex-col justify-between gap-2">
            <span className="relative text-[12.5px] font-medium text-[#566B70]">
              Struktur &amp; Kelas Bersama
            </span>
            <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
              {structureStats.cpmkCount} CPMK
            </div>
            <span className="relative text-[12px] text-[#566B70] truncate">
              {structureStats.subCount} Sub-CPMK · {structureStats.instCount}{' '}
              Instrumen · {detail.kelas_pengguna.length} kelas
            </span>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-[10px] bg-[#F7EAE1] border border-[#E8B899] px-4 py-3 text-[13px] text-[#9A4213]"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div className="rounded-[10px] bg-[#E6F2EE] border border-[#B8DCD0] px-4 py-3 text-[13px] text-[#1A5C4D]">
          {feedback}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton variant="table" />
      ) : !detail ? (
        <div className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 text-[13px] text-[#566B70]">
          Belum ada rancangan penilaian pada periode terpilih.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,738fr)_minmax(0,374fr)] gap-6 items-start">
          {/* Kolom Kiri: Struktur Penilaian */}
          <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFECE4] pb-4">
              <div>
                <h2 className="text-[18px] font-semibold text-[#15333A]">
                  Pemetaan dan Instrumen
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-1">
                  Bobot dihitung otomatis dari jenis penilaian: Tugas 10% · Quiz
                  15% · UTS 35% · UAS 40% (dibagi rata bila jenis sama dipakai
                  lebih dari satu instrumen).
                </p>
              </div>
            </div>

            {/* Salin dari periode sebelumnya bila draft masih kosong */}
            {!detail.struktur_terkunci &&
              detail.cpmk.length === 0 &&
              copyCandidates.length > 0 && (
                <div className="rounded-[10px] bg-[#FAF8F3] border border-[#E4DFD4] p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-col gap-1">
                    <span className="text-[13px] font-semibold text-[#15333A]">
                      Salin dari rancangan periode sebelumnya
                    </span>
                    <span className="text-[12px] text-[#566B70]">
                      Hanya tersedia saat draft masih kosong pada MK kurikulum
                      yang sama.
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      aria-label="Pilih sumber rancangan"
                      value={copySourceId}
                      onChange={(e) => setCopySourceId(e.target.value)}
                      className="loka-field h-[36px] px-3 text-[12px] text-[#15333A]"
                    >
                      {copyCandidates.map((cand) => (
                        <option key={cand.id} value={cand.id}>
                          {cand.tahun_akademik} {cand.semester} (
                          {formatWeight(cand.total_bobot)})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busyKey === 'copy'}
                      onClick={handleCopyDesign}
                      className="h-[36px] px-3.5 rounded-[8px] bg-[#15333A] hover:bg-[#193A40] text-white transition-colors text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {busyKey === 'copy' ? 'Menyalin...' : 'Salin Draft'}
                    </button>
                  </div>
                </div>
              )}

            {/* Daftar CPMK */}
            {detail.cpmk.length === 0 ? (
              <p className="py-6 text-[13px] text-[#566B70]">
                Belum ada CPMK pada rancangan ini. Klik{' '}
                <strong>Tambah CPMK</strong> di kanan atas untuk memulai
                penyusunan.
              </p>
            ) : (
              <div className="divide-y divide-[#EFECE4]">
                {detail.cpmk.map((cpmk) => {
                  const isConfirmingCpmk =
                    confirmDelete?.type === 'cpmk' &&
                    confirmDelete.id === cpmk.id;
                  return (
                    <div
                      key={cpmk.id}
                      className="py-5 first:pt-1 flex flex-col gap-4"
                    >
                      {/* Header CPMK */}
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex flex-col gap-1.5 min-w-0">
                          <h3 className="text-[16px] font-semibold leading-[22px] text-[#15333A]">
                            <span className="font-mono">{cpmk.kode_cpmk}</span>{' '}
                            <span className="font-normal text-[14.5px] text-[#334B51]">
                              {cpmk.deskripsi}
                            </span>
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            {detail.struktur_terkunci ? (
                              cpmk.cpl_ids.length > 0 ? (
                                cpmk.cpl_ids.map((cid) => (
                                  <span
                                    key={cid}
                                    className="px-2.5 py-0.5 rounded-[6px] bg-[#E6F2EE] border border-[#C6DFD7] text-[11.5px] font-semibold text-[#1A5C4D]"
                                  >
                                    {cplById[cid]?.kode_cpl || '—'}
                                  </span>
                                ))
                              ) : (
                                <span className="text-[12px] text-[#B55824]">
                                  Belum dipetakan ke CPL
                                </span>
                              )
                            ) : (
                              <>
                                <span className="text-[11.5px] text-[#566B70] mr-0.5">
                                  Pemetaan CPL:
                                </span>
                                {detail.cpl_tersedia.map((cpl) => {
                                  const active = cpmk.cpl_ids.includes(cpl.id);
                                  return (
                                    <button
                                      key={cpl.id}
                                      type="button"
                                      disabled={busyKey === `cpl-${cpmk.id}`}
                                      onClick={() =>
                                        handleToggleCpmkCpl(cpmk, cpl.id)
                                      }
                                      className={[
                                        'h-[26px] px-2.5 rounded-[6px] text-[11.5px] font-semibold border cursor-pointer transition-colors disabled:opacity-50',
                                        active
                                          ? 'bg-[#15333A] border-[#15333A] text-white'
                                          : 'bg-[#FAF8F3] border-[#E4DFD4] text-[#334B51] hover:border-[#15333A]',
                                      ].join(' ')}
                                    >
                                      {cpl.kode_cpl}
                                    </button>
                                  );
                                })}
                              </>
                            )}
                          </div>
                        </div>

                        {!detail.struktur_terkunci && (
                          <div className="inline-flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              title={`Edit ${cpmk.kode_cpmk}`}
                              aria-label={`Edit ${cpmk.kode_cpmk}`}
                              disabled={busyKey === cpmk.id}
                              onClick={() => openEditCpmkModal(cpmk)}
                              className="w-[32px] h-[32px] rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[#566B70] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                            >
                              <PencilIcon />
                            </button>
                            <button
                              type="button"
                              title={`Hapus ${cpmk.kode_cpmk}`}
                              aria-label={`Hapus ${cpmk.kode_cpmk}`}
                              disabled={busyKey === cpmk.id}
                              onClick={() =>
                                setConfirmDelete(
                                  isConfirmingCpmk
                                    ? null
                                    : { type: 'cpmk', id: cpmk.id },
                                )
                              }
                              className={[
                                'w-[32px] h-[32px] rounded-[7px] border inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50',
                                isConfirmingCpmk
                                  ? 'border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]'
                                  : 'border-transparent hover:border-[#FECDCA] hover:bg-[#FEF3F2] text-[#7A8C90] hover:text-[#B42318]',
                              ].join(' ')}
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        )}
                      </div>

                      {!detail.struktur_terkunci && isConfirmingCpmk && (
                        <div className="rounded-[9px] bg-[#FEF3F2] border border-[#FECDCA] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
                          <span className="text-[12.5px] text-[#912018]">
                            Hapus <strong>{cpmk.kode_cpmk}</strong> beserta
                            seluruh Sub-CPMK dan instrumennya?
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busyKey === cpmk.id}
                              onClick={() => setConfirmDelete(null)}
                              className="h-[28px] px-3 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] font-medium text-[#334B51] cursor-pointer"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === cpmk.id}
                              onClick={() => handleDeleteCpmk(cpmk)}
                              className="h-[28px] px-3 rounded-[7px] bg-[#B42318] hover:bg-[#912018] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-60"
                            >
                              {busyKey === cpmk.id
                                ? 'Menghapus...'
                                : 'Ya, Hapus'}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Daftar Sub-CPMK */}
                      <div className="pl-4 border-l-2 border-[#EFECE4] flex flex-col gap-3.5">
                        {cpmk.sub_cpmk.map((sub) => {
                          const isConfirmingSub =
                            confirmDelete?.type === 'sub' &&
                            confirmDelete.id === sub.id;
                          return (
                            <div key={sub.id} className="flex flex-col gap-2">
                              {editingSubId === sub.id ? (
                                <form
                                  onSubmit={(e) =>
                                    handleUpdateSub(e, cpmk.id, sub.id)
                                  }
                                  className="rounded-[10px] bg-[#FAF8F3] border border-[#E4DFD4] p-3 grid grid-cols-1 sm:grid-cols-[140px_1fr_auto_auto] gap-2.5 items-end"
                                >
                                  <div className="flex flex-col gap-1">
                                    <label className="text-[11px] font-medium text-[#334B51] inline-flex items-center">
                                      <span>Kode Sub-CPMK</span>
                                      <RequiredStar />
                                    </label>
                                    <input
                                      type="text"
                                      required
                                      maxLength={20}
                                      value={editSubForm.kode_sub}
                                      onChange={(e) =>
                                        setEditSubForm((prev) => ({
                                          ...prev,
                                          kode_sub: e.target.value,
                                        }))
                                      }
                                      className="loka-field h-[34px] px-2.5 text-[13px] text-[#15333A]"
                                    />
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    <label className="text-[11px] font-medium text-[#334B51] inline-flex items-center">
                                      <span>Deskripsi Sub-CPMK</span>
                                      <RequiredStar />
                                    </label>
                                    <input
                                      type="text"
                                      required
                                      value={editSubForm.deskripsi}
                                      onChange={(e) =>
                                        setEditSubForm((prev) => ({
                                          ...prev,
                                          deskripsi: e.target.value,
                                        }))
                                      }
                                      className="loka-field h-[34px] px-2.5 text-[13px] text-[#15333A]"
                                    />
                                  </div>
                                  <button
                                    type="submit"
                                    disabled={busyKey === sub.id}
                                    className="loka-glass-btn-green h-[34px] px-3 rounded-[8px] text-[12px] font-semibold cursor-pointer"
                                  >
                                    Simpan
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingSubId('')}
                                    className="h-[34px] px-3 rounded-[8px] border border-[#E4DFD4] bg-white text-[12px] text-[#334B51] cursor-pointer"
                                  >
                                    Batal
                                  </button>
                                </form>
                              ) : (
                                <div className="flex items-start justify-between gap-3">
                                  <p className="text-[14px] leading-[20px] text-[#15333A] pt-0.5">
                                    <span className="font-mono text-[13px] font-semibold">
                                      {sub.kode_sub}
                                    </span>{' '}
                                    <span className="text-[#334B51]">
                                      {sub.deskripsi}
                                    </span>
                                  </p>
                                  {!detail.struktur_terkunci && (
                                    <div className="inline-flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setConfirmDelete(null);
                                          setAddingInstForSubId(sub.id);
                                          setInstForm({
                                            nama_instrumen: '',
                                            jenis_instrumen: 'Tugas',
                                          });
                                        }}
                                        className="h-[30px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[11.5px] font-semibold text-[#15333A] inline-flex items-center gap-1 cursor-pointer transition-colors"
                                      >
                                        <PlusIcon className="w-[13px] h-[13px]" />
                                        <span>Instrumen</span>
                                      </button>
                                      <button
                                        type="button"
                                        title={`Edit ${sub.kode_sub}`}
                                        aria-label={`Edit ${sub.kode_sub}`}
                                        onClick={() => {
                                          setConfirmDelete(null);
                                          setEditingSubId(sub.id);
                                          setEditSubForm({
                                            kode_sub: sub.kode_sub,
                                            deskripsi: sub.deskripsi,
                                          });
                                        }}
                                        className="w-[30px] h-[30px] rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[#566B70] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer transition-colors"
                                      >
                                        <PencilIcon className="w-[14px] h-[14px]" />
                                      </button>
                                      <button
                                        type="button"
                                        title={`Hapus ${sub.kode_sub}`}
                                        aria-label={`Hapus ${sub.kode_sub}`}
                                        disabled={busyKey === sub.id}
                                        onClick={() =>
                                          setConfirmDelete(
                                            isConfirmingSub
                                              ? null
                                              : { type: 'sub', id: sub.id },
                                          )
                                        }
                                        className={[
                                          'w-[30px] h-[30px] rounded-[7px] border inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50',
                                          isConfirmingSub
                                            ? 'border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]'
                                            : 'border-transparent hover:border-[#FECDCA] hover:bg-[#FEF3F2] text-[#7A8C90] hover:text-[#B42318]',
                                        ].join(' ')}
                                      >
                                        <TrashIcon className="w-[14px] h-[14px]" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}

                              {!detail.struktur_terkunci && isConfirmingSub && (
                                <div className="rounded-[9px] bg-[#FEF3F2] border border-[#FECDCA] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[12px] text-[#912018]">
                                    Hapus Sub-CPMK{' '}
                                    <strong>{sub.kode_sub}</strong> beserta
                                    instrumennya?
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      disabled={busyKey === sub.id}
                                      onClick={() => setConfirmDelete(null)}
                                      className="h-[26px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white text-[11.5px] font-medium text-[#334B51] cursor-pointer"
                                    >
                                      Batal
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyKey === sub.id}
                                      onClick={() =>
                                        handleDeleteSub(cpmk.id, sub)
                                      }
                                      className="h-[26px] px-2.5 rounded-[7px] bg-[#B42318] hover:bg-[#912018] text-white text-[11.5px] font-semibold cursor-pointer disabled:opacity-60"
                                    >
                                      {busyKey === sub.id
                                        ? 'Menghapus...'
                                        : 'Ya, Hapus'}
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Daftar Instrumen */}
                              <div className="pl-3 flex flex-col gap-1.5">
                                {sub.instrumen.map((inst) => {
                                  const isConfirmingInst =
                                    confirmDelete?.type === 'inst' &&
                                    confirmDelete.id === inst.id;
                                  return editingInstId === inst.id ? (
                                    <form
                                      key={inst.id}
                                      onSubmit={(e) =>
                                        handleUpdateInst(
                                          e,
                                          cpmk.id,
                                          sub.id,
                                          inst.id,
                                        )
                                      }
                                      className="rounded-[9px] bg-[#FAF8F3] border border-[#E4DFD4] p-3 flex flex-col gap-3"
                                    >
                                      <div className="flex flex-col gap-1">
                                        <label className="text-[11px] font-medium text-[#334B51] inline-flex items-center">
                                          <span>Nama Instrumen</span>
                                          <RequiredStar />
                                        </label>
                                        <input
                                          type="text"
                                          required
                                          maxLength={100}
                                          value={editInstForm.nama_instrumen}
                                          onChange={(e) =>
                                            setEditInstForm((prev) => ({
                                              ...prev,
                                              nama_instrumen: e.target.value,
                                            }))
                                          }
                                          className="loka-field h-[34px] px-2.5 text-[13px] text-[#15333A]"
                                        />
                                      </div>
                                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                                        <SegmentedControl
                                          ariaLabel="Jenis penilaian instrumen"
                                          variant="light"
                                          size="sm"
                                          value={editInstForm.jenis_instrumen}
                                          onChange={(val) =>
                                            setEditInstForm((prev) => ({
                                              ...prev,
                                              jenis_instrumen: val,
                                            }))
                                          }
                                          options={
                                            INSTRUMENT_KIND_SEGMENT_OPTIONS
                                          }
                                        />
                                        <div className="flex items-center gap-1.5">
                                          <button
                                            type="submit"
                                            disabled={busyKey === inst.id}
                                            className="loka-glass-btn-green h-[32px] px-3 rounded-[8px] text-[12px] font-semibold cursor-pointer"
                                          >
                                            Simpan
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setEditingInstId('')}
                                            className="h-[32px] px-3 rounded-[8px] border border-[#E4DFD4] bg-white text-[12px] text-[#334B51] cursor-pointer"
                                          >
                                            Batal
                                          </button>
                                        </div>
                                      </div>
                                    </form>
                                  ) : (
                                    <div
                                      key={inst.id}
                                      className="flex flex-col gap-1.5"
                                    >
                                      <div className="flex items-center justify-between gap-3 py-1.5 px-3 rounded-[8px] bg-[#FAF8F3]/80 border border-[#EFECE4] text-[13px]">
                                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                                          <span className="font-medium text-[#15333A] truncate">
                                            {inst.nama_instrumen}
                                          </span>
                                          <span className="px-2 py-0.5 rounded-[6px] bg-[#E6F2EE] text-[11px] font-semibold text-[#1A5C4D] shrink-0">
                                            {
                                              getInstrumentKindMeta(
                                                inst.jenis_instrumen,
                                              ).label
                                            }
                                          </span>
                                        </div>

                                        <div className="flex items-center gap-2.5 shrink-0">
                                          <span className="font-semibold tabular-nums text-[#15333A]">
                                            {formatWeight(
                                              inst.bobot_persentase,
                                            )}
                                          </span>
                                          {!detail.struktur_terkunci && (
                                            <div className="inline-flex items-center gap-1">
                                              <button
                                                type="button"
                                                title={`Edit ${inst.nama_instrumen}`}
                                                aria-label={`Edit ${inst.nama_instrumen}`}
                                                onClick={() => {
                                                  setConfirmDelete(null);
                                                  setEditingInstId(inst.id);
                                                  setEditInstForm({
                                                    nama_instrumen:
                                                      inst.nama_instrumen,
                                                    jenis_instrumen:
                                                      inst.jenis_instrumen,
                                                  });
                                                }}
                                                className="w-[28px] h-[28px] rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] text-[#566B70] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer transition-colors"
                                              >
                                                <PencilIcon className="w-[13px] h-[13px]" />
                                              </button>
                                              <button
                                                type="button"
                                                title={`Hapus ${inst.nama_instrumen}`}
                                                aria-label={`Hapus ${inst.nama_instrumen}`}
                                                disabled={busyKey === inst.id}
                                                onClick={() =>
                                                  setConfirmDelete(
                                                    isConfirmingInst
                                                      ? null
                                                      : {
                                                          type: 'inst',
                                                          id: inst.id,
                                                        },
                                                  )
                                                }
                                                className={[
                                                  'w-[28px] h-[28px] rounded-[7px] border inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50',
                                                  isConfirmingInst
                                                    ? 'border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]'
                                                    : 'border-transparent hover:border-[#FECDCA] hover:bg-[#FEF3F2] text-[#7A8C90] hover:text-[#B42318]',
                                                ].join(' ')}
                                              >
                                                <TrashIcon className="w-[13px] h-[13px]" />
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      {!detail.struktur_terkunci &&
                                        isConfirmingInst && (
                                          <div className="rounded-[8px] bg-[#FEF3F2] border border-[#FECDCA] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                                            <span className="text-[12px] text-[#912018]">
                                              Hapus instrumen{' '}
                                              <strong>
                                                {inst.nama_instrumen}
                                              </strong>
                                              ?
                                            </span>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                              <button
                                                type="button"
                                                disabled={busyKey === inst.id}
                                                onClick={() =>
                                                  setConfirmDelete(null)
                                                }
                                                className="h-[26px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white text-[11.5px] font-medium text-[#334B51] cursor-pointer"
                                              >
                                                Batal
                                              </button>
                                              <button
                                                type="button"
                                                disabled={busyKey === inst.id}
                                                onClick={() =>
                                                  handleDeleteInst(
                                                    cpmk.id,
                                                    sub.id,
                                                    inst,
                                                  )
                                                }
                                                className="h-[26px] px-2.5 rounded-[7px] bg-[#B42318] hover:bg-[#912018] text-white text-[11.5px] font-semibold cursor-pointer disabled:opacity-60"
                                              >
                                                {busyKey === inst.id
                                                  ? 'Menghapus...'
                                                  : 'Ya, Hapus'}
                                              </button>
                                            </div>
                                          </div>
                                        )}
                                    </div>
                                  );
                                })}

                                {/* Form tambah instrumen inline */}
                                {!detail.struktur_terkunci &&
                                  addingInstForSubId === sub.id && (
                                    <form
                                      onSubmit={(e) =>
                                        handleCreateInst(e, cpmk.id, sub.id)
                                      }
                                      className="rounded-[9px] bg-[#FAF8F3] border border-[#E4DFD4] p-3 flex flex-col gap-3 mt-1"
                                    >
                                      <div className="flex flex-col gap-1">
                                        <label className="text-[11px] font-medium text-[#334B51] inline-flex items-center">
                                          <span>Nama Instrumen</span>
                                          <RequiredStar />
                                        </label>
                                        <input
                                          type="text"
                                          required
                                          maxLength={100}
                                          value={instForm.nama_instrumen}
                                          onChange={(e) =>
                                            setInstForm((prev) => ({
                                              ...prev,
                                              nama_instrumen: e.target.value,
                                            }))
                                          }
                                          placeholder="Contoh: Tugas Praktikum 1 / Ujian Tengah Semester"
                                          className="loka-field h-[34px] px-2.5 text-[12.5px] text-[#15333A]"
                                        />
                                      </div>
                                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                                        <SegmentedControl
                                          ariaLabel="Jenis penilaian instrumen baru"
                                          variant="light"
                                          size="sm"
                                          value={instForm.jenis_instrumen}
                                          onChange={(val) =>
                                            setInstForm((prev) => ({
                                              ...prev,
                                              jenis_instrumen: val,
                                            }))
                                          }
                                          options={
                                            INSTRUMENT_KIND_SEGMENT_OPTIONS
                                          }
                                        />
                                        <div className="flex items-center gap-1.5">
                                          <button
                                            type="submit"
                                            disabled={
                                              busyKey === `inst-add-${sub.id}`
                                            }
                                            className="loka-glass-btn-green h-[32px] px-3 rounded-[8px] text-[12px] font-semibold cursor-pointer"
                                          >
                                            Tambah
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setAddingInstForSubId('')
                                            }
                                            className="h-[32px] px-3 rounded-[8px] border border-[#E4DFD4] bg-white text-[12px] text-[#334B51] cursor-pointer"
                                          >
                                            Batal
                                          </button>
                                        </div>
                                      </div>
                                    </form>
                                  )}
                              </div>
                            </div>
                          );
                        })}

                        {!detail.struktur_terkunci && (
                          <div className="pt-1">
                            {addingSubForCpmkId === cpmk.id ? (
                              <form
                                onSubmit={(e) => handleCreateSub(e, cpmk.id)}
                                className="rounded-[10px] bg-[#FAF8F3] border border-[#E4DFD4] p-3 grid grid-cols-1 sm:grid-cols-[150px_1fr_auto_auto] gap-2.5 items-end"
                              >
                                <div className="flex flex-col gap-1">
                                  <label className="text-[11px] font-medium text-[#334B51] inline-flex items-center">
                                    <span>Kode Sub-CPMK</span>
                                    <RequiredStar />
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    maxLength={20}
                                    value={subForm.kode_sub}
                                    onChange={(e) =>
                                      setSubForm((prev) => ({
                                        ...prev,
                                        kode_sub: e.target.value,
                                      }))
                                    }
                                    placeholder="SUB-1.1"
                                    className="loka-field h-[34px] px-2.5 text-[12.5px] text-[#15333A]"
                                  />
                                </div>
                                <div className="flex flex-col gap-1">
                                  <label className="text-[11px] font-medium text-[#334B51] inline-flex items-center">
                                    <span>Deskripsi Sub-CPMK</span>
                                    <RequiredStar />
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    value={subForm.deskripsi}
                                    onChange={(e) =>
                                      setSubForm((prev) => ({
                                        ...prev,
                                        deskripsi: e.target.value,
                                      }))
                                    }
                                    placeholder="Deskripsi Sub-CPMK"
                                    className="loka-field h-[34px] px-2.5 text-[12.5px] text-[#15333A]"
                                  />
                                </div>
                                <button
                                  type="submit"
                                  disabled={busyKey === `sub-add-${cpmk.id}`}
                                  className="loka-glass-btn-green h-[34px] px-3 rounded-[8px] text-[12px] font-semibold cursor-pointer"
                                >
                                  Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAddingSubForCpmkId('')}
                                  className="h-[34px] px-3 rounded-[8px] border border-[#E4DFD4] bg-white text-[12px] text-[#334B51] cursor-pointer"
                                >
                                  Batal
                                </button>
                              </form>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDelete(null);
                                  setAddingSubForCpmkId(cpmk.id);
                                  setSubForm({ kode_sub: '', deskripsi: '' });
                                }}
                                className="h-[34px] px-3.5 rounded-[8px] bg-[#FAF8F3] hover:bg-[#EFECE4] border border-[#E4DFD4] text-[12.5px] font-semibold text-[#15333A] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <PlusIcon className="w-[14px] h-[14px]" />
                                <span>Sub-CPMK</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Kolom Kanan: Kesiapan & Kelas Pengguna */}
          <div className="flex flex-col gap-5">
            <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <h2 className="text-[17px] font-semibold text-[#15333A]">
                  Cakupan Komponen Nilai
                </h2>
                {detail.struktur_terkunci ? (
                  <p className="text-[12.5px] text-[#566B70]">
                    {detail.alasan_terkunci || 'Nilai pertama sudah diinput.'}
                  </p>
                ) : detail.alasan_belum_siap.length > 0 ? (
                  <ul className="text-[12.5px] text-[#B55824] space-y-1 list-disc pl-4">
                    {detail.alasan_belum_siap.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[12.5px] text-[#1A5C4D]">
                    Seluruh CPMK terpetakan ke CPL dan bobot instrumen mencapai
                    100%.
                  </p>
                )}
              </div>

              <div className="border-t border-[#EFECE4] pt-4 flex flex-col gap-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {STANDARD_INSTRUMENT_KINDS.map((kind) => {
                    const active = structureStats.coveredKinds.has(kind.value);
                    return (
                      <span
                        key={kind.value}
                        className={[
                          'px-2.5 py-1 rounded-[7px] text-[11.5px] font-semibold border',
                          active
                            ? 'bg-[#E6F2EE] border-[#C6DFD7] text-[#1A5C4D]'
                            : 'bg-[#FAF8F3] border-[#E4DFD4] text-[#7A8C90]',
                        ].join(' ')}
                      >
                        {kind.label} {kind.defaultWeight}%
                      </span>
                    );
                  })}
                </div>
                <span className="text-[12px] text-[#566B70]">
                  {totalWeightNum === 100
                    ? `Pemetaan lengkap · ${detail.cpmk.filter((c) => c.cpl_ids.length > 0).length} dari ${detail.cpmk.length} CPMK`
                    : missingKinds.length > 0
                      ? `Tambahkan instrumen ${missingKinds.map((k) => `${k.label} (${k.defaultWeight}%)`).join(', ')}.`
                      : `Total bobot saat ini ${totalWeightNum.toFixed(2).replace('.', ',')}%.`}
                </span>
              </div>
            </section>

            <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <h2 className="text-[17px] font-semibold text-[#15333A]">
                  Kelas Pengguna Rancangan
                </h2>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {detail.kelas_pengguna.map((k) => (
                    <span
                      key={k.kelas_mk_id}
                      className="px-2.5 py-1 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[12px] font-semibold text-[#15333A]"
                    >
                      {k.label}
                    </span>
                  ))}
                </div>
                <p className="text-[12.5px] leading-[19px] text-[#566B70] mt-1">
                  {detail.siap_dinilai
                    ? 'Instrumen dan bobot dipakai bersama. Pilih kelas untuk membuka lembar pengisian nilai.'
                    : 'Penilaian tersedia setelah setiap CPMK terpetakan ke CPL dan bobot mencapai 100%.'}
                </p>
              </div>

              {detail.siap_dinilai && detail.kelas_pengguna.length > 0 && (
                <div className="flex flex-col gap-3 pt-1">
                  <select
                    aria-label="Pilih kelas untuk input nilai"
                    value={chosenClassId}
                    onChange={(e) => setChosenClassId(e.target.value)}
                    className="loka-field h-[40px] px-3 text-[13px] font-medium text-[#15333A]"
                  >
                    {detail.kelas_pengguna.map((k) => (
                      <option key={k.kelas_mk_id} value={k.kelas_mk_id}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                  <Link
                    to={`/dosen/nilai/${chosenClassId}`}
                    className="loka-glass-btn-green h-[40px] px-4 rounded-[10px] text-[13px] font-semibold inline-flex items-center justify-center"
                  >
                    Buka Input Nilai →
                  </Link>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit CPMK */}
      {cpmkModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-cpmk-title"
          onClick={closeCpmkModal}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] max-h-[90vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-cpmk-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  {cpmkModalMode === 'create' ? 'Tambah CPMK Baru' : 'Edit CPMK'}
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-1">
                  {activeMkName} · {detail?.tahun_akademik} {detail?.semester}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup"
                disabled={busyKey === 'cpmk-submit'}
                onClick={closeCpmkModal}
                className="w-7 h-7 rounded-[7px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            {cpmkModalError && (
              <div
                role="alert"
                className="rounded-[9px] bg-[#F7EAE1] border border-[#E8B899] px-3.5 py-2.5 text-[12.5px] text-[#9A4213]"
              >
                {cpmkModalError}
              </div>
            )}

            <form
              onSubmit={handleCpmkModalSubmit}
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cpmk-modal-kode"
                  className="text-[12.5px] font-medium text-[#15333A] inline-flex items-center"
                >
                  <span>Kode CPMK</span>
                  <RequiredStar />
                </label>
                <input
                  id="cpmk-modal-kode"
                  type="text"
                  required
                  maxLength={20}
                  value={cpmkForm.kode_cpmk}
                  onChange={(e) =>
                    setCpmkForm((prev) => ({
                      ...prev,
                      kode_cpmk: e.target.value,
                    }))
                  }
                  placeholder="Contoh: CPMK-1"
                  className="loka-field h-[40px] px-3 text-[13.5px] font-mono text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cpmk-modal-deskripsi"
                  className="text-[12.5px] font-medium text-[#15333A] inline-flex items-center"
                >
                  <span>Deskripsi CPMK</span>
                  <RequiredStar />
                </label>
                <textarea
                  id="cpmk-modal-deskripsi"
                  required
                  rows={3}
                  value={cpmkForm.deskripsi}
                  onChange={(e) =>
                    setCpmkForm((prev) => ({
                      ...prev,
                      deskripsi: e.target.value,
                    }))
                  }
                  placeholder="Mahasiswa mampu merancang dan menerapkan..."
                  className="loka-field px-3 py-2.5 text-[13.5px] leading-[20px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              {cpmkModalMode === 'create' &&
                (detail?.cpl_tersedia || []).length > 0 && (
                  <div className="flex flex-col gap-2">
                    <span className="text-[12.5px] font-medium text-[#15333A]">
                      Pemetaan CPL (minimal 1 sebelum penilaian)
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {detail.cpl_tersedia.map((cpl) => {
                        const checked = cpmkForm.cpl_ids.includes(cpl.id);
                        return (
                          <button
                            key={cpl.id}
                            type="button"
                            onClick={() =>
                              setCpmkForm((prev) => ({
                                ...prev,
                                cpl_ids: checked
                                  ? prev.cpl_ids.filter((id) => id !== cpl.id)
                                  : [...prev.cpl_ids, cpl.id],
                              }))
                            }
                            className={[
                              'h-[32px] px-3 rounded-[8px] text-[12px] font-semibold border cursor-pointer transition-colors',
                              checked
                                ? 'bg-[#15333A] border-[#15333A] text-white'
                                : 'bg-[#FAF8F3] border-[#E4DFD4] text-[#334B51] hover:border-[#15333A]',
                            ].join(' ')}
                          >
                            {checked ? '✓ ' : ''}
                            {cpl.kode_cpl}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={busyKey === 'cpmk-submit'}
                  onClick={closeCpmkModal}
                  className="h-[38px] px-4 rounded-[9px] border border-[#E4DFD4] bg-white text-[13px] font-medium text-[#334B51] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyKey === 'cpmk-submit'}
                  className="loka-glass-btn-green h-[38px] px-4 rounded-[9px] text-[13px] font-semibold cursor-pointer"
                >
                  {busyKey === 'cpmk-submit'
                    ? 'Menyimpan...'
                    : cpmkModalMode === 'create'
                      ? 'Simpan CPMK'
                      : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
