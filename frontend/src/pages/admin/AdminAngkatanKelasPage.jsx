import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LockedPeriodBanner } from '../../components/states/SystemStates.jsx';
import { useAdminWorkspace } from '../../context/AdminWorkspaceContext.jsx';
import {
  bulkUpsertRoster,
  createAngkatan,
  createKelasPeriode,
  deleteAngkatan,
  deleteKelasPeriode,
  deleteRoster,
  fetchAllPages,
  linkAngkatanMahasiswa,
  listAngkatan,
  listAngkatanMahasiswa,
  listKelasPeriode,
  listPengguna,
  listRoster,
  updateRoster,
} from '../../lib/adminApi.js';

const KODE_KELAS_OPTIONS = ['A', 'B', 'C', 'D', 'E'];
const STATUS_MAHASISWA_OPTIONS = ['Aktif', 'Nonaktif'];
const BULK_CHUNK_SIZE = 200;

function semesterOptionsForPeriod(period) {
  return period?.semester === 'Genap' ? [2, 4, 6, 8] : [1, 3, 5, 7];
}

function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    let rand;
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      rand = buf[0] / 4294967296;
    } else {
      rand = Math.random();
    }
    const j = Math.floor(rand * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function chunkArray(items, size) {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function distributeStudentsToClasses({
  sourceStudents,
  targetClasses,
  existingCountsByClass,
  mode,
}) {
  if (sourceStudents.length === 0 || targetClasses.length === 0) {
    return { assignments: [], perClass: [] };
  }
  const pool =
    mode === 'random'
      ? shuffleArray(sourceStudents)
      : [...sourceStudents].sort((a, b) =>
          (a.nim_nidn || '').localeCompare(b.nim_nidn || ''),
        );

  const runningCounts = Object.fromEntries(
    targetClasses.map((k) => [k.id, existingCountsByClass[k.id] || 0]),
  );
  const assignedByClass = Object.fromEntries(
    targetClasses.map((k) => [k.id, []]),
  );
  const assignments = [];

  for (const stu of pool) {
    let chosen = targetClasses[0];
    let minCount = runningCounts[chosen.id];
    for (let idx = 1; idx < targetClasses.length; idx += 1) {
      const candidate = targetClasses[idx];
      if (runningCounts[candidate.id] < minCount) {
        chosen = candidate;
        minCount = runningCounts[candidate.id];
      }
    }
    assignments.push({
      mahasiswa_id: stu.id,
      kelas_periode_id: chosen.id,
      status: 'Aktif',
    });
    assignedByClass[chosen.id].push(stu);
    runningCounts[chosen.id] += 1;
  }

  const perClass = targetClasses.map((klass) => ({
    klass,
    items: assignedByClass[klass.id],
    finalCount: runningCounts[klass.id],
  }));

  return { assignments, perClass };
}

export default function AdminAngkatanKelasPage() {
  const { curricula, selectedPeriodId, selectedPeriod } = useAdminWorkspace();
  const isPeriodLocked = selectedPeriod?.status === 'Ditutup';

  const [cohorts, setCohorts] = useState([]);
  const [selectedCohortId, setSelectedCohortId] = useState('');
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [unlinkedUsers, setUnlinkedUsers] = useState([]);
  const [roster, setRoster] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busyKey, setBusyKey] = useState('');

  const activeCurricula = useMemo(
    () => curricula.filter((c) => c.status === 'Aktif'),
    [curricula],
  );
  const curriculumById = useMemo(
    () => Object.fromEntries(curricula.map((c) => [c.id, c])),
    [curricula],
  );

  const [cohortForm, setCohortForm] = useState({
    tahun_masuk: new Date().getFullYear(),
    kurikulum_id: '',
  });
  const [classForm, setClassForm] = useState({
    angkatan_id: '',
    kode_kelas: 'A',
    semester_studi: 1,
  });
  const [linkUserId, setLinkUserId] = useState('');

  // Quick distribution & manual bulk toolkit state
  const [assignTab, setAssignTab] = useState('random');
  const [randomClassIds, setRandomClassIds] = useState([]);
  const [randomScope, setRandomScope] = useState('unplaced');
  const [randomMode, setRandomMode] = useState('random');
  const [randomPreview, setRandomPreview] = useState(null);

  const [manualQuery, setManualQuery] = useState('');
  const [manualClassId, setManualClassId] = useState('');
  const [manualStatus, setManualStatus] = useState('Aktif');
  const [manualSelectedIds, setManualSelectedIds] = useState([]);

  // Roster table filters
  const [rosterClassFilter, setRosterClassFilter] = useState('ALL');
  const [rosterStatusFilter, setRosterStatusFilter] = useState('ALL');
  const [rosterSearch, setRosterSearch] = useState('');

  useEffect(() => {
    if (!cohortForm.kurikulum_id && activeCurricula[0]?.id) {
      setCohortForm((prev) => ({
        ...prev,
        kurikulum_id: activeCurricula[0].id,
      }));
    }
  }, [activeCurricula, cohortForm.kurikulum_id]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cohortsData, classesData, rosterData, activeStudentUsers] =
        await Promise.all([
          fetchAllPages(listAngkatan),
          selectedPeriodId
            ? fetchAllPages((args) => listKelasPeriode(selectedPeriodId, args))
            : Promise.resolve([]),
          selectedPeriodId
            ? fetchAllPages((args) => listRoster(selectedPeriodId, args))
            : Promise.resolve([]),
          fetchAllPages((args) =>
            listPengguna({ ...args, role: 'Mahasiswa', aktif: true }),
          ),
        ]);

      setCohorts(cohortsData);
      setClasses(classesData);
      setRoster(rosterData);
      setUnlinkedUsers(
        activeStudentUsers.filter((u) => !u.angkatan_id),
      );

      const defaultCohort =
        selectedCohortId && cohortsData.some((c) => c.id === selectedCohortId)
          ? selectedCohortId
          : cohortsData[0]?.id || '';
      setSelectedCohortId(defaultCohort);
      setClassForm((prev) => ({
        ...prev,
        angkatan_id:
          prev.angkatan_id && cohortsData.some((c) => c.id === prev.angkatan_id)
            ? prev.angkatan_id
            : defaultCohort,
      }));

      if (defaultCohort) {
        const studentData = await fetchAllPages((args) =>
          listAngkatanMahasiswa(defaultCohort, args),
        );
        setStudents(studentData);
      } else {
        setStudents([]);
      }
    } catch (err) {
      setError(err.message || 'Gagal memuat data angkatan dan kelas.');
    } finally {
      setLoading(false);
    }
  }, [selectedCohortId, selectedPeriodId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const cohortById = useMemo(
    () => Object.fromEntries(cohorts.map((c) => [c.id, c])),
    [cohorts],
  );
  const classById = useMemo(
    () => Object.fromEntries(classes.map((k) => [k.id, k])),
    [classes],
  );
  const studentById = useMemo(
    () => Object.fromEntries(students.map((s) => [s.id, s])),
    [students],
  );

  const cohortClasses = useMemo(
    () =>
      classes
        .filter((k) => k.angkatan_id === selectedCohortId)
        .sort((a, b) => a.kode_kelas.localeCompare(b.kode_kelas)),
    [classes, selectedCohortId],
  );

  const cohortClassIds = useMemo(
    () => new Set(cohortClasses.map((k) => k.id)),
    [cohortClasses],
  );

  const cohortRoster = useMemo(
    () => roster.filter((entry) => cohortClassIds.has(entry.kelas_periode_id)),
    [cohortClassIds, roster],
  );

  const placedStudentIds = useMemo(
    () => new Set(cohortRoster.map((entry) => entry.mahasiswa_id)),
    [cohortRoster],
  );

  const rosterCountsByClass = useMemo(() => {
    const counts = {};
    for (const klass of classes) {
      counts[klass.id] = { Aktif: 0, Nonaktif: 0, total: 0 };
    }
    for (const entry of roster) {
      if (!counts[entry.kelas_periode_id]) {
        counts[entry.kelas_periode_id] = { Aktif: 0, Nonaktif: 0, total: 0 };
      }
      if (entry.status === 'Aktif') counts[entry.kelas_periode_id].Aktif += 1;
      else counts[entry.kelas_periode_id].Nonaktif += 1;
      counts[entry.kelas_periode_id].total += 1;
    }
    return counts;
  }, [classes, roster]);

  const activeCohortStudents = useMemo(
    () => students.filter((s) => s.aktif),
    [students],
  );

  const unplacedStudents = useMemo(
    () => students.filter((s) => !placedStudentIds.has(s.id)),
    [placedStudentIds, students],
  );

  const unplacedActiveStudents = useMemo(
    () => unplacedStudents.filter((s) => s.aktif),
    [unplacedStudents],
  );

  // Keep class creation form aligned with period parity and existing cohort semester
  const allowedSemesters = useMemo(
    () => semesterOptionsForPeriod(selectedPeriod),
    [selectedPeriod],
  );

  useEffect(() => {
    const targetCohortId = classForm.angkatan_id || selectedCohortId;
    if (!targetCohortId) return;
    const existingForCohort = classes.filter(
      (k) => k.angkatan_id === targetCohortId,
    );
    const usedCodes = new Set(existingForCohort.map((k) => k.kode_kelas));
    const nextCode =
      KODE_KELAS_OPTIONS.find((c) => !usedCodes.has(c)) || 'A';
    const fixedSemester = existingForCohort[0]?.semester_studi;

    setClassForm((prev) => {
      const validSemester = fixedSemester
        ? fixedSemester
        : allowedSemesters.includes(Number(prev.semester_studi))
          ? Number(prev.semester_studi)
          : allowedSemesters[0];
      const validCode = usedCodes.has(prev.kode_kelas)
        ? nextCode
        : prev.kode_kelas;
      if (
        prev.kode_kelas === validCode &&
        Number(prev.semester_studi) === validSemester
      ) {
        return prev;
      }
      return {
        ...prev,
        kode_kelas: validCode,
        semester_studi: validSemester,
      };
    });
  }, [allowedSemesters, classForm.angkatan_id, classes, selectedCohortId]);

  // Keep toolkit selections synced to current cohort classes
  useEffect(() => {
    setRandomClassIds(cohortClasses.map((k) => k.id));
    setManualClassId((prev) =>
      prev && cohortClasses.some((k) => k.id === prev)
        ? prev
        : cohortClasses[0]?.id || '',
    );
    setRandomPreview(null);
    setManualSelectedIds([]);
    setRosterClassFilter('ALL');
  }, [cohortClasses, selectedCohortId, selectedPeriodId]);

  const handleCohortChange = async (cohortId) => {
    setSelectedCohortId(cohortId);
    setRandomPreview(null);
    setManualSelectedIds([]);
    setRosterClassFilter('ALL');
    if (!cohortId) {
      setStudents([]);
      return;
    }
    try {
      const data = await fetchAllPages((args) =>
        listAngkatanMahasiswa(cohortId, args),
      );
      setStudents(data);
    } catch (err) {
      setError(err.message || 'Gagal memuat mahasiswa angkatan.');
    }
  };

  const handleCreateCohort = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setBusyKey('create-cohort');
    try {
      const created = await createAngkatan(cohortForm);
      setFeedback(`Angkatan ${created.tahun_masuk} berhasil ditambahkan.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal menambah angkatan.');
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteCohort = async (cohort) => {
    setError('');
    setFeedback('');
    setBusyKey(cohort.id);
    try {
      await deleteAngkatan(cohort.id);
      setFeedback(`Angkatan ${cohort.tahun_masuk} dihapus.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal menghapus angkatan.');
    } finally {
      setBusyKey('');
    }
  };

  const handleCreateClass = async (e) => {
    e.preventDefault();
    if (!selectedPeriodId) return;
    setError('');
    setFeedback('');
    setBusyKey('create-class');
    try {
      const created = await createKelasPeriode(selectedPeriodId, classForm);
      setFeedback(`Kelas ${created.label} berhasil dibuat.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal menambah kelas.');
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteClass = async (klass) => {
    setError('');
    setFeedback('');
    setBusyKey(klass.id);
    try {
      await deleteKelasPeriode(selectedPeriodId, klass.id);
      setFeedback(`Kelas ${klass.label} dihapus.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal menghapus kelas.');
    } finally {
      setBusyKey('');
    }
  };

  const handleLinkStudent = async (e) => {
    e.preventDefault();
    if (!selectedCohortId || !linkUserId) return;
    setError('');
    setFeedback('');
    setBusyKey('link-student');
    try {
      const linked = await linkAngkatanMahasiswa(selectedCohortId, linkUserId);
      setLinkUserId('');
      setFeedback(
        `Mahasiswa ${linked.nama} (${linked.nim_nidn}) ditautkan ke angkatan.`,
      );
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal menautkan mahasiswa.');
    } finally {
      setBusyKey('');
    }
  };

  const submitBulkAssignments = async (penempatan, successMessage) => {
    if (!selectedPeriodId || penempatan.length === 0) return;
    setError('');
    setFeedback('');
    setBusyKey('bulk-roster');
    try {
      const chunks = chunkArray(penempatan, BULK_CHUNK_SIZE);
      for (const batch of chunks) {
        await bulkUpsertRoster(selectedPeriodId, batch);
      }
      setRandomPreview(null);
      setManualSelectedIds([]);
      setFeedback(successMessage);
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan penempatan massal.');
    } finally {
      setBusyKey('');
    }
  };

  const handleGenerateRandomPreview = () => {
    setError('');
    setFeedback('');
    const targetClasses = cohortClasses.filter((k) =>
      randomClassIds.includes(k.id),
    );
    if (targetClasses.length === 0) {
      setError('Pilih minimal satu kelas tujuan untuk pembagian.');
      return;
    }
    const sourceStudents =
      randomScope === 'all_active'
        ? activeCohortStudents
        : unplacedActiveStudents;
    if (sourceStudents.length === 0) {
      setError(
        randomScope === 'all_active'
          ? 'Belum ada mahasiswa berakun Aktif pada angkatan ini.'
          : 'Seluruh mahasiswa aktif pada angkatan ini sudah ditempatkan di periode terpilih.',
      );
      return;
    }

    const existingCountsByClass =
      randomScope === 'all_active'
        ? {}
        : Object.fromEntries(
            targetClasses.map((k) => [
              k.id,
              rosterCountsByClass[k.id]?.total || 0,
            ]),
          );

    const preview = distributeStudentsToClasses({
      sourceStudents,
      targetClasses,
      existingCountsByClass,
      mode: randomMode,
    });
    setRandomPreview(preview);
  };

  const handleApplyRandomPreview = async () => {
    if (!randomPreview || randomPreview.assignments.length === 0) return;
    const summary = randomPreview.perClass
      .filter((c) => c.items.length > 0)
      .map((c) => `${c.klass.label} (${c.items.length})`)
      .join(', ');
    await submitBulkAssignments(
      randomPreview.assignments,
      `${randomPreview.assignments.length} mahasiswa berhasil dibagi ke ${summary}.`,
    );
  };

  const filteredManualStudents = useMemo(() => {
    const q = manualQuery.trim().toLowerCase();
    return unplacedStudents.filter((s) => {
      if (manualStatus === 'Aktif' && !s.aktif) return false;
      if (!q) return true;
      return (
        s.nama.toLowerCase().includes(q) ||
        s.nim_nidn.toLowerCase().includes(q)
      );
    });
  }, [manualQuery, manualStatus, unplacedStudents]);

  const handleToggleManualStudent = (studentId) => {
    setManualSelectedIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId],
    );
  };

  const handleQuickSelectManual = (count) => {
    if (count === 0) {
      setManualSelectedIds([]);
      return;
    }
    const slice =
      count === 'ALL'
        ? filteredManualStudents
        : filteredManualStudents.slice(0, count);
    setManualSelectedIds(slice.map((s) => s.id));
  };

  const handleApplyManualBulk = async (e) => {
    e.preventDefault();
    if (!manualClassId || manualSelectedIds.length === 0) return;
    const validIds = manualSelectedIds.filter((id) => {
      const stu = studentById[id];
      return stu && (manualStatus !== 'Aktif' || stu.aktif);
    });
    if (validIds.length === 0) {
      setError('Tidak ada mahasiswa valid yang dipilih.');
      return;
    }
    const targetClass = classById[manualClassId];
    await submitBulkAssignments(
      validIds.map((id) => ({
        mahasiswa_id: id,
        kelas_periode_id: manualClassId,
        status: manualStatus,
      })),
      `${validIds.length} mahasiswa ditempatkan ke ${targetClass?.label || 'kelas terpilih'} (${manualStatus}).`,
    );
  };

  const handleRosterClassChange = async (entry, nextClassId) => {
    setError('');
    setFeedback('');
    setBusyKey(entry.id);
    try {
      await updateRoster(selectedPeriodId, entry.mahasiswa_id, {
        kelas_periode_id: nextClassId,
      });
      const target = classById[nextClassId];
      setFeedback(`Mahasiswa dipindahkan ke ${target?.label || 'kelas baru'}.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal memindahkan kelas mahasiswa.');
    } finally {
      setBusyKey('');
    }
  };

  const handleRosterStatus = async (entry, nextStatus) => {
    setError('');
    setFeedback('');
    setBusyKey(entry.id);
    try {
      await updateRoster(selectedPeriodId, entry.mahasiswa_id, {
        status: nextStatus,
      });
      setFeedback(`Status mahasiswa pada periode diubah menjadi ${nextStatus}.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal memperbarui status roster.');
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteRoster = async (entry) => {
    setError('');
    setFeedback('');
    setBusyKey(entry.id);
    try {
      await deleteRoster(selectedPeriodId, entry.mahasiswa_id);
      setFeedback('Mahasiswa dikeluarkan dari roster periode.');
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal mengeluarkan mahasiswa dari roster.');
    } finally {
      setBusyKey('');
    }
  };

  const filteredRoster = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    return cohortRoster
      .filter((entry) => {
        if (
          rosterClassFilter !== 'ALL' &&
          entry.kelas_periode_id !== rosterClassFilter
        ) {
          return false;
        }
        if (
          rosterStatusFilter !== 'ALL' &&
          entry.status !== rosterStatusFilter
        ) {
          return false;
        }
        if (!q) return true;
        const stu = studentById[entry.mahasiswa_id];
        if (!stu) return entry.mahasiswa_id.toLowerCase().includes(q);
        return (
          stu.nama.toLowerCase().includes(q) ||
          stu.nim_nidn.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ka = classById[a.kelas_periode_id]?.kode_kelas || '';
        const kb = classById[b.kelas_periode_id]?.kode_kelas || '';
        if (ka !== kb) return ka.localeCompare(kb);
        const sa = studentById[a.mahasiswa_id]?.nim_nidn || '';
        const sb = studentById[b.mahasiswa_id]?.nim_nidn || '';
        return sa.localeCompare(sb);
      });
  }, [
    classById,
    cohortRoster,
    rosterClassFilter,
    rosterSearch,
    rosterStatusFilter,
    studentById,
  ]);

  const sortedAllClasses = useMemo(
    () =>
      [...classes].sort((a, b) => {
        const ya = cohortById[a.angkatan_id]?.tahun_masuk ?? 0;
        const yb = cohortById[b.angkatan_id]?.tahun_masuk ?? 0;
        if (ya !== yb) return yb - ya;
        return a.kode_kelas.localeCompare(b.kode_kelas);
      }),
    [classes, cohortById],
  );

  const selectedCohort = cohortById[selectedCohortId] || null;
  const fixedCohortSemester = useMemo(() => {
    const targetCohortId = classForm.angkatan_id || selectedCohortId;
    return classes.find((k) => k.angkatan_id === targetCohortId)?.semester_studi ?? null;
  }, [classForm.angkatan_id, classes, selectedCohortId]);

  return (
    <div className="max-w-[1136px] flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
          Angkatan &amp; Roster
        </h1>
        <p className="text-[14px] text-[#566B70] mt-2">
          Kelola angkatan beserta versi kurikulumnya, kelas reguler A–E
          (semester 1–8), serta penempatan acak maupun manual mahasiswa dengan
          status Aktif atau Nonaktif.
        </p>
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

      {/* Bagian 1: Angkatan & Versi Kurikulum */}
      <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
        <h2 className="text-[17px] font-semibold text-[#15333A]">
          Angkatan &amp; Versi Kurikulum
        </h2>

        <form
          onSubmit={handleCreateCohort}
          className="grid grid-cols-1 md:grid-cols-[180px_1fr_auto] gap-3 items-end"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="cohort-year"
              className="text-[12px] font-medium text-[#334B51]"
            >
              Tahun masuk
            </label>
            <input
              id="cohort-year"
              type="number"
              required
              min={1900}
              max={9998}
              value={cohortForm.tahun_masuk}
              onChange={(e) =>
                setCohortForm((prev) => ({
                  ...prev,
                  tahun_masuk: e.target.value,
                }))
              }
              className="h-[38px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="cohort-kurikulum"
              className="text-[12px] font-medium text-[#334B51]"
            >
              Kurikulum Aktif
            </label>
            <select
              id="cohort-kurikulum"
              required
              value={cohortForm.kurikulum_id}
              onChange={(e) =>
                setCohortForm((prev) => ({
                  ...prev,
                  kurikulum_id: e.target.value,
                }))
              }
              className="h-[38px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px]"
            >
              {activeCurricula.length === 0 ? (
                <option value="">Belum ada kurikulum Aktif</option>
              ) : (
                activeCurricula.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama} ({c.kode_kurikulum})
                  </option>
                ))
              )}
            </select>
          </div>

          <button
            type="submit"
            disabled={busyKey === 'create-cohort' || activeCurricula.length === 0}
            className="h-[38px] px-4 rounded-[7px] bg-[#15333A] hover:bg-[#193A40] text-white transition-colors text-[12px] font-medium cursor-pointer disabled:opacity-50"
          >
            + Tambah Angkatan
          </button>
        </form>

        <div className="divide-y divide-[#EFECE4]">
          {loading ? (
            <p className="py-4 text-[13px] text-[#566B70]">
              Memuat angkatan...
            </p>
          ) : cohorts.length === 0 ? (
            <p className="py-4 text-[13px] text-[#566B70]">
              Belum ada angkatan.
            </p>
          ) : (
            cohorts.map((cohort) => (
              <div
                key={cohort.id}
                className="py-3 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <span className="text-[14px] font-semibold">
                    Angkatan {cohort.tahun_masuk}
                  </span>
                  <span className="text-[12.5px] text-[#566B70]">
                    {curriculumById[cohort.kurikulum_id]?.nama ||
                      cohort.kurikulum_id}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={busyKey === cohort.id}
                  onClick={() => handleDeleteCohort(cohort)}
                  className="h-[30px] px-2.5 rounded-[7px] border border-[#E4DFD4] text-[12px] text-[#B55824] cursor-pointer hover:bg-[#FAF8F3]"
                >
                  Hapus
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Bagian 2: Kelas pada Periode Terpilih */}
      <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
        <div>
          <h2 className="text-[17px] font-semibold text-[#15333A]">
            Kelas pada Periode Terpilih
          </h2>
          <p className="text-[12px] text-[#566B70] mt-1">
            {selectedPeriod
              ? `${selectedPeriod.tahun_akademik} ${selectedPeriod.semester} (${selectedPeriod.status})`
              : 'Pilih periode akademik di topbar terlebih dahulu.'}
          </p>
        </div>

        {selectedPeriod && (
          <>
            <form
              onSubmit={handleCreateClass}
              className="grid grid-cols-1 md:grid-cols-[1fr_140px_180px_auto] gap-3 items-end"
            >
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="class-cohort"
                  className="text-[12px] font-medium text-[#334B51]"
                >
                  Angkatan
                </label>
                <select
                  id="class-cohort"
                  required
                  value={classForm.angkatan_id}
                  onChange={(e) =>
                    setClassForm((prev) => ({
                      ...prev,
                      angkatan_id: e.target.value,
                    }))
                  }
                  disabled={isPeriodLocked}
                  className="h-[38px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px] disabled:opacity-50"
                >
                  {cohorts.map((c) => (
                    <option key={c.id} value={c.id}>
                      Angkatan {c.tahun_masuk}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="class-code"
                  className="text-[12px] font-medium text-[#334B51]"
                >
                  Huruf kelas
                </label>
                <select
                  id="class-code"
                  value={classForm.kode_kelas}
                  onChange={(e) =>
                    setClassForm((prev) => ({
                      ...prev,
                      kode_kelas: e.target.value,
                    }))
                  }
                  disabled={isPeriodLocked}
                  className="h-[38px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px] disabled:opacity-50"
                >
                  {KODE_KELAS_OPTIONS.map((k) => (
                    <option key={k} value={k}>
                      Kelas {k}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="class-semester"
                  className="text-[12px] font-medium text-[#334B51]"
                >
                  Semester studi
                </label>
                <select
                  id="class-semester"
                  value={classForm.semester_studi}
                  onChange={(e) =>
                    setClassForm((prev) => ({
                      ...prev,
                      semester_studi: Number(e.target.value),
                    }))
                  }
                  disabled={isPeriodLocked || fixedCohortSemester !== null}
                  className="h-[38px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px] disabled:opacity-60"
                >
                  {allowedSemesters.map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={
                  isPeriodLocked ||
                  busyKey === 'create-class' ||
                  cohorts.length === 0
                }
                className="h-[38px] px-4 rounded-[7px] bg-[#15333A] hover:bg-[#193A40] text-white transition-colors text-[12px] font-medium cursor-pointer disabled:opacity-50"
              >
                + Tambah Kelas
              </button>
            </form>

            <div className="divide-y divide-[#EFECE4]">
              {sortedAllClasses.length === 0 ? (
                <p className="py-4 text-[13px] text-[#566B70]">
                  Belum ada kelas pada periode ini.
                </p>
              ) : (
                sortedAllClasses.map((klass) => {
                  const counts = rosterCountsByClass[klass.id] || {
                    Aktif: 0,
                    Nonaktif: 0,
                    total: 0,
                  };
                  return (
                    <div
                      key={klass.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-[14px] font-semibold text-[#15333A]">
                          {klass.label}
                        </span>
                        <span className="text-[12.5px] text-[#566B70]">
                          Angkatan{' '}
                          {cohortById[klass.angkatan_id]?.tahun_masuk ?? '—'} ·{' '}
                          Semester {klass.semester_studi}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#E6F0EE] text-[11.5px] font-medium text-[#15333A]">
                          {counts.Aktif} Aktif
                        </span>
                        {counts.Nonaktif > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#F3EFE6] text-[11.5px] font-medium text-[#566B70]">
                            {counts.Nonaktif} Nonaktif
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={isPeriodLocked || busyKey === klass.id}
                        onClick={() => handleDeleteClass(klass)}
                        className="h-[30px] px-2.5 rounded-[7px] border border-[#E4DFD4] text-[12px] text-[#B55824] cursor-pointer hover:bg-[#FAF8F3] disabled:opacity-50"
                      >
                        Hapus
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </section>

      {/* Bagian 3: Mahasiswa & Pembagian Kelas Periode */}
      <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[17px] font-semibold text-[#15333A]">
              Mahasiswa &amp; Pembagian Kelas
            </h2>
            <p className="text-[12px] text-[#566B70] mt-1">
              Status mahasiswa pada kelas hanya bernilai{' '}
              <strong>Aktif</strong> atau <strong>Nonaktif</strong>. Gunakan
              pembagian acak atau pilih manual untuk menata kelas secara cepat.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 text-[12px]">
              <span className="px-2.5 py-1 rounded-full bg-[#FAF8F3] border border-[#E4DFD4] text-[#334B51]">
                {students.length} mahasiswa
              </span>
              {selectedPeriod && (
                <span className="px-2.5 py-1 rounded-full bg-[#F7EAE1] border border-[#E8B899] text-[#9A4213]">
                  {unplacedActiveStudents.length} aktif belum ditempatkan
                </span>
              )}
            </div>

            <select
              aria-label="Pilih angkatan mahasiswa"
              value={selectedCohortId}
              onChange={(e) => handleCohortChange(e.target.value)}
              className="h-[36px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[12.5px] font-medium"
            >
              {cohorts.map((c) => (
                <option key={c.id} value={c.id}>
                  Angkatan {c.tahun_masuk}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Tautkan Akun Mahasiswa Belum Terhubung */}
        <form
          onSubmit={handleLinkStudent}
          className="rounded-[10px] bg-[#FAF8F3] border border-[#E4DFD4] p-4 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="link-student-select"
              className="text-[12px] font-medium text-[#334B51]"
            >
              Tautkan akun Mahasiswa yang belum masuk angkatan ke{' '}
              {selectedCohort
                ? `Angkatan ${selectedCohort.tahun_masuk}`
                : 'angkatan terpilih'}
            </label>
            {unlinkedUsers.length === 0 ? (
              <p className="text-[12.5px] text-[#566B70] py-1.5">
                Semua akun Mahasiswa aktif sudah terhubung ke angkatan. Buat
                atau impor akun baru di{' '}
                <Link
                  to="/admin/pengguna"
                  className="font-medium text-[#15333A] underline"
                >
                  Manajemen Pengguna
                </Link>
                .
              </p>
            ) : (
              <select
                id="link-student-select"
                value={linkUserId}
                onChange={(e) => setLinkUserId(e.target.value)}
                className="h-[38px] px-3 rounded-[7px] bg-white border border-[#E4DFD4] text-[13px]"
              >
                <option value="">
                  Pilih akun Mahasiswa belum berangkatan ({unlinkedUsers.length})
                </option>
                {unlinkedUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nim_nidn} · {u.nama} ({u.email})
                  </option>
                ))}
              </select>
            )}
          </div>

          <button
            type="submit"
            disabled={
              busyKey === 'link-student' || !selectedCohortId || !linkUserId
            }
            className="h-[38px] px-4 rounded-[7px] bg-white hover:bg-[#F3EFE6] border border-[#E4DFD4] text-[12px] font-medium text-[#15333A] cursor-pointer disabled:opacity-50"
          >
            + Tautkan ke Angkatan
          </button>
        </form>

        {/* Toolkit Pembagian Kelas Cepat */}
        {selectedPeriod && !isPeriodLocked && (
          <div className="rounded-[10px] border border-[#E4DFD4] overflow-hidden">
            <div className="bg-[#FAF8F3] border-b border-[#E4DFD4] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAssignTab('random')}
                  className={[
                    'h-[32px] px-3 rounded-[7px] text-[12px] font-medium transition-colors cursor-pointer',
                    assignTab === 'random'
                      ? 'bg-[#15333A] text-white'
                      : 'bg-white border border-[#E4DFD4] text-[#334B51] hover:bg-[#F3EFE6]',
                  ].join(' ')}
                >
                  Bagi Acak ke Kelas
                </button>
                <button
                  type="button"
                  onClick={() => setAssignTab('manual')}
                  className={[
                    'h-[32px] px-3 rounded-[7px] text-[12px] font-medium transition-colors cursor-pointer',
                    assignTab === 'manual'
                      ? 'bg-[#15333A] text-white'
                      : 'bg-white border border-[#E4DFD4] text-[#334B51] hover:bg-[#F3EFE6]',
                  ].join(' ')}
                >
                  Pilih Manual Massal ({unplacedStudents.length})
                </button>
              </div>
              <span className="text-[11.5px] text-[#566B70]">
                Satu klik simpan untuk banyak mahasiswa sekaligus
              </span>
            </div>

            {cohortClasses.length === 0 ? (
              <p className="p-4 text-[13px] text-[#566B70]">
                Tambahkan minimal satu kelas reguler (A–E) untuk{' '}
                {selectedCohort
                  ? `Angkatan ${selectedCohort.tahun_masuk}`
                  : 'angkatan terpilih'}{' '}
                di Bagian 2 sebelum menempatkan mahasiswa.
              </p>
            ) : assignTab === 'random' ? (
              <div className="p-4 flex flex-col gap-4">
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_240px_200px] gap-4 items-start">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-[#334B51]">
                      Kelas tujuan pembagian
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {cohortClasses.map((klass) => {
                        const checked = randomClassIds.includes(klass.id);
                        return (
                          <button
                            key={klass.id}
                            type="button"
                            onClick={() => {
                              setRandomPreview(null);
                              setRandomClassIds((prev) =>
                                prev.includes(klass.id)
                                  ? prev.filter((id) => id !== klass.id)
                                  : [...prev, klass.id],
                              );
                            }}
                            className={[
                              'h-[32px] px-3 rounded-[7px] text-[12px] font-medium border transition-colors cursor-pointer',
                              checked
                                ? 'bg-[#E6F0EE] border-[#15333A] text-[#15333A]'
                                : 'bg-white border-[#E4DFD4] text-[#566B70] hover:bg-[#FAF8F3]',
                            ].join(' ')}
                          >
                            {checked ? '✓ ' : ''}
                            {klass.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="random-scope"
                      className="text-[12px] font-medium text-[#334B51]"
                    >
                      Sumber mahasiswa
                    </label>
                    <select
                      id="random-scope"
                      value={randomScope}
                      onChange={(e) => {
                        setRandomPreview(null);
                        setRandomScope(e.target.value);
                      }}
                      className="h-[36px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[12.5px]"
                    >
                      <option value="unplaced">
                        Belum ditempatkan ({unplacedActiveStudents.length} mhs)
                      </option>
                      <option value="all_active">
                        Acak ulang seluruh aktif ({activeCohortStudents.length}{' '}
                        mhs)
                      </option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="random-mode"
                      className="text-[12px] font-medium text-[#334B51]"
                    >
                      Metode distribusi
                    </label>
                    <select
                      id="random-mode"
                      value={randomMode}
                      onChange={(e) => {
                        setRandomPreview(null);
                        setRandomMode(e.target.value);
                      }}
                      className="h-[36px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[12.5px]"
                    >
                      <option value="random">Acak merata (Random)</option>
                      <option value="nim">Urut NIM merata</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={busyKey === 'bulk-roster'}
                    onClick={handleGenerateRandomPreview}
                    className="h-[36px] px-4 rounded-[7px] bg-[#15333A] hover:bg-[#193A40] text-white text-[12px] font-medium cursor-pointer disabled:opacity-50"
                  >
                    {randomPreview ? 'Acak Ulang Pratinjau' : 'Acak & Pratinjau'}
                  </button>

                  {randomPreview && (
                    <>
                      <button
                        type="button"
                        disabled={busyKey === 'bulk-roster'}
                        onClick={handleApplyRandomPreview}
                        className="h-[36px] px-4 rounded-[7px] bg-[#CC6E38] hover:bg-[#B85E2B] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {busyKey === 'bulk-roster'
                          ? 'Menyimpan...'
                          : `Terapkan Pembagian (${randomPreview.assignments.length} mhs)`}
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === 'bulk-roster'}
                        onClick={() => setRandomPreview(null)}
                        className="h-[36px] px-3 rounded-[7px] border border-[#E4DFD4] text-[12px] text-[#566B70] hover:bg-[#FAF8F3] cursor-pointer"
                      >
                        Batal
                      </button>
                    </>
                  )}
                </div>

                {randomPreview && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                    {randomPreview.perClass.map(({ klass, items, finalCount }) => (
                      <div
                        key={klass.id}
                        className="rounded-[9px] bg-[#FAF8F3] border border-[#E4DFD4] p-3 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-[#15333A]">
                            {klass.label}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#E6F2EE] text-[11px] font-semibold text-[#1A5C4D]">
                            +{items.length} (total {finalCount})
                          </span>
                        </div>
                        <div className="max-h-[140px] overflow-y-auto divide-y divide-[#ECE7DC]">
                          {items.length === 0 ? (
                            <p className="text-[12px] text-[#7A8C90]">
                              Tidak ada tambahan mahasiswa.
                            </p>
                          ) : (
                            items.map((stu) => (
                              <div
                                key={stu.id}
                                className="py-1 text-[12px] text-[#334B51] flex items-center justify-between gap-2"
                              >
                                <span className="truncate">{stu.nama}</span>
                                <span className="font-mono text-[11px] text-[#566B70] shrink-0">
                                  {stu.nim_nidn}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <form
                onSubmit={handleApplyManualBulk}
                className="p-4 flex flex-col gap-3"
              >
                <div className="grid grid-cols-1 md:grid-cols-[1fr_200px_140px] gap-3 items-end">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="manual-search"
                      className="text-[12px] font-medium text-[#334B51]"
                    >
                      Cari mahasiswa belum ditempatkan
                    </label>
                    <input
                      id="manual-search"
                      type="text"
                      value={manualQuery}
                      onChange={(e) => setManualQuery(e.target.value)}
                      placeholder="Filter NIM atau nama..."
                      className="h-[36px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px]"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="manual-class"
                      className="text-[12px] font-medium text-[#334B51]"
                    >
                      Kelas tujuan
                    </label>
                    <select
                      id="manual-class"
                      value={manualClassId}
                      onChange={(e) => setManualClassId(e.target.value)}
                      className="h-[36px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px]"
                    >
                      {cohortClasses.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.label} (terisi {rosterCountsByClass[k.id]?.total || 0})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="manual-status"
                      className="text-[12px] font-medium text-[#334B51]"
                    >
                      Status
                    </label>
                    <select
                      id="manual-status"
                      value={manualStatus}
                      onChange={(e) => {
                        setManualStatus(e.target.value);
                        setManualSelectedIds([]);
                      }}
                      className="h-[36px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px]"
                    >
                      {STATUS_MAHASISWA_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                    <button
                      type="button"
                      onClick={() => handleQuickSelectManual('ALL')}
                      className="h-[28px] px-2.5 rounded-[6px] border border-[#E4DFD4] bg-[#FAF8F3] hover:bg-[#EFECE4] text-[#15333A] cursor-pointer"
                    >
                      Pilih semua ({filteredManualStudents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickSelectManual(10)}
                      className="h-[28px] px-2.5 rounded-[6px] border border-[#E4DFD4] bg-[#FAF8F3] hover:bg-[#EFECE4] text-[#15333A] cursor-pointer"
                    >
                      10 pertama
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickSelectManual(30)}
                      className="h-[28px] px-2.5 rounded-[6px] border border-[#E4DFD4] bg-[#FAF8F3] hover:bg-[#EFECE4] text-[#15333A] cursor-pointer"
                    >
                      30 pertama
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickSelectManual(0)}
                      className="h-[28px] px-2.5 rounded-[6px] border border-[#E4DFD4] text-[#566B70] hover:bg-[#FAF8F3] cursor-pointer"
                    >
                      Kosongkan
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={
                      busyKey === 'bulk-roster' ||
                      !manualClassId ||
                      manualSelectedIds.length === 0
                    }
                    className="h-[36px] px-4 rounded-[7px] bg-[#15333A] hover:bg-[#193A40] text-white text-[12px] font-medium cursor-pointer disabled:opacity-50"
                  >
                    {busyKey === 'bulk-roster'
                      ? 'Menyimpan...'
                      : `Tempatkan ${manualSelectedIds.length} Mahasiswa ke ${classById[manualClassId]?.label || 'Kelas'}`}
                  </button>
                </div>

                <div className="max-h-[220px] overflow-y-auto rounded-[8px] border border-[#E4DFD4] divide-y divide-[#EFECE4]">
                  {filteredManualStudents.length === 0 ? (
                    <p className="p-3 text-[12.5px] text-[#566B70]">
                      Tidak ada mahasiswa yang cocok atau semua mahasiswa sudah
                      ditempatkan.
                    </p>
                  ) : (
                    filteredManualStudents.map((stu) => {
                      const checked = manualSelectedIds.includes(stu.id);
                      return (
                        <label
                          key={stu.id}
                          className="px-3 py-2 flex items-center justify-between gap-3 text-[13px] hover:bg-[#FAF8F3] cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleManualStudent(stu.id)}
                              className="accent-[#15333A]"
                            />
                            <span className="font-mono text-[12px] text-[#566B70] shrink-0">
                              {stu.nim_nidn}
                            </span>
                            <span className="truncate font-medium text-[#15333A]">
                              {stu.nama}
                            </span>
                          </div>
                          {!stu.aktif && (
                            <span className="px-2 py-0.5 rounded-full bg-[#F7EAE1] text-[11px] font-medium text-[#9A4213] shrink-0">
                              Akun Nonaktif
                            </span>
                          )}
                        </label>
                      );
                    })
                  )}
                </div>
              </form>
            )}
          </div>
        )}

        {/* Daftar Roster Periode (Angkatan Terpilih) */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRosterClassFilter('ALL')}
                className={[
                  'h-[30px] px-3 rounded-full text-[12px] font-medium border cursor-pointer transition-colors',
                  rosterClassFilter === 'ALL'
                    ? 'bg-[#15333A] border-[#15333A] text-white'
                    : 'bg-[#FAF8F3] border-[#E4DFD4] text-[#334B51] hover:bg-[#EFECE4]',
                ].join(' ')}
              >
                Semua ({cohortRoster.length})
              </button>
              {cohortClasses.map((klass) => (
                <button
                  key={klass.id}
                  type="button"
                  onClick={() => setRosterClassFilter(klass.id)}
                  className={[
                    'h-[30px] px-3 rounded-full text-[12px] font-medium border cursor-pointer transition-colors',
                    rosterClassFilter === klass.id
                      ? 'bg-[#15333A] border-[#15333A] text-white'
                      : 'bg-[#FAF8F3] border-[#E4DFD4] text-[#334B51] hover:bg-[#EFECE4]',
                  ].join(' ')}
                >
                  {klass.label} ({rosterCountsByClass[klass.id]?.total || 0})
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Filter status roster"
                value={rosterStatusFilter}
                onChange={(e) => setRosterStatusFilter(e.target.value)}
                className="h-[34px] px-2.5 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[12px]"
              >
                <option value="ALL">Semua status</option>
                {STATUS_MAHASISWA_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <input
                type="text"
                aria-label="Cari mahasiswa di roster"
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                placeholder="Cari NIM / nama..."
                className="h-[34px] w-[190px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[12px]"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E4DFD4] rounded-[10px]">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#FAF8F3] border-b border-[#E4DFD4] text-[11.5px] font-semibold text-[#566B70]">
                  <th className="py-2.5 px-4">NIM</th>
                  <th className="py-2.5 px-4">Nama Mahasiswa</th>
                  <th className="py-2.5 px-4">Kelas</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {filteredRoster.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-6 px-4 text-center text-[13px] text-[#566B70]"
                    >
                      {cohortRoster.length === 0
                        ? 'Belum ada mahasiswa angkatan ini pada roster periode.'
                        : 'Tidak ada data roster sesuai filter.'}
                    </td>
                  </tr>
                ) : (
                  filteredRoster.map((entry) => {
                    const student = studentById[entry.mahasiswa_id];
                    const rowBusy =
                      isPeriodLocked ||
                      busyKey === entry.id ||
                      busyKey === 'bulk-roster';
                    return (
                      <tr key={entry.id} className="hover:bg-[#FAF8F3]/60">
                        <td className="py-2.5 px-4 font-mono text-[12px] text-[#566B70]">
                          {student?.nim_nidn || entry.mahasiswa_id}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-[#15333A]">
                          {student?.nama || '—'}
                        </td>
                        <td className="py-2.5 px-4">
                          <select
                            aria-label={`Ubah kelas ${student?.nama || entry.mahasiswa_id}`}
                            value={entry.kelas_periode_id}
                            disabled={rowBusy}
                            onChange={(e) =>
                              handleRosterClassChange(entry, e.target.value)
                            }
                            className="h-[30px] px-2 rounded-[7px] border border-[#E4DFD4] bg-[#FAF8F3] text-[12px] disabled:opacity-60"
                          >
                            {cohortClasses.map((k) => (
                              <option key={k.id} value={k.id}>
                                {k.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-4">
                          <select
                            aria-label={`Ubah status ${student?.nama || entry.mahasiswa_id}`}
                            value={entry.status}
                            disabled={rowBusy}
                            onChange={(e) =>
                              handleRosterStatus(entry, e.target.value)
                            }
                            className={[
                              'h-[30px] px-2.5 rounded-[7px] border text-[12px] font-medium disabled:opacity-60',
                              entry.status === 'Aktif'
                                ? 'border-[#C6DFD7] bg-[#E6F2EE] text-[#1A5C4D]'
                                : 'border-[#E4DFD4] bg-[#F3EFE6] text-[#566B70]',
                            ].join(' ')}
                          >
                            {STATUS_MAHASISWA_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => handleDeleteRoster(entry)}
                            className="h-[30px] px-2.5 rounded-[7px] border border-[#E4DFD4] text-[12px] text-[#B55824] hover:bg-[#FAF8F3] cursor-pointer disabled:opacity-50"
                          >
                            Keluarkan
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
