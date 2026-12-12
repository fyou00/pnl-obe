import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircleIcon,
  CloseIcon,
  GripIcon,
  PlusIcon,
  RotateCcwIcon,
} from '../../components/ui/ActionIcons.jsx';
import SearchInput from '../../components/ui/SearchInput.jsx';
import SegmentedControl from '../../components/ui/SegmentedControl.jsx';
import { useAdminWorkspace } from '../../context/AdminWorkspaceContext.jsx';
import {
  fetchAllPages,
  getMatriksMk,
  listCpl,
  listMataKuliah,
  listPaketMk,
  replaceMatriksMk,
} from '../../lib/adminApi.js';

const KATEGORI_FILTER_OPTIONS = [
  { value: '', label: 'Semua' },
  { value: 'S', label: 'S' },
  { value: 'KU', label: 'KU' },
  { value: 'P', label: 'P' },
  { value: 'KK', label: 'KK' },
];

function categoryBadgeClass(kategori) {
  if (kategori === 'S') return 'bg-[#EBF3F7] text-[#1E4D6B] border-[#C7DCE8]';
  if (kategori === 'P') return 'bg-[#E6F2EE] text-[#1A5C4D] border-[#C6DFD7]';
  if (kategori === 'KK') return 'bg-[#F7EAE1] text-[#9A4213] border-[#E8B899]';
  return 'bg-[#F3EFE6] text-[#566B70] border-[#DDD6C7]';
}

function curriculumStatusBadgeClass(status) {
  if (status === 'Aktif') return 'bg-[#E6F2EE] text-[#1A5C4D]';
  if (status === 'Draft') return 'bg-[#F7EAE1] text-[#B55824]';
  return 'bg-[#EFECE4] text-[#566B70]';
}

function sameIdOrder(a, b) {
  if (a.length !== b.length) return false;
  return a.every((id, idx) => id === b[idx]);
}

function workbenchCollisionDetection(args) {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    // Prefer specific child targets (assigned cards or bottom append zone) over outer section wrapper
    const specific = pointerCollisions.filter(
      (c) => c.id !== 'assigned-dropzone' && c.id !== 'bank-dropzone',
    );
    if (specific.length > 0) {
      return specific;
    }
    return pointerCollisions;
  }
  return closestCenter(args);
}

function getBankInsertPosition(event) {
  const { active, over } = event;
  if (!over) return 'after';
  const translated = active.rect.current.translated;
  const activeMidY = translated
    ? translated.top + translated.height / 2
    : null;
  const overMidY = over.rect.top + over.rect.height / 2;
  if (activeMidY !== null && activeMidY > overMidY) {
    return 'after';
  }
  return 'before';
}

function DashedDropZone({ isDraft, isOver, isDraggingFromBank, isEmpty }) {
  const { setNodeRef, isOver: isDirectlyOver } = useDroppable({
    id: 'assigned-append-zone',
    disabled: !isDraft,
    data: { container: 'assigned', append: true },
  });

  const activeHighlight = isDirectlyOver || isOver;

  return (
    <div
      ref={setNodeRef}
      className={[
        'relative rounded-[12px] p-5 flex flex-col items-center justify-center text-center gap-1.5 transition-all',
        isEmpty ? 'min-h-[210px]' : 'min-h-[82px]',
        activeHighlight
          ? 'bg-[#E6F2EE]/55'
          : isDraggingFromBank
            ? 'bg-[#FAF8F3]/95'
            : 'bg-[#FAF8F3]/65',
      ].join(' ')}
    >
      <svg
        aria-hidden="true"
        className={[
          'pointer-events-none absolute inset-0 w-full h-full transition-colors',
          activeHighlight
            ? 'text-[#1A5C4D]'
            : isDraggingFromBank
              ? 'text-[#15333A]'
              : 'text-[#BDB3A1]',
        ].join(' ')}
      >
        <rect
          x="1"
          y="1"
          rx="12"
          ry="12"
          fill="none"
          stroke="currentColor"
          strokeWidth={activeHighlight ? '1.8' : '1.4'}
          strokeDasharray="6 4"
          strokeLinecap="round"
          style={{ width: 'calc(100% - 2px)', height: 'calc(100% - 2px)' }}
        />
      </svg>

      <span
        className={[
          'relative text-[13px] font-semibold transition-colors',
          activeHighlight ? 'text-[#1A5C4D]' : 'text-[#15333A]',
        ].join(' ')}
      >
        {activeHighlight
          ? 'Lepaskan di sini untuk menempatkan di urutan terakhir'
          : isEmpty
            ? 'Drag CPL dari Bank CPL ke area ini'
            : 'Drag CPL lain ke sini untuk menambah di urutan terakhir'}
      </span>
      <span className="relative text-[12px] text-[#566B70]">
        {isEmpty
          ? 'Atau klik tombol + pada kartu di panel kanan. Urutan RPS dihitung otomatis (#1, #2, …).'
          : 'Tarik ikon ⋮⋮ pada kartu di atas untuk mengatur ulang urutan RPS.'}
      </span>
    </div>
  );
}

function SortableAssignedCard({
  cpl,
  index,
  isDraft,
  showInsertBefore,
  showInsertAfter,
  onRemove,
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: cpl.id,
    disabled: !isDraft,
    data: { container: 'assigned', cplId: cpl.id },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} className="relative">
      {showInsertBefore && (
        <div
          aria-hidden="true"
          className="h-[3px] rounded-full bg-[#1A5C4D] mb-2 transition-all"
        />
      )}

      <article
        className={[
          'group rounded-[11px] border bg-white p-3.5 flex items-start gap-3 transition-all',
          isDragging
            ? 'opacity-35 border-dashed border-[#1A5C4D] bg-[#E6F2EE]/40'
            : 'border-[#E4DFD4] hover:border-[#C9C1B2] shadow-[0_1px_2px_rgba(21,51,58,0.03)]',
        ].join(' ')}
      >
        {isDraft && (
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Drag untuk memindahkan ${cpl.kode_cpl}`}
            title="Drag untuk mengatur urutan RPS atau keluarkan ke Bank CPL"
            className="mt-0.5 w-6 h-7 rounded-[6px] text-[#9AA8AB] hover:text-[#15333A] hover:bg-[#FAF8F3] inline-flex items-center justify-center cursor-grab active:cursor-grabbing shrink-0 touch-none"
          >
            <GripIcon />
          </button>
        )}

        <span
          title={`Urutan RPS #${index + 1}`}
          className="mt-0.5 w-7 h-7 rounded-full bg-[#15333A] text-white text-[11.5px] font-bold tabular-nums inline-flex items-center justify-center shrink-0"
        >
          #{index + 1}
        </span>

        <div className="min-w-0 flex-1 flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13.5px] font-semibold text-[#15333A]">
              {cpl.kode_cpl}
            </span>
            <span
              className={[
                'inline-flex items-center h-5 px-2 rounded-full border text-[10.5px] font-semibold',
                categoryBadgeClass(cpl.kategori),
              ].join(' ')}
            >
              {cpl.kategori}
            </span>
            <span className="text-[11px] text-[#7A8C90]">
              {cpl.prodi_id === null ? 'Nasional' : 'Prodi'}
            </span>
          </div>
          <p className="text-[12.5px] leading-[18px] text-[#334B51]">
            {cpl.deskripsi}
          </p>
        </div>

        {isDraft && (
          <button
            type="button"
            title={`Keluarkan ${cpl.kode_cpl}`}
            aria-label={`Keluarkan ${cpl.kode_cpl} dari mata kuliah`}
            onClick={() => onRemove(cpl.id)}
            className="w-7 h-7 rounded-[8px] border border-transparent hover:border-[#FECDCA] hover:bg-[#FEF3F2] text-[#7A8C90] hover:text-[#B42318] inline-flex items-center justify-center cursor-pointer transition-all active:scale-95 shrink-0"
          >
            <CloseIcon />
          </button>
        )}
      </article>

      {showInsertAfter && (
        <div
          aria-hidden="true"
          className="h-[3px] rounded-full bg-[#1A5C4D] mt-2 transition-all"
        />
      )}
    </div>
  );
}

function DraggableBankCard({ cpl, isDraft, onAdd }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: cpl.id,
    disabled: !isDraft,
    data: { container: 'bank', cplId: cpl.id },
  });

  return (
    <article
      ref={setNodeRef}
      className={[
        'group rounded-[10px] border bg-white p-3 flex items-start gap-2.5 transition-all',
        isDragging
          ? 'opacity-35 border-dashed border-[#1A5C4D]'
          : isDraft
            ? 'border-[#E4DFD4] hover:border-[#15333A]/45 hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(21,51,58,0.06)]'
            : 'border-[#E4DFD4] opacity-80',
      ].join(' ')}
    >
      {isDraft && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag ${cpl.kode_cpl} ke mata kuliah`}
          title="Drag ke kanvas tengah"
          className="mt-0.5 w-6 h-6 rounded-[6px] text-[#9AA8AB] hover:text-[#15333A] hover:bg-[#FAF8F3] inline-flex items-center justify-center cursor-grab active:cursor-grabbing shrink-0 touch-none"
        >
          <GripIcon />
        </button>
      )}

      <div
        {...(isDraft ? attributes : {})}
        {...(isDraft ? listeners : {})}
        className={[
          'min-w-0 flex-1 flex flex-col gap-1',
          isDraft ? 'cursor-grab active:cursor-grabbing touch-none' : '',
        ].join(' ')}
      >
        <div className="flex items-center gap-1.5">
          <span className="text-[13px] font-semibold text-[#15333A]">
            {cpl.kode_cpl}
          </span>
          <span
            className={[
              'inline-flex items-center h-5 px-2 rounded-full border text-[10.5px] font-semibold',
              categoryBadgeClass(cpl.kategori),
            ].join(' ')}
          >
            {cpl.kategori}
          </span>
        </div>
        <p className="text-[12px] leading-[17px] text-[#566B70] line-clamp-2">
          {cpl.deskripsi}
        </p>
      </div>

      {isDraft && (
        <button
          type="button"
          title={`Bebankan ${cpl.kode_cpl}`}
          aria-label={`Tambahkan ${cpl.kode_cpl} ke mata kuliah`}
          onClick={() => onAdd(cpl.id)}
          className="w-7 h-7 rounded-[8px] border border-[#E4DFD4] bg-[#FAF8F3] hover:border-[#15333A] hover:bg-[#15333A] text-[#566B70] hover:text-white inline-flex items-center justify-center cursor-pointer transition-all active:scale-95 shrink-0"
        >
          <PlusIcon className="w-[14px] h-[14px]" />
        </button>
      )}
    </article>
  );
}

function DraggingOverlayCard({ cpl, sourceContainer }) {
  if (!cpl) return null;
  return (
    <div className="loka-dnd-overlay w-[320px] max-w-[85vw] rounded-[11px] bg-white p-3.5 flex items-start gap-3 rotate-[1.5deg] scale-[1.02] cursor-grabbing pointer-events-none">
      <span className="mt-0.5 text-[#1A5C4D] shrink-0">
        <GripIcon />
      </span>
      <div className="min-w-0 flex-1 flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="text-[13.5px] font-semibold text-[#15333A]">
            {cpl.kode_cpl}
          </span>
          <span
            className={[
              'inline-flex items-center h-5 px-2 rounded-full border text-[10.5px] font-semibold',
              categoryBadgeClass(cpl.kategori),
            ].join(' ')}
          >
            {cpl.kategori}
          </span>
          <span className="ml-auto text-[10.5px] font-semibold text-[#1A5C4D]">
            {sourceContainer === 'bank' ? 'Tambahkan' : 'Pindahkan'}
          </span>
        </div>
        <p className="text-[12px] leading-[17px] text-[#334B51] line-clamp-2">
          {cpl.deskripsi}
        </p>
      </div>
    </div>
  );
}

export default function AdminMatriksPage() {
  const {
    curricula,
    selectedCurriculumId,
    setSelectedCurriculumId,
    selectedCurriculum,
  } = useAdminWorkspace();

  const [courses, setCourses] = useState([]);
  const [masterList, setMasterList] = useState([]);
  const [cpls, setCpls] = useState([]);

  const [courseSearch, setCourseSearch] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('');
  const [bankSearch, setBankSearch] = useState('');
  const [bankKategori, setBankKategori] = useState('');

  const [selectedMkId, setSelectedMkId] = useState('');
  const [pendingSwitchMkId, setPendingSwitchMkId] = useState('');

  const [assignedIds, setAssignedIds] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [assignedCountByMk, setAssignedCountByMk] = useState({});

  const [loading, setLoading] = useState(false);
  const [loadingMatrix, setLoadingMatrix] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [activeDrag, setActiveDrag] = useState(null);
  const [overTarget, setOverTarget] = useState(null);

  const isDraft = selectedCurriculum?.status === 'Draft';

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const { setNodeRef: setAssignedDropRef, isOver: isOverAssignedZone } =
    useDroppable({
      id: 'assigned-dropzone',
      disabled: !isDraft,
      data: { container: 'assigned' },
    });

  const { setNodeRef: setBankDropRef, isOver: isOverBankZone } = useDroppable({
    id: 'bank-dropzone',
    disabled: !isDraft,
    data: { container: 'bank' },
  });

  const loadCurriculumItems = useCallback(async () => {
    if (!selectedCurriculumId) {
      setCourses([]);
      setMasterList([]);
      setCpls([]);
      setSelectedMkId('');
      setAssignedCountByMk({});
      return;
    }
    setLoading(true);
    setError('');
    setPendingSwitchMkId('');
    try {
      const [coursesData, cplsData, mastersData] = await Promise.all([
        fetchAllPages((params) => listPaketMk(selectedCurriculumId, params)),
        fetchAllPages((params) => listCpl(selectedCurriculumId, params)),
        fetchAllPages(listMataKuliah),
      ]);
      setCourses(coursesData);
      setCpls(cplsData);
      setMasterList(mastersData);
      setAssignedCountByMk({});
      setSelectedMkId((prev) =>
        prev && coursesData.some((c) => c.id === prev)
          ? prev
          : coursesData[0]?.id || '',
      );
    } catch (err) {
      setError(err.message || 'Gagal memuat mata kuliah dan CPL kurikulum.');
    } finally {
      setLoading(false);
    }
  }, [selectedCurriculumId]);

  useEffect(() => {
    loadCurriculumItems();
  }, [loadCurriculumItems]);

  const cplOrderIndex = useMemo(
    () => Object.fromEntries(cpls.map((cpl, idx) => [cpl.id, idx])),
    [cpls],
  );

  const loadMatrix = useCallback(async () => {
    if (!selectedCurriculumId || !selectedMkId) {
      setAssignedIds([]);
      setSavedIds([]);
      return;
    }
    setLoadingMatrix(true);
    setError('');
    setFeedback('');
    setPendingSwitchMkId('');
    try {
      const links = await getMatriksMk(selectedCurriculumId, selectedMkId);
      const sorted = [...links].sort((a, b) => {
        const orderA =
          a.urutan_rps !== null && a.urutan_rps !== undefined
            ? Number(a.urutan_rps)
            : Number.POSITIVE_INFINITY;
        const orderB =
          b.urutan_rps !== null && b.urutan_rps !== undefined
            ? Number(b.urutan_rps)
            : Number.POSITIVE_INFINITY;
        if (orderA !== orderB) return orderA - orderB;
        return (cplOrderIndex[a.cpl_id] ?? 999) - (cplOrderIndex[b.cpl_id] ?? 999);
      });
      const ids = sorted.map((l) => l.cpl_id);
      setAssignedIds(ids);
      setSavedIds(ids);
      setAssignedCountByMk((prev) => ({ ...prev, [selectedMkId]: ids.length }));
    } catch (err) {
      setError(err.message || 'Gagal memuat pembebanan CPL.');
    } finally {
      setLoadingMatrix(false);
    }
  }, [cplOrderIndex, selectedCurriculumId, selectedMkId]);

  useEffect(() => {
    loadMatrix();
  }, [loadMatrix]);

  const masterById = useMemo(
    () => Object.fromEntries(masterList.map((m) => [m.id, m])),
    [masterList],
  );

  const cplById = useMemo(
    () => Object.fromEntries(cpls.map((c) => [c.id, c])),
    [cpls],
  );

  const assignedSet = useMemo(() => new Set(assignedIds), [assignedIds]);

  const assignedCpls = useMemo(
    () => assignedIds.map((id) => cplById[id]).filter(Boolean),
    [assignedIds, cplById],
  );

  const bankCpls = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    return cpls.filter((cpl) => {
      if (assignedSet.has(cpl.id)) return false;
      if (bankKategori && cpl.kategori !== bankKategori) return false;
      if (!q) return true;
      return (
        (cpl.kode_cpl || '').toLowerCase().includes(q) ||
        (cpl.deskripsi || '').toLowerCase().includes(q)
      );
    });
  }, [assignedSet, bankKategori, bankSearch, cpls]);

  const totalUnassignedCount = Math.max(0, cpls.length - assignedIds.length);

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return courses.filter((course) => {
      if (
        semesterFilter &&
        Number(course.semester) !== Number(semesterFilter)
      ) {
        return false;
      }
      if (!q) return true;
      const kode = (masterById[course.mk_id]?.kode_mk || '').toLowerCase();
      const nama = (course.nama_mk || '').toLowerCase();
      return kode.includes(q) || nama.includes(q);
    });
  }, [courses, courseSearch, masterById, semesterFilter]);

  const activeCourse = courses.find((c) => c.id === selectedMkId);
  const activeCourseKode = activeCourse
    ? masterById[activeCourse.mk_id]?.kode_mk || ''
    : '';

  const hasUnsavedChanges = useMemo(
    () => !sameIdOrder(assignedIds, savedIds),
    [assignedIds, savedIds],
  );

  const handleAddCpl = (cplId) => {
    if (!isDraft) return;
    setFeedback('');
    setAssignedIds((prev) => (prev.includes(cplId) ? prev : [...prev, cplId]));
  };

  const handleRemoveCpl = (cplId) => {
    if (!isDraft) return;
    setFeedback('');
    setAssignedIds((prev) => prev.filter((id) => id !== cplId));
  };

  const handleReset = () => {
    setAssignedIds(savedIds);
    setPendingSwitchMkId('');
    setFeedback('');
    setError('');
  };

  const handleSave = async (nextMkId = '') => {
    if (!isDraft || !selectedCurriculumId || !selectedMkId) return;
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      const items = assignedIds.map((cpl_id, idx) => ({
        cpl_id,
        urutan_rps: idx + 1,
      }));
      await replaceMatriksMk(selectedCurriculumId, selectedMkId, items);
      setSavedIds([...assignedIds]);
      setAssignedCountByMk((prev) => ({
        ...prev,
        [selectedMkId]: assignedIds.length,
      }));
      setFeedback('Matriks pembebanan CPL–MK dan urutan RPS berhasil disimpan.');
      if (nextMkId) {
        setPendingSwitchMkId('');
        setSelectedMkId(nextMkId);
      }
    } catch (err) {
      setError(err.message || 'Gagal menyimpan matriks pembebanan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectCourse = (courseId) => {
    if (courseId === selectedMkId) return;
    if (isDraft && hasUnsavedChanges) {
      setPendingSwitchMkId(courseId);
      return;
    }
    setSelectedMkId(courseId);
  };

  const handleDragStart = (event) => {
    const data = event.active.data.current;
    setActiveDrag({
      id: String(event.active.id),
      container: data?.container || 'bank',
    });
    setOverTarget(null);
  };

  const handleDragOver = (event) => {
    if (!event.over) {
      setOverTarget(null);
      return;
    }
    const overId = String(event.over.id);
    const overContainer = event.over.data.current?.container;
    const isAppendZone =
      overId === 'assigned-dropzone' || overId === 'assigned-append-zone';
    const position =
      !isAppendZone && overContainer === 'assigned'
        ? getBankInsertPosition(event)
        : 'after';
    setOverTarget({ id: overId, container: overContainer, position });
  };

  const handleDragCancel = () => {
    setActiveDrag(null);
    setOverTarget(null);
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    const sourceContainer = active.data.current?.container;
    const activeId = String(active.id);

    setActiveDrag(null);
    setOverTarget(null);

    if (!isDraft || !over) return;

    const overId = String(over.id);
    const overContainer = over.data.current?.container;
    const isAppendZone =
      overId === 'assigned-dropzone' || overId === 'assigned-append-zone';

    // 1. Bank -> Assigned (drop on canvas dropzone, bottom append zone, or top/bottom half of a card)
    if (sourceContainer === 'bank') {
      if (isAppendZone || overContainer === 'assigned') {
        const position = isAppendZone ? 'after' : getBankInsertPosition(event);
        setFeedback('');
        setAssignedIds((prev) => {
          if (prev.includes(activeId)) return prev;
          if (isAppendZone) {
            return [...prev, activeId];
          }
          const overIdx = prev.indexOf(overId);
          if (overIdx === -1) return [...prev, activeId];
          const insertIdx = position === 'after' ? overIdx + 1 : overIdx;
          const next = [...prev];
          next.splice(insertIdx, 0, activeId);
          return next;
        });
      }
      return;
    }

    // 2. Assigned -> Bank (remove from MK)
    if (
      sourceContainer === 'assigned' &&
      (overId === 'bank-dropzone' || overContainer === 'bank')
    ) {
      setFeedback('');
      setAssignedIds((prev) => prev.filter((id) => id !== activeId));
      return;
    }

    // 3. Assigned -> Bottom append zone (move to last position)
    if (sourceContainer === 'assigned' && overId === 'assigned-append-zone') {
      setFeedback('');
      setAssignedIds((prev) => {
        const oldIndex = prev.indexOf(activeId);
        if (oldIndex === -1 || oldIndex === prev.length - 1) return prev;
        return arrayMove(prev, oldIndex, prev.length - 1);
      });
      return;
    }

    // 4. Assigned -> Assigned (reorder RPS)
    if (
      sourceContainer === 'assigned' &&
      overContainer === 'assigned' &&
      !isAppendZone &&
      activeId !== overId
    ) {
      setFeedback('');
      setAssignedIds((prev) => {
        const oldIndex = prev.indexOf(activeId);
        const newIndex = prev.indexOf(overId);
        if (oldIndex === -1 || newIndex === -1) return prev;
        return arrayMove(prev, oldIndex, newIndex);
      });
    }
  };

  const isDraggingFromBank = activeDrag?.container === 'bank';
  const isDraggingFromAssigned = activeDrag?.container === 'assigned';
  const isHighlightingAssigned =
    isDraggingFromBank &&
    (isOverAssignedZone || overTarget?.container === 'assigned');
  const isHighlightingBank =
    isDraggingFromAssigned &&
    (isOverBankZone || overTarget?.container === 'bank');

  const pendingCourse = pendingSwitchMkId
    ? courses.find((c) => c.id === pendingSwitchMkId)
    : null;

  return (
    <div className="w-full flex flex-col gap-5">
      {/* Header halaman */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
            Matriks Pembebanan CPL–MK
          </h1>
          <p className="text-[14px] text-[#566B70] mt-2">
            Drag CPL dari Bank CPL ke kanvas mata kuliah untuk membebankan, dan
            geser naik-turun untuk mengatur urutan RPS secara otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Pilih versi kurikulum"
            value={selectedCurriculumId}
            onChange={(e) => setSelectedCurriculumId(e.target.value)}
            disabled={curricula.length === 0}
            className="min-w-[218px] h-[40px] px-3 rounded-[10px] bg-white border border-[#E4DFD4] text-[12.5px] font-medium text-[#15333A]"
          >
            {curricula.length === 0 ? (
              <option value="">Belum ada kurikulum</option>
            ) : (
              curricula.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nama} ({item.status})
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {selectedCurriculum && !isDraft && (
        <div className="rounded-[10px] bg-white border border-[#E4DFD4] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#334B51]">
          <span>
            Kurikulum <strong>{selectedCurriculum.nama}</strong> berstatus{' '}
            <strong>{selectedCurriculum.status}</strong> (mode baca). Untuk
            mengedit pembebanan lewat drag &amp; drop, pilih atau salin ke versi{' '}
            <strong>Draft</strong>.
          </span>
          <Link
            to="/admin/kurikulum"
            className="text-[12.5px] font-semibold text-[#15333A] hover:text-[#CC6E38] transition-colors shrink-0"
          >
            Ke Versi Kurikulum →
          </Link>
        </div>
      )}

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

      {/* 3 Kartu Ringkas KPI Glassmorphism */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Mata Kuliah Terpilih
          </span>
          <div className="relative flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-[20px] font-bold leading-[26px] font-mono text-[#15333A] truncate">
              {activeCourseKode || '—'}
            </span>
            {activeCourse && (
              <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#E6F0EE] text-[#15333A] text-[11px] font-semibold tabular-nums shrink-0">
                Smt {activeCourse.semester} · {activeCourse.sks} SKS
              </span>
            )}
          </div>
          <span className="relative text-[12px] text-[#566B70] truncate">
            {activeCourse?.nama_mk || 'Pilih mata kuliah di panel kiri'}
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            CPL Dibebankan
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loading || loadingMatrix
              ? '…'
              : `${assignedIds.length} / ${cpls.length}`}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Urutan RPS otomatis dari posisi kartu (#1–#{Math.max(1, assignedIds.length)})
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Mode Workbench
          </span>
          <div className="relative flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-[20px] font-bold leading-[26px] text-[#15333A] truncate">
              {selectedCurriculum?.kode_kurikulum || '—'}
            </span>
            {selectedCurriculum && (
              <span
                className={[
                  'inline-flex items-center h-6 px-2.5 rounded-full text-[11px] font-semibold shrink-0',
                  curriculumStatusBadgeClass(selectedCurriculum.status),
                ].join(' ')}
              >
                {selectedCurriculum.status}
              </span>
            )}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            {isDraft
              ? 'Drag & Drop aktif (tarik untuk tambah & urutkan)'
              : 'Read-only (kurikulum sudah terkunci)'}
          </span>
        </div>
      </div>

      {/* Workbench 3 Panel dengan DndContext */}
      <DndContext
        sensors={sensors}
        collisionDetection={workbenchCollisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragCancel={handleDragCancel}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 xl:grid-cols-[290px_minmax(0,1fr)_340px] lg:grid-cols-[270px_minmax(0,1fr)] gap-5 items-start">
          {/* Panel 1: Daftar Mata Kuliah */}
          <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-4 flex flex-col gap-3 xl:sticky xl:top-6 xl:max-h-[calc(100vh-140px)]">
            <div className="flex items-center justify-between gap-2 shrink-0 px-0.5">
              <h2 className="text-[15.5px] font-semibold text-[#15333A]">
                Mata Kuliah
              </h2>
              <span className="text-[11.5px] font-medium text-[#566B70] tabular-nums">
                {filteredCourses.length}/{courses.length}
              </span>
            </div>

            <div className="flex flex-col gap-2 shrink-0">
              <SearchInput
                value={courseSearch}
                onChange={setCourseSearch}
                placeholder="Cari kode atau nama MK..."
                ariaLabel="Cari kode atau nama MK"
                className="w-full"
              />
              <select
                aria-label="Filter semester MK"
                value={semesterFilter}
                onChange={(e) => setSemesterFilter(e.target.value)}
                className="h-[34px] px-2.5 rounded-[8px] bg-[#FAF8F3] border border-[#E4DFD4] text-[12px] text-[#334B51]"
              >
                <option value="">Semua semester (1–8)</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <p className="text-[13px] text-[#566B70] py-3 px-1">Memuat...</p>
            ) : filteredCourses.length === 0 ? (
              <p className="text-[13px] text-[#566B70] py-3 px-1">
                {courses.length === 0
                  ? 'Belum ada mata kuliah pada versi kurikulum ini.'
                  : 'Tidak ada MK yang cocok dengan filter.'}
              </p>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 flex flex-col gap-1">
                {filteredCourses.map((course) => {
                  const active = course.id === selectedMkId;
                  const kode = masterById[course.mk_id]?.kode_mk;
                  const knownCount = assignedCountByMk[course.id];
                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => handleSelectCourse(course.id)}
                      className={[
                        'text-left px-3 py-2.5 rounded-[9px] text-[13px] cursor-pointer transition-colors border',
                        active
                          ? 'bg-[#E6F0EE] border-[#B8D2CD] font-semibold text-[#15333A]'
                          : 'border-transparent hover:bg-[#FAF8F3] text-[#334B51]',
                      ].join(' ')}
                    >
                      <div className="flex items-center justify-between gap-2">
                        {kode && (
                          <span className="font-mono text-[11px] font-semibold text-[#486065]">
                            {kode}
                          </span>
                        )}
                        <span className="text-[11px] text-[#566B70] tabular-nums ml-auto">
                          Smt {course.semester} · {course.sks} SKS
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <span className="truncate">{course.nama_mk}</span>
                        {knownCount !== undefined && (
                          <span
                            className={[
                              'inline-flex items-center h-5 px-1.5 rounded-full text-[10.5px] font-semibold tabular-nums shrink-0',
                              active
                                ? 'bg-white/85 text-[#1A5C4D]'
                                : 'bg-[#EFECE4] text-[#566B70]',
                            ].join(' ')}
                          >
                            {knownCount}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Panel 2: Kanvas Pembebanan MK (Drop Zone + Sortable Stack) */}
          <section
            ref={setAssignedDropRef}
            className={[
              'bg-white border rounded-[12px] p-5 flex flex-col gap-4 min-h-[420px] transition-colors',
              isHighlightingAssigned
                ? 'border-[#1A5C4D] ring-2 ring-[#E6F2EE]'
                : 'border-[#E4DFD4]',
            ].join(' ')}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#EFECE4]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {activeCourseKode && (
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#FAF8F3] border border-[#E4DFD4] font-mono text-[11.5px] font-semibold text-[#15333A]">
                      {activeCourseKode}
                    </span>
                  )}
                  <h2 className="text-[17px] font-semibold text-[#15333A] truncate">
                    {activeCourse
                      ? activeCourse.nama_mk
                      : 'Pilih mata kuliah'}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <p className="text-[12px] text-[#566B70]">
                    {assignedIds.length} CPL terbebankan · Urutan kartu = Urutan
                    RPS
                  </p>
                  {isDraft && hasUnsavedChanges && (
                    <span className="inline-flex items-center h-5 px-2 rounded-full bg-[#FDF6EB] border border-[#ECCD9F] text-[10.5px] font-semibold text-[#7A4A0B]">
                      Belum disimpan
                    </span>
                  )}
                </div>
              </div>

              {isDraft && activeCourse && (
                <div className="flex items-center gap-2 shrink-0">
                  {hasUnsavedChanges && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleReset}
                      className="h-[34px] px-3 rounded-[9px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[12.5px] font-medium text-[#334B51] inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <RotateCcwIcon />
                      <span>Reset</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={saving || loadingMatrix || !hasUnsavedChanges}
                    onClick={() => handleSave()}
                    className="loka-glass-btn-green h-[34px] px-3.5 rounded-[9px] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A5C4D] focus-visible:ring-offset-2"
                  >
                    <CheckCircleIcon />
                    <span className="relative">
                      {saving ? 'Menyimpan...' : 'Simpan'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Guard saat pindah MK dengan perubahan belum disimpan */}
            {pendingCourse && (
              <div className="rounded-[10px] bg-[#FDF6EB] border border-[#ECCD9F] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[12.5px] text-[#7A4A0B]">
                  Perubahan pada <strong>{activeCourse?.nama_mk}</strong> belum
                  disimpan sebelum pindah ke{' '}
                  <strong>{pendingCourse.nama_mk}</strong>.
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave(pendingSwitchMkId)}
                    className="loka-glass-btn-green h-[30px] px-3 rounded-[7px] text-[12px] font-semibold cursor-pointer"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan & Pindah'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      const target = pendingSwitchMkId;
                      setPendingSwitchMkId('');
                      setSelectedMkId(target);
                    }}
                    className="h-[30px] px-3 rounded-[7px] border border-[#E8B899]/60 bg-[#F7EAE1] hover:bg-[#F0D5C2] text-[#9A4213] text-[12px] font-semibold cursor-pointer"
                  >
                    Buang & Pindah
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setPendingSwitchMkId('')}
                    className="h-[30px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white text-[#334B51] text-[12px] cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}

            {!activeCourse ? (
              <p className="text-[13px] text-[#566B70] py-6">
                Pilih mata kuliah di panel sebelah kiri.
              </p>
            ) : loadingMatrix ? (
              <div className="flex flex-col gap-2.5 py-2">
                {[1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="h-[72px] rounded-[11px] bg-[#EFECE4]/70 animate-pulse"
                  />
                ))}
              </div>
            ) : cpls.length === 0 ? (
              <p className="text-[13px] text-[#566B70] py-6">
                Belum ada Master CPL pada versi kurikulum ini.
              </p>
            ) : (
              <SortableContext
                items={assignedIds}
                strategy={verticalListSortingStrategy}
              >
                <div className="flex flex-col gap-2.5 flex-1">
                  {assignedCpls.map((cpl, idx) => (
                    <SortableAssignedCard
                      key={cpl.id}
                      cpl={cpl}
                      index={idx}
                      isDraft={isDraft}
                      showInsertBefore={
                        isDraggingFromBank &&
                        overTarget?.id === cpl.id &&
                        overTarget?.position === 'before'
                      }
                      showInsertAfter={
                        isDraggingFromBank &&
                        overTarget?.id === cpl.id &&
                        overTarget?.position === 'after'
                      }
                      onRemove={handleRemoveCpl}
                    />
                  ))}

                  {isDraft ? (
                    <DashedDropZone
                      isDraft={isDraft}
                      isOver={
                        (isDraggingFromBank || isDraggingFromAssigned) &&
                        (overTarget?.id === 'assigned-append-zone' ||
                          (isDraggingFromBank &&
                            overTarget?.id === 'assigned-dropzone'))
                      }
                      isDraggingFromBank={isDraggingFromBank}
                      isEmpty={assignedCpls.length === 0}
                    />
                  ) : (
                    assignedCpls.length === 0 && (
                      <div className="rounded-[10px] bg-[#FAF8F3] border border-[#EFECE4] p-6 text-center text-[13px] text-[#566B70]">
                        Belum ada CPL yang dibebankan pada mata kuliah ini.
                      </div>
                    )
                  )}
                </div>
              </SortableContext>
            )}
          </section>

          {/* Panel 3: Bank Master CPL (Sumber Drag & Drop) */}
          <section
            ref={setBankDropRef}
            className={[
              'bg-white border rounded-[12px] p-4 flex flex-col gap-3 xl:sticky xl:top-6 xl:max-h-[calc(100vh-140px)] transition-colors',
              isHighlightingBank
                ? 'border-[#CC6E38] bg-[#F7EAE1]/30 ring-2 ring-[#F7EAE1]'
                : 'border-[#E4DFD4]',
            ].join(' ')}
          >
            <div className="flex items-center justify-between gap-2 shrink-0 px-0.5">
              <div>
                <h2 className="text-[15.5px] font-semibold text-[#15333A]">
                  Bank Master CPL
                </h2>
                <p className="text-[11.5px] text-[#566B70] mt-0.5">
                  {isHighlightingBank
                    ? 'Lepaskan di sini untuk mengeluarkan CPL dari MK'
                    : isDraft
                      ? 'Drag kartu ke tengah atau klik +'
                      : 'Sisa CPL yang belum dibebankan'}
                </p>
              </div>
              <span className="inline-flex items-center h-6 px-2 rounded-full bg-[#EFECE4] text-[11px] font-semibold text-[#566B70] tabular-nums shrink-0">
                {totalUnassignedCount} tersisa
              </span>
            </div>

            <div className="flex flex-col gap-2 shrink-0">
              <SearchInput
                value={bankSearch}
                onChange={setBankSearch}
                placeholder="Cari kode atau deskripsi CPL..."
                ariaLabel="Cari CPL di bank"
                className="w-full"
              />
              <SegmentedControl
                ariaLabel="Filter kategori Bank CPL"
                variant="light"
                size="sm"
                fullWidth
                value={bankKategori}
                onChange={setBankKategori}
                options={KATEGORI_FILTER_OPTIONS}
              />
            </div>

            {loading ? (
              <p className="text-[13px] text-[#566B70] py-3 px-1">Memuat...</p>
            ) : bankCpls.length === 0 ? (
              <div className="rounded-[10px] bg-[#FAF8F3] border border-[#EFECE4] p-5 text-center text-[12.5px] text-[#566B70]">
                {totalUnassignedCount === 0
                  ? 'Seluruh CPL kurikulum sudah dibebankan ke mata kuliah ini.'
                  : 'Tidak ada CPL tersisa yang cocok dengan filter.'}
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 flex flex-col gap-2">
                {bankCpls.map((cpl) => (
                  <DraggableBankCard
                    key={cpl.id}
                    cpl={cpl}
                    isDraft={isDraft}
                    onAdd={handleAddCpl}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        <DragOverlay dropAnimation={null}>
          {activeDrag ? (
            <DraggingOverlayCard
              cpl={cplById[activeDrag.id]}
              sourceContainer={activeDrag.container}
            />
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
