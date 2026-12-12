import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LoadingSkeleton } from '../../components/states/SystemStates.jsx';
import { PencilIcon, TrashIcon } from '../../components/ui/ActionIcons.jsx';
import NeuActionButton from '../../components/ui/NeuActionButton.jsx';
import SearchInput from '../../components/ui/SearchInput.jsx';
import SegmentedControl from '../../components/ui/SegmentedControl.jsx';
import { useAdminWorkspace } from '../../context/AdminWorkspaceContext.jsx';
import {
  createCpl,
  deleteCpl,
  fetchAllPages,
  listCpl,
  updateCpl,
} from '../../lib/adminApi.js';

const KATEGORI_META = {
  S: {
    label: 'Sikap',
    badgeClass: 'bg-[#EBF3F7] text-[#1E4D6B] border-[#C7DCE8]',
  },
  KU: {
    label: 'Keterampilan Umum',
    badgeClass: 'bg-[#F3EFE6] text-[#566B70] border-[#DDD6C7]',
  },
  P: {
    label: 'Pengetahuan',
    badgeClass: 'bg-[#E6F2EE] text-[#1A5C4D] border-[#C6DFD7]',
  },
  KK: {
    label: 'Keterampilan Khusus',
    badgeClass: 'bg-[#F7EAE1] text-[#9A4213] border-[#E8B899]',
  },
};

const KATEGORI_SEGMENT_OPTIONS = [
  { value: 'S', label: 'S', title: 'Sikap' },
  { value: 'KU', label: 'KU', title: 'Keterampilan Umum' },
  { value: 'P', label: 'P', title: 'Pengetahuan' },
  { value: 'KK', label: 'KK', title: 'Keterampilan Khusus' },
];

const KATEGORI_FILTER_OPTIONS = [
  { value: '', label: 'Semua' },
  { value: 'S', label: 'S', title: 'Sikap' },
  { value: 'KU', label: 'KU', title: 'Keterampilan Umum' },
  { value: 'P', label: 'P', title: 'Pengetahuan' },
  { value: 'KK', label: 'KK', title: 'Keterampilan Khusus' },
];

function curriculumStatusBadgeClass(status) {
  if (status === 'Aktif') return 'bg-[#E6F2EE] text-[#1A5C4D]';
  if (status === 'Draft') return 'bg-[#F7EAE1] text-[#B55824]';
  return 'bg-[#EFECE4] text-[#566B70]';
}

export default function AdminCplPage() {
  const {
    curricula,
    selectedCurriculumId,
    setSelectedCurriculumId,
    selectedCurriculum,
  } = useAdminWorkspace();

  const [cpls, setCpls] = useState([]);
  const [kategoriFilter, setKategoriFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busyId, setBusyId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');

  const [modalMode, setModalMode] = useState(''); // '' | 'create' | 'edit'
  const [editingCplId, setEditingCplId] = useState('');
  const [modalError, setModalError] = useState('');
  const [cplForm, setCplForm] = useState({
    kode_cpl: '',
    kategori: 'KK',
    deskripsi: '',
    nasional: false,
  });

  const isDraft = selectedCurriculum?.status === 'Draft';
  const modalOpen = modalMode === 'create' || modalMode === 'edit';
  const modalBusy = busyId === 'modal-submit';

  const loadCpls = useCallback(async () => {
    if (!selectedCurriculumId) {
      setCpls([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await fetchAllPages((params) =>
        listCpl(selectedCurriculumId, params),
      );
      setCpls(data);
    } catch (err) {
      setError(err.message || 'Gagal memuat Master CPL.');
    } finally {
      setLoading(false);
    }
  }, [selectedCurriculumId]);

  useEffect(() => {
    loadCpls();
  }, [loadCpls]);

  // Reset transient UI state when switching curriculum version
  useEffect(() => {
    setError('');
    setFeedback('');
    setConfirmDeleteId('');
    setModalMode('');
    setEditingCplId('');
    setModalError('');
  }, [selectedCurriculumId]);

  useEffect(() => {
    if (!modalOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !modalBusy) {
        setModalMode('');
        setEditingCplId('');
        setModalError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalBusy, modalOpen]);

  const stats = useMemo(() => {
    let nasional = 0;
    const perCategory = { S: 0, KU: 0, P: 0, KK: 0 };
    for (const item of cpls) {
      if (item.prodi_id === null) nasional += 1;
      if (item.kategori && perCategory[item.kategori] !== undefined) {
        perCategory[item.kategori] += 1;
      }
    }
    const categoriesCount = Object.values(perCategory).filter(
      (count) => count > 0,
    ).length;
    return {
      total: cpls.length,
      nasional,
      prodi: cpls.length - nasional,
      categoriesCount,
      perCategory,
    };
  }, [cpls]);

  const filteredCpls = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cpls.filter((item) => {
      if (kategoriFilter && item.kategori !== kategoriFilter) return false;
      if (!q) return true;
      return (
        (item.kode_cpl || '').toLowerCase().includes(q) ||
        (item.deskripsi || '').toLowerCase().includes(q)
      );
    });
  }, [cpls, kategoriFilter, searchQuery]);

  const closeModal = () => {
    if (modalBusy) return;
    setModalMode('');
    setEditingCplId('');
    setModalError('');
  };

  const openCreateModal = () => {
    setError('');
    setFeedback('');
    setConfirmDeleteId('');
    setModalError('');
    setEditingCplId('');
    setCplForm({
      kode_cpl: '',
      kategori: kategoriFilter || 'KK',
      deskripsi: '',
      nasional: false,
    });
    setModalMode('create');
  };

  const openEditModal = (cpl) => {
    setError('');
    setFeedback('');
    setConfirmDeleteId('');
    setModalError('');
    setEditingCplId(cpl.id);
    setCplForm({
      kode_cpl: cpl.kode_cpl,
      kategori: cpl.kategori,
      deskripsi: cpl.deskripsi,
      nasional: cpl.prodi_id === null,
    });
    setModalMode('edit');
  };

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    if (!selectedCurriculumId) return;
    setModalError('');
    setError('');
    setFeedback('');
    setBusyId('modal-submit');
    try {
      const payload = {
        kode_cpl: cplForm.kode_cpl.trim(),
        kategori: cplForm.kategori,
        deskripsi: cplForm.deskripsi.trim(),
        nasional: cplForm.nasional,
      };
      if (modalMode === 'create') {
        await createCpl(selectedCurriculumId, payload);
        setFeedback(`CPL ${payload.kode_cpl} berhasil ditambahkan ke kurikulum Draft.`);
      } else {
        await updateCpl(selectedCurriculumId, editingCplId, payload);
        setFeedback(`CPL ${payload.kode_cpl} berhasil diperbarui.`);
      }
      setModalMode('');
      setEditingCplId('');
      await loadCpls();
    } catch (err) {
      setModalError(
        err.message ||
          (modalMode === 'create'
            ? 'Gagal menambah CPL.'
            : 'Gagal memperbarui CPL.'),
      );
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (cpl) => {
    setError('');
    setFeedback('');
    setBusyId(cpl.id);
    try {
      await deleteCpl(selectedCurriculumId, cpl.id);
      setConfirmDeleteId('');
      setFeedback(`CPL ${cpl.kode_cpl} dihapus.`);
      await loadCpls();
    } catch (err) {
      setError(err.message || 'Gagal menghapus CPL.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
            Master CPL
          </h1>
          <p className="text-[14px] text-[#566B70] mt-2">
            Kelola Capaian Pembelajaran Lulusan per versi kurikulum. Perubahan
            hanya diizinkan pada kurikulum berstatus Draft.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Pilih versi kurikulum"
            value={selectedCurriculumId}
            onChange={(e) => setSelectedCurriculumId(e.target.value)}
            disabled={curricula.length === 0}
            className="min-w-[218px] h-[40px] px-3 rounded-[10px] bg-white border border-[#E4DFD4] text-[12.5px] font-medium text-[#15333A]"
          >
            {curricula.length === 0 ? (
              <option value="">Belum ada kurikulum</option>
            ) : (
              curricula.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nama} ({item.status})
                </option>
              ))
            )}
          </select>

          {isDraft && (
            <NeuActionButton onClick={openCreateModal}>
              Tambah CPL
            </NeuActionButton>
          )}
        </div>
      </div>

      {selectedCurriculum && !isDraft && (
        <div className="rounded-[10px] bg-white border border-[#E4DFD4] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#334B51]">
          <span>
            Kurikulum <strong>{selectedCurriculum.nama}</strong> berstatus{' '}
            <strong>{selectedCurriculum.status}</strong> (read-only). Salin
            menjadi versi Draft bila perlu mengubah CPL.
          </span>
          <Link
            to="/admin/kurikulum"
            className="text-[12.5px] font-semibold text-[#15333A] hover:underline shrink-0"
          >
            Buka Versi Kurikulum →
          </Link>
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

      {/* 3 Kartu Ringkas KPI Glassmorphism */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Total Master CPL
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loading ? '…' : stats.total}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            {stats.prodi} Prodi · {stats.nasional} Nasional
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Kategori CPL
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loading ? '…' : `${stats.categoriesCount} / 4`}
          </div>
          <span className="relative text-[12px] text-[#566B70] tabular-nums">
            S: {stats.perCategory.S} · KU: {stats.perCategory.KU} · P:{' '}
            {stats.perCategory.P} · KK: {stats.perCategory.KK}
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Kurikulum Terpilih
          </span>
          <div className="relative flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-[20px] font-bold leading-[26px] text-[#15333A] truncate">
              {selectedCurriculum?.kode_kurikulum || '—'}
            </span>
            {selectedCurriculum && (
              <span
                className={[
                  'inline-flex items-center h-6 px-2.5 rounded-full text-[11px] font-semibold shrink-0',
                  curriculumStatusBadgeClass(selectedCurriculum.status),
                ].join(' ')}
              >
                {selectedCurriculum.status}
              </span>
            )}
          </div>
          <span className="relative text-[12px] text-[#566B70] truncate">
            {selectedCurriculum?.nama || 'Pilih versi kurikulum'}
          </span>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton variant="table" />
      ) : (
        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-[17px] font-semibold text-[#15333A]">
              Daftar CPL
              {filteredCpls.length !== cpls.length && (
                <span className="ml-2 text-[13px] font-normal text-[#566B70]">
                  ({filteredCpls.length} dari {cpls.length})
                </span>
              )}
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <SegmentedControl
                ariaLabel="Filter kategori CPL"
                variant="light"
                size="sm"
                value={kategoriFilter}
                onChange={setKategoriFilter}
                options={KATEGORI_FILTER_OPTIONS}
              />
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Cari kode atau deskripsi..."
                ariaLabel="Cari kode atau deskripsi CPL"
                className="w-[240px]"
              />
            </div>
          </div>

          {curricula.length === 0 ? (
            <p className="py-6 text-[13px] text-[#566B70]">
              Belum ada versi kurikulum. Buat versi kurikulum Draft terlebih
              dahulu di menu{' '}
              <Link
                to="/admin/kurikulum"
                className="font-semibold text-[#15333A] underline"
              >
                Versi Kurikulum
              </Link>
              .
            </p>
          ) : filteredCpls.length === 0 ? (
            <p className="py-6 text-[13px] text-[#566B70]">
              {searchQuery || kategoriFilter
                ? 'Tidak ada CPL yang cocok dengan filter.'
                : 'Belum ada CPL pada kurikulum ini.'}
            </p>
          ) : (
            <div className="divide-y divide-[#EFECE4]">
              {filteredCpls.map((cpl) => {
                const meta = KATEGORI_META[cpl.kategori] || KATEGORI_META.KU;
                const isConfirmingDelete = confirmDeleteId === cpl.id;
                return (
                  <div key={cpl.id} className="py-4 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <span className="w-[76px] shrink-0 text-[13px] font-mono font-semibold text-[#15333A] pt-0.5">
                          {cpl.kode_cpl}
                        </span>
                        <span
                          title={meta.label}
                          className={[
                            'inline-flex items-center justify-center w-[40px] h-[22px] rounded-[6px] border text-[11px] font-semibold shrink-0 mt-0.5',
                            meta.badgeClass,
                          ].join(' ')}
                        >
                          {cpl.kategori}
                        </span>
                        <div className="flex flex-col gap-1.5 min-w-0">
                          <p className="text-[13px] leading-[19px] text-[#15333A]">
                            {cpl.deskripsi}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#566B70]">
                            <span>{meta.label}</span>
                            <span>·</span>
                            <span
                              className={
                                cpl.prodi_id === null
                                  ? 'font-medium text-[#1E4D6B]'
                                  : ''
                              }
                            >
                              {cpl.prodi_id === null
                                ? 'CPL Nasional'
                                : 'Program Studi'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {isDraft && (
                        <div className="inline-flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            title={`Edit ${cpl.kode_cpl}`}
                            aria-label={`Edit ${cpl.kode_cpl}`}
                            disabled={busyId === cpl.id}
                            onClick={() => openEditModal(cpl)}
                            className="w-[32px] h-[32px] rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[#566B70] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                          >
                            <PencilIcon />
                          </button>
                          <button
                            type="button"
                            title={`Hapus ${cpl.kode_cpl}`}
                            aria-label={`Hapus ${cpl.kode_cpl}`}
                            disabled={busyId === cpl.id}
                            onClick={() =>
                              setConfirmDeleteId(
                                isConfirmingDelete ? '' : cpl.id,
                              )
                            }
                            className={[
                              'w-[32px] h-[32px] rounded-[7px] border inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50',
                              isConfirmingDelete
                                ? 'border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]'
                                : 'border-transparent hover:border-[#FECDCA] hover:bg-[#FEF3F2] text-[#7A8C90] hover:text-[#B42318]',
                            ].join(' ')}
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      )}
                    </div>

                    {isDraft && isConfirmingDelete && (
                      <div className="rounded-[9px] bg-[#FEF3F2] border border-[#FECDCA] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[12.5px] text-[#912018]">
                          Hapus <strong>{cpl.kode_cpl}</strong> dari kurikulum
                          Draft ini? Tindakan ini tidak dapat dibatalkan.
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === cpl.id}
                            onClick={() => setConfirmDeleteId('')}
                            className="h-[30px] px-3 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] font-medium text-[#334B51] cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            disabled={busyId === cpl.id}
                            onClick={() => handleDelete(cpl)}
                            className="h-[30px] px-3 rounded-[7px] bg-[#B42318] hover:bg-[#912018] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-60"
                          >
                            {busyId === cpl.id ? 'Menghapus...' : 'Ya, Hapus'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Modal Tambah / Edit Master CPL */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-cpl-title"
          onClick={closeModal}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] max-h-[90vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-cpl-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  {modalMode === 'create'
                    ? 'Tambah Master CPL'
                    : 'Edit Master CPL'}
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-1">
                  {modalMode === 'create'
                    ? 'Tambahkan CPL baru ke kurikulum Draft '
                    : 'Perbarui detail CPL pada kurikulum Draft '}
                  <strong>{selectedCurriculum?.kode_kurikulum}</strong>.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup"
                disabled={modalBusy}
                onClick={closeModal}
                className="w-7 h-7 rounded-[7px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="rounded-[9px] bg-[#F7EAE1] border border-[#E8B899] px-3.5 py-2.5 text-[12.5px] text-[#9A4213]"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleModalSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cpl-modal-kode"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Kode CPL
                </label>
                <input
                  id="cpl-modal-kode"
                  type="text"
                  required
                  maxLength={10}
                  value={cplForm.kode_cpl}
                  onChange={(e) =>
                    setCplForm((prev) => ({
                      ...prev,
                      kode_cpl: e.target.value,
                    }))
                  }
                  placeholder="Contoh: CPL-01"
                  className="loka-field h-[40px] px-3 text-[13.5px] font-mono text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-medium text-[#15333A]">
                  Kategori
                </span>
                <SegmentedControl
                  ariaLabel="Kategori CPL"
                  variant="light"
                  fullWidth
                  disabled={modalBusy}
                  value={cplForm.kategori}
                  onChange={(val) =>
                    setCplForm((prev) => ({ ...prev, kategori: val }))
                  }
                  options={KATEGORI_SEGMENT_OPTIONS}
                />
                <span className="text-[11.5px] text-[#566B70]">
                  S: Sikap · KU: Keterampilan Umum · P: Pengetahuan · KK:
                  Keterampilan Khusus
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cpl-modal-deskripsi"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Deskripsi CPL
                </label>
                <textarea
                  id="cpl-modal-deskripsi"
                  required
                  rows={4}
                  value={cplForm.deskripsi}
                  onChange={(e) =>
                    setCplForm((prev) => ({
                      ...prev,
                      deskripsi: e.target.value,
                    }))
                  }
                  placeholder="Mampu merancang dan mengimplementasikan sistem..."
                  className="loka-field px-3 py-2.5 text-[13.5px] leading-[20px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-[13px] text-[#15333A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cplForm.nasional}
                  onChange={(e) =>
                    setCplForm((prev) => ({
                      ...prev,
                      nasional: e.target.checked,
                    }))
                  }
                  className="accent-[#15333A]"
                />
                <span>CPL Nasional (lintas prodi)</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={modalBusy}
                  onClick={closeModal}
                  className="h-[38px] px-4 rounded-[8px] border border-[#E4DFD4] bg-white text-[13px] font-medium text-[#334B51] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={modalBusy}
                  className="loka-glass-btn-green h-[38px] px-4 rounded-[9px] text-[13px] font-semibold cursor-pointer"
                >
                  {modalBusy
                    ? 'Menyimpan...'
                    : modalMode === 'create'
                      ? 'Simpan CPL'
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
