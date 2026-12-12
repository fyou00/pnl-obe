import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import RpsDocumentView from '../../components/rps/RpsDocumentView.jsx';
import {
  EmptyTikState,
  LoadingSkeleton,
  LockedPeriodBanner,
} from '../../components/states/SystemStates.jsx';
import SearchInput from '../../components/ui/SearchInput.jsx';
import { useMahasiswaWorkspace } from '../../context/MahasiswaWorkspaceContext.jsx';
import {
  downloadKelasMkRpsPdf,
  getKelasMkRps,
} from '../../lib/rpsApi.js';

export default function MahasiswaMataKuliahPage() {
  const {
    periods,
    selectedPeriod,
    isTikOrInactive,
    classes,
    loadingWorkspace,
    workspaceError,
  } = useMahasiswaWorkspace();

  const [searchQuery, setSearchQuery] = useState('');
  const [rpsModalClass, setRpsModalClass] = useState(null);
  const [rpsDoc, setRpsDoc] = useState(null);
  const [loadingRps, setLoadingRps] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [rpsError, setRpsError] = useState('');

  useEffect(() => {
    if (!rpsModalClass) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setRpsModalClass(null);
        setRpsDoc(null);
        setRpsError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rpsModalClass]);

  const filteredClasses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return classes;
    return classes.filter(
      (cls) =>
        (cls.kode_mk || '').toLowerCase().includes(q) ||
        (cls.nama_mk || '').toLowerCase().includes(q) ||
        (cls.kelas || '').toLowerCase().includes(q),
    );
  }, [classes, searchQuery]);

  const handleOpenRps = async (cls) => {
    setRpsModalClass(cls);
    setRpsDoc(null);
    setRpsError('');
    setLoadingRps(true);
    try {
      const data = await getKelasMkRps(cls.id);
      setRpsDoc(data);
    } catch (err) {
      setRpsError(err.message || 'Gagal memuat dokumen RPS mata kuliah.');
    } finally {
      setLoadingRps(false);
    }
  };

  const handleDownloadRpsPdf = async () => {
    if (!rpsModalClass || !rpsDoc) return;
    setRpsError('');
    setDownloadingPdf(true);
    try {
      await downloadKelasMkRpsPdf(rpsModalClass.id, rpsDoc.kode_mk);
    } catch (err) {
      setRpsError(err.message || 'Gagal mengunduh PDF RPS.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="w-full flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
          Mata Kuliah Saya
        </h1>
        <p className="text-[14px] text-[#566B70] mt-1.5">
          Daftar mata kuliah paket yang ditetapkan Program Studi berdasarkan
          kurikulum angkatan dan semester studi Anda (tanpa pengisian atau
          pembatalan KRS mandiri).
        </p>
      </div>

      <LockedPeriodBanner period={selectedPeriod} />

      {workspaceError && (
        <div
          role="alert"
          className="rounded-[10px] bg-[#FEF3F2] border border-[#FECDCA] px-4 py-3 text-[13px] text-[#B42318]"
        >
          {workspaceError}
        </div>
      )}

      {loadingWorkspace ? (
        <LoadingSkeleton variant="table" />
      ) : !selectedPeriod ? (
        <div className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 text-[13px] text-[#566B70]">
          Belum ada data periode akademik.
        </div>
      ) : isTikOrInactive ? (
        <EmptyTikState
          period={selectedPeriod}
          classLabel={selectedPeriod.kelas}
          studentStatus={selectedPeriod.status_mahasiswa}
          hasOtherPeriods={periods.length > 1}
        />
      ) : (
        <>
          {/* 3 Kartu KPI Glassmorphism */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
              <span className="relative text-[12.5px] font-medium text-[#566B70]">
                Total Mata Kuliah
              </span>
              <span className="relative text-[28px] font-bold leading-[32px] text-[#15333A] tabular-nums">
                {classes.length}
              </span>
              <span className="relative text-[12px] text-[#566B70]">
                Terdaftar pada periode terpilih
              </span>
            </div>

            <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
              <span className="relative text-[12.5px] font-medium text-[#566B70]">
                Kelas &amp; Semester
              </span>
              <span className="relative text-[22px] font-bold leading-[28px] text-[#15333A]">
                {selectedPeriod.kelas}
              </span>
              <span className="relative text-[12px] text-[#566B70]">
                {selectedPeriod.tahun_akademik} {selectedPeriod.semester}
                {selectedPeriod.semester_studi
                  ? ` · Semester ${selectedPeriod.semester_studi}`
                  : ''}
              </span>
            </div>

            <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
              <span className="relative text-[12.5px] font-medium text-[#566B70]">
                Kurikulum Angkatan
              </span>
              <span className="relative text-[20px] font-bold leading-[28px] text-[#15333A] truncate">
                {selectedPeriod.kode_kurikulum}
              </span>
              <span className="relative text-[12px] text-[#566B70]">
                Angkatan {selectedPeriod.tahun_masuk} ·{' '}
                {selectedPeriod.status_mahasiswa}
              </span>
            </div>
          </div>

          <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-semibold text-[#15333A]">
                  Daftar Mata Kuliah · {selectedPeriod.kelas}
                </h2>
                <p className="text-[12px] text-[#566B70] mt-0.5">
                  Lihat dokumen RPS atau buka detail nilai per instrumen pada
                  tiap mata kuliah.
                </p>
              </div>

              {classes.length > 0 && (
                <SearchInput
                  value={searchQuery}
                  onChange={setSearchQuery}
                  placeholder="Cari kode atau nama MK..."
                  ariaLabel="Cari mata kuliah"
                  className="w-[230px]"
                />
              )}
            </div>

            {classes.length === 0 ? (
              <p className="py-4 text-[13px] text-[#566B70]">
                Belum ada paket mata kuliah yang diterapkan untuk kelas Anda
                pada periode ini.
              </p>
            ) : filteredClasses.length === 0 ? (
              <p className="py-4 text-[13px] text-[#566B70]">
                Tidak ada mata kuliah yang cocok dengan pencarian.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4DFD4] text-[11.5px] font-semibold text-[#566B70]">
                      <th className="py-3 pr-3 w-12">No</th>
                      <th className="py-3 pr-4">Kode MK</th>
                      <th className="py-3 pr-4">Nama Mata Kuliah</th>
                      <th className="py-3 pr-4">Kelas</th>
                      <th className="py-3 pr-4">Periode</th>
                      <th className="py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4] text-[13px]">
                    {filteredClasses.map((cls, idx) => (
                      <tr key={cls.id} className="hover:bg-[#FAF8F3]/70">
                        <td className="py-3 pr-3 text-[#566B70] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 pr-4 font-mono text-[12px] font-semibold text-[#CC6E38] whitespace-nowrap">
                          {cls.kode_mk}
                        </td>
                        <td className="py-3 pr-4 font-medium text-[#15333A]">
                          {cls.nama_mk}
                        </td>
                        <td className="py-3 pr-4 text-[#334B51] whitespace-nowrap">
                          {cls.kelas}
                        </td>
                        <td className="py-3 pr-4 text-[#566B70] whitespace-nowrap">
                          {cls.tahun_akademik} {cls.semester}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenRps(cls)}
                              className="inline-flex items-center h-[32px] px-3 rounded-[8px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[#15333A] text-[12px] font-semibold transition-colors cursor-pointer"
                            >
                              Lihat RPS
                            </button>
                            <Link
                              to={`/mahasiswa/rincian?kelas=${cls.id}`}
                              className="inline-flex items-center h-[32px] px-3 rounded-[8px] border border-[#C6DFD7] bg-[#E6F2EE] hover:bg-[#D6EAE3] text-[#1A5C4D] text-[12px] font-semibold transition-colors"
                            >
                              Detail Nilai →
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

      {/* Modal Lihat & Print RPS Mata Kuliah (Read-Only) */}
      {rpsModalClass && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-mhs-rps-title"
          onClick={() => {
            setRpsModalClass(null);
            setRpsDoc(null);
            setRpsError('');
          }}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[1160px] max-h-[92vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-4"
          >
            <div className="rps-no-print flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-mhs-rps-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  Rencana Pembelajaran Semester (RPS) · {rpsModalClass.kode_mk}
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-0.5">
                  {rpsModalClass.nama_mk} · {rpsModalClass.kelas} (Read-only)
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup RPS"
                onClick={() => {
                  setRpsModalClass(null);
                  setRpsDoc(null);
                  setRpsError('');
                }}
                className="w-8 h-8 rounded-[8px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            {rpsError && (
              <div
                role="alert"
                className="rps-no-print rounded-[9px] bg-[#F7EAE1] border border-[#E8B899] px-3.5 py-2.5 text-[12.5px] text-[#9A4213]"
              >
                {rpsError}
              </div>
            )}

            {loadingRps ? (
              <LoadingSkeleton variant="table" />
            ) : rpsDoc ? (
              <RpsDocumentView
                rps={rpsDoc}
                onDownloadPdf={handleDownloadRpsPdf}
                downloadingPdf={downloadingPdf}
              />
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
