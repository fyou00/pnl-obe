import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LoadingSkeleton,
  LockedPeriodBanner,
} from '../../components/states/SystemStates.jsx';
import {
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../../components/ui/ActionIcons.jsx';
import NeuActionButton from '../../components/ui/NeuActionButton.jsx';
import SearchInput from '../../components/ui/SearchInput.jsx';
import SegmentedControl from '../../components/ui/SegmentedControl.jsx';
import UnderlineTabs from '../../components/ui/UnderlineTabs.jsx';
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
  updateAngkatan,
  updateKelasPeriode,
  updateRoster,
} from '../../lib/adminApi.js';

const PAGE_TABS = [
  { value: 'roster', label: 'Roster & Penempatan' },
  { value: 'struktur', label: 'Angkatan & Kelas' },
];

const KODE_KELAS_OPTIONS = ['A', 'B', 'C', 'D', 'E'];
const STATUS_MAHASISWA_OPTIONS = ['Aktif', 'Nonaktif'];
const STATUS_SEGMENT_OPTIONS = [
  { value: 'Aktif', label: 'Aktif' },
  { value: 'Nonaktif', label: 'Nonaktif' },
];
const ROSTER_STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'Aktif', label: 'Aktif' },
  { value: 'Nonaktif', label: 'Nonaktif' },
];
const RANDOM_MODE_OPTIONS = [
  { value: 'random', label: 'Acak merata' },
  { value: 'nim', label: 'Urut NIM' },
];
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

  const [pageTab, setPageTab] = useState('roster');
  const [cohorts, setCohorts] = useState([]);
  const [selectedCohortId, setSelectedCohortId] = useState('');
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [unlinkedUsers, setUnlinkedUsers] = useState([]);
  const [roster, setRoster] = useState([]);

  const [loadingBase, setLoadingBase] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null); // { type: 'cohort'|'class'|'roster', id }

  const activeCurricula = useMemo(
    () => curricula.filter((c) => c.status === 'Aktif'),
    [curricula],
  );
  const curriculumById = useMemo(
    () => Object.fromEntries(curricula.map((c) => [c.id, c])),
    [curricula],
  );

  // Modal Angkatan (create / edit)
  const [cohortModalMode, setCohortModalMode] = useState(''); // '' | 'create' | 'edit'
  const [editingCohortId, setEditingCohortId] = useState('');
  const [cohortModalError, setCohortModalError] = useState('');
  const [cohortForm, setCohortForm] = useState({
    tahun_masuk: new Date().getFullYear(),
    kurikulum_id: '',
  });

  // Modal Kelas (create / edit)
  const [classModalMode, setClassModalMode] = useState(''); // '' | 'create' | 'edit'
  const [editingClassId, setEditingClassId] = useState('');
  const [classModalError, setClassModalError] = useState('');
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

  const cohortModalOpen =
    cohortModalMode === 'create' || cohortModalMode === 'edit';
  const classModalOpen =
    classModalMode === 'create' || classModalMode === 'edit';

  // Fetch period-scoped & prodi-scoped data once per period (no double-fetch on cohort selection)
  const loadBaseData = useCallback(async () => {
    setLoadingBase(true);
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
      setUnlinkedUsers(activeStudentUsers.filter((u) => !u.angkatan_id));

      setSelectedCohortId((prev) =>
        prev && cohortsData.some((c) => c.id === prev)
          ? prev
          : cohortsData[0]?.id || '',
      );
    } catch (err) {
      setError(err.message || 'Gagal memuat data angkatan dan kelas.');
    } finally {
      setLoadingBase(false);
    }
  }, [selectedPeriodId]);

  useEffect(() => {
    loadBaseData();
  }, [loadBaseData]);

  // Fetch cohort students separately so switching cohort never refetches all 4 base endpoints
  const loadCohortStudents = useCallback(async (cohortId) => {
    if (!cohortId) {
      setStudents([]);
      setLoadingStudents(false);
      return;
    }
    setLoadingStudents(true);
    try {
      const studentData = await fetchAllPages((args) =>
        listAngkatanMahasiswa(cohortId, args),
      );
      setStudents(studentData);
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar mahasiswa angkatan.');
    } finally {
      setLoadingStudents(false);
    }
  }, []);

  useEffect(() => {
    loadCohortStudents(selectedCohortId);
  }, [loadCohortStudents, selectedCohortId]);

  useEffect(() => {
    setConfirmDelete(null);
  }, [pageTab, selectedCohortId, selectedPeriodId]);

  useEffect(() => {
    if (!cohortModalOpen && !classModalOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (cohortModalOpen && busyKey !== 'cohort-submit') {
        setCohortModalMode('');
        setEditingCohortId('');
        setCohortModalError('');
      }
      if (classModalOpen && busyKey !== 'class-submit') {
        setClassModalMode('');
        setEditingClassId('');
        setClassModalError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busyKey, classModalOpen, cohortModalOpen]);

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

  const periodRosterSummary = useMemo(() => {
    let aktif = 0;
    let nonaktif = 0;
    for (const entry of roster) {
      if (entry.status === 'Aktif') aktif += 1;
      else nonaktif += 1;
    }
    return { total: roster.length, aktif, nonaktif };
  }, [roster]);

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

  const assignTabOptions = useMemo(
    () => [
      { value: 'random', label: 'Bagi Acak ke Kelas' },
      {
        value: 'manual',
        label: `Pilih Manual (${unplacedStudents.length})`,
      },
    ],
    [unplacedStudents.length],
  );

  const randomScopeOptions = useMemo(
    () => [
      {
        value: 'unplaced',
        label: `Belum ditempatkan (${unplacedActiveStudents.length})`,
      },
      {
        value: 'all_active',
        label: `Acak ulang aktif (${activeCohortStudents.length})`,
      },
    ],
    [activeCohortStudents.length, unplacedActiveStudents.length],
  );

  const rosterClassFilterOptions = useMemo(
    () => [
      { value: 'ALL', label: `Semua (${cohortRoster.length})` },
      ...cohortClasses.map((klass) => ({
        value: klass.id,
        label: `${klass.label} (${rosterCountsByClass[klass.id]?.total || 0})`,
      })),
    ],
    [cohortClasses, cohortRoster.length, rosterCountsByClass],
  );

  // Class modal validation helpers
  const allowedSemesters = useMemo(
    () => semesterOptionsForPeriod(selectedPeriod),
    [selectedPeriod],
  );

  const classModalTargetCohortId = classForm.angkatan_id || selectedCohortId;
  const classModalTargetCohort = cohortById[classModalTargetCohortId] || null;

  const usedClassCodesForModal = useMemo(() => {
    const set = new Set();
    for (const k of classes) {
      if (k.angkatan_id !== classModalTargetCohortId) continue;
      if (classModalMode === 'edit' && k.id === editingClassId) continue;
      set.add(k.kode_kelas);
    }
    return set;
  }, [classModalMode, classModalTargetCohortId, classes, editingClassId]);

  const kodeKelasSegmentOptions = useMemo(
    () =>
      KODE_KELAS_OPTIONS.map((k) => {
        const used = usedClassCodesForModal.has(k);
        return {
          value: k,
          label: k,
          disabled: used,
          title: used ? `Kelas ${k} sudah ada pada angkatan ini` : undefined,
        };
      }),
    [usedClassCodesForModal],
  );

  const allClassCodesUsed =
    classModalMode === 'create' &&
    usedClassCodesForModal.size >= KODE_KELAS_OPTIONS.length;

  const periodBeforeCohort = Boolean(
    selectedPeriod &&
      classModalTargetCohort &&
      selectedPeriod.tahun_mulai < classModalTargetCohort.tahun_masuk,
  );

  const fixedCohortSemester = useMemo(() => {
    const otherClasses = classes.filter(
      (k) =>
        k.angkatan_id === classModalTargetCohortId &&
        (classModalMode !== 'edit' || k.id !== editingClassId),
    );
    return otherClasses[0]?.semester_studi ?? null;
  }, [classModalMode, classModalTargetCohortId, classes, editingClassId]);

  // Keep class modal form synced when cohort changes inside the modal
  useEffect(() => {
    if (!classModalOpen || !classModalTargetCohortId) return;
    const nextAvailableCode =
      KODE_KELAS_OPTIONS.find((c) => !usedClassCodesForModal.has(c)) || 'A';

    setClassForm((prev) => {
      const validSemester = fixedCohortSemester
        ? fixedCohortSemester
        : allowedSemesters.includes(Number(prev.semester_studi))
          ? Number(prev.semester_studi)
          : allowedSemesters[0];
      const validCode = usedClassCodesForModal.has(prev.kode_kelas)
        ? nextAvailableCode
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
  }, [
    allowedSemesters,
    classModalOpen,
    classModalTargetCohortId,
    fixedCohortSemester,
    usedClassCodesForModal,
  ]);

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

  const handleCohortChange = (cohortId) => {
    setSelectedCohortId(cohortId);
    setRandomPreview(null);
    setManualSelectedIds([]);
    setRosterClassFilter('ALL');
  };

  const openCohortCreateModal = () => {
    setError('');
    setFeedback('');
    setConfirmDelete(null);
    setCohortModalError('');
    setEditingCohortId('');
    setCohortForm({
      tahun_masuk: new Date().getFullYear(),
      kurikulum_id: activeCurricula[0]?.id || '',
    });
    setCohortModalMode('create');
  };

  const openCohortEditModal = (cohort) => {
    setError('');
    setFeedback('');
    setConfirmDelete(null);
    setCohortModalError('');
    setEditingCohortId(cohort.id);
    setCohortForm({
      tahun_masuk: cohort.tahun_masuk,
      kurikulum_id: cohort.kurikulum_id,
    });
    setCohortModalMode('edit');
  };

  const closeCohortModal = () => {
    if (busyKey === 'cohort-submit') return;
    setCohortModalMode('');
    setEditingCohortId('');
    setCohortModalError('');
  };

  const openClassCreateModal = () => {
    setError('');
    setFeedback('');
    setConfirmDelete(null);
    setClassModalError('');
    setEditingClassId('');
    const targetId = selectedCohortId || cohorts[0]?.id || '';
    const existing = classes.filter((k) => k.angkatan_id === targetId);
    const used = new Set(existing.map((k) => k.kode_kelas));
    const nextCode = KODE_KELAS_OPTIONS.find((c) => !used.has(c)) || 'A';
    const nextSem = existing[0]?.semester_studi ?? allowedSemesters[0];
    setClassForm({
      angkatan_id: targetId,
      kode_kelas: nextCode,
      semester_studi: nextSem,
    });
    setClassModalMode('create');
  };

  const openClassEditModal = (klass) => {
    setError('');
    setFeedback('');
    setConfirmDelete(null);
    setClassModalError('');
    setEditingClassId(klass.id);
    setClassForm({
      angkatan_id: klass.angkatan_id,
      kode_kelas: klass.kode_kelas,
      semester_studi: klass.semester_studi,
    });
    setClassModalMode('edit');
  };

  const closeClassModal = () => {
    if (busyKey === 'class-submit') return;
    setClassModalMode('');
    setEditingClassId('');
    setClassModalError('');
  };

  const handleCohortSubmit = async (e) => {
    e.preventDefault();
    setCohortModalError('');
    setError('');
    setFeedback('');
    setBusyKey('cohort-submit');
    try {
      if (cohortModalMode === 'create') {
        const created = await createAngkatan(cohortForm);
        setCohortModalMode('');
        setEditingCohortId('');
        setFeedback(`Angkatan ${created.tahun_masuk} berhasil ditambahkan.`);
        await loadBaseData();
        setSelectedCohortId(created.id);
      } else {
        const updated = await updateAngkatan(editingCohortId, cohortForm);
        setCohortModalMode('');
        setEditingCohortId('');
        setFeedback(`Angkatan ${updated.tahun_masuk} berhasil diperbarui.`);
        await loadBaseData();
      }
    } catch (err) {
      setCohortModalError(
        err.message ||
          (cohortModalMode === 'create'
            ? 'Gagal menambah angkatan.'
            : 'Gagal memperbarui angkatan.'),
      );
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
      setConfirmDelete(null);
      setFeedback(`Angkatan ${cohort.tahun_masuk} dihapus.`);
      await loadBaseData();
    } catch (err) {
      setError(err.message || 'Gagal menghapus angkatan.');
    } finally {
      setBusyKey('');
    }
  };

  const handleClassSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPeriodId) return;
    setClassModalError('');
    setError('');
    setFeedback('');
    setBusyKey('class-submit');
    try {
      if (classModalMode === 'create') {
        const created = await createKelasPeriode(selectedPeriodId, classForm);
        setClassModalMode('');
        setEditingClassId('');
        setFeedback(`Kelas ${created.label} berhasil dibuat.`);
      } else {
        const updated = await updateKelasPeriode(
          selectedPeriodId,
          editingClassId,
          {
            kode_kelas: classForm.kode_kelas,
            semester_studi: Number(classForm.semester_studi),
          },
        );
        setClassModalMode('');
        setEditingClassId('');
        setFeedback(`Kelas ${updated.label} berhasil diperbarui.`);
      }
      await loadBaseData();
    } catch (err) {
      setClassModalError(
        err.message ||
          (classModalMode === 'create'
            ? 'Gagal menambah kelas.'
            : 'Gagal memperbarui kelas.'),
      );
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
      setConfirmDelete(null);
      setFeedback(`Kelas ${klass.label} dihapus.`);
      await loadBaseData();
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
      await Promise.all([
        loadBaseData(),
        loadCohortStudents(selectedCohortId),
      ]);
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
      await loadBaseData();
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

    // Account for Nonaktif roster entries even during all_active redistribution
    const existingCountsByClass =
      randomScope === 'all_active'
        ? Object.fromEntries(
            targetClasses.map((k) => [
              k.id,
              rosterCountsByClass[k.id]?.Nonaktif || 0,
            ]),
          )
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

  const uncheckedClassesDuringRedistribute = useMemo(() => {
    if (randomScope !== 'all_active') return [];
    return cohortClasses.filter((k) => !randomClassIds.includes(k.id));
  }, [cohortClasses, randomClassIds, randomScope]);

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
      await loadBaseData();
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
      await loadBaseData();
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
      setConfirmDelete(null);
      setFeedback('Mahasiswa dikeluarkan dari roster periode.');
      await loadBaseData();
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
        if (!stu) return false;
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
  const cohortModalCurricula = useMemo(() => {
    if (cohortModalMode !== 'edit') return activeCurricula;
    const current = curriculumById[cohortForm.kurikulum_id];
    if (!current || activeCurricula.some((c) => c.id === current.id)) {
      return activeCurricula;
    }
    return [current, ...activeCurricula];
  }, [activeCurricula, cohortForm.kurikulum_id, cohortModalMode, curriculumById]);

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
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

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={
              !selectedPeriod || isPeriodLocked || cohorts.length === 0
            }
            onClick={openClassCreateModal}
            className="h-[40px] px-4 rounded-[10px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[13px] font-semibold text-[#15333A] inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <PlusIcon />
            <span>Tambah Kelas</span>
          </button>

          <NeuActionButton
            onClick={openCohortCreateModal}
            disabled={activeCurricula.length === 0}
          >
            Tambah Angkatan
          </NeuActionButton>
        </div>
      </div>

      <LockedPeriodBanner period={selectedPeriod} />

      {/* 3 Kartu Ringkas KPI Glassmorphism — seluruhnya konsisten cakupan prodi/periode */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Total Angkatan
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loadingBase ? '…' : cohorts.length}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Angkatan terdaftar pada prodi
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Kelas Periode Ini
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loadingBase ? '…' : sortedAllClasses.length}
          </div>
          <span className="relative text-[12px] text-[#566B70] truncate">
            {selectedPeriod
              ? `${selectedPeriod.tahun_akademik} ${selectedPeriod.semester}`
              : 'Pilih periode di topbar'}
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Roster Periode Ini
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loadingBase ? '…' : periodRosterSummary.total}
          </div>
          <span className="relative text-[12px] text-[#566B70] tabular-nums">
            {periodRosterSummary.aktif} Aktif · {periodRosterSummary.nonaktif}{' '}
            Nonaktif
          </span>
        </div>
      </div>

      <UnderlineTabs
        ariaLabel="Bagian Angkatan & Roster"
        value={pageTab}
        onChange={setPageTab}
        options={PAGE_TABS}
      />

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

      {loadingBase ? (
        <LoadingSkeleton variant="table" />
      ) : pageTab === 'struktur' ? (
        /* Tab 2: Angkatan & Kelas (2 kolom responsif) */
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
          {/* Kartu Angkatan & Versi Kurikulum */}
          <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
            <div>
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                Angkatan &amp; Versi Kurikulum
              </h2>
              <p className="text-[12px] text-[#566B70] mt-0.5">
                Setiap angkatan tertaut ke versi kurikulum Aktif; kurikulum
                dibekukan setelah paket MK diterapkan.
              </p>
            </div>

            <div className="divide-y divide-[#EFECE4]">
              {cohorts.length === 0 ? (
                <p className="py-4 text-[13px] text-[#566B70]">
                  Belum ada angkatan. Klik <strong>Tambah Angkatan</strong> di
                  kanan atas untuk memulai.
                </p>
              ) : (
                cohorts.map((cohort) => {
                  const isConfirming =
                    confirmDelete?.type === 'cohort' &&
                    confirmDelete.id === cohort.id;
                  const classCount = classes.filter(
                    (k) => k.angkatan_id === cohort.id,
                  ).length;
                  return (
                    <div key={cohort.id} className="py-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14px] font-semibold text-[#15333A]">
                              Angkatan {cohort.tahun_masuk}
                            </span>
                            {selectedPeriod && (
                              <span className="px-2 py-0.5 rounded-full bg-[#FAF8F3] border border-[#E4DFD4] text-[11px] font-medium text-[#566B70]">
                                {classCount} kelas
                              </span>
                            )}
                          </div>
                          <span className="text-[12.5px] text-[#566B70] truncate">
                            {curriculumById[cohort.kurikulum_id]?.nama || '—'}
                          </span>
                        </div>

                        <div className="inline-flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            title={`Edit Angkatan ${cohort.tahun_masuk}`}
                            aria-label={`Edit Angkatan ${cohort.tahun_masuk}`}
                            disabled={busyKey === cohort.id}
                            onClick={() => openCohortEditModal(cohort)}
                            className="w-[32px] h-[32px] rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[#566B70] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                          >
                            <PencilIcon />
                          </button>
                          <button
                            type="button"
                            title={`Hapus Angkatan ${cohort.tahun_masuk}`}
                            aria-label={`Hapus Angkatan ${cohort.tahun_masuk}`}
                            disabled={busyKey === cohort.id}
                            onClick={() =>
                              setConfirmDelete(
                                isConfirming
                                  ? null
                                  : { type: 'cohort', id: cohort.id },
                              )
                            }
                            className={[
                              'w-[32px] h-[32px] rounded-[7px] border inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50',
                              isConfirming
                                ? 'border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]'
                                : 'border-transparent hover:border-[#FECDCA] hover:bg-[#FEF3F2] text-[#7A8C90] hover:text-[#B42318]',
                            ].join(' ')}
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </div>

                      {isConfirming && (
                        <div className="rounded-[9px] bg-[#FEF3F2] border border-[#FECDCA] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[12px] text-[#912018]">
                            Hapus <strong>Angkatan {cohort.tahun_masuk}</strong>?
                            Angkatan dengan mahasiswa/kelas aktif ditolak sistem.
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={busyKey === cohort.id}
                              onClick={() => setConfirmDelete(null)}
                              className="h-[28px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] font-medium text-[#334B51] cursor-pointer"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === cohort.id}
                              onClick={() => handleDeleteCohort(cohort)}
                              className="h-[28px] px-2.5 rounded-[7px] bg-[#B42318] hover:bg-[#912018] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-60"
                            >
                              {busyKey === cohort.id
                                ? 'Menghapus...'
                                : 'Ya, Hapus'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Kartu Kelas pada Periode Terpilih */}
          <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
            <div>
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                Kelas pada Periode Terpilih
              </h2>
              <p className="text-[12px] text-[#566B70] mt-0.5">
                {selectedPeriod
                  ? `${selectedPeriod.tahun_akademik} ${selectedPeriod.semester} (${selectedPeriod.status})`
                  : 'Pilih periode akademik di topbar terlebih dahulu.'}
              </p>
            </div>

            {selectedPeriod && (
              <div className="divide-y divide-[#EFECE4]">
                {sortedAllClasses.length === 0 ? (
                  <p className="py-4 text-[13px] text-[#566B70]">
                    Belum ada kelas pada periode ini. Klik{' '}
                    <strong>Tambah Kelas</strong> di kanan atas.
                  </p>
                ) : (
                  sortedAllClasses.map((klass) => {
                    const counts = rosterCountsByClass[klass.id] || {
                      Aktif: 0,
                      Nonaktif: 0,
                      total: 0,
                    };
                    const isConfirming =
                      confirmDelete?.type === 'class' &&
                      confirmDelete.id === klass.id;
                    return (
                      <div key={klass.id} className="py-3 flex flex-col gap-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-[14px] font-semibold text-[#15333A]">
                              {klass.label}
                            </span>
                            <span className="text-[12.5px] text-[#566B70]">
                              Angkatan{' '}
                              {cohortById[klass.angkatan_id]?.tahun_masuk ?? '—'}{' '}
                              · Smt {klass.semester_studi}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#E6F2EE] text-[11px] font-semibold text-[#1A5C4D]">
                              {counts.Aktif} Aktif
                            </span>
                            {counts.Nonaktif > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-[#F3EFE6] text-[11px] font-medium text-[#566B70]">
                                {counts.Nonaktif} Nonaktif
                              </span>
                            )}
                          </div>

                          <div className="inline-flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              title={`Edit kelas ${klass.label}`}
                              aria-label={`Edit kelas ${klass.label}`}
                              disabled={isPeriodLocked || busyKey === klass.id}
                              onClick={() => openClassEditModal(klass)}
                              className="w-[32px] h-[32px] rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[#566B70] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                            >
                              <PencilIcon />
                            </button>
                            <button
                              type="button"
                              title={`Hapus kelas ${klass.label}`}
                              aria-label={`Hapus kelas ${klass.label}`}
                              disabled={isPeriodLocked || busyKey === klass.id}
                              onClick={() =>
                                setConfirmDelete(
                                  isConfirming
                                    ? null
                                    : { type: 'class', id: klass.id },
                                )
                              }
                              className={[
                                'w-[32px] h-[32px] rounded-[7px] border inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50',
                                isConfirming
                                  ? 'border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]'
                                  : 'border-transparent hover:border-[#FECDCA] hover:bg-[#FEF3F2] text-[#7A8C90] hover:text-[#B42318]',
                              ].join(' ')}
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        </div>

                        {isConfirming && (
                          <div className="rounded-[9px] bg-[#FEF3F2] border border-[#FECDCA] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[12px] text-[#912018]">
                              Hapus kelas <strong>{klass.label}</strong> dari
                              periode ini?
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busyKey === klass.id}
                                onClick={() => setConfirmDelete(null)}
                                className="h-[28px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] font-medium text-[#334B51] cursor-pointer"
                              >
                                Batal
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === klass.id}
                                onClick={() => handleDeleteClass(klass)}
                                className="h-[28px] px-2.5 rounded-[7px] bg-[#B42318] hover:bg-[#912018] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-60"
                              >
                                {busyKey === klass.id
                                  ? 'Menghapus...'
                                  : 'Ya, Hapus'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Tab 1 (Default): Roster & Penempatan */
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

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 text-[12px]">
                <span className="px-2.5 py-1 rounded-full bg-[#FAF8F3] border border-[#E4DFD4] text-[#334B51] tabular-nums">
                  {loadingStudents ? '…' : `${students.length} mahasiswa`}
                </span>
                {selectedPeriod && unplacedActiveStudents.length > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-[#F7EAE1] border border-[#E8B899] text-[#9A4213] tabular-nums">
                    {unplacedActiveStudents.length} belum ditempatkan
                  </span>
                )}
              </div>

              <select
                aria-label="Pilih angkatan mahasiswa"
                value={selectedCohortId}
                onChange={(e) => handleCohortChange(e.target.value)}
                disabled={cohorts.length === 0}
                className="loka-field h-[36px] px-3 text-[12.5px] font-medium text-[#15333A]"
              >
                {cohorts.length === 0 ? (
                  <option value="">Belum ada angkatan</option>
                ) : (
                  cohorts.map((c) => (
                    <option key={c.id} value={c.id}>
                      Angkatan {c.tahun_masuk}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Tautkan Akun Mahasiswa Belum Terhubung (kompak saat 0) */}
          {unlinkedUsers.length === 0 ? (
            <div className="rounded-[9px] bg-[#FAF8F3] border border-[#E4DFD4] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#566B70]">
              <span>
                Semua akun Mahasiswa aktif sudah terhubung ke angkatan.
              </span>
              <Link
                to="/admin/pengguna"
                className="font-semibold text-[#15333A] hover:underline shrink-0"
              >
                Kelola akun di Manajemen Pengguna →
              </Link>
            </div>
          ) : (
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
                <select
                  id="link-student-select"
                  value={linkUserId}
                  onChange={(e) => setLinkUserId(e.target.value)}
                  className="loka-field h-[38px] px-3 text-[13px] text-[#15333A]"
                >
                  <option value="">
                    Pilih akun Mahasiswa belum berangkatan (
                    {unlinkedUsers.length})
                  </option>
                  {unlinkedUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nim_nidn} · {u.nama} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={
                  busyKey === 'link-student' || !selectedCohortId || !linkUserId
                }
                className="h-[38px] px-4 rounded-[8px] bg-[#15333A] hover:bg-[#193A40] text-white text-[12.5px] font-medium cursor-pointer disabled:opacity-50"
              >
                + Tautkan ke Angkatan
              </button>
            </form>
          )}

          {/* Toolkit Pembagian Kelas Cepat */}
          {selectedPeriod && !isPeriodLocked && (
            <div className="rounded-[10px] border border-[#E4DFD4] overflow-hidden">
              <div className="bg-[#FAF8F3] border-b border-[#E4DFD4] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                <SegmentedControl
                  ariaLabel="Mode penempatan kelas"
                  variant="light"
                  size="sm"
                  value={assignTab}
                  onChange={setAssignTab}
                  options={assignTabOptions}
                />
                <span className="text-[11.5px] text-[#566B70]">
                  Satu klik simpan untuk banyak mahasiswa sekaligus
                </span>
              </div>

              {cohortClasses.length === 0 ? (
                <div className="p-4 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#566B70]">
                  <span>
                    Belum ada kelas reguler (A–E) untuk{' '}
                    {selectedCohort
                      ? `Angkatan ${selectedCohort.tahun_masuk}`
                      : 'angkatan terpilih'}{' '}
                    pada periode ini.
                  </span>
                  <button
                    type="button"
                    onClick={openClassCreateModal}
                    disabled={cohorts.length === 0}
                    className="h-[32px] px-3 rounded-[8px] border border-[#E4DFD4] bg-white hover:border-[#15333A] text-[12px] font-semibold text-[#15333A] cursor-pointer"
                  >
                    + Tambah Kelas
                  </button>
                </div>
              ) : assignTab === 'random' ? (
                <div className="p-4 flex flex-col gap-4">
                  <div className="grid grid-cols-1 xl:grid-cols-[1fr_auto_auto] gap-4 items-start">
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
                                'h-[34px] px-3 rounded-[8px] text-[12px] font-medium border transition-colors cursor-pointer',
                                checked
                                  ? 'bg-[#E6F2EE] border-[#1A5C4D]/50 text-[#15333A]'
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
                      <span className="text-[12px] font-medium text-[#334B51]">
                        Sumber mahasiswa
                      </span>
                      <SegmentedControl
                        ariaLabel="Sumber mahasiswa pembagian acak"
                        variant="light"
                        size="sm"
                        value={randomScope}
                        onChange={(val) => {
                          setRandomPreview(null);
                          setRandomScope(val);
                        }}
                        options={randomScopeOptions}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <span className="text-[12px] font-medium text-[#334B51]">
                        Metode distribusi
                      </span>
                      <SegmentedControl
                        ariaLabel="Metode distribusi"
                        variant="light"
                        size="sm"
                        value={randomMode}
                        onChange={(val) => {
                          setRandomPreview(null);
                          setRandomMode(val);
                        }}
                        options={RANDOM_MODE_OPTIONS}
                      />
                    </div>
                  </div>

                  {uncheckedClassesDuringRedistribute.length > 0 && (
                    <div className="rounded-[9px] bg-[#F7EAE1] border border-[#E8B899] px-3.5 py-2 text-[12px] text-[#9A4213]">
                      Mode <strong>Acak ulang aktif</strong> akan memindahkan
                      seluruh mahasiswa aktif ke kelas yang dicentang saja. Kelas{' '}
                      <strong>
                        {uncheckedClassesDuringRedistribute
                          .map((k) => k.label)
                          .join(', ')}
                      </strong>{' '}
                      tidak akan menerima mahasiswa aktif.
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={busyKey === 'bulk-roster' || loadingStudents}
                      onClick={handleGenerateRandomPreview}
                      className="h-[36px] px-4 rounded-[8px] bg-[#15333A] hover:bg-[#193A40] text-white text-[12px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      {randomPreview
                        ? 'Acak Ulang Preview'
                        : 'Acak & Preview'}
                    </button>

                    {randomPreview && (
                      <>
                        <button
                          type="button"
                          disabled={busyKey === 'bulk-roster'}
                          onClick={handleApplyRandomPreview}
                          className="h-[36px] px-4 rounded-[8px] bg-[#CC6E38] hover:bg-[#B85E2B] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {busyKey === 'bulk-roster'
                            ? 'Menyimpan...'
                            : `Terapkan Pembagian (${randomPreview.assignments.length} mhs)`}
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === 'bulk-roster'}
                          onClick={() => setRandomPreview(null)}
                          className="h-[36px] px-3 rounded-[8px] border border-[#E4DFD4] text-[12px] text-[#566B70] hover:bg-[#FAF8F3] cursor-pointer"
                        >
                          Batal
                        </button>
                      </>
                    )}
                  </div>

                  {randomPreview && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                      {randomPreview.perClass.map(
                        ({ klass, items, finalCount }) => (
                          <div
                            key={klass.id}
                            className="rounded-[9px] bg-[#FAF8F3] border border-[#E4DFD4] p-3 flex flex-col gap-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-semibold text-[#15333A]">
                                {klass.label}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-[#E6F2EE] text-[11px] font-semibold text-[#1A5C4D] tabular-nums">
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
                        ),
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <form
                  onSubmit={handleApplyManualBulk}
                  className="p-4 flex flex-col gap-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-[1fr_220px_auto] gap-3 items-end">
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[12px] font-medium text-[#334B51]">
                        Cari mahasiswa belum ditempatkan
                      </span>
                      <SearchInput
                        value={manualQuery}
                        onChange={setManualQuery}
                        placeholder="Filter NIM atau nama..."
                        ariaLabel="Filter NIM atau nama mahasiswa belum ditempatkan"
                        className="w-full"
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
                        className="loka-field h-[36px] px-3 text-[12.5px] text-[#15333A]"
                      >
                        {cohortClasses.map((k) => (
                          <option key={k.id} value={k.id}>
                            {k.label} (terisi{' '}
                            {rosterCountsByClass[k.id]?.total || 0})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <span className="text-[12px] font-medium text-[#334B51]">
                        Status
                      </span>
                      <SegmentedControl
                        ariaLabel="Status penempatan manual"
                        variant="light"
                        size="sm"
                        value={manualStatus}
                        onChange={(val) => {
                          setManualStatus(val);
                          setManualSelectedIds([]);
                        }}
                        options={STATUS_SEGMENT_OPTIONS}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                      <button
                        type="button"
                        onClick={() => handleQuickSelectManual('ALL')}
                        className="h-[28px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-[#FAF8F3] hover:bg-[#EFECE4] text-[#15333A] cursor-pointer"
                      >
                        Pilih semua ({filteredManualStudents.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickSelectManual(10)}
                        className="h-[28px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-[#FAF8F3] hover:bg-[#EFECE4] text-[#15333A] cursor-pointer"
                      >
                        10 pertama
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickSelectManual(30)}
                        className="h-[28px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-[#FAF8F3] hover:bg-[#EFECE4] text-[#15333A] cursor-pointer"
                      >
                        30 pertama
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickSelectManual(0)}
                        className="h-[28px] px-2.5 rounded-[7px] border border-[#E4DFD4] text-[#566B70] hover:bg-[#FAF8F3] cursor-pointer"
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
                      className="h-[36px] px-4 rounded-[8px] bg-[#15333A] hover:bg-[#193A40] text-white text-[12px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      {busyKey === 'bulk-roster'
                        ? 'Menyimpan...'
                        : `Tempatkan ${manualSelectedIds.length} Mahasiswa ke ${classById[manualClassId]?.label || 'Kelas'}`}
                    </button>
                  </div>

                  <div className="max-h-[220px] overflow-y-auto rounded-[8px] border border-[#E4DFD4] divide-y divide-[#EFECE4]">
                    {filteredManualStudents.length === 0 ? (
                      <p className="p-3 text-[12.5px] text-[#566B70]">
                        Tidak ada mahasiswa yang cocok atau semua mahasiswa
                        sudah ditempatkan.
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
                                onChange={() =>
                                  handleToggleManualStudent(stu.id)
                                }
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
              <div className="overflow-x-auto max-w-full">
                <SegmentedControl
                  ariaLabel="Filter kelas roster"
                  variant="light"
                  size="sm"
                  value={rosterClassFilter}
                  onChange={setRosterClassFilter}
                  options={rosterClassFilterOptions}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <SegmentedControl
                  ariaLabel="Filter status roster"
                  variant="light"
                  size="sm"
                  value={rosterStatusFilter}
                  onChange={setRosterStatusFilter}
                  options={ROSTER_STATUS_FILTER_OPTIONS}
                />
                <SearchInput
                  value={rosterSearch}
                  onChange={setRosterSearch}
                  placeholder="Cari NIM / nama..."
                  ariaLabel="Cari mahasiswa di roster"
                  className="w-[210px]"
                />
              </div>
            </div>

            {loadingStudents ? (
              <LoadingSkeleton variant="table" />
            ) : (
              <div className="overflow-x-auto border border-[#E4DFD4] rounded-[10px]">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#FAF8F3] border-b border-[#E4DFD4] text-[11.5px] font-semibold text-[#566B70]">
                      <th className="py-2.5 pl-4 pr-2 w-12">No</th>
                      <th className="py-2.5 px-3">NIM</th>
                      <th className="py-2.5 px-3">Nama Mahasiswa</th>
                      <th className="py-2.5 px-3">Kelas</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 pl-3 pr-4 text-right w-16">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4]">
                    {filteredRoster.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-6 px-4 text-center text-[13px] text-[#566B70]"
                        >
                          {cohortRoster.length === 0
                            ? 'Belum ada mahasiswa angkatan ini pada roster periode.'
                            : 'Tidak ada data roster sesuai filter.'}
                        </td>
                      </tr>
                    ) : (
                      filteredRoster.map((entry, idx) => {
                        const student = studentById[entry.mahasiswa_id];
                        const rowBusy =
                          isPeriodLocked ||
                          busyKey === entry.id ||
                          busyKey === 'bulk-roster';
                        const isConfirming =
                          confirmDelete?.type === 'roster' &&
                          confirmDelete.id === entry.id;
                        return (
                          <Fragment key={entry.id}>
                            <tr className="hover:bg-[#FAF8F3]/60">
                              <td className="py-2.5 pl-4 pr-2 text-[#566B70] tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-[12px] text-[#566B70] whitespace-nowrap">
                                {student?.nim_nidn || '—'}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-[#15333A]">
                                {student?.nama || '—'}
                              </td>
                              <td className="py-2.5 px-3">
                                <select
                                  aria-label={`Edit kelas ${student?.nama || 'mahasiswa'}`}
                                  value={entry.kelas_periode_id}
                                  disabled={rowBusy}
                                  onChange={(e) =>
                                    handleRosterClassChange(
                                      entry,
                                      e.target.value,
                                    )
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
                              <td className="py-2.5 px-3">
                                <select
                                  aria-label={`Edit status ${student?.nama || 'mahasiswa'}`}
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
                              <td className="py-2.5 pl-3 pr-4 text-right">
                                <button
                                  type="button"
                                  title="Keluarkan dari roster"
                                  aria-label={`Keluarkan ${student?.nama || 'mahasiswa'} dari roster`}
                                  disabled={rowBusy}
                                  onClick={() =>
                                    setConfirmDelete(
                                      isConfirming
                                        ? null
                                        : { type: 'roster', id: entry.id },
                                    )
                                  }
                                  className={[
                                    'w-[32px] h-[32px] rounded-[7px] border inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50',
                                    isConfirming
                                      ? 'border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]'
                                      : 'border-transparent hover:border-[#FECDCA] hover:bg-[#FEF3F2] text-[#7A8C90] hover:text-[#B42318]',
                                  ].join(' ')}
                                >
                                  <TrashIcon />
                                </button>
                              </td>
                            </tr>
                            {isConfirming && (
                              <tr className="bg-[#FEF3F2]/80">
                                <td colSpan={6} className="py-2.5 px-4">
                                  <div className="flex flex-wrap items-center justify-between gap-3">
                                    <span className="text-[12.5px] text-[#912018]">
                                      Keluarkan{' '}
                                      <strong>
                                        {student?.nama || 'mahasiswa ini'}
                                      </strong>{' '}
                                      dari roster periode ini?
                                    </span>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        type="button"
                                        disabled={rowBusy}
                                        onClick={() => setConfirmDelete(null)}
                                        className="h-[28px] px-3 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] font-medium text-[#334B51] cursor-pointer"
                                      >
                                        Batal
                                      </button>
                                      <button
                                        type="button"
                                        disabled={rowBusy}
                                        onClick={() =>
                                          handleDeleteRoster(entry)
                                        }
                                        className="h-[28px] px-3 rounded-[7px] bg-[#B42318] hover:bg-[#912018] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-60"
                                      >
                                        {busyKey === entry.id
                                          ? 'Mengeluarkan...'
                                          : 'Ya, Keluarkan'}
                                      </button>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Modal Tambah / Edit Angkatan */}
      {cohortModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-angkatan-title"
          onClick={closeCohortModal}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] max-h-[90vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-angkatan-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  {cohortModalMode === 'create'
                    ? 'Tambah Angkatan Baru'
                    : 'Edit Angkatan'}
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-1">
                  {cohortModalMode === 'create'
                    ? 'Tautkan angkatan masuk mahasiswa ke versi kurikulum berstatus Aktif.'
                    : 'Tahun masuk dibekukan setelah memiliki mahasiswa/kelas; kurikulum dibekukan setelah paket diterapkan.'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup"
                disabled={busyKey === 'cohort-submit'}
                onClick={closeCohortModal}
                className="w-7 h-7 rounded-[7px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            {cohortModalError && (
              <div
                role="alert"
                className="rounded-[9px] bg-[#F7EAE1] border border-[#E8B899] px-3.5 py-2.5 text-[12.5px] text-[#9A4213]"
              >
                {cohortModalError}
              </div>
            )}

            <form onSubmit={handleCohortSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cohort-year"
                  className="text-[12.5px] font-medium text-[#15333A]"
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
                  className="loka-field h-[40px] px-3 text-[13.5px] text-[#15333A]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cohort-kurikulum"
                  className="text-[12.5px] font-medium text-[#15333A]"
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
                  className="loka-field h-[40px] px-3 text-[13.5px] text-[#15333A]"
                >
                  {cohortModalCurricula.length === 0 ? (
                    <option value="">Belum ada kurikulum Aktif</option>
                  ) : (
                    cohortModalCurricula.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nama} ({c.kode_kurikulum})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={busyKey === 'cohort-submit'}
                  onClick={closeCohortModal}
                  className="h-[38px] px-4 rounded-[8px] border border-[#E4DFD4] bg-white text-[13px] font-medium text-[#334B51] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    busyKey === 'cohort-submit' ||
                    cohortModalCurricula.length === 0
                  }
                  className="loka-glass-btn-green h-[38px] px-4 rounded-[9px] text-[13px] font-semibold cursor-pointer"
                >
                  {busyKey === 'cohort-submit'
                    ? 'Menyimpan...'
                    : cohortModalMode === 'create'
                      ? 'Simpan Angkatan'
                      : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Kelas Periode */}
      {classModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-kelas-title"
          onClick={closeClassModal}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] max-h-[90vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-kelas-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  {classModalMode === 'create'
                    ? 'Tambah Kelas Reguler'
                    : 'Edit Kelas Reguler'}
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-1">
                  {classModalMode === 'create'
                    ? 'Tambahkan kelas reguler (A–E) pada periode '
                    : 'Perbarui huruf atau semester kelas pada periode '}
                  <strong>
                    {selectedPeriod?.tahun_akademik} {selectedPeriod?.semester}
                  </strong>
                  .
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup"
                disabled={busyKey === 'class-submit'}
                onClick={closeClassModal}
                className="w-7 h-7 rounded-[7px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            {classModalError && (
              <div
                role="alert"
                className="rounded-[9px] bg-[#F7EAE1] border border-[#E8B899] px-3.5 py-2.5 text-[12.5px] text-[#9A4213]"
              >
                {classModalError}
              </div>
            )}

            {periodBeforeCohort && (
              <div className="rounded-[9px] bg-[#F7EAE1] border border-[#E8B899] px-3.5 py-2.5 text-[12.5px] text-[#9A4213]">
                Periode {selectedPeriod?.tahun_akademik} mendahului tahun masuk
                Angkatan {classModalTargetCohort?.tahun_masuk}. Pilih periode
                atau angkatan lain.
              </div>
            )}

            {allClassCodesUsed && !periodBeforeCohort && (
              <div className="rounded-[9px] bg-[#FAF8F3] border border-[#E4DFD4] px-3.5 py-2.5 text-[12.5px] text-[#566B70]">
                Seluruh kelas reguler (A–E) untuk Angkatan{' '}
                <strong>{classModalTargetCohort?.tahun_masuk}</strong> sudah
                terbuat pada periode ini.
              </div>
            )}

            <form onSubmit={handleClassSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="class-cohort"
                  className="text-[12.5px] font-medium text-[#15333A]"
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
                  disabled={
                    classModalMode === 'edit' ||
                    isPeriodLocked ||
                    busyKey === 'class-submit'
                  }
                  className="loka-field h-[40px] px-3 text-[13.5px] text-[#15333A] disabled:opacity-60"
                >
                  {cohorts.map((c) => (
                    <option key={c.id} value={c.id}>
                      Angkatan {c.tahun_masuk}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-medium text-[#15333A]">
                  Huruf kelas
                </span>
                <SegmentedControl
                  ariaLabel="Pilih huruf kelas"
                  variant="light"
                  fullWidth
                  disabled={
                    isPeriodLocked ||
                    busyKey === 'class-submit' ||
                    allClassCodesUsed
                  }
                  value={classForm.kode_kelas}
                  onChange={(kode) =>
                    setClassForm((prev) => ({
                      ...prev,
                      kode_kelas: kode,
                    }))
                  }
                  options={kodeKelasSegmentOptions}
                />
                {usedClassCodesForModal.size > 0 && !allClassCodesUsed && (
                  <span className="text-[11.5px] text-[#566B70]">
                    Huruf redup sudah terpakai pada angkatan &amp; periode ini.
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="class-semester"
                  className="text-[12.5px] font-medium text-[#15333A]"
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
                  disabled={
                    isPeriodLocked ||
                    fixedCohortSemester !== null ||
                    busyKey === 'class-submit'
                  }
                  className="loka-field h-[40px] px-3 text-[13.5px] text-[#15333A] disabled:opacity-60"
                >
                  {allowedSemesters.map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
                {fixedCohortSemester !== null && (
                  <span className="text-[11.5px] text-[#566B70]">
                    Mengikuti semester studi kelas lain pada angkatan &amp;
                    periode ini (Semester {fixedCohortSemester}).
                  </span>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={busyKey === 'class-submit'}
                  onClick={closeClassModal}
                  className="h-[38px] px-4 rounded-[8px] border border-[#E4DFD4] bg-white text-[13px] font-medium text-[#334B51] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    isPeriodLocked ||
                    busyKey === 'class-submit' ||
                    cohorts.length === 0 ||
                    allClassCodesUsed ||
                    periodBeforeCohort
                  }
                  className="loka-glass-btn-green h-[38px] px-4 rounded-[9px] text-[13px] font-semibold cursor-pointer"
                >
                  {busyKey === 'class-submit'
                    ? 'Menyimpan...'
                    : classModalMode === 'create'
                      ? 'Tambah Kelas'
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
