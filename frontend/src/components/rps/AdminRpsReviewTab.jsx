import { useCallback, useEffect, useMemo, useState } from 'react';
import { LoadingSkeleton } from '../states/SystemStates.jsx';
import { CheckCircleIcon } from '../ui/ActionIcons.jsx';
import SearchInput from '../ui/SearchInput.jsx';
import SegmentedControl from '../ui/SegmentedControl.jsx';
import {
  RPS_STATUS_META,
  downloadRancanganRpsPdf,
  formatRpsWeight,
  getRancanganRps,
  listPeriodeRps,
  reviewRancanganRps,
} from '../../lib/rpsApi.js';
import RpsDocumentView from './RpsDocumentView.jsx';

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Semua' },
  { value: 'Diajukan', label: 'Diajukan' },
  { value: 'Disahkan', label: 'Disahkan' },
  { value: 'Perlu Revisi', label: 'Revisi' },
  { value: 'Draft', label: 'Draft' },
];

export default function AdminRpsReviewTab({ periodeId, isPeriodLocked }) {
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Modal tinjau RPS
  const [reviewRancanganId, setReviewRancanganId] = useState('');
  const [reviewDoc, setReviewDoc] = useState(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [showRevisionForm, setShowRevisionForm] = useState(false);
  const [revisionNote, setRevisionNote] = useState('');
  const [modalError, setModalError] = useState('');

  const loadList = useCallback(async () => {
    if (!periodeId) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await listPeriodeRps(periodeId);
      setItems(data);
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar RPS periode.');
    } finally {
      setLoading(false);
    }
  }, [periodeId]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (!reviewRancanganId) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !reviewBusy) {
        setReviewRancanganId('');
        setReviewDoc(null);
        setShowRevisionForm(false);
        setRevisionNote('');
        setModalError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reviewBusy, reviewRancanganId]);

  const openReviewModal = async (rancanganId) => {
    setReviewRancanganId(rancanganId);
    setReviewDoc(null);
    setShowRevisionForm(false);
    setRevisionNote('');
    setModalError('');
    setLoadingDoc(true);
    try {
      const doc = await getRancanganRps(rancanganId);
      setReviewDoc(doc);
    } catch (err) {
      setModalError(err.message || 'Gagal memuat detail RPS.');
    } finally {
      setLoadingDoc(false);
    }
  };

  const closeReviewModal = () => {
    if (reviewBusy) return;
    setReviewRancanganId('');
    setReviewDoc(null);
    setShowRevisionForm(false);
    setRevisionNote('');
    setModalError('');
  };

  const handleApprove = async () => {
    if (!reviewDoc) return;
    setModalError('');
    setReviewBusy(true);
    try {
      const updated = await reviewRancanganRps(reviewDoc.rancangan_id, {
        aksi: 'sahkan',
      });
      setReviewDoc(updated);
      setShowRevisionForm(false);
      setFeedback(`RPS ${updated.kode_mk} · ${updated.nama_mk} berhasil disahkan.`);
      await loadList();
    } catch (err) {
      setModalError(err.message || 'Gagal mengesahkan RPS.');
    } finally {
      setReviewBusy(false);
    }
  };

  const handleRequestRevision = async (e) => {
    e.preventDefault();
    if (!reviewDoc || !revisionNote.trim()) return;
    setModalError('');
    setReviewBusy(true);
    try {
      const updated = await reviewRancanganRps(reviewDoc.rancangan_id, {
        aksi: 'minta_revisi',
        catatan_revisi: revisionNote.trim(),
      });
      setReviewDoc(updated);
      setShowRevisionForm(false);
      setRevisionNote('');
      setFeedback(
        `Permintaan revisi dikirim untuk RPS ${updated.kode_mk} · ${updated.nama_mk}.`,
      );
      await loadList();
    } catch (err) {
      setModalError(err.message || 'Gagal mengirim permintaan revisi.');
    } finally {
      setReviewBusy(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!reviewDoc) return;
    setModalError('');
    setDownloadingPdf(true);
    try {
      await downloadRancanganRpsPdf(reviewDoc.rancangan_id, reviewDoc.kode_mk);
    } catch (err) {
      setModalError(err.message || 'Gagal mengunduh PDF RPS.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const counts = useMemo(() => {
    const res = {
      total: items.length,
      Diajukan: 0,
      Disahkan: 0,
      'Perlu Revisi': 0,
      Draft: 0,
    };
    for (const item of items) {
      if (res[item.status_rps] !== undefined) res[item.status_rps] += 1;
    }
    return res;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter && item.status_rps !== statusFilter) return false;
      if (!q) return true;
      return (
        item.kode_mk.toLowerCase().includes(q) ||
        item.nama_mk.toLowerCase().includes(q) ||
        item.dosen_nama.toLowerCase().includes(q) ||
        item.kelas_labels.join(' ').toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery, statusFilter]);

  return (
    <div className="flex flex-col gap-6">
      {/* 4 Kartu KPI Pengesahan RPS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Total Rancangan MK
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loading ? '…' : counts.total}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Rancangan aktif pada periode ini
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Menunggu Pengesahan
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#1E4D6B]">
            {loading ? '…' : counts.Diajukan}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Sudah diajukan dosen pengampu
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            RPS Disahkan
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#1A5C4D]">
            {loading ? '…' : counts.Disahkan}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Siap dicetak &amp; dibaca mahasiswa
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Draft / Perlu Revisi
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#9A4213]">
            {loading ? '…' : counts.Draft + counts['Perlu Revisi']}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            {counts.Draft} Draft · {counts['Perlu Revisi']} Perlu Revisi
          </span>
        </div>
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

      {loading ? (
        <LoadingSkeleton variant="table" />
      ) : (
        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[17px] font-semibold text-[#15333A]">
              Daftar RPS Periode Terpilih
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <SegmentedControl
                ariaLabel="Filter status pengesahan RPS"
                variant="light"
                size="sm"
                value={statusFilter}
                onChange={setStatusFilter}
                options={STATUS_FILTER_OPTIONS}
              />
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Cari MK, dosen, atau kelas..."
                ariaLabel="Cari dokumen RPS"
                className="w-[240px]"
              />
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <p className="py-6 text-[13px] text-[#566B70]">
              {items.length === 0
                ? 'Belum ada kelas mata kuliah yang diterapkan pada periode terpilih.'
                : 'Tidak ada RPS yang cocok dengan filter.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#E4DFD4] text-[11.5px] font-semibold text-[#566B70]">
                    <th className="py-3 pr-3 w-12">No</th>
                    <th className="py-3 pr-4">Mata Kuliah</th>
                    <th className="py-3 pr-4">Dosen Pengampu</th>
                    <th className="py-3 pr-4">Kelas</th>
                    <th className="py-3 pr-4 text-center">Jadwal / Bobot</th>
                    <th className="py-3 pr-4">Status RPS</th>
                    <th className="py-3 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {filteredItems.map((item, idx) => {
                    const meta =
                      RPS_STATUS_META[item.status_rps] || RPS_STATUS_META.Draft;
                    return (
                      <tr key={item.rancangan_id} className="hover:bg-[#FAF8F3]/70">
                        <td className="py-3 pr-3 text-[#566B70] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-mono text-[11.5px] font-semibold text-[#566B70]">
                            {item.kode_mk} · Smt {item.semester_mk} ({item.sks}{' '}
                            SKS)
                          </div>
                          <div className="font-medium text-[#15333A]">
                            {item.nama_mk}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-[#334B51]">
                          {item.dosen_nama}
                        </td>
                        <td className="py-3 pr-4 text-[12px] text-[#566B70]">
                          {item.kelas_labels.join(', ') || '—'}
                        </td>
                        <td className="py-3 pr-4 text-center tabular-nums">
                          {item.tersimpan ? (
                            <div className="text-[12px]">
                              <span className="font-semibold text-[#15333A]">
                                {item.jumlah_pertemuan} baris
                              </span>
                              <span className="block text-[11px] text-[#566B70]">
                                Bobot {formatRpsWeight(item.total_bobot_pertemuan)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[12px] text-[#7A8C90]">
                              Belum diisi
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={[
                              'inline-flex items-center h-6 px-2.5 rounded-full border text-[11px] font-semibold whitespace-nowrap',
                              meta.badgeClass,
                            ].join(' ')}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openReviewModal(item.rancangan_id)}
                            className="h-[32px] px-3 rounded-[8px] border border-[#E4DFD4] bg-white hover:border-[#15333A] text-[12px] font-semibold text-[#15333A] cursor-pointer transition-colors"
                          >
                            Review RPS
                          </button>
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

      {/* Modal Review & Pengesahan RPS oleh Kaprodi */}
      {reviewRancanganId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-admin-rps-title"
          onClick={closeReviewModal}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[1160px] max-h-[92vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-4"
          >
            <div className="rps-no-print flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-admin-rps-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  Review &amp; Pengesahan RPS
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-0.5">
                  Periksa kesesuaian CPL, CPMK, Sub-CPMK, bahan kajian, dan
                  rencana mingguan sebelum mengesahkan dokumen RPS.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup review"
                disabled={reviewBusy}
                onClick={closeReviewModal}
                className="w-8 h-8 rounded-[8px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="rps-no-print rounded-[9px] bg-[#F7EAE1] border border-[#E8B899] px-3.5 py-2.5 text-[12.5px] text-[#9A4213]"
              >
                {modalError}
              </div>
            )}

            {showRevisionForm && reviewDoc && (
              <form
                onSubmit={handleRequestRevision}
                className="rps-no-print rounded-[10px] bg-[#FAF8F3] border border-[#E8B899] p-4 flex flex-col gap-3"
              >
                <label
                  htmlFor="admin-rps-revision-note"
                  className="text-[12.5px] font-semibold text-[#9A4213]"
                >
                  Catatan Revisi untuk {reviewDoc.dosen_nama}
                </label>
                <textarea
                  id="admin-rps-revision-note"
                  required
                  rows={2}
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="Contoh: Lengkapi pustaka utama 5 tahun terakhir dan detail indikator Minggu 9-15..."
                  className="loka-field px-3 py-2 text-[13px] text-[#15333A]"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={reviewBusy}
                    onClick={() => {
                      setShowRevisionForm(false);
                      setRevisionNote('');
                    }}
                    className="h-[34px] px-3.5 rounded-[8px] border border-[#E4DFD4] bg-white text-[12.5px] font-medium text-[#334B51] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={reviewBusy || !revisionNote.trim()}
                    className="h-[34px] px-4 rounded-[8px] bg-[#9A4213] hover:bg-[#7D350F] text-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {reviewBusy ? 'Mengirim...' : 'Kirim Permintaan Revisi'}
                  </button>
                </div>
              </form>
            )}

            {loadingDoc ? (
              <LoadingSkeleton variant="table" />
            ) : reviewDoc ? (
              <RpsDocumentView
                rps={reviewDoc}
                onDownloadPdf={handleDownloadPdf}
                downloadingPdf={downloadingPdf}
                headerActions={
                  !isPeriodLocked && reviewDoc.tersimpan ? (
                    <>
                      {reviewDoc.status_rps !== 'Disahkan' && (
                        <button
                          type="button"
                          disabled={reviewBusy}
                          onClick={handleApprove}
                          className="loka-glass-btn-green h-[34px] px-3.5 rounded-[8px] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircleIcon />
                          <span>
                            {reviewBusy ? 'Memproses...' : 'Sahkan RPS'}
                          </span>
                        </button>
                      )}
                      {(reviewDoc.status_rps === 'Diajukan' ||
                        reviewDoc.status_rps === 'Disahkan') && (
                        <button
                          type="button"
                          disabled={reviewBusy}
                          onClick={() => setShowRevisionForm((v) => !v)}
                          className="h-[34px] px-3.5 rounded-[8px] bg-[#F7EAE1] hover:bg-[#F0D5C2] text-[#9A4213] border border-[#E8B899]/60 text-[12.5px] font-semibold cursor-pointer transition-colors"
                        >
                          Minta Revisi
                        </button>
                      )}
                    </>
                  ) : null
                }
              />
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
