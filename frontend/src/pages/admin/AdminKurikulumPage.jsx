import { useCallback, useEffect, useMemo, useState } from 'react';
import NeuActionButton from '../../components/ui/NeuActionButton.jsx';
import SearchInput from '../../components/ui/SearchInput.jsx';
import SegmentedControl from '../../components/ui/SegmentedControl.jsx';
import { useAdminWorkspace } from '../../context/AdminWorkspaceContext.jsx';
import {
  activateKurikulum,
  archiveKurikulum,
  cloneKurikulum,
  createKurikulum,
  deleteKurikulum,
  fetchAllPages,
  listKurikulum,
  updateKurikulum,
} from '../../lib/adminApi.js';

function PencilIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="w-[15px] h-[15px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M13.5 3.5a2.1 2.1 0 0 1 3 3L7.2 15.8 3.5 16.5l.7-3.7 9.3-9.3Z" />
      <path d="m11.8 5.2 3 3" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="w-[15px] h-[15px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.5 5.5h13" />
      <path d="M7.5 5.5V4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.5" />
      <path d="M5.5 5.5 6.3 16a1.5 1.5 0 0 0 1.5 1.4h4.4a1.5 1.5 0 0 0 1.5-1.4l.8-10.5" />
      <path d="M8.5 9v5M11.5 9v5" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="w-[14px] h-[14px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="7" y="7" width="9" height="9" rx="2" />
      <path d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" />
    </svg>
  );
}

function CheckCircleIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="w-[14px] h-[14px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="10" cy="10" r="7" />
      <path d="m7.2 10.2 1.9 1.9 3.8-4.2" />
    </svg>
  );
}

function ArchiveIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="w-[14px] h-[14px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="14" height="3.5" rx="1" />
      <path d="M4.5 7.5V15a1.5 1.5 0 0 0 1.5 1.5h8a1.5 1.5 0 0 0 1.5-1.5V7.5" />
      <path d="M8.2 11h3.6" />
    </svg>
  );
}

function CheckIcon({ className = 'w-3 h-3' }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m3.5 8.2 3 3 6-6.2" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="w-[15px] h-[15px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M10 4.5v11M4.5 10h11" />
    </svg>
  );
}

function statusDescription(status) {
  if (status === 'Aktif') {
    return 'Kurikulum aktif (read-only). Revisi struktur dilakukan melalui salinan versi Draft baru.';
  }
  if (status === 'Draft') {
    return 'Status Draft — Profil Lulusan, Master CPL, mata kuliah, dan matriks masih dapat diubah.';
  }
  return 'Kurikulum arsip (read-only) untuk menjaga riwayat angkatan dan capaian terdahulu.';
}

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Semua' },
  { value: 'Aktif', label: 'Aktif' },
  { value: 'Draft', label: 'Draft' },
  { value: 'Arsip', label: 'Arsip' },
];

function statusBadgeClass(status) {
  if (status === 'Aktif') return 'bg-[#E6F2EE] text-[#1A5C4D]';
  if (status === 'Draft') return 'bg-[#F7EAE1] text-[#B55824]';
  return 'bg-[#EFECE4] text-[#566B70]';
}

export default function AdminKurikulumPage() {
  const {
    curricula,
    selectedCurriculumId,
    setSelectedCurriculumId,
    selectedCurriculum,
    refreshCurricula,
  } = useAdminWorkspace();

  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busyId, setBusyId] = useState('');

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createModalError, setCreateModalError] = useState('');
  const [createForm, setCreateForm] = useState({
    kode_kurikulum: '',
    nama: '',
  });

  const [cloneSource, setCloneSource] = useState(null);
  const [cloneModalError, setCloneModalError] = useState('');
  const [cloneForm, setCloneForm] = useState({ kode_kurikulum: '', nama: '' });

  const [editingId, setEditingId] = useState('');
  const [editForm, setEditForm] = useState({ kode_kurikulum: '', nama: '' });
  const [confirmAction, setConfirmAction] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAllPages(listKurikulum, {
        status: statusFilter || undefined,
        q: searchQuery.trim() || undefined,
      });
      setItems(data);
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar kurikulum.');
    } finally {
      setLoading(false);
    }
  }, [searchQuery, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!createModalOpen && !cloneSource) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (createModalOpen && busyId !== 'create') {
        setCreateModalOpen(false);
        setCreateModalError('');
      }
      if (cloneSource && busyId !== cloneSource.id) {
        setCloneSource(null);
        setCloneModalError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busyId, cloneSource, createModalOpen]);

  const kpiSource = curricula.length > 0 ? curricula : items;
  const activeCount = useMemo(
    () => kpiSource.filter((c) => c.status === 'Aktif').length,
    [kpiSource],
  );
  const draftCount = useMemo(
    () => kpiSource.filter((c) => c.status === 'Draft').length,
    [kpiSource],
  );
  const archiveCount = useMemo(
    () => kpiSource.filter((c) => c.status === 'Arsip').length,
    [kpiSource],
  );

  const openCreateModal = () => {
    setError('');
    setFeedback('');
    setCreateModalError('');
    setCreateForm({ kode_kurikulum: '', nama: '' });
    setCreateModalOpen(true);
  };

  const openCloneModal = (item) => {
    setError('');
    setFeedback('');
    setCloneModalError('');
    setEditingId('');
    setConfirmAction(null);
    setCloneSource(item);
    setCloneForm({
      kode_kurikulum: `${item.kode_kurikulum}-REV`,
      nama: `${item.nama} (Revisi)`,
    });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateModalError('');
    setError('');
    setFeedback('');
    setBusyId('create');
    try {
      const created = await createKurikulum(createForm);
      setCreateModalOpen(false);
      setCreateForm({ kode_kurikulum: '', nama: '' });
      setFeedback(`Kurikulum Draft "${created.nama}" berhasil dibuat.`);
      await Promise.all([loadData(), refreshCurricula()]);
      setSelectedCurriculumId(created.id);
    } catch (err) {
      setCreateModalError(err.message || 'Gagal membuat kurikulum.');
    } finally {
      setBusyId('');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setBusyId(editingId);
    try {
      await updateKurikulum(editingId, editForm);
      setEditingId('');
      setFeedback('Perubahan kurikulum Draft berhasil disimpan.');
      await Promise.all([loadData(), refreshCurricula()]);
    } catch (err) {
      setError(err.message || 'Gagal memperbarui kurikulum.');
    } finally {
      setBusyId('');
    }
  };

  const handleTransition = async (item, action) => {
    setError('');
    setFeedback('');
    setBusyId(item.id);
    try {
      if (action === 'activate') {
        await activateKurikulum(item.id);
        setConfirmAction(null);
        setFeedback(`Kurikulum "${item.nama}" berhasil diaktifkan.`);
      } else if (action === 'archive') {
        await archiveKurikulum(item.id);
        setConfirmAction(null);
        setFeedback(`Kurikulum "${item.nama}" berhasil diarsipkan.`);
      } else if (action === 'delete') {
        await deleteKurikulum(item.id);
        setFeedback(`Kurikulum Draft "${item.nama}" dihapus.`);
      }
      await Promise.all([loadData(), refreshCurricula()]);
    } catch (err) {
      setError(err.message || 'Tindakan gagal dijalankan.');
    } finally {
      setBusyId('');
    }
  };

  const handleClone = async (e) => {
    e.preventDefault();
    if (!cloneSource) return;
    setCloneModalError('');
    setError('');
    setFeedback('');
    setBusyId(cloneSource.id);
    try {
      const cloned = await cloneKurikulum(cloneSource.id, cloneForm);
      setCloneSource(null);
      setCloneForm({ kode_kurikulum: '', nama: '' });
      setFeedback(
        `Versi Draft baru "${cloned.nama}" berhasil disalin beserta CPL, MK, dan matriksnya.`,
      );
      await Promise.all([loadData(), refreshCurricula()]);
      setSelectedCurriculumId(cloned.id);
    } catch (err) {
      setCloneModalError(err.message || 'Gagal menyalin kurikulum.');
    } finally {
      setBusyId('');
    }
  };

  const previewKodeNama = (() => {
    const kode = createForm.kode_kurikulum.trim();
    const nama = createForm.nama.trim();
    if (!kode && !nama) return '—';
    if (kode && nama) return `${kode} · ${nama}`;
    return kode || nama;
  })();

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
            Versi Kurikulum
          </h1>
          <p className="text-[14px] text-[#566B70] mt-2">
            Kurikulum Aktif dan Arsip bersifat read-only. Revisi isi dilakukan
            melalui salinan versi Draft baru.
          </p>
        </div>

        <NeuActionButton onClick={openCreateModal}>
          Buat Versi Draft
        </NeuActionButton>
      </div>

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

      {/* 3 Kartu Ringkas KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Total Versi Kurikulum
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loading && kpiSource.length === 0 ? '…' : kpiSource.length}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            {draftCount} Draft · {archiveCount} Arsip
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Kurikulum Aktif
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loading && kpiSource.length === 0 ? '…' : activeCount}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Acuan paket MK dan angkatan aktif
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
                  statusBadgeClass(selectedCurriculum.status),
                ].join(' ')}
              >
                {selectedCurriculum.status}
              </span>
            )}
          </div>
          <span className="relative text-[12px] text-[#566B70] truncate">
            {selectedCurriculum?.nama ||
              'Ditampilkan di menu CPL, MK & Matriks'}
          </span>
        </div>
      </div>

      {/* Header Daftar + Search & Filter Status */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div>
          <h2 className="text-[17px] font-semibold text-[#15333A]">
            Daftar Versi Kurikulum
          </h2>
          <p className="text-[12px] text-[#566B70] mt-0.5">
            Centang kurikulum untuk mengaktifkan tampilan menu CPL, MK &amp;
            Matriks, atau kelola status aktif dan arsip.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Cari kode atau nama..."
            ariaLabel="Cari kode atau nama kurikulum"
            className="w-[220px]"
          />
          <SegmentedControl
            ariaLabel="Filter status kurikulum"
            variant="light"
            size="sm"
            value={statusFilter}
            onChange={setStatusFilter}
            options={STATUS_FILTER_OPTIONS}
          />
        </div>
      </div>

      {/* Card Grid 2 Kolom Versi Kurikulum */}
      {loading ? (
        <div className="rounded-[12px] bg-white border border-[#E4DFD4] p-6 text-[13px] text-[#566B70]">
          Memuat daftar kurikulum...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[12px] bg-white border border-[#E4DFD4] p-8 flex flex-col items-start gap-3 text-[13px] text-[#566B70]">
          <p>
            {searchQuery || statusFilter
              ? 'Tidak ada versi kurikulum yang cocok dengan filter.'
              : 'Belum ada versi kurikulum yang terdaftar.'}
          </p>
          {!searchQuery && !statusFilter && (
            <button
              type="button"
              onClick={openCreateModal}
              className="h-[36px] px-3.5 rounded-[8px] bg-[#15333A] text-white text-[12.5px] font-semibold cursor-pointer"
            >
              + Buat Versi Draft Pertama
            </button>
          )}
        </div>
      ) : (
        <div
          role="radiogroup"
          aria-label="Pilih versi kurikulum aktif"
          className={[
            'grid grid-cols-1 md:grid-cols-2 gap-4',
            editingId || confirmAction ? 'items-start' : 'items-stretch',
          ].join(' ')}
        >
          {items.map((item) => {
            const isEditing = editingId === item.id;
            const isSelected = selectedCurriculumId === item.id;
            const isConfirmingActivate =
              confirmAction?.id === item.id &&
              confirmAction.type === 'activate';
            const isConfirmingArchive =
              confirmAction?.id === item.id && confirmAction.type === 'archive';

            return (
              <article
                key={item.id}
                className={[
                  'h-full rounded-[12px] border p-5 flex flex-col gap-4 transition-all',
                  isSelected
                    ? 'bg-[#F7FBF9] border-[#8FC2B2] shadow-[0_2px_10px_rgba(26,92,77,0.06)]'
                    : 'bg-white border-[#E4DFD4] hover:border-[#CFC8BA]',
                ].join(' ')}
              >
                {/* Header kartu: centang bulat kiri + nama/kode + badge status */}
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    aria-label={
                      isSelected
                        ? `${item.kode_kurikulum} ${item.nama} sedang terpilih`
                        : `Pilih ${item.kode_kurikulum} ${item.nama}`
                    }
                    onClick={() => setSelectedCurriculumId(item.id)}
                    className="group flex items-start gap-3 text-left cursor-pointer min-w-0 focus-visible:outline-none"
                  >
                    <span
                      className={[
                        'mt-0.5 w-[21px] h-[21px] rounded-full inline-flex items-center justify-center shrink-0 transition-all',
                        isSelected
                          ? 'bg-[#1A5C4D] border border-[#1A5C4D] text-white ring-[3px] ring-[#E6F2EE]'
                          : 'bg-white border-[1.75px] border-[#CFC8BA] text-transparent group-hover:border-[#1A5C4D] group-hover:bg-[#E6F2EE]/50 group-hover:text-[#1A5C4D]/60',
                      ].join(' ')}
                    >
                      <CheckIcon className="w-[11px] h-[11px]" />
                    </span>

                    <span className="min-w-0">
                      <span className="block text-[16px] font-semibold leading-[22px] text-[#15333A]">
                        {item.nama}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12.5px] text-[#566B70]">
                        <span className="font-mono font-medium">
                          {item.kode_kurikulum}
                        </span>
                        {isSelected && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#1A5C4D]">
                              Terpilih
                            </span>
                          </>
                        )}
                      </span>
                    </span>
                  </button>

                  <span
                    className={[
                      'inline-flex items-center h-6 px-2.5 rounded-full text-[11.5px] font-semibold shrink-0',
                      statusBadgeClass(item.status),
                    ].join(' ')}
                  >
                    {item.status}
                  </span>
                </div>

                {/* Deskripsi singkat status */}
                <p className="text-[12.5px] leading-[19px] text-[#566B70] pl-[33px]">
                  {statusDescription(item.status)}
                </p>

                {/* Inline panel: Edit Draft */}
                {isEditing && (
                  <form
                    onSubmit={handleSaveEdit}
                    className="rounded-[9px] bg-white border border-[#E4DFD4] p-3.5 flex flex-col gap-3"
                  >
                    <span className="text-[12px] font-semibold text-[#15333A]">
                      Edit identitas kurikulum Draft
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-2.5">
                      <input
                        type="text"
                        required
                        maxLength={30}
                        aria-label="Kode kurikulum"
                        value={editForm.kode_kurikulum}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            kode_kurikulum: e.target.value,
                          }))
                        }
                        placeholder="TI-2026"
                        className="h-[34px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-[#FAF8F3] text-[13px] font-mono focus:bg-white focus:outline-none focus:border-[#15333A]"
                      />
                      <input
                        type="text"
                        required
                        maxLength={100}
                        aria-label="Nama kurikulum"
                        value={editForm.nama}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            nama: e.target.value,
                          }))
                        }
                        placeholder="Kurikulum TI 2026"
                        className="h-[34px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-[#FAF8F3] text-[13px] focus:bg-white focus:outline-none focus:border-[#15333A]"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={busyId === item.id}
                        className="loka-glass-btn-green h-[32px] px-3.5 rounded-[8px] text-[12px] font-semibold cursor-pointer"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId('')}
                        className="h-[32px] px-3 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] text-[#334B51] cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                )}

                {/* Inline panel: Konfirmasi Aktifkan */}
                {isConfirmingActivate && (
                  <div className="rounded-[9px] bg-white border border-[#B8DCD0] p-3.5 flex flex-col gap-3">
                    <p className="text-[12.5px] leading-[18px] text-[#334B51]">
                      Aktifkan kurikulum{' '}
                      <strong className="text-[#15333A]">
                        {item.kode_kurikulum} · {item.nama}
                      </strong>
                      ? Setelah aktif, daftar CPL, paket MK, dan matriks
                      pembebanan bersifat read-only.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleTransition(item, 'activate')}
                        className="h-[32px] px-3.5 rounded-[7px] bg-[#15333A] hover:bg-[#193A40] text-white transition-colors text-[12px] font-semibold cursor-pointer"
                      >
                        {busyId === item.id ? 'Mengaktifkan...' : 'Ya, aktifkan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="h-[32px] px-3 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] text-[#334B51] cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline panel: Konfirmasi Arsipkan */}
                {isConfirmingArchive && (
                  <div className="rounded-[9px] bg-white border border-[#E8B899] p-3.5 flex flex-col gap-3">
                    <p className="text-[12.5px] leading-[18px] text-[#334B51]">
                      Arsipkan kurikulum{' '}
                      <strong className="text-[#15333A]">
                        {item.kode_kurikulum} · {item.nama}
                      </strong>
                      ? Data historis tetap dipertahankan dan kurikulum
                      berpindah ke status Arsip.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleTransition(item, 'archive')}
                        className="h-[32px] px-3.5 rounded-[7px] bg-[#B55824] hover:bg-[#9A4213] text-white transition-colors text-[12px] font-semibold cursor-pointer"
                      >
                        {busyId === item.id ? 'Mengarsipkan...' : 'Ya, arsipkan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="h-[32px] px-3 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] text-[#334B51] cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )}

                {/* Footer aksi: transisi status + salin di kiri, pensil & sampah di kanan */}
                <div className="mt-auto pt-3 border-t border-[#EFECE4] flex items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.status === 'Draft' && (
                      <button
                        type="button"
                        title="Aktifkan kurikulum Draft"
                        onClick={() => {
                          setConfirmAction(
                            isConfirmingActivate
                              ? null
                              : { id: item.id, type: 'activate' },
                          );
                          setEditingId('');
                        }}
                        className="h-[32px] px-3 rounded-[7px] border border-[#B8DCD0] bg-[#E6F2EE] hover:bg-[#D5EAE2] text-[12px] font-semibold text-[#1A5C4D] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <CheckCircleIcon />
                        <span>Aktifkan</span>
                      </button>
                    )}

                    {item.status === 'Aktif' && (
                      <button
                        type="button"
                        title="Arsipkan kurikulum aktif"
                        onClick={() => {
                          setConfirmAction(
                            isConfirmingArchive
                              ? null
                              : { id: item.id, type: 'archive' },
                          );
                          setEditingId('');
                        }}
                        className="h-[32px] px-3 rounded-[7px] border border-[#E8B899]/60 bg-[#F7EAE1] hover:bg-[#F0D5C2] text-[12px] font-semibold text-[#9A4213] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <ArchiveIcon />
                        <span>Arsipkan</span>
                      </button>
                    )}

                    <button
                      type="button"
                      title="Salin ke versi Draft baru"
                      onClick={() => openCloneModal(item)}
                      className="h-[32px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[12px] font-medium text-[#334B51] hover:text-[#15333A] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <CopyIcon />
                      <span>Salin</span>
                    </button>
                  </div>

                  {item.status === 'Draft' && (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        title="Edit kurikulum Draft"
                        aria-label={`Edit kurikulum ${item.kode_kurikulum}`}
                        onClick={() => {
                          setEditingId(isEditing ? '' : item.id);
                          setConfirmAction(null);
                          setEditForm({
                            kode_kurikulum: item.kode_kurikulum,
                            nama: item.nama,
                          });
                        }}
                        className="w-[32px] h-[32px] rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[#566B70] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <PencilIcon />
                      </button>
                      <button
                        type="button"
                        title="Hapus kurikulum Draft"
                        aria-label={`Hapus kurikulum ${item.kode_kurikulum}`}
                        disabled={busyId === item.id}
                        onClick={() => handleTransition(item, 'delete')}
                        className="w-[32px] h-[32px] rounded-[7px] border border-transparent hover:border-[#FECDCA] hover:bg-[#FEF3F2] text-[#7A8C90] hover:text-[#B42318] inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}

          {!searchQuery && !statusFilter && (
            <button
              type="button"
              onClick={openCreateModal}
              className="group relative h-full min-h-[188px] rounded-[12px] bg-[#FAF8F3]/75 hover:bg-white p-5 flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer transition-all"
            >
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full text-[#BDB3A1] group-hover:text-[#15333A] transition-colors"
              >
                <rect
                  x="1"
                  y="1"
                  rx="12"
                  ry="12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                  style={{
                    width: 'calc(100% - 2px)',
                    height: 'calc(100% - 2px)',
                  }}
                />
              </svg>
              <span className="relative w-8 h-8 rounded-full bg-white border border-[#DCD5C7] group-hover:border-[#15333A] group-hover:bg-[#15333A] group-hover:text-white text-[#566B70] inline-flex items-center justify-center transition-colors">
                <PlusIcon />
              </span>
              <span className="relative text-[13.5px] font-semibold text-[#15333A] mt-1">
                Buat Versi Kurikulum Draft
              </span>
              <span className="relative text-[12px] text-[#7A8C90]">
                Mulai versi kosong baru dari Draft
              </span>
            </button>
          )}
        </div>
      )}

      {/* Modal Buat Versi Kurikulum Draft */}
      {createModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-buat-kurikulum-title"
          onClick={() => {
            if (busyId !== 'create') {
              setCreateModalOpen(false);
              setCreateModalError('');
            }
          }}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-buat-kurikulum-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  Buat Versi Kurikulum Draft
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-1">
                  Versi baru dimulai dari Draft kosong dan otomatis terpilih
                  sebagai kurikulum tampilan.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup"
                disabled={busyId === 'create'}
                onClick={() => {
                  setCreateModalOpen(false);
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
                className="rounded-[9px] bg-[#F7EAE1] border border-[#E8B899] px-3.5 py-2.5 text-[12.5px] text-[#9A4213]"
              >
                {createModalError}
              </div>
            )}

            <form onSubmit={handleCreate} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="kur-kode"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Kode kurikulum
                </label>
                <input
                  id="kur-kode"
                  type="text"
                  required
                  maxLength={30}
                  value={createForm.kode_kurikulum}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      kode_kurikulum: e.target.value,
                    }))
                  }
                  placeholder="Contoh: TI-2026"
                  className="loka-field h-[40px] px-3 text-[13.5px] font-mono text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="kur-nama"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Nama versi kurikulum
                </label>
                <input
                  id="kur-nama"
                  type="text"
                  required
                  maxLength={100}
                  value={createForm.nama}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      nama: e.target.value,
                    }))
                  }
                  placeholder="Contoh: Kurikulum TI 2026"
                  className="loka-field h-[40px] px-3 text-[13.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="rounded-[9px] bg-[#FAF8F3] border border-[#EFECE4] px-3.5 py-2.5 flex items-center justify-between gap-3 text-[12.5px]">
                <span className="text-[#566B70] shrink-0">Preview</span>
                <span className="font-semibold text-[#15333A] truncate">
                  {previewKodeNama}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={busyId === 'create'}
                  onClick={() => {
                    setCreateModalOpen(false);
                    setCreateModalError('');
                  }}
                  className="h-[38px] px-4 rounded-[8px] border border-[#E4DFD4] bg-white text-[13px] font-medium text-[#334B51] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyId === 'create'}
                  className="h-[38px] px-4 rounded-[8px] bg-[#15333A] hover:bg-[#193A40] text-white transition-colors text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  {busyId === 'create' ? 'Menyimpan...' : 'Buat Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Salin Kurikulum ke Draft Baru */}
      {cloneSource && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-salin-kurikulum-title"
          onClick={() => {
            if (busyId !== cloneSource.id) {
              setCloneSource(null);
              setCloneModalError('');
            }
          }}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-salin-kurikulum-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  Salin ke Versi Draft Baru
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-1">
                  Seluruh Profil Lulusan, Master CPL, paket MK, dan matriksnya
                  ikut disalin ke versi Draft baru.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup"
                disabled={busyId === cloneSource.id}
                onClick={() => {
                  setCloneSource(null);
                  setCloneModalError('');
                }}
                className="w-7 h-7 rounded-[7px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="rounded-[9px] bg-[#FAF8F3] border border-[#EFECE4] px-3.5 py-2.5 flex items-center justify-between gap-3 text-[12.5px]">
              <span className="text-[#566B70] shrink-0">Sumber salinan</span>
              <span className="font-semibold text-[#15333A] truncate">
                {cloneSource.kode_kurikulum} · {cloneSource.nama}
              </span>
            </div>

            {cloneModalError && (
              <div
                role="alert"
                className="rounded-[9px] bg-[#F7EAE1] border border-[#E8B899] px-3.5 py-2.5 text-[12.5px] text-[#9A4213]"
              >
                {cloneModalError}
              </div>
            )}

            <form onSubmit={handleClone} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="clone-kode"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Kode kurikulum baru
                </label>
                <input
                  id="clone-kode"
                  type="text"
                  required
                  maxLength={30}
                  value={cloneForm.kode_kurikulum}
                  onChange={(e) =>
                    setCloneForm((prev) => ({
                      ...prev,
                      kode_kurikulum: e.target.value,
                    }))
                  }
                  placeholder="Contoh: TI-2027"
                  className="loka-field h-[40px] px-3 text-[13.5px] font-mono text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="clone-nama"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Nama versi kurikulum baru
                </label>
                <input
                  id="clone-nama"
                  type="text"
                  required
                  maxLength={100}
                  value={cloneForm.nama}
                  onChange={(e) =>
                    setCloneForm((prev) => ({
                      ...prev,
                      nama: e.target.value,
                    }))
                  }
                  placeholder="Contoh: Kurikulum TI 2027"
                  className="loka-field h-[40px] px-3 text-[13.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={busyId === cloneSource.id}
                  onClick={() => {
                    setCloneSource(null);
                    setCloneModalError('');
                  }}
                  className="h-[38px] px-4 rounded-[8px] border border-[#E4DFD4] bg-white text-[13px] font-medium text-[#334B51] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyId === cloneSource.id}
                  className="h-[38px] px-4 rounded-[8px] bg-[#15333A] hover:bg-[#193A40] text-white transition-colors text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  {busyId === cloneSource.id ? 'Menyalin...' : 'Salin ke Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
