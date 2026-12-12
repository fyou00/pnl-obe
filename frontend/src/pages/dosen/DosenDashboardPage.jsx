import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import RadarCapaianChart from '../../components/dashboard/RadarCapaianChart.jsx';
import {
  LoadingSkeleton,
  LockedPeriodBanner,
} from '../../components/states/SystemStates.jsx';
import { PencilIcon } from '../../components/ui/ActionIcons.jsx';
import NeuActionButton from '../../components/ui/NeuActionButton.jsx';
import { useDosenWorkspace } from '../../context/DosenWorkspaceContext.jsx';
import { getKelasMkCapaian } from '../../lib/adminApi.js';

export default function DosenDashboardPage() {
  const navigate = useNavigate();
  const {
    periodDesigns,
    selectedPeriod,
    classes,
    loadingWorkspace,
    workspaceError,
    refreshDosenWorkspace,
  } = useDosenWorkspace();

  const [attainmentByClass, setAttainmentByClass] = useState({});
  const [loadingAttainment, setLoadingAttainment] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState('');

  useEffect(() => {
    setSelectedClassId((prev) =>
      prev && classes.some((c) => c.id === prev) ? prev : classes[0]?.id || '',
    );
  }, [classes]);

  const loadAttainments = useCallback(async () => {
    if (classes.length === 0) {
      setAttainmentByClass({});
      return;
    }
    setLoadingAttainment(true);
    try {
      const entries = await Promise.all(
        classes.map(async (cls) => {
          try {
            const data = await getKelasMkCapaian(cls.id);
            return [cls.id, data];
          } catch {
            return [cls.id, null];
          }
        }),
      );
      setAttainmentByClass(Object.fromEntries(entries));
    } finally {
      setLoadingAttainment(false);
    }
  }, [classes]);

  useEffect(() => {
    loadAttainments();
  }, [loadAttainments]);

  const designById = useMemo(
    () => Object.fromEntries(periodDesigns.map((d) => [d.id, d])),
    [periodDesigns],
  );

  const distinctMkCount = useMemo(
    () => new Set(classes.map((c) => c.kurikulum_mk_id)).size,
    [classes],
  );

  const participantStats = useMemo(() => {
    let complete = 0;
    let total = 0;
    for (const cls of classes) {
      const data = attainmentByClass[cls.id];
      const mkNode = data?.rekap?.find((item) => item.jenis === 'Mata kuliah');
      if (mkNode) {
        complete += mkNode.mahasiswa_lengkap;
        total += mkNode.total_mahasiswa;
      } else if (data?.peserta) {
        total += data.peserta.length;
      }
    }
    const pct = total > 0 ? Math.round((complete / total) * 100) : 0;
    return { complete, total, pct };
  }, [attainmentByClass, classes]);

  const readyDesigns = useMemo(
    () => periodDesigns.filter((d) => d.siap_dinilai),
    [periodDesigns],
  );

  const readyClassesCount = useMemo(
    () => classes.filter((c) => designById[c.rancangan_id]?.siap_dinilai).length,
    [classes, designById],
  );

  const selectedClass =
    classes.find((c) => c.id === selectedClassId) || classes[0] || null;
  const selectedAttainment = selectedClass
    ? attainmentByClass[selectedClass.id]
    : null;
  const selectedCpmkNodes = useMemo(
    () =>
      (selectedAttainment?.rekap || []).filter((item) => item.jenis === 'CPMK'),
    [selectedAttainment],
  );
  const selectedMkNode = useMemo(
    () =>
      (selectedAttainment?.rekap || []).find(
        (item) => item.jenis === 'Mata kuliah',
      ) || null,
    [selectedAttainment],
  );

  const activeDesign =
    (selectedClass && designById[selectedClass.rancangan_id]) ||
    periodDesigns[0] ||
    null;

  const activeDesignMkName = useMemo(() => {
    if (!activeDesign) return '';
    const match = classes.find((c) => c.rancangan_id === activeDesign.id);
    return match?.nama_mk || 'Mata kuliah';
  }, [activeDesign, classes]);

  const primaryCtaTarget = useMemo(() => {
    if (!selectedClass) return null;
    const design = designById[selectedClass.rancangan_id];
    if (design && !design.siap_dinilai) {
      return {
        label: 'Lengkapi Rancangan',
        to: `/dosen/rancangan/${design.id}`,
      };
    }
    if (selectedPeriod?.status === 'Ditutup') {
      return {
        label: 'Rekap & Laporan',
        to: `/dosen/capaian?kelas=${selectedClass.id}`,
      };
    }
    return {
      label: 'Input Nilai',
      to: `/dosen/nilai/${selectedClass.id}`,
    };
  }, [designById, selectedClass, selectedPeriod?.status]);

  const isBusy = loadingWorkspace || loadingAttainment;

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
            Dashboard Dosen
          </h1>
          <p className="text-[14px] text-[#566B70] mt-2">
            Seluruh kelas penugasan Anda pada periode terpilih.
          </p>
        </div>

        {primaryCtaTarget && (
          <NeuActionButton
            icon={<PencilIcon />}
            onClick={() => navigate(primaryCtaTarget.to)}
          >
            {primaryCtaTarget.label}
          </NeuActionButton>
        )}
      </div>

      <LockedPeriodBanner period={selectedPeriod} />

      {workspaceError && (
        <div
          role="alert"
          className="rounded-[10px] bg-[#FEF3F2] border border-[#FECDCA] px-4 py-3 flex items-center justify-between gap-4 text-[13px] text-[#B42318]"
        >
          <span>{workspaceError}</span>
          <button
            type="button"
            onClick={refreshDosenWorkspace}
            className="h-8 px-3 rounded-[8px] border border-[#FECDCA] bg-white text-[12px] font-semibold cursor-pointer"
          >
            Refresh
          </button>
        </div>
      )}

      {/* 4 Kartu KPI Glassmorphism */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="loka-glass-kpi min-h-[120px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Kelas MK Diampu
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {isBusy ? '…' : classes.length}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            {distinctMkCount} mata kuliah berbeda
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[120px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Total Peserta Kelas
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {isBusy ? '…' : participantStats.total}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Peserta terdaftar pada periode ini
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[120px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Rancangan Siap Dinilai
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {isBusy ? '…' : `${readyDesigns.length} / ${periodDesigns.length}`}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Dipakai oleh {readyClassesCount} kelas MK
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[120px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Peserta Nilai Lengkap
          </span>
          <div className="relative flex flex-col gap-1.5">
            <div className="text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
              {isBusy
                ? '…'
                : `${participantStats.complete} / ${participantStats.total}`}
            </div>
            <div className="h-[5px] w-full rounded-full bg-[#E8E3D8] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#15333A] transition-all"
                style={{ width: `${Math.min(100, participantStats.pct)}%` }}
              />
            </div>
          </div>
          <span className="relative text-[12px] text-[#566B70] tabular-nums">
            {participantStats.pct}% selesai dinilai
          </span>
        </div>
      </div>

      {/* Baris Tengah */}
      {isBusy ? (
        <LoadingSkeleton variant="table" />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,744fr)_minmax(0,368fr)] gap-6 items-stretch">
          <section className="min-h-[380px] p-6 rounded-[12px] bg-white border border-[#E4DFD4] flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-semibold text-[#15333A]">
                  Kelas yang Diampu
                </h2>
                <p className="text-[12px] text-[#566B70] mt-1">
                  Semua kelas penugasan pada periode ini · Filter di kanan hanya
                  berlaku untuk grafik radar.
                </p>
              </div>
              <Link
                to="/dosen/mahasiswa"
                className="text-[12.5px] font-semibold text-[#15333A] hover:underline shrink-0"
              >
                Capaian Mahasiswa →
              </Link>
            </div>

            {classes.length === 0 ? (
              <div className="flex-1 flex items-center text-[13px] text-[#566B70] pt-6">
                Belum ada kelas penugasan pada periode ini.
              </div>
            ) : (
              <div className="mt-5 overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4DFD4] text-[11.5px] font-semibold text-[#566B70]">
                      <th className="py-2.5 pr-4">Mata Kuliah / Kelas</th>
                      <th className="py-2.5 pr-4 whitespace-nowrap">Rancangan</th>
                      <th className="py-2.5 pr-4 whitespace-nowrap">
                        Peserta Lengkap
                      </th>
                      <th className="py-2.5 text-right whitespace-nowrap">
                        Tindakan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4] text-[13px]">
                    {classes.map((cls) => {
                      const design = designById[cls.rancangan_id];
                      const mkNode = attainmentByClass[cls.id]?.rekap?.find(
                        (r) => r.jenis === 'Mata kuliah',
                      );
                      const complete = mkNode?.mahasiswa_lengkap ?? 0;
                      const total =
                        mkNode?.total_mahasiswa ??
                        attainmentByClass[cls.id]?.peserta?.length ??
                        0;
                      const isReady = Boolean(design?.siap_dinilai);
                      const allComplete = total > 0 && complete === total;

                      return (
                        <tr key={cls.id} className="hover:bg-[#FAF8F3]/70">
                          <td className="py-3.5 pr-4">
                            <div className="font-medium text-[#15333A]">
                              {cls.nama_mk}
                            </div>
                            <div className="text-[11.5px] text-[#566B70] mt-0.5">
                              {cls.kode_mk} · {cls.kelas}
                            </div>
                          </td>
                          <td className="py-3.5 pr-4 whitespace-nowrap">
                            <span
                              className={[
                                'inline-flex items-center h-6 px-2.5 rounded-full text-[11px] font-semibold',
                                isReady
                                  ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                                  : 'bg-[#F7EAE1] text-[#B55824]',
                              ].join(' ')}
                            >
                              {isReady ? 'Siap dinilai' : 'Belum siap'}
                            </span>
                          </td>
                          <td className="py-3.5 pr-4 text-[12.5px] tabular-nums text-[#334B51] whitespace-nowrap">
                            {complete} / {total}
                          </td>
                          <td className="py-3.5 text-right whitespace-nowrap">
                            {!isReady ? (
                              <Link
                                to={`/dosen/rancangan/${cls.rancangan_id}`}
                                className="text-[12.5px] font-semibold text-[#15333A] hover:underline"
                              >
                                Lengkapi rancangan →
                              </Link>
                            ) : allComplete || design?.periode_ditutup ? (
                              <Link
                                to={`/dosen/capaian?kelas=${cls.id}`}
                                className="text-[12.5px] font-semibold text-[#15333A] hover:underline"
                              >
                                Lihat rekap {cls.kelas} →
                              </Link>
                            ) : (
                              <Link
                                to={`/dosen/nilai/${cls.id}`}
                                className="text-[12.5px] font-semibold text-[#15333A] hover:underline"
                              >
                                Input nilai {cls.kelas} →
                              </Link>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="min-h-[380px] p-6 rounded-[12px] bg-white border border-[#E4DFD4] flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                Rekap Kelas · CPMK
              </h2>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="dosen-dashboard-mk-filter"
                  className="text-[12px] font-medium text-[#566B70]"
                >
                  Tampilkan mata kuliah
                </label>
                <select
                  id="dosen-dashboard-mk-filter"
                  value={selectedClass?.id || ''}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  disabled={classes.length === 0}
                  className="loka-field h-[38px] px-3 text-[12.5px] font-medium text-[#15333A]"
                >
                  {classes.length === 0 ? (
                    <option value="">Belum ada kelas</option>
                  ) : (
                    classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.nama_mk} · {cls.kelas}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <RadarCapaianChart
                items={selectedCpmkNodes}
                compact
                emptyMessage="Belum ada CPMK pada rancangan kelas ini."
              />
            </div>

            {selectedClass && (
              <div className="flex flex-col gap-1 pt-3 border-t border-[#EFECE4]">
                <p className="text-[13px] font-medium text-[#334B51]">
                  {selectedMkNode?.mahasiswa_lengkap ?? 0} dari{' '}
                  {selectedMkNode?.total_mahasiswa ?? 0} peserta lengkap
                </p>
                <p className="text-[11.5px] text-[#566B70]">
                  {selectedPeriod
                    ? `${selectedPeriod.tahun_akademik} ${selectedPeriod.semester}`
                    : ''}{' '}
                  · {selectedClass.kelas}
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Baris Bawah */}
      {activeDesign && (
        <section className="p-6 rounded-[12px] bg-white border border-[#E4DFD4] flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                Rancangan Bersama · {activeDesignMkName}
              </h2>
              <p className="text-[12.5px] text-[#566B70] mt-1">
                Dipakai oleh{' '}
                <strong className="text-[#15333A]">
                  {activeDesign.kelas_pengguna.map((k) => k.label).join(' dan ')}
                </strong>
                .{' '}
                {activeDesign.struktur_terkunci
                  ? activeDesign.alasan_terkunci
                  : 'Struktur masih dapat disusun sebelum nilai pertama masuk.'}
              </p>
            </div>

            <Link
              to={`/dosen/rancangan/${activeDesign.id}`}
              className="h-[38px] px-4 rounded-[9px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[#15333A] transition-colors text-[12.5px] font-semibold inline-flex items-center shrink-0"
            >
              Lihat rancangan {activeDesignMkName} →
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#EFECE4] text-[12.5px]">
            <span
              className={[
                'inline-flex items-center h-6 px-2.5 rounded-full text-[11.5px] font-semibold',
                activeDesign.siap_dinilai
                  ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                  : 'bg-[#F7EAE1] text-[#B55824]',
              ].join(' ')}
            >
              {activeDesign.siap_dinilai
                ? 'Pemetaan CPMK–CPL lengkap'
                : activeDesign.alasan_belum_siap[0] ||
                  'Pemetaan CPMK–CPL belum lengkap'}
            </span>
            <span className="text-[#566B70] tabular-nums">
              Total bobot instrumen:{' '}
              <strong className="text-[#15333A]">
                {Number(activeDesign.total_bobot).toFixed(2).replace('.', ',')}%
              </strong>
            </span>
          </div>
        </section>
      )}
    </div>
  );
}
