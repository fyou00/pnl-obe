import { useCallback, useEffect, useMemo, useState } from 'react';
import RadarCapaianChart, {
  formatIndonesianPercent,
} from '../../components/dashboard/RadarCapaianChart.jsx';
import {
  EmptyTikState,
  LoadingSkeleton,
  LockedPeriodBanner,
} from '../../components/states/SystemStates.jsx';
import { DownloadIcon } from '../../components/ui/ActionIcons.jsx';
import NeuActionButton from '../../components/ui/NeuActionButton.jsx';
import SearchInput from '../../components/ui/SearchInput.jsx';
import SegmentedControl from '../../components/ui/SegmentedControl.jsx';
import { useMahasiswaWorkspace } from '../../context/MahasiswaWorkspaceContext.jsx';
import {
  exportMahasiswaCapaianSaya,
  getMahasiswaCapaianSaya,
} from '../../lib/mahasiswaApi.js';

const SCOPE_OPTIONS = [
  { value: 'periode', label: 'Periode Terpilih' },
  { value: 'kumulatif', label: 'Kumulatif' },
];

const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'Lengkap', label: 'Lengkap' },
  { value: 'Belum lengkap', label: 'Belum lengkap' },
];

export default function MahasiswaCapaianPage() {
  const {
    periods,
    selectedPeriodId,
    selectedPeriod,
    isTikOrInactive,
    loadingWorkspace,
  } = useMahasiswaWorkspace();

  const [kumulatif, setKumulatif] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [attainment, setAttainment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    if (!selectedPeriodId) {
      setAttainment(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await getMahasiswaCapaianSaya(selectedPeriodId, {
        kumulatif,
      });
      setAttainment(data);
    } catch (err) {
      setError(err.message || 'Gagal memuat capaian CPL pribadi.');
      setAttainment(null);
    } finally {
      setLoading(false);
    }
  }, [kumulatif, selectedPeriodId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExport = async (format) => {
    if (!selectedPeriodId) return;
    setExporting(format);
    setError('');
    setNotice('');
    try {
      const { filename } = await exportMahasiswaCapaianSaya(selectedPeriodId, {
        kumulatif,
        format,
      });
      setNotice(`File ${filename} berhasil diunduh.`);
    } catch (err) {
      setError(err.message || `Gagal mengunduh file capaian (${format}).`);
    } finally {
      setExporting('');
    }
  };

  const results = attainment?.hasil || [];

  const summary = useMemo(() => {
    let complete = 0;
    let filledInst = 0;
    let totalInst = 0;
    for (const item of results) {
      if (item.status === 'Lengkap') complete += 1;
      filledInst += Number(item.instrumen_lengkap || 0);
      totalInst += Number(item.total_instrumen || 0);
    }
    return {
      complete,
      total: results.length,
      filledInst,
      totalInst,
    };
  }, [results]);

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return results.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (item.kode || '').toLowerCase().includes(q) ||
        (item.label || '').toLowerCase().includes(q)
      );
    });
  }, [results, searchQuery, statusFilter]);

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
            Capaian CPL Pribadi
          </h1>
          <p className="text-[14px] text-[#566B70] mt-1.5">
            Agregasi capaian CPL per periode maupun kumulatif pada kurikulum
            angkatan Anda (tanpa garis target dan tanpa nilai rata-rata kelas).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <SegmentedControl
            ariaLabel="Cakupan capaian CPL"
            variant="light"
            size="sm"
            value={kumulatif ? 'kumulatif' : 'periode'}
            onChange={(val) => setKumulatif(val === 'kumulatif')}
            options={SCOPE_OPTIONS}
          />

          <button
            type="button"
            disabled={!selectedPeriodId || Boolean(exporting)}
            onClick={() => handleExport('csv')}
            className="h-[40px] px-3.5 rounded-[10px] bg-white border border-[#E4DFD4] hover:border-[#15333A] hover:bg-[#FAF8F3] text-[12.5px] font-semibold text-[#15333A] inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
          >
            <DownloadIcon />
            <span>{exporting === 'csv' ? 'Mengunduh...' : 'Unduh CSV'}</span>
          </button>

          <NeuActionButton
            icon={<DownloadIcon />}
            disabled={!selectedPeriodId || Boolean(exporting)}
            onClick={() => handleExport('pdf')}
          >
            {exporting === 'pdf' ? 'Mengunduh...' : 'Unduh PDF'}
          </NeuActionButton>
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

      {notice && (
        <div
          role="status"
          className="rounded-[10px] bg-[#E6F2EE] border border-[#C6DFD7] px-4 py-3 text-[13px] text-[#1A5C4D]"
        >
          {notice}
        </div>
      )}

      {loadingWorkspace || loading ? (
        <LoadingSkeleton variant="dashboard" />
      ) : !selectedPeriod ? (
        <div className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 text-[13px] text-[#566B70]">
          Belum ada data periode akademik.
        </div>
      ) : isTikOrInactive && !kumulatif ? (
        <div className="flex flex-col gap-4">
          <EmptyTikState
            period={selectedPeriod}
            classLabel={selectedPeriod.kelas}
            studentStatus={selectedPeriod.status_mahasiswa}
            hasOtherPeriods={periods.length > 1}
          />
          {periods.length > 1 && (
            <button
              type="button"
              onClick={() => setKumulatif(true)}
              className="self-start h-[38px] px-4 rounded-[9px] bg-[#15333A] hover:bg-[#193A40] text-white text-[13px] font-semibold cursor-pointer"
            >
              Tampilkan Riwayat CPL Kumulatif →
            </button>
          )}
        </div>
      ) : (
        <>
          {/* 3 Kartu KPI Glassmorphism */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
              <span className="relative text-[12.5px] font-medium text-[#566B70]">
                CPL Lengkap
              </span>
              <span className="relative text-[28px] font-bold leading-[32px] text-[#15333A] tabular-nums">
                {summary.complete} / {summary.total}
              </span>
              <span className="relative text-[12px] text-[#566B70]">
                {kumulatif ? 'Kumulatif hingga periode ini' : 'Periode terpilih'}
              </span>
            </div>

            <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
              <span className="relative text-[12.5px] font-medium text-[#566B70]">
                Kelengkapan Instrumen CPL
              </span>
              <span className="relative text-[28px] font-bold leading-[32px] text-[#15333A] tabular-nums">
                {summary.filledInst} / {summary.totalInst}
              </span>
              <span className="relative text-[12px] text-[#566B70]">
                Total entri instrumen CPL terisi
              </span>
            </div>

            <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
              <span className="relative text-[12.5px] font-medium text-[#566B70]">
                Cakupan Evaluasi
              </span>
              <span className="relative text-[28px] font-bold leading-[32px] text-[#15333A] tabular-nums">
                {attainment?.kelas_mk_ids?.length ?? 0} MK
              </span>
              <span className="relative text-[12px] text-[#566B70] truncate">
                Kurikulum {selectedPeriod.kode_kurikulum} ·{' '}
                {selectedPeriod.tahun_akademik} {selectedPeriod.semester}
              </span>
            </div>
          </div>

          <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
            <div>
              <h2 className="text-[18px] font-semibold text-[#15333A]">
                Visualisasi Radar CPL · {selectedPeriod.kode_kurikulum}
              </h2>
              <p className="text-[12.5px] text-[#566B70] mt-0.5">
                {kumulatif
                  ? `Cakupan kumulatif hingga ${selectedPeriod.tahun_akademik} ${selectedPeriod.semester} (${attainment?.kelas_mk_ids?.length ?? 0} kelas MK)`
                  : `Periode ${selectedPeriod.tahun_akademik} ${selectedPeriod.semester} (${attainment?.kelas_mk_ids?.length ?? 0} kelas MK)`}
              </p>
            </div>

            <RadarCapaianChart
              items={results}
              emptyMessage="Belum ada CPL yang dapat dihitung pada cakupan ini."
            />
          </section>

          <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                Tabel Detail Capaian CPL
              </h2>

              {results.length > 0 && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <SegmentedControl
                    ariaLabel="Filter status CPL"
                    variant="light"
                    size="sm"
                    value={statusFilter}
                    onChange={setStatusFilter}
                    options={STATUS_FILTER_OPTIONS}
                  />
                  <SearchInput
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder="Cari kode atau deskripsi CPL..."
                    ariaLabel="Cari kode atau deskripsi CPL"
                    className="w-[240px]"
                  />
                </div>
              )}
            </div>

            {results.length === 0 ? (
              <p className="py-4 text-[13px] text-[#566B70]">
                Belum ada instrumen CPL yang terdata pada periode ini.
              </p>
            ) : filteredResults.length === 0 ? (
              <p className="py-4 text-[13px] text-[#566B70]">
                Tidak ada CPL yang cocok dengan filter saat ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4DFD4] text-[11.5px] font-semibold text-[#566B70]">
                      <th className="py-3 pr-4">Kode CPL</th>
                      <th className="py-3 pr-4">Deskripsi CPL</th>
                      <th className="py-3 pr-4">Kelengkapan Instrumen</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Capaian Aktual</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4] text-[13px]">
                    {filteredResults.map((item) => (
                      <tr key={item.id} className="hover:bg-[#FAF8F3]/70">
                        <td className="py-3 pr-4 font-mono text-[12px] font-semibold text-[#15333A] whitespace-nowrap">
                          {item.kode}
                        </td>
                        <td className="py-3 pr-4 text-[#334B51]">
                          {item.label}
                        </td>
                        <td className="py-3 pr-4 tabular-nums text-[#334B51] whitespace-nowrap">
                          {item.instrumen_lengkap} / {item.total_instrumen}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <span
                            className={[
                              'inline-flex items-center h-6 px-2.5 rounded-full text-[11.5px] font-semibold',
                              item.status === 'Lengkap'
                                ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                                : 'bg-[#F7EAE1] text-[#B55824]',
                            ].join(' ')}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="py-3 text-right font-semibold tabular-nums text-[#15333A] whitespace-nowrap">
                          {formatIndonesianPercent(item.capaian)}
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
    </div>
  );
}
