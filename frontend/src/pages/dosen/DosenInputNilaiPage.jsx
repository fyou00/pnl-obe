import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  LoadingSkeleton,
  LockedPeriodBanner,
} from '../../components/states/SystemStates.jsx';
import { RotateCcwIcon } from '../../components/ui/ActionIcons.jsx';
import SearchInput from '../../components/ui/SearchInput.jsx';
import SegmentedControl from '../../components/ui/SegmentedControl.jsx';
import { useDosenWorkspace } from '../../context/DosenWorkspaceContext.jsx';
import { getKelasMkNilai } from '../../lib/adminApi.js';
import {
  getKelasMkPesertaDetail,
  getKelasRancangan,
  saveKelasMkNilai,
} from '../../lib/dosenApi.js';
import {
  GRADE_SCALE_LEGEND,
  STANDARD_INSTRUMENT_KINDS,
  getGradeBadgeClass,
  getGradeLetter,
  getInstrumentKindMeta,
} from '../../lib/gradeScale.js';

const KIND_ORDER = {
  Tugas: 0,
  Kuis: 1,
  UTS: 2,
  UAS: 3,
};

const ROW_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'INCOMPLETE', label: 'Belum Lengkap' },
  { value: 'COMPLETE', label: 'Lengkap' },
];

function formatSavedScore(val) {
  if (val === null || val === undefined || val === '') return '';
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return Number.isInteger(num)
    ? String(num)
    : num.toFixed(2).replace(/\.?0+$/, '');
}

function formatFinalScore(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return Number(val).toFixed(2).replace('.', ',');
}

function validateScoreInput(rawValue, hasSavedServerValue) {
  const trimmed = String(rawValue ?? '').trim();
  if (trimmed === '') {
    return hasSavedServerValue ? 'Masukkan nilai 0–100' : '';
  }
  const normalized = trimmed.replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return 'Masukkan nilai 0–100';
  }
  const num = Number(normalized);
  if (Number.isNaN(num) || num < 0 || num > 100) {
    return 'Masukkan nilai 0–100';
  }
  return '';
}

function StatusCellIcon({ state, partialLabel = '' }) {
  if (state === 'saved') {
    return (
      <span
        title="Seluruh komponen tersimpan"
        aria-label="Seluruh komponen tersimpan"
        className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#E6F2EE] text-[#1A5C4D]"
      >
        <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" aria-hidden="true">
          <path
            d="M3.5 8.2L6.6 11.2L12.5 4.8"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }
  if (state === 'dirty') {
    return (
      <span
        title="Ada perubahan belum disimpan"
        aria-label="Ada perubahan belum disimpan"
        className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#F7EAE1] border border-[#E8B899] text-[#CC6E38]"
      >
        <span className="w-2 h-2 rounded-full bg-[#CC6E38]" />
      </span>
    );
  }
  if (state === 'error') {
    return (
      <span
        title="Ada nilai tidak valid"
        aria-label="Ada nilai tidak valid"
        className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#FEF3F2] border border-[#FECDCA] text-[#B42318]"
      >
        <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" aria-hidden="true">
          <path
            d="M8 4.5V8.5M8 11.3H8.01"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }
  if (state === 'partial') {
    return (
      <span
        title={`Terisi sebagian (${partialLabel})`}
        aria-label={`Terisi sebagian (${partialLabel})`}
        className="inline-flex items-center justify-center h-6 px-2 rounded-full bg-[#FAF8F3] border border-[#E4DFD4] text-[11px] font-medium tabular-nums text-[#566B70]"
      >
        {partialLabel}
      </span>
    );
  }
  return (
    <span
      title="Belum diisi"
      aria-label="Belum diisi"
      className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#FAF8F3] border border-[#E4DFD4] text-[#7A8C90] text-[12px]"
    >
      —
    </span>
  );
}

export default function DosenInputNilaiPage() {
  const { kelasMkId } = useParams();
  const navigate = useNavigate();
  const { classes, selectedPeriod } = useDosenWorkspace();

  const activeClassId = kelasMkId || classes[0]?.id || '';
  const activeClass =
    classes.find((c) => c.id === activeClassId) || classes[0] || null;

  const [design, setDesign] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [serverScores, setServerScores] = useState({});
  const [draftScores, setDraftScores] = useState({});

  const [searchQuery, setSearchQuery] = useState('');
  const [rowFilter, setRowFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    setFeedback('');
    setError('');
    setSearchQuery('');
    setRowFilter('ALL');
  }, [activeClassId]);

  const loadGradeSheet = useCallback(async () => {
    if (!activeClassId) {
      setDesign(null);
      setParticipants([]);
      setServerScores({});
      setDraftScores({});
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [designData, participantRows, gradeRows] = await Promise.all([
        getKelasRancangan(activeClassId),
        getKelasMkPesertaDetail(activeClassId),
        getKelasMkNilai(activeClassId),
      ]);

      const scoreMap = {};
      for (const row of gradeRows) {
        scoreMap[`${row.mahasiswa_id}:${row.instrumen_id}`] = formatSavedScore(
          row.nilai_mentah,
        );
      }

      setDesign(designData);
      setParticipants(participantRows);
      setServerScores(scoreMap);
      setDraftScores(scoreMap);
    } catch (err) {
      setError(err.message || 'Gagal memuat lembar input nilai.');
    } finally {
      setLoading(false);
    }
  }, [activeClassId]);

  useEffect(() => {
    loadGradeSheet();
  }, [loadGradeSheet]);

  const instruments = useMemo(() => {
    if (!design) return [];
    const list = [];
    for (const cpmk of design.cpmk) {
      for (const sub of cpmk.sub_cpmk) {
        for (const inst of sub.instrumen) {
          list.push({
            ...inst,
            subKode: sub.kode_sub,
            cpmkKode: cpmk.kode_cpmk,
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

    const countByKind = {};
    for (const inst of list) {
      countByKind[inst.jenis_instrumen] =
        (countByKind[inst.jenis_instrumen] || 0) + 1;
    }

    return list.map((inst) => {
      const meta = getInstrumentKindMeta(inst.jenis_instrumen);
      const shortLabel =
        countByKind[inst.jenis_instrumen] > 1 ? inst.nama_instrumen : meta.label;
      return {
        ...inst,
        shortLabel,
        weightNum: Number(inst.bobot_persentase ?? 0),
      };
    });
  }, [design]);

  const coveredKinds = useMemo(
    () => new Set(instruments.map((inst) => inst.jenis_instrumen)),
    [instruments],
  );

  const cellErrors = useMemo(() => {
    if (instruments.length === 0) return {};
    const errors = {};
    for (const student of participants) {
      for (const inst of instruments) {
        const key = `${student.mahasiswa_id}:${inst.id}`;
        const raw = draftScores[key] ?? '';
        const hasSaved = key in serverScores && serverScores[key] !== '';
        const msg = validateScoreInput(raw, hasSaved);
        if (msg) {
          errors[key] = msg;
        }
      }
    }
    return errors;
  }, [draftScores, instruments, participants, serverScores]);

  const dirtyItems = useMemo(() => {
    if (instruments.length === 0) return [];
    const changes = [];
    for (const student of participants) {
      for (const inst of instruments) {
        const key = `${student.mahasiswa_id}:${inst.id}`;
        const raw = (draftScores[key] ?? '').trim();
        const saved = (serverScores[key] ?? '').trim();
        if (raw === '' || cellErrors[key]) continue;

        const numDraft = Number(raw.replace(',', '.')).toFixed(2);
        const numSaved =
          saved !== '' ? Number(saved.replace(',', '.')).toFixed(2) : null;
        if (numDraft !== numSaved) {
          changes.push({
            instrumen_id: inst.id,
            mahasiswa_id: student.mahasiswa_id,
            nilai_mentah: numDraft,
          });
        }
      }
    }
    return changes;
  }, [cellErrors, draftScores, instruments, participants, serverScores]);

  const dirtyKeys = useMemo(
    () =>
      new Set(
        dirtyItems.map((item) => `${item.mahasiswa_id}:${item.instrumen_id}`),
      ),
    [dirtyItems],
  );

  const studentRows = useMemo(() => {
    return participants.map((student, idx) => {
      let filledCount = 0;
      let savedCount = 0;
      let hasRowError = false;
      let hasRowDirty = false;
      let weightedSum = 0;
      let weightTotal = 0;

      for (const inst of instruments) {
        const key = `${student.mahasiswa_id}:${inst.id}`;
        const raw = (draftScores[key] ?? '').trim();
        const saved = (serverScores[key] ?? '').trim();

        if (cellErrors[key]) {
          hasRowError = true;
        }
        if (dirtyKeys.has(key)) {
          hasRowDirty = true;
        }
        if (saved !== '') {
          savedCount += 1;
        }
        if (raw !== '' && !cellErrors[key]) {
          const num = Number(raw.replace(',', '.'));
          if (!Number.isNaN(num)) {
            filledCount += 1;
            weightedSum += num * inst.weightNum;
            weightTotal += inst.weightNum;
          }
        }
      }

      const isComplete =
        instruments.length > 0 &&
        filledCount === instruments.length &&
        !hasRowError &&
        weightTotal > 0;
      const finalScore = isComplete ? weightedSum / weightTotal : null;
      const grade = finalScore !== null ? getGradeLetter(finalScore) : null;

      let status = 'empty';
      if (hasRowError) {
        status = 'error';
      } else if (hasRowDirty) {
        status = 'dirty';
      } else if (instruments.length > 0 && savedCount === instruments.length) {
        status = 'saved';
      } else if (filledCount > 0) {
        status = 'partial';
      }

      return {
        rowNumber: idx + 1,
        student,
        filledCount,
        isComplete,
        finalScore,
        grade,
        status,
      };
    });
  }, [cellErrors, dirtyKeys, draftScores, instruments, participants, serverScores]);

  const visibleStudentRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studentRows.filter((row) => {
      if (rowFilter === 'COMPLETE' && !row.isComplete) return false;
      if (rowFilter === 'INCOMPLETE' && row.isComplete) return false;
      if (!q) return true;
      return (
        (row.student.nama || '').toLowerCase().includes(q) ||
        (row.student.nim_nidn || '').toLowerCase().includes(q)
      );
    });
  }, [rowFilter, searchQuery, studentRows]);

  const summaryMetrics = useMemo(() => {
    const totalStudents = participants.length;
    const totalCells = totalStudents * instruments.length;
    let filledCells = 0;
    const completeFinals = [];

    for (const row of studentRows) {
      filledCells += row.filledCount;
      if (row.finalScore !== null) {
        completeFinals.push(row.finalScore);
      }
    }

    const completeStudentsCount = completeFinals.length;
    const progressPct =
      totalStudents > 0 ? (completeStudentsCount / totalStudents) * 100 : 0;
    const averageFinal =
      completeStudentsCount > 0
        ? completeFinals.reduce((acc, v) => acc + v, 0) / completeStudentsCount
        : null;
    const averageGrade =
      averageFinal !== null ? getGradeLetter(averageFinal) : null;

    return {
      totalStudents,
      totalCells,
      filledCells,
      completeStudentsCount,
      progressPct,
      averageFinal,
      averageGrade,
    };
  }, [instruments.length, participants.length, studentRows]);

  const errorCount = Object.keys(cellErrors).length;

  const handleSave = async () => {
    if (errorCount > 0 || dirtyItems.length === 0 || !activeClassId) return;
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      await saveKelasMkNilai(activeClassId, dirtyItems);
      setFeedback(`${dirtyItems.length} nilai berhasil disimpan.`);
      await loadGradeSheet();
    } catch (err) {
      setError(
        err.message ||
          'Gagal menyimpan nilai. Tidak ada perubahan sebagian yang disimpan.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setDraftScores(serverScores);
    setFeedback('');
    setError('');
  };

  const readinessBanner = design && !design.boleh_input_nilai && (
    <div className="rounded-[10px] bg-white border border-[#E4DFD4] px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-[13px]">
      <span className="text-[#B55824]">
        {design.periode_ditutup
          ? 'Periode akademik ditutup — nilai bersifat read-only.'
          : `Rancangan belum siap dinilai: ${design.alasan_belum_siap.join('; ')}`}
      </span>
      {!design.siap_dinilai && (
        <Link
          to={`/dosen/rancangan/${design.id}`}
          className="font-semibold underline shrink-0 text-[#15333A]"
        >
          Lengkapi rancangan →
        </Link>
      )}
    </div>
  );

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Link
            to="/dosen"
            className="mt-1 h-[36px] px-3 rounded-[9px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[13px] font-medium text-[#15333A] inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <span aria-hidden="true">←</span>
            <span>Kembali</span>
          </Link>

          <div className="flex flex-col gap-1">
            <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
              Input Nilai
            </h1>
            <p className="text-[14px] text-[#566B70]">
              {activeClass
                ? `${activeClass.kode_mk} - ${activeClass.nama_mk} | ${activeClass.kelas}`
                : 'Belum ada kelas penugasan pada periode ini.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 pt-1">
          {classes.length > 1 && (
            <select
              aria-label="Pilih kelas mata kuliah"
              value={activeClassId}
              onChange={(e) => navigate(`/dosen/nilai/${e.target.value}`)}
              className="min-w-[260px] h-[40px] px-3 rounded-[10px] bg-white border border-[#E4DFD4] text-[12.5px] font-semibold text-[#15333A]"
            >
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.kelas} · {cls.kode_mk} - {cls.nama_mk}
                </option>
              ))}
            </select>
          )}

          {(dirtyItems.length > 0 || errorCount > 0) && (
            <button
              type="button"
              disabled={saving}
              onClick={handleReset}
              className="h-[40px] px-3.5 rounded-[10px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[13px] font-medium text-[#334B51] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
            >
              <RotateCcwIcon />
              <span>Reset</span>
            </button>
          )}

          <button
            type="button"
            disabled={
              !design?.boleh_input_nilai ||
              saving ||
              errorCount > 0 ||
              dirtyItems.length === 0
            }
            onClick={handleSave}
            className="loka-glass-btn-green h-[40px] px-4 rounded-[10px] text-[13px] font-semibold cursor-pointer inline-flex items-center gap-2"
          >
            {saving
              ? 'Menyimpan...'
              : dirtyItems.length > 0
                ? `Simpan Perubahan (${dirtyItems.length})`
                : 'Simpan Perubahan'}
          </button>
        </div>
      </div>

      <LockedPeriodBanner period={selectedPeriod} />
      {readinessBanner}

      {error && (
        <div
          role="alert"
          className="rounded-[10px] bg-[#F7EAE1] border border-[#E8B899] px-4 py-3 text-[13px] text-[#9A4213]"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-[10px] bg-[#E6F2EE] border border-[#B8DCD0] px-4 py-3 text-[13px] text-[#1A5C4D]"
        >
          {feedback}
        </div>
      )}

      {classes.length === 0 ? (
        <div className="bg-white border border-[#E4DFD4] rounded-[12px] p-8 text-[13px] text-[#566B70]">
          Anda belum memiliki penugasan kelas MK pada periode ini.
        </div>
      ) : loading ? (
        <LoadingSkeleton variant="table" />
      ) : (
        <>
          {/* 4 KPI Summary Cards (Glassmorphism) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="loka-glass-kpi min-h-[124px] p-5 flex flex-col justify-between gap-2.5">
              <div className="relative flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[#566B70]">
                  Komponen Penilaian
                </span>
                {design && (
                  <Link
                    to={`/dosen/rancangan/${design.id}`}
                    className="text-[11.5px] font-semibold text-[#15333A] hover:underline shrink-0"
                  >
                    Rancangan →
                  </Link>
                )}
              </div>
              <div className="relative flex flex-wrap gap-1.5">
                {STANDARD_INSTRUMENT_KINDS.map((kind) => {
                  const active = coveredKinds.has(kind.value);
                  return (
                    <span
                      key={kind.value}
                      className={[
                        'px-2 py-0.5 rounded-[6px] text-[11px] font-semibold border',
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
              <span className="relative text-[12px] text-[#566B70] tabular-nums">
                Total bobot {formatSavedScore(design?.total_bobot ?? 0)}%
              </span>
            </div>

            <div className="loka-glass-kpi min-h-[124px] p-5 flex flex-col justify-between gap-2">
              <span className="relative text-[12.5px] font-medium text-[#566B70]">
                Progress Penilaian
              </span>
              <div className="relative flex flex-col gap-2">
                <div className="text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
                  {summaryMetrics.completeStudentsCount}/
                  {summaryMetrics.totalStudents}
                </div>
                <div className="h-[6px] w-full rounded-full bg-[#E8E3D8] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#15333A] transition-all"
                    style={{
                      width: `${Math.min(100, summaryMetrics.progressPct)}%`,
                    }}
                  />
                </div>
              </div>
              <span className="relative text-[12px] text-[#566B70] tabular-nums">
                {summaryMetrics.progressPct.toFixed(1)}% lengkap ·{' '}
                {summaryMetrics.filledCells}/{summaryMetrics.totalCells} sel
                terisi
              </span>
            </div>

            <div className="loka-glass-kpi min-h-[124px] p-5 flex flex-col justify-between gap-2">
              <span className="relative text-[12.5px] font-medium text-[#566B70]">
                Rata-rata Nilai Akhir
              </span>
              <div className="relative flex items-center gap-2.5">
                <span className="text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
                  {summaryMetrics.averageFinal !== null
                    ? formatFinalScore(summaryMetrics.averageFinal)
                    : '—'}
                </span>
                {summaryMetrics.averageGrade && (
                  <span
                    className={`inline-flex items-center justify-center h-6 px-2.5 rounded-[6px] text-[12px] font-semibold ${getGradeBadgeClass(summaryMetrics.averageGrade.tone)}`}
                  >
                    {summaryMetrics.averageGrade.huruf}
                  </span>
                )}
              </div>
              <span className="relative text-[12px] text-[#566B70]">
                Dari {summaryMetrics.completeStudentsCount} mahasiswa lengkap
              </span>
            </div>

            <div className="loka-glass-kpi min-h-[124px] p-5 flex flex-col justify-between gap-2">
              <span className="relative text-[12.5px] font-medium text-[#566B70]">
                Perubahan Belum Disimpan
              </span>
              <div
                className={[
                  'relative text-[28px] font-bold leading-[32px] tabular-nums',
                  errorCount > 0
                    ? 'text-[#B42318]'
                    : dirtyItems.length > 0
                      ? 'text-[#CC6E38]'
                      : 'text-[#15333A]',
                ].join(' ')}
              >
                {errorCount > 0 ? errorCount : dirtyItems.length}
              </div>
              <span className="relative text-[12px] text-[#566B70]">
                {errorCount > 0
                  ? `${errorCount} sel perlu diperbaiki`
                  : dirtyItems.length > 0
                    ? 'Klik Simpan Perubahan di kanan atas'
                    : 'Semua tersimpan'}
              </span>
            </div>
          </div>

          {/* Combined Multi-Category Grading Table */}
          <section className="bg-white border border-[#E4DFD4] rounded-[12px] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4DFD4] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-[#15333A]">
                  Input Nilai Mahasiswa
                </h2>
                <p className="text-[11.5px] text-[#566B70] mt-0.5">
                  {GRADE_SCALE_LEGEND}
                </p>
              </div>

              {instruments.length > 0 && participants.length > 0 && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <SegmentedControl
                    ariaLabel="Filter kelengkapan nilai mahasiswa"
                    variant="light"
                    size="sm"
                    value={rowFilter}
                    onChange={setRowFilter}
                    options={ROW_FILTER_OPTIONS}
                  />
                  <SearchInput
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder="Cari NIM atau nama..."
                    ariaLabel="Cari mahasiswa di lembar nilai"
                    className="w-[220px]"
                  />
                </div>
              )}
            </div>

            {instruments.length === 0 ? (
              <div className="p-8 flex flex-col items-start gap-3 text-[13px] text-[#566B70]">
                <p>
                  Belum ada instrumen penilaian pada rancangan mata kuliah ini.
                </p>
                {design && (
                  <Link
                    to={`/dosen/rancangan/${design.id}`}
                    className="h-[36px] px-3.5 rounded-[8px] bg-[#15333A] text-white text-[12.5px] font-semibold inline-flex items-center"
                  >
                    Susun Rancangan Penilaian →
                  </Link>
                )}
              </div>
            ) : participants.length === 0 ? (
              <div className="p-8 text-[13px] text-[#566B70]">
                Belum ada mahasiswa terdaftar pada kelas ini.
              </div>
            ) : visibleStudentRows.length === 0 ? (
              <div className="p-8 text-[13px] text-[#566B70]">
                Tidak ada mahasiswa yang cocok dengan filter pencarian.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF8F3] border-b border-[#E4DFD4] text-[11px] font-semibold tracking-[0.06em] uppercase text-[#566B70]">
                      <th
                        rowSpan={2}
                        className="py-3 pl-6 pr-3 w-[56px] align-middle"
                      >
                        NO
                      </th>
                      <th
                        rowSpan={2}
                        className="py-3 px-3 w-[148px] align-middle"
                      >
                        NIM
                      </th>
                      <th
                        rowSpan={2}
                        className="py-3 px-3 min-w-[200px] align-middle"
                      >
                        NAMA LENGKAP
                      </th>
                      <th
                        colSpan={instruments.length}
                        className="py-2 px-3 text-center border-b border-x border-[#E4DFD4] text-[#15333A]"
                      >
                        NILAI
                      </th>
                      <th
                        rowSpan={2}
                        className="py-3 px-3 w-[96px] text-center align-middle"
                      >
                        AKHIR
                      </th>
                      <th
                        rowSpan={2}
                        className="py-3 px-3 w-[88px] text-center align-middle"
                      >
                        HURUF
                      </th>
                      <th
                        rowSpan={2}
                        className="py-3 pl-3 pr-6 w-[84px] text-center align-middle"
                      >
                        STATUS
                      </th>
                    </tr>
                    <tr className="bg-[#FAF8F3] border-b border-[#E4DFD4] text-[11px] text-[#566B70]">
                      {instruments.map((inst) => (
                        <th
                          key={inst.id}
                          title={`${inst.nama_instrumen} · ${inst.cpmkKode} / ${inst.subKode}`}
                          className="py-2 px-2 text-center border-r border-[#E4DFD4] last:border-r-0 min-w-[104px]"
                        >
                          <div className="font-semibold text-[#15333A] truncate max-w-[120px] mx-auto">
                            {inst.shortLabel}
                          </div>
                          <div className="text-[10.5px] font-medium tabular-nums text-[#566B70]">
                            {formatSavedScore(inst.bobot_persentase)}%
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4] text-[13.5px]">
                    {visibleStudentRows.map(
                      ({
                        rowNumber,
                        student,
                        finalScore,
                        grade,
                        status,
                        filledCount,
                      }) => (
                        <tr
                          key={student.mahasiswa_id}
                          className="hover:bg-[#FAF8F3] transition-colors"
                        >
                          <td className="py-3 pl-6 pr-3 text-[#566B70] tabular-nums">
                            {rowNumber}
                          </td>
                          <td className="py-3 px-3 font-mono text-[13px] text-[#334B51] whitespace-nowrap">
                            {student.nim_nidn}
                          </td>
                          <td className="py-3 px-3 font-medium text-[#15333A]">
                            {student.nama}
                          </td>

                          {instruments.map((inst) => {
                            const key = `${student.mahasiswa_id}:${inst.id}`;
                            const value = draftScores[key] ?? '';
                            const errMsg = cellErrors[key];
                            const isDirty = dirtyKeys.has(key);

                            return (
                              <td
                                key={inst.id}
                                className="py-2.5 px-2 text-center"
                              >
                                <div className="flex flex-col items-center gap-0.5">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    disabled={
                                      !design?.boleh_input_nilai || saving
                                    }
                                    value={value}
                                    placeholder="—"
                                    aria-label={`Nilai ${inst.shortLabel} untuk ${student.nama}`}
                                    onChange={(e) => {
                                      setFeedback('');
                                      const nextVal = e.target.value;
                                      setDraftScores((prev) => ({
                                        ...prev,
                                        [key]: nextVal,
                                      }));
                                    }}
                                    className={[
                                      'w-[84px] h-[36px] px-2 rounded-[8px] border text-center text-[13.5px] font-medium tabular-nums transition-colors focus:outline-none',
                                      errMsg
                                        ? 'border-[#F04438] bg-[#FEF3F2] text-[#B42318]'
                                        : isDirty
                                          ? 'border-[#CC6E38] bg-[#FFFDF9] text-[#15333A]'
                                          : 'border-[#E4DFD4] bg-[#FAF8F3] text-[#15333A] focus:bg-white focus:border-[#15333A]',
                                      'disabled:opacity-60 disabled:cursor-not-allowed',
                                    ].join(' ')}
                                  />
                                  {errMsg && (
                                    <span className="text-[10.5px] text-[#B42318] whitespace-nowrap">
                                      {errMsg}
                                    </span>
                                  )}
                                </div>
                              </td>
                            );
                          })}

                          <td className="py-3 px-3 text-center font-semibold tabular-nums text-[#15333A]">
                            {formatFinalScore(finalScore)}
                          </td>
                          <td className="py-3 px-3 text-center">
                            {grade ? (
                              <span
                                title={`Bobot nilai ${grade.bobot}`}
                                className={`inline-flex items-center justify-center min-w-[38px] h-[28px] px-2.5 rounded-[7px] text-[12.5px] font-semibold ${getGradeBadgeClass(grade.tone)}`}
                              >
                                {grade.huruf}
                              </span>
                            ) : (
                              <span className="text-[#7A8C90]">—</span>
                            )}
                          </td>
                          <td className="py-3 pl-3 pr-6 text-center">
                            <StatusCellIcon
                              state={status}
                              partialLabel={`${filledCount}/${instruments.length}`}
                            />
                          </td>
                        </tr>
                      ),
                    )}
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
