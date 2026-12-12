import { useCallback, useEffect, useMemo, useState } from 'react';
import { LockedPeriodBanner } from '../../components/states/SystemStates.jsx';
import SegmentedControl from '../../components/ui/SegmentedControl.jsx';
import { useAdminWorkspace } from '../../context/AdminWorkspaceContext.jsx';
import {
  closePeriode,
  createPeriode,
  deletePeriode,
  fetchAllPages,
  listPeriode,
  reopenPeriode,
  updatePeriode,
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

function LockIcon() {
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
      <rect x="4" y="9" width="12" height="8" rx="2" />
      <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
    </svg>
  );
}

function UnlockIcon() {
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
      <rect x="4" y="9" width="12" height="8" rx="2" />
      <path d="M7 9V6.5a3 3 0 0 1 5.6-1.5" />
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

function ChevronRightIcon({ className = 'w-[14px] h-[14px]' }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m7.5 4.5 5.5 5.5-5.5 5.5" />
    </svg>
  );
}

const SEMESTER_OPTIONS = [
  { value: 'Ganjil', label: 'Ganjil' },
  { value: 'Genap', label: 'Genap' },
];

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Semua' },
  { value: 'Dibuka', label: 'Dibuka' },
  { value: 'Ditutup', label: 'Ditutup' },
];

export default function AdminPeriodePage() {
  const {
    selectedPeriodId,
    setSelectedPeriodId,
    selectedPeriod,
    refreshPeriods,
  } = useAdminWorkspace();

  const [periods, setPeriods] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busyId, setBusyId] = useState('');

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [modalError, setModalError] = useState('');
  const [createForm, setCreateForm] = useState({
    tahun_mulai: new Date().getFullYear(),
    semester: 'Ganjil',
  });

  const [editingId, setEditingId] = useState('');
  const [editForm, setEditForm] = useState({
    tahun_mulai: 2026,
    semester: 'Ganjil',
  });
  const [closingId, setClosingId] = useState('');
  const [reopeningId, setReopeningId] = useState('');
  const [reopenReason, setReopenReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAllPages(listPeriode);
      setPeriods(data);
    } catch (err) {
      setError(err.message || 'Gagal memuat periode akademik.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!createModalOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && busyId !== 'create') {
        setCreateModalOpen(false);
        setModalError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busyId, createModalOpen]);

  const openCount = useMemo(
    () => periods.filter((p) => p.status === 'Dibuka').length,
    [periods],
  );
  const closedCount = periods.length - openCount;

  const yearGroups = useMemo(() => {
    const filtered = statusFilter
      ? periods.filter((p) => p.status === statusFilter)
      : periods;

    const map = new Map();
    for (const item of filtered) {
      const key = item.tahun_mulai;
      if (!map.has(key)) {
        map.set(key, {
          tahun_mulai: item.tahun_mulai,
          tahun_akademik: item.tahun_akademik,
          ganjil: null,
          genap: null,
        });
      }
      const entry = map.get(key);
      if (item.semester === 'Ganjil') entry.ganjil = item;
      else if (item.semester === 'Genap') entry.genap = item;
    }

    return Array.from(map.values()).sort(
      (a, b) => b.tahun_mulai - a.tahun_mulai,
    );
  }, [periods, statusFilter]);

  const visiblePeriodCount = useMemo(
    () =>
      yearGroups.reduce(
        (acc, group) => acc + (group.ganjil ? 1 : 0) + (group.genap ? 1 : 0),
        0,
      ),
    [yearGroups],
  );

  const openCreateModal = (prefill = null) => {
    setError('');
    setFeedback('');
    setModalError('');
    setCreateForm({
      tahun_mulai: prefill?.tahun_mulai ?? new Date().getFullYear(),
      semester: prefill?.semester ?? 'Ganjil',
    });
    setCreateModalOpen(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setModalError('');
    setError('');
    setFeedback('');
    setBusyId('create');
    try {
      const created = await createPeriode({
        tahun_mulai: Number(createForm.tahun_mulai),
        semester: createForm.semester,
      });
      setCreateModalOpen(false);
      setFeedback(
        `Periode ${created.tahun_akademik} ${created.semester} berhasil dibuat.`,
      );
      await Promise.all([loadData(), refreshPeriods()]);
      setSelectedPeriodId(created.id);
    } catch (err) {
      setModalError(err.message || 'Gagal membuat periode akademik.');
    } finally {
      setBusyId('');
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setBusyId(editingId);
    try {
      await updatePeriode(editingId, {
        tahun_mulai: Number(editForm.tahun_mulai),
        semester: editForm.semester,
      });
      setEditingId('');
      setFeedback('Identitas periode akademik diperbarui.');
      await Promise.all([loadData(), refreshPeriods()]);
    } catch (err) {
      setError(err.message || 'Gagal memperbarui periode akademik.');
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (item) => {
    setError('');
    setFeedback('');
    setBusyId(item.id);
    try {
      await deletePeriode(item.id);
      setFeedback(
        `Periode ${item.tahun_akademik} ${item.semester} berhasil dihapus.`,
      );
      await Promise.all([loadData(), refreshPeriods()]);
    } catch (err) {
      setError(err.message || 'Gagal menghapus periode akademik.');
    } finally {
      setBusyId('');
    }
  };

  const handleClosePeriod = async (item) => {
    setError('');
    setFeedback('');
    setBusyId(item.id);
    try {
      await closePeriode(item.id);
      setClosingId('');
      setFeedback(
        `Periode ${item.tahun_akademik} ${item.semester} berhasil ditutup dan dikunci.`,
      );
      await Promise.all([loadData(), refreshPeriods()]);
    } catch (err) {
      setError(err.message || 'Gagal menutup periode.');
    } finally {
      setBusyId('');
    }
  };

  const handleReopenPeriod = async (e, item) => {
    e.preventDefault();
    if (!reopenReason.trim()) {
      setError('Alasan pembukaan kembali periode wajib diisi.');
      return;
    }
    setError('');
    setFeedback('');
    setBusyId(item.id);
    try {
      await reopenPeriode(item.id, reopenReason.trim());
      setReopeningId('');
      setReopenReason('');
      setFeedback(
        `Periode ${item.tahun_akademik} ${item.semester} berhasil dibuka kembali (tercatat audit).`,
      );
      await Promise.all([loadData(), refreshPeriods()]);
    } catch (err) {
      setError(err.message || 'Gagal membuka kembali periode.');
    } finally {
      setBusyId('');
    }
  };

  const previewTahunAkademik = (() => {
    const startYear = Number(createForm.tahun_mulai);
    if (!Number.isInteger(startYear) || startYear < 1900 || startYear > 9998) {
      return '—';
    }
    return `${startYear}/${startYear + 1} ${createForm.semester}`;
  })();

  const renderPeriodCard = (item) => {
    const isEditing = editingId === item.id;
    const isSelected = selectedPeriodId === item.id;
    const isClosing = closingId === item.id;
    const isReopening = reopeningId === item.id;
    const isOpen = item.status === 'Dibuka';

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
        {/* Header kartu: centang bulat kiri + judul semester + badge status */}
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={
              isSelected
                ? `${item.tahun_akademik} ${item.semester} sedang terpilih`
                : `Pilih ${item.tahun_akademik} ${item.semester}`
            }
            onClick={() => setSelectedPeriodId(item.id)}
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
                Semester {item.semester}
              </span>
              <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12.5px] text-[#566B70] tabular-nums">
                <span>{item.tahun_akademik}</span>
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
              isOpen
                ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                : 'bg-[#F7EAE1] text-[#B55824]',
            ].join(' ')}
          >
            {item.status}
          </span>
        </div>

        {/* Deskripsi singkat status */}
        <p className="text-[12.5px] leading-[19px] text-[#566B70] pl-[33px]">
          {isOpen
            ? 'Paket MK, peserta kelas, rancangan penilaian, dan input nilai aktif dikelola.'
            : 'Periode terkunci untuk menjaga riwayat. Pembukaan kembali memerlukan alasan audit.'}
        </p>

        {/* Inline panel: Edit */}
        {isEditing && (
          <form
            onSubmit={handleUpdate}
            className="rounded-[9px] bg-white border border-[#E4DFD4] p-3.5 flex flex-col gap-3"
          >
            <span className="text-[12px] font-semibold text-[#15333A]">
              Edit identitas periode
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="number"
                required
                min={1900}
                max={9998}
                aria-label="Tahun mulai"
                value={editForm.tahun_mulai}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    tahun_mulai: e.target.value,
                  }))
                }
                className="w-[110px] h-[34px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-[#FAF8F3] text-[13px] focus:bg-white focus:outline-none focus:border-[#15333A]"
              />
              <SegmentedControl
                ariaLabel="Semester"
                variant="light"
                size="sm"
                value={editForm.semester}
                onChange={(sem) =>
                  setEditForm((prev) => ({
                    ...prev,
                    semester: sem,
                  }))
                }
                options={SEMESTER_OPTIONS}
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

        {/* Inline panel: Konfirmasi Tutup */}
        {isClosing && (
          <div className="rounded-[9px] bg-white border border-[#E8B899] p-3.5 flex flex-col gap-3">
            <p className="text-[12.5px] leading-[18px] text-[#334B51]">
              Tutup periode{' '}
              <strong className="text-[#15333A]">
                {item.tahun_akademik} {item.semester}
              </strong>
              ? Paket, peserta, penugasan, rancangan, dan nilai akan terkunci.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => handleClosePeriod(item)}
                className="h-[32px] px-3.5 rounded-[7px] bg-[#B55824] hover:bg-[#9A4213] text-white transition-colors text-[12px] font-semibold cursor-pointer"
              >
                {busyId === item.id ? 'Menutup...' : 'Ya, tutup periode'}
              </button>
              <button
                type="button"
                onClick={() => setClosingId('')}
                className="h-[32px] px-3 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] text-[#334B51] cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        {/* Inline panel: Buka Kembali dengan Alasan Audit */}
        {isReopening && (
          <form
            onSubmit={(e) => handleReopenPeriod(e, item)}
            className="rounded-[9px] bg-white border border-[#E4DFD4] p-3.5 flex flex-col gap-3"
          >
            <label
              htmlFor={`reopen-reason-${item.id}`}
              className="text-[12px] font-semibold text-[#15333A]"
            >
              Alasan pembukaan kembali (wajib tercatat di audit log)
            </label>
            <input
              id={`reopen-reason-${item.id}`}
              type="text"
              required
              maxLength={2000}
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder="Contoh: Koreksi nilai UAS kelas TI-3A sesuai berita acara prodi."
              className="h-[36px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[12.5px] focus:bg-white focus:outline-none focus:border-[#15333A]"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busyId === item.id}
                className="loka-glass-btn-green h-[32px] px-3.5 rounded-[8px] text-[12px] font-semibold cursor-pointer"
              >
                {busyId === item.id ? 'Membuka...' : 'Simpan & Buka Kembali'}
              </button>
              <button
                type="button"
                onClick={() => setReopeningId('')}
                className="h-[32px] px-3 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] text-[#334B51] cursor-pointer"
              >
                Batal
              </button>
            </div>
          </form>
        )}

        {/* Footer aksi: Tutup/Buka kembali di kiri, pensil & sampah di kanan */}
        <div className="mt-auto pt-3 border-t border-[#EFECE4] flex items-center justify-between gap-3">
          <div>
            {isOpen ? (
              <button
                type="button"
                title="Tutup dan kunci periode"
                onClick={() => {
                  setClosingId(isClosing ? '' : item.id);
                  setEditingId('');
                  setReopeningId('');
                }}
                className="h-[32px] px-3 rounded-[7px] border border-[#E8B899]/60 bg-[#F7EAE1] hover:bg-[#F0D5C2] text-[12px] font-semibold text-[#9A4213] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LockIcon />
                <span>Tutup</span>
              </button>
            ) : (
              <button
                type="button"
                title="Buka kembali periode (wajib alasan audit)"
                onClick={() => {
                  setReopeningId(isReopening ? '' : item.id);
                  setEditingId('');
                  setClosingId('');
                  setReopenReason('');
                }}
                className="h-[32px] px-3 rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] text-[12px] font-semibold text-[#15333A] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <UnlockIcon />
                <span>Buka kembali</span>
              </button>
            )}
          </div>

          {isOpen && (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                title="Edit periode"
                aria-label={`Edit periode ${item.tahun_akademik} ${item.semester}`}
                onClick={() => {
                  setEditingId(isEditing ? '' : item.id);
                  setClosingId('');
                  setReopeningId('');
                  setEditForm({
                    tahun_mulai: item.tahun_mulai,
                    semester: item.semester,
                  });
                }}
                className="w-[32px] h-[32px] rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[#566B70] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer transition-colors"
              >
                <PencilIcon />
              </button>
              <button
                type="button"
                title="Hapus periode"
                aria-label={`Hapus periode ${item.tahun_akademik} ${item.semester}`}
                disabled={busyId === item.id}
                onClick={() => handleDelete(item)}
                className="w-[32px] h-[32px] rounded-[7px] border border-transparent hover:border-[#FECDCA] hover:bg-[#FEF3F2] text-[#7A8C90] hover:text-[#B42318] inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
              >
                <TrashIcon />
              </button>
            </div>
          )}
        </div>
      </article>
    );
  };

  const renderGhostCard = (group, missingSemester) => (
    <button
      key={`${group.tahun_mulai}-${missingSemester}-ghost`}
      type="button"
      onClick={() =>
        openCreateModal({
          tahun_mulai: group.tahun_mulai,
          semester: missingSemester,
        })
      }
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
          style={{ width: 'calc(100% - 2px)', height: 'calc(100% - 2px)' }}
        />
      </svg>
      <span className="relative w-8 h-8 rounded-full bg-white border border-[#DCD5C7] group-hover:border-[#15333A] group-hover:bg-[#15333A] group-hover:text-white text-[#566B70] inline-flex items-center justify-center transition-colors">
        <PlusIcon />
      </span>
      <span className="relative text-[13.5px] font-semibold text-[#15333A] mt-1">
        Buka {group.tahun_akademik} {missingSemester}
      </span>
      <span className="relative text-[12px] text-[#7A8C90]">
        Semester pasangan belum terdaftar
      </span>
    </button>
  );

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
            Periode Akademik
          </h1>
          <p className="text-[14px] text-[#566B70] mt-2">
            Periode menggunakan tahun akademik (Ganjil/Genap, tanpa semester
            pendek). Penutupan mengunci paket, peserta, rancangan, dan nilai;
            pembukaan kembali memerlukan alasan audit.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal()}
          className="group loka-neu-btn h-[40px] px-4 rounded-[10px] inline-flex items-center gap-2.5 text-[13px] font-semibold cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15333A] focus-visible:ring-offset-2"
        >
          <span className="text-[#7A8C90] group-hover:text-[#15333A] transition-colors inline-flex items-center">
            <PlusIcon />
          </span>
          <span>Buka Periode</span>
          <ChevronRightIcon className="w-[14px] h-[14px] text-[#566B70] transition-transform duration-200 group-hover:translate-x-0.5" />
        </button>
      </div>

      <LockedPeriodBanner period={selectedPeriod} />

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

      {/* 3 Kartu Ringkas KPI (uji coba Glassmorphism di kanvas normal) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Total Periode
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loading ? '…' : periods.length}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Seluruh riwayat periode prodi
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Periode Dibuka
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loading ? '…' : openCount}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            {closedCount} periode berstatus ditutup
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Periode Terpilih
          </span>
          <div className="relative flex flex-wrap items-center gap-2">
            <span className="text-[20px] font-bold leading-[26px] text-[#15333A]">
              {selectedPeriod
                ? `${selectedPeriod.tahun_akademik} ${selectedPeriod.semester}`
                : '—'}
            </span>
            {selectedPeriod && (
              <span
                className={[
                  'inline-flex items-center h-6 px-2.5 rounded-full text-[11px] font-semibold',
                  selectedPeriod.status === 'Dibuka'
                    ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                    : 'bg-[#F7EAE1] text-[#B55824]',
                ].join(' ')}
              >
                {selectedPeriod.status}
              </span>
            )}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Ditampilkan di seluruh menu akademik
          </span>
        </div>
      </div>

      {/* Header Daftar + Filter Status */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div>
          <h2 className="text-[17px] font-semibold text-[#15333A]">
            Daftar Periode Akademik
          </h2>
          <p className="text-[12px] text-[#566B70] mt-0.5">
            Centang periode untuk mengaktifkan tampilan akademik, atau kelola
            status buka dan tutup per semester.
          </p>
        </div>

        <SegmentedControl
          ariaLabel="Filter status periode"
          variant="light"
          size="sm"
          value={statusFilter}
          onChange={setStatusFilter}
          options={STATUS_FILTER_OPTIONS}
        />
      </div>

      {/* Timeline Tahun Akademik (Pair-Card Ganjil & Genap) */}
      {loading ? (
        <div className="rounded-[12px] bg-white border border-[#E4DFD4] p-6 text-[13px] text-[#566B70]">
          Memuat periode akademik...
        </div>
      ) : visiblePeriodCount === 0 ? (
        <div className="rounded-[12px] bg-white border border-[#E4DFD4] p-8 flex flex-col items-start gap-3 text-[13px] text-[#566B70]">
          <p>
            {statusFilter
              ? `Tidak ada periode akademik berstatus ${statusFilter}.`
              : 'Belum ada periode akademik yang terdaftar.'}
          </p>
          {!statusFilter && (
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="h-[36px] px-3.5 rounded-[8px] bg-[#15333A] text-white text-[12.5px] font-semibold cursor-pointer"
            >
              + Buka Periode Pertama
            </button>
          )}
        </div>
      ) : (
        <div
          role="radiogroup"
          aria-label="Pilih periode akademik aktif"
          className="flex flex-col gap-6"
        >
          {yearGroups.map((group) => {
            const semesterCount =
              (group.ganjil ? 1 : 0) + (group.genap ? 1 : 0);
            const isGroupExpanded = [group.ganjil?.id, group.genap?.id].some(
              (id) =>
                id &&
                (editingId === id || closingId === id || reopeningId === id),
            );

            return (
              <section key={group.tahun_mulai} className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#EFECE4] text-[11.5px] font-semibold tracking-[0.03em] text-[#15333A] tabular-nums">
                    TA {group.tahun_akademik}
                  </span>
                  <div
                    className="h-px flex-1 bg-[#E4DFD4]"
                    aria-hidden="true"
                  />
                  <span className="text-[11.5px] text-[#7A8C90] tabular-nums">
                    {semesterCount}/2 semester
                  </span>
                </div>

                <div
                  className={[
                    'grid grid-cols-1 md:grid-cols-2 gap-4',
                    isGroupExpanded ? 'items-start' : 'items-stretch',
                  ].join(' ')}
                >
                  {group.ganjil
                    ? renderPeriodCard(group.ganjil)
                    : !statusFilter
                      ? renderGhostCard(group, 'Ganjil')
                      : null}

                  {group.genap
                    ? renderPeriodCard(group.genap)
                    : !statusFilter
                      ? renderGhostCard(group, 'Genap')
                      : null}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Modal Buka Periode Baru */}
      {createModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-buka-periode-title"
          onClick={() => {
            if (busyId !== 'create') {
              setCreateModalOpen(false);
              setModalError('');
            }
          }}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-buka-periode-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  Buka Periode Akademik Baru
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-1">
                  Periode baru langsung berstatus Dibuka dan otomatis terpilih
                  sebagai periode tampilan.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup"
                disabled={busyId === 'create'}
                onClick={() => {
                  setCreateModalOpen(false);
                  setModalError('');
                }}
                className="w-7 h-7 rounded-[7px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer"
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

            <form onSubmit={handleCreate} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="create-tahun-mulai"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Tahun mulai
                </label>
                <input
                  id="create-tahun-mulai"
                  type="number"
                  required
                  min={1900}
                  max={9998}
                  value={createForm.tahun_mulai}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      tahun_mulai: e.target.value,
                    }))
                  }
                  className="loka-field h-[40px] px-3 text-[13.5px] text-[#15333A]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-medium text-[#15333A]">
                  Semester
                </span>
                <SegmentedControl
                  ariaLabel="Pilih semester"
                  variant="light"
                  fullWidth
                  value={createForm.semester}
                  onChange={(sem) =>
                    setCreateForm((prev) => ({ ...prev, semester: sem }))
                  }
                  options={SEMESTER_OPTIONS}
                />
              </div>

              <div className="rounded-[9px] bg-[#FAF8F3] border border-[#EFECE4] px-3.5 py-2.5 flex items-center justify-between text-[12.5px]">
                <span className="text-[#566B70]">Preview periode</span>
                <span className="font-semibold text-[#15333A] tabular-nums">
                  {previewTahunAkademik}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={busyId === 'create'}
                  onClick={() => {
                    setCreateModalOpen(false);
                    setModalError('');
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
                  {busyId === 'create' ? 'Menyimpan...' : 'Buka Periode'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
