import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LoadingSkeleton,
  LockedPeriodBanner,
} from '../../components/states/SystemStates.jsx';
import SearchInput from '../../components/ui/SearchInput.jsx';
import SegmentedControl from '../../components/ui/SegmentedControl.jsx';
import { useMahasiswaWorkspace } from '../../context/MahasiswaWorkspaceContext.jsx';
import {
  listStudentFollowups,
  submitStudentFollowup,
} from '../../lib/followupApi.js';

const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'Dikirim', label: 'Perlu Dikerjakan' },
  { value: 'Diserahkan', label: 'Menunggu Review' },
  { value: 'Selesai', label: 'Selesai' },
];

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

function formatScore(val) {
  if (val === null || val === undefined || val === '') return '—';
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return num.toFixed(2).replace('.', ',');
}

function StatusPill({ status }) {
  if (status === 'Dikirim') {
    return (
      <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#F7EAE1] text-[#9A4213] text-[11.5px] font-semibold">
        Perlu dikerjakan
      </span>
    );
  }
  if (status === 'Diserahkan') {
    return (
      <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#E6F0EE] text-[#15333A] text-[11.5px] font-semibold">
        Menunggu review dosen
      </span>
    );
  }
  if (status === 'Selesai') {
    return (
      <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#E6F2EE] text-[#1A5C4D] text-[11.5px] font-semibold">
        Selesai direview
      </span>
    );
  }
  return (
    <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#EFECE4] text-[#566B70] text-[11.5px] font-semibold">
      {status}
    </span>
  );
}

export default function MahasiswaTugasTambahanPage() {
  const { selectedPeriodId, selectedPeriod, loadingPeriods } =
    useMahasiswaWorkspace();

  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [submitTarget, setSubmitTarget] = useState(null);
  const [submitForm, setSubmitForm] = useState({
    tautan_hasil: '',
    catatan_mahasiswa: '',
  });
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await listStudentFollowups({
        periode_id: selectedPeriodId || undefined,
      });
      setItems(rows);
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar tugas tambahan.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [selectedPeriodId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!submitTarget) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) {
        setSubmitTarget(null);
        setModalError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [submitTarget, submitting]);

  const activeItems = useMemo(
    () => items.filter((item) => item.status !== 'Dibatalkan'),
    [items],
  );
  const pendingCount = useMemo(
    () => activeItems.filter((item) => item.status === 'Dikirim').length,
    [activeItems],
  );
  const doneCount = useMemo(
    () => activeItems.filter((item) => item.status === 'Selesai').length,
    [activeItems],
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeItems.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (item.judul || '').toLowerCase().includes(q) ||
        (item.kode_mk || '').toLowerCase().includes(q) ||
        (item.nama_mk || '').toLowerCase().includes(q) ||
        (item.kode_cpmk || '').toLowerCase().includes(q) ||
        (item.dosen_nama || '').toLowerCase().includes(q)
      );
    });
  }, [activeItems, searchQuery, statusFilter]);

  const openSubmitModal = (item) => {
    setModalError('');
    setFeedback('');
    setSubmitTarget(item);
    setSubmitForm({
      tautan_hasil: item.tautan_hasil || '',
      catatan_mahasiswa: item.catatan_mahasiswa || '',
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!submitTarget) return;
    setModalError('');
    setSubmitting(true);
    try {
      await submitStudentFollowup(submitTarget.id, {
        tautan_hasil: submitForm.tautan_hasil.trim() || null,
        catatan_mahasiswa: submitForm.catatan_mahasiswa.trim() || null,
      });
      const title = submitTarget.judul;
      setSubmitTarget(null);
      setFeedback(
        `Hasil tugas "${title}" berhasil diserahkan. Notifikasi telah dikirim ke dosen pengampu.`,
      );
      await loadData();
    } catch (err) {
      setModalError(err.message || 'Gagal menyerahkan tugas tambahan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
          Tugas Tambahan &amp; Perbaikan
        </h1>
        <p className="text-[14px] text-[#566B70] mt-1.5">
          Daftar penugasan tindak lanjut dari dosen pengampu untuk meningkatkan
          capaian CPMK yang masih memerlukan perbaikan.
        </p>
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

      {/* 3 Kartu KPI Glassmorphism */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Total Tugas Tambahan
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loading || loadingPeriods ? '…' : activeItems.length}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Pada periode terpilih
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Perlu Dikerjakan
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loading || loadingPeriods ? '…' : pendingCount}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Segera kirim tautan &amp; catatan hasil
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Selesai Direview
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loading || loadingPeriods ? '…' : doneCount}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Sudah dinilai &amp; diperbarui dosen
          </span>
        </div>
      </div>

      {/* Header Daftar + Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div>
          <h2 className="text-[17px] font-semibold text-[#15333A]">
            Daftar Penugasan ({filteredItems.length})
          </h2>
          <p className="text-[12px] text-[#566B70] mt-0.5">
            Klik Serahkan Hasil untuk mengirim tautan tugas (Google Drive /
            GitHub) beserta catatan singkat kepada dosen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedControl
            ariaLabel="Filter status tugas tambahan"
            variant="light"
            size="sm"
            value={statusFilter}
            onChange={setStatusFilter}
            options={STATUS_FILTER_OPTIONS}
          />
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Cari judul, MK, atau CPMK..."
            ariaLabel="Cari tugas tambahan"
            className="w-[230px]"
          />
        </div>
      </div>

      {loading || loadingPeriods ? (
        <LoadingSkeleton variant="dashboard" />
      ) : filteredItems.length === 0 ? (
        <div className="rounded-[12px] bg-white border border-[#E4DFD4] p-8 text-[13px] text-[#566B70]">
          {activeItems.length === 0
            ? 'Tidak ada tugas tambahan pada periode ini.'
            : 'Tidak ada tugas tambahan yang sesuai dengan filter status saat ini.'}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredItems.map((item) => {
            const canSubmit =
              item.status_periode === 'Dibuka' &&
              (item.status === 'Dikirim' || item.status === 'Diserahkan');
            return (
              <article
                key={item.id}
                className="rounded-[12px] bg-white border border-[#E4DFD4] p-5 flex flex-col gap-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-[6px] bg-[#FAF8F3] border border-[#E4DFD4] font-mono text-[11.5px] font-semibold text-[#15333A]">
                        {item.kode_mk}
                      </span>
                      <span className="text-[13px] font-semibold text-[#334B51]">
                        {item.nama_mk} ({item.kelas})
                      </span>
                      <span className="px-2 py-0.5 rounded-[6px] bg-[#E6F0EE] text-[11.5px] font-semibold text-[#15333A]">
                        {item.kode_cpmk}
                      </span>
                      <StatusPill status={item.status} />
                    </div>

                    <h3 className="text-[17px] font-semibold text-[#15333A]">
                      {item.judul}
                    </h3>

                    <p className="text-[13px] leading-[20px] text-[#334B51] whitespace-pre-wrap">
                      {item.instruksi}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#566B70] mt-1">
                      <span>Dosen: {item.dosen_nama}</span>
                      {item.instrumen_nama && (
                        <span>
                          Komponen: {item.instrumen_jenis} ·{' '}
                          {item.instrumen_nama}
                        </span>
                      )}
                      {item.tenggat && (
                        <span className="font-medium text-[#9A4213]">
                          Tenggat: {formatDateTime(item.tenggat)}
                        </span>
                      )}
                      {item.tautan_referensi && (
                        <a
                          href={item.tautan_referensi}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#1A5C4D] font-semibold hover:underline"
                        >
                          Buka soal / materi referensi ↗
                        </a>
                      )}
                    </div>
                  </div>

                  {canSubmit && (
                    <button
                      type="button"
                      onClick={() => openSubmitModal(item)}
                      className="loka-glass-btn-green h-[36px] px-4 rounded-[9px] text-[12.5px] font-semibold cursor-pointer shrink-0"
                    >
                      {item.status === 'Diserahkan'
                        ? 'Perbarui Kiriman'
                        : 'Serahkan Hasil'}
                    </button>
                  )}
                </div>

                {(item.tautan_hasil || item.catatan_mahasiswa) && (
                  <div className="rounded-[9px] bg-[#FAF8F3] border border-[#EFECE4] p-3.5 text-[12.5px] flex flex-col gap-1">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#566B70]">
                      Kiriman Anda ({formatDateTime(item.waktu_serah)})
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

                {item.status === 'Selesai' && (
                  <div className="rounded-[9px] bg-[#E6F2EE]/60 border border-[#C6DFD7] p-3.5 text-[12.5px] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#1A5C4D]">
                        Feedback Dosen ({formatDateTime(item.waktu_review)})
                      </span>
                      <p className="text-[#15333A]">
                        {item.catatan_dosen ||
                          'Tugas tambahan telah selesai direview oleh dosen.'}
                      </p>
                    </div>
                    {item.nilai_sesudah !== null && (
                      <div className="px-3 py-1.5 rounded-[8px] bg-white border border-[#B8DCD0] text-[12.5px] font-semibold text-[#15333A] tabular-nums">
                        Nilai: {formatScore(item.nilai_sebelum)} →{' '}
                        <span className="text-[#1A5C4D]">
                          {formatScore(item.nilai_sesudah)}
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

      {/* Modal Serahkan Hasil Tugas Tambahan */}
      {submitTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-serahkan-tugas-title"
          onClick={() => {
            if (!submitting) {
              setSubmitTarget(null);
              setModalError('');
            }
          }}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] max-h-[90vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-serahkan-tugas-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  Serahkan Hasil Tugas Tambahan
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-1">
                  {submitTarget.kode_mk} · {submitTarget.judul} (
                  {submitTarget.kode_cpmk})
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup"
                disabled={submitting}
                onClick={() => {
                  setSubmitTarget(null);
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
                className="rounded-[9px] bg-[#FEF3F2] border border-[#FECDCA] px-3.5 py-2.5 text-[12.5px] text-[#B42318]"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="mhs-tautan"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Tautan Hasil Pengerjaan (Google Drive / GitHub / Dokumen)
                </label>
                <input
                  id="mhs-tautan"
                  type="url"
                  value={submitForm.tautan_hasil}
                  onChange={(e) =>
                    setSubmitForm((prev) => ({
                      ...prev,
                      tautan_hasil: e.target.value,
                    }))
                  }
                  placeholder="https://drive.google.com/... atau https://github.com/..."
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="mhs-catatan"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Catatan Singkat untuk Dosen
                </label>
                <textarea
                  id="mhs-catatan"
                  rows={3}
                  value={submitForm.catatan_mahasiswa}
                  onChange={(e) =>
                    setSubmitForm((prev) => ({
                      ...prev,
                      catatan_mahasiswa: e.target.value,
                    }))
                  }
                  placeholder="Ringkas bagian yang telah Anda perbaiki atau keterangan akses tautan..."
                  className="loka-field px-3 py-2.5 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setSubmitTarget(null);
                    setModalError('');
                  }}
                  className="h-[38px] px-4 rounded-[9px] border border-[#E4DFD4] bg-white text-[13px] font-medium text-[#334B51] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="loka-glass-btn-green h-[38px] px-4 rounded-[9px] text-[13px] font-semibold cursor-pointer"
                >
                  {submitting ? 'Mengirim...' : 'Kirim ke Dosen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
