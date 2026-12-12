import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LoadingSkeleton } from '../../components/states/SystemStates.jsx';
import { PencilIcon, TrashIcon } from '../../components/ui/ActionIcons.jsx';
import NeuActionButton from '../../components/ui/NeuActionButton.jsx';
import SearchInput from '../../components/ui/SearchInput.jsx';
import SegmentedControl from '../../components/ui/SegmentedControl.jsx';
import UnderlineTabs from '../../components/ui/UnderlineTabs.jsx';
import { useAdminWorkspace } from '../../context/AdminWorkspaceContext.jsx';
import {
  createMataKuliah,
  createPaketMk,
  deleteMataKuliah,
  deletePaketMk,
  fetchAllPages,
  listMataKuliah,
  listPaketMk,
  updateMataKuliah,
  updatePaketMk,
} from '../../lib/adminApi.js';

const PAGE_TABS = [
  { value: 'paket', label: 'Paket MK Kurikulum' },
  { value: 'master', label: 'Master Mata Kuliah' },
];

const MASTER_STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'AKTIF', label: 'Aktif' },
  { value: 'NONAKTIF', label: 'Nonaktif' },
];

const MASTER_ACTIVE_SEGMENT_OPTIONS = [
  { value: 'aktif', label: 'Aktif' },
  { value: 'nonaktif', label: 'Nonaktif' },
];

export default function AdminMataKuliahPage() {
  const {
    curricula,
    selectedCurriculumId,
    setSelectedCurriculumId,
    selectedCurriculum,
  } = useAdminWorkspace();

  const [tab, setTab] = useState('paket');
  const [masterList, setMasterList] = useState([]);
  const [paketList, setPaketList] = useState([]);
  const [loadingMasters, setLoadingMasters] = useState(true);
  const [loadingPakets, setLoadingPakets] = useState(false);

  const [semesterFilter, setSemesterFilter] = useState('');
  const [paketSearch, setPaketSearch] = useState('');
  const [masterStatusFilter, setMasterStatusFilter] = useState('ALL');
  const [masterSearch, setMasterSearch] = useState('');

  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busyId, setBusyId] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null); // { type: 'paket'|'master', id }

  // Modal Paket MK (create / edit)
  const [paketModalMode, setPaketModalMode] = useState(''); // '' | 'create' | 'edit'
  const [editingPaketId, setEditingPaketId] = useState('');
  const [paketModalError, setPaketModalError] = useState('');
  const [paketForm, setPaketForm] = useState({
    mk_id: '',
    nama_mk: '',
    sks: 3,
    jam_per_minggu: '',
    semester: 1,
    deskripsi: '',
  });

  // Modal Master MK (create / edit)
  const [masterModalMode, setMasterModalMode] = useState(''); // '' | 'create' | 'edit'
  const [editingMasterId, setEditingMasterId] = useState('');
  const [masterModalError, setMasterModalError] = useState('');
  const [masterForm, setMasterForm] = useState({
    kode_mk: '',
    nama_mk: '',
    deskripsi: '',
    aktif: true,
  });

  const isDraft = selectedCurriculum?.status === 'Draft';
  const paketModalOpen =
    paketModalMode === 'create' || paketModalMode === 'edit';
  const masterModalOpen =
    masterModalMode === 'create' || masterModalMode === 'edit';

  const loadMasters = useCallback(async () => {
    setLoadingMasters(true);
    try {
      const masters = await fetchAllPages(listMataKuliah);
      setMasterList(masters);
    } catch (err) {
      setError(err.message || 'Gagal memuat Master Mata Kuliah.');
    } finally {
      setLoadingMasters(false);
    }
  }, []);

  const loadPakets = useCallback(async () => {
    if (!selectedCurriculumId) {
      setPaketList([]);
      setLoadingPakets(false);
      return;
    }
    setLoadingPakets(true);
    try {
      const pakets = await fetchAllPages((params) =>
        listPaketMk(selectedCurriculumId, params),
      );
      setPaketList(pakets);
    } catch (err) {
      setError(err.message || 'Gagal memuat paket mata kuliah.');
    } finally {
      setLoadingPakets(false);
    }
  }, [selectedCurriculumId]);

  useEffect(() => {
    loadMasters();
  }, [loadMasters]);

  useEffect(() => {
    loadPakets();
  }, [loadPakets]);

  // Reset transient notifications & modals when switching tab or curriculum
  useEffect(() => {
    setError('');
    setFeedback('');
    setConfirmDelete(null);
    setPaketModalMode('');
    setEditingPaketId('');
    setPaketModalError('');
  }, [selectedCurriculumId]);

  useEffect(() => {
    setError('');
    setFeedback('');
    setConfirmDelete(null);
  }, [tab]);

  useEffect(() => {
    if (!paketModalOpen && !masterModalOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (paketModalOpen && busyId !== 'paket-submit') {
        setPaketModalMode('');
        setEditingPaketId('');
        setPaketModalError('');
      }
      if (masterModalOpen && busyId !== 'master-submit') {
        setMasterModalMode('');
        setEditingMasterId('');
        setMasterModalError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busyId, masterModalOpen, paketModalOpen]);

  const masterById = useMemo(
    () => Object.fromEntries(masterList.map((m) => [m.id, m])),
    [masterList],
  );

  const usedMasterIds = useMemo(
    () => new Set(paketList.map((p) => p.mk_id)),
    [paketList],
  );

  const availableMastersForPaket = useMemo(
    () => masterList.filter((m) => m.aktif && !usedMasterIds.has(m.id)),
    [masterList, usedMasterIds],
  );

  const masterStats = useMemo(() => {
    let aktif = 0;
    for (const m of masterList) {
      if (m.aktif) aktif += 1;
    }
    return {
      total: masterList.length,
      aktif,
      nonaktif: masterList.length - aktif,
    };
  }, [masterList]);

  const allPaketStats = useMemo(() => {
    let sks = 0;
    let jam = 0;
    let hasJam = false;
    const semesters = new Set();
    for (const item of paketList) {
      sks += Number(item.sks || 0);
      if (item.jam_per_minggu !== null && item.jam_per_minggu !== undefined) {
        jam += Number(item.jam_per_minggu);
        hasJam = true;
      }
      if (item.semester) semesters.add(item.semester);
    }
    return {
      count: paketList.length,
      sks,
      jam: hasJam ? jam : null,
      semesterCount: semesters.size,
    };
  }, [paketList]);

  const filteredPakets = useMemo(() => {
    const q = paketSearch.trim().toLowerCase();
    return paketList.filter((item) => {
      if (semesterFilter && Number(item.semester) !== Number(semesterFilter)) {
        return false;
      }
      if (!q) return true;
      const master = masterById[item.mk_id];
      return (
        (master?.kode_mk || '').toLowerCase().includes(q) ||
        (item.nama_mk || '').toLowerCase().includes(q) ||
        (item.deskripsi || '').toLowerCase().includes(q)
      );
    });
  }, [masterById, paketList, paketSearch, semesterFilter]);

  const filteredTotals = useMemo(() => {
    let sks = 0;
    let jam = 0;
    let hasJam = false;
    for (const item of filteredPakets) {
      sks += Number(item.sks || 0);
      if (item.jam_per_minggu !== null && item.jam_per_minggu !== undefined) {
        jam += Number(item.jam_per_minggu);
        hasJam = true;
      }
    }
    return { sks, jam: hasJam ? jam : null };
  }, [filteredPakets]);

  const filteredMasters = useMemo(() => {
    const q = masterSearch.trim().toLowerCase();
    return masterList.filter((mk) => {
      if (masterStatusFilter === 'AKTIF' && !mk.aktif) return false;
      if (masterStatusFilter === 'NONAKTIF' && mk.aktif) return false;
      if (!q) return true;
      return (
        (mk.kode_mk || '').toLowerCase().includes(q) ||
        (mk.nama_mk || '').toLowerCase().includes(q) ||
        (mk.deskripsi || '').toLowerCase().includes(q)
      );
    });
  }, [masterList, masterSearch, masterStatusFilter]);

  const openMasterCreateModal = () => {
    setError('');
    setFeedback('');
    setConfirmDelete(null);
    setMasterModalError('');
    setEditingMasterId('');
    setMasterForm({ kode_mk: '', nama_mk: '', deskripsi: '', aktif: true });
    setMasterModalMode('create');
  };

  const openMasterEditModal = (mk) => {
    setError('');
    setFeedback('');
    setConfirmDelete(null);
    setMasterModalError('');
    setEditingMasterId(mk.id);
    setMasterForm({
      kode_mk: mk.kode_mk,
      nama_mk: mk.nama_mk,
      deskripsi: mk.deskripsi || '',
      aktif: mk.aktif,
    });
    setMasterModalMode('edit');
  };

  const closeMasterModal = () => {
    if (busyId === 'master-submit') return;
    setMasterModalMode('');
    setEditingMasterId('');
    setMasterModalError('');
  };

  const openPaketCreateModal = () => {
    setError('');
    setFeedback('');
    setConfirmDelete(null);
    setPaketModalError('');
    setEditingPaketId('');
    setPaketForm({
      mk_id: '',
      nama_mk: '',
      sks: 3,
      jam_per_minggu: '',
      semester: semesterFilter ? Number(semesterFilter) : 1,
      deskripsi: '',
    });
    setPaketModalMode('create');
  };

  const openPaketEditModal = (item) => {
    setError('');
    setFeedback('');
    setConfirmDelete(null);
    setPaketModalError('');
    setEditingPaketId(item.id);
    setPaketForm({
      mk_id: item.mk_id,
      nama_mk: item.nama_mk,
      sks: item.sks,
      jam_per_minggu:
        item.jam_per_minggu !== null && item.jam_per_minggu !== undefined
          ? String(item.jam_per_minggu)
          : '',
      semester: item.semester,
      deskripsi: item.deskripsi || '',
    });
    setPaketModalMode('edit');
  };

  const closePaketModal = () => {
    if (busyId === 'paket-submit') return;
    setPaketModalMode('');
    setEditingPaketId('');
    setPaketModalError('');
  };

  const handlePickMaster = (mkId) => {
    const found = masterList.find((m) => m.id === mkId);
    setPaketForm((prev) => ({
      ...prev,
      mk_id: mkId,
      nama_mk: found ? found.nama_mk : '',
      deskripsi: found?.deskripsi || '',
    }));
  };

  const handleMasterSubmit = async (e) => {
    e.preventDefault();
    setMasterModalError('');
    setError('');
    setFeedback('');
    setBusyId('master-submit');
    try {
      const payload = {
        kode_mk: masterForm.kode_mk.trim(),
        nama_mk: masterForm.nama_mk.trim(),
        deskripsi: masterForm.deskripsi.trim() || null,
        aktif: masterForm.aktif,
      };
      if (masterModalMode === 'create') {
        await createMataKuliah(payload);
        setFeedback(`Master MK ${payload.kode_mk} berhasil ditambahkan.`);
      } else {
        await updateMataKuliah(editingMasterId, payload);
        setFeedback(`Master MK ${payload.kode_mk} berhasil diperbarui.`);
      }
      setMasterModalMode('');
      setEditingMasterId('');
      await loadMasters();
    } catch (err) {
      setMasterModalError(
        err.message ||
          (masterModalMode === 'create'
            ? 'Gagal membuat master mata kuliah.'
            : 'Gagal memperbarui master mata kuliah.'),
      );
    } finally {
      setBusyId('');
    }
  };

  const handleMasterDelete = async (mk) => {
    setError('');
    setFeedback('');
    setBusyId(mk.id);
    try {
      await deleteMataKuliah(mk.id);
      setConfirmDelete(null);
      setFeedback(`Master MK ${mk.kode_mk} dihapus.`);
      await loadMasters();
    } catch (err) {
      setError(err.message || 'Gagal menghapus master mata kuliah.');
    } finally {
      setBusyId('');
    }
  };

  const handlePaketSubmit = async (e) => {
    e.preventDefault();
    if (!selectedCurriculumId) return;
    setPaketModalError('');
    setError('');
    setFeedback('');
    setBusyId('paket-submit');
    try {
      const jamValue =
        paketForm.jam_per_minggu === ''
          ? null
          : Number(paketForm.jam_per_minggu);
      if (paketModalMode === 'create') {
        await createPaketMk(selectedCurriculumId, {
          mk_id: paketForm.mk_id,
          nama_mk: paketForm.nama_mk.trim(),
          sks: Number(paketForm.sks),
          jam_per_minggu: jamValue,
          semester: Number(paketForm.semester),
          deskripsi: paketForm.deskripsi.trim() || null,
        });
        setFeedback('Mata kuliah berhasil ditambahkan ke paket kurikulum Draft.');
      } else {
        await updatePaketMk(selectedCurriculumId, editingPaketId, {
          nama_mk: paketForm.nama_mk.trim(),
          sks: Number(paketForm.sks),
          jam_per_minggu: jamValue,
          semester: Number(paketForm.semester),
          deskripsi: paketForm.deskripsi.trim() || null,
        });
        setFeedback('Paket mata kuliah kurikulum berhasil diperbarui.');
      }
      setPaketModalMode('');
      setEditingPaketId('');
      await loadPakets();
    } catch (err) {
      setPaketModalError(
        err.message ||
          (paketModalMode === 'create'
            ? 'Gagal menambahkan MK ke kurikulum.'
            : 'Gagal memperbarui paket MK.'),
      );
    } finally {
      setBusyId('');
    }
  };

  const handlePaketDelete = async (item) => {
    setError('');
    setFeedback('');
    setBusyId(item.id);
    try {
      await deletePaketMk(selectedCurriculumId, item.id);
      setConfirmDelete(null);
      setFeedback(`${item.nama_mk} dihapus dari paket kurikulum.`);
      await loadPakets();
    } catch (err) {
      setError(err.message || 'Gagal menghapus MK dari paket kurikulum.');
    } finally {
      setBusyId('');
    }
  };

  const editingPaketMaster = editingPaketId
    ? masterById[paketForm.mk_id]
    : null;
  const kpiLoading = loadingMasters || loadingPakets;

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
            Mata Kuliah
          </h1>
          <p className="text-[14px] text-[#566B70] mt-2">
            Kelola identitas Master Mata Kuliah dan snapshot paket MK per
            semester pada versi kurikulum.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tab === 'paket' && (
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
          )}

          {tab === 'paket' && isDraft && (
            <NeuActionButton onClick={openPaketCreateModal}>
              Tambah ke Paket
            </NeuActionButton>
          )}

          {tab === 'master' && (
            <NeuActionButton onClick={openMasterCreateModal}>
              Tambah Master MK
            </NeuActionButton>
          )}
        </div>
      </div>

      {/* 3 Kartu Ringkas KPI Glassmorphism */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Paket MK Kurikulum
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {kpiLoading ? '…' : allPaketStats.count}
          </div>
          <span className="relative text-[12px] text-[#566B70] truncate">
            {selectedCurriculum
              ? `${selectedCurriculum.kode_kurikulum} · ${allPaketStats.semesterCount} semester`
              : 'Belum ada kurikulum terpilih'}
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Total Beban Kurikulum
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {kpiLoading ? '…' : `${allPaketStats.sks} SKS`}
          </div>
          <span className="relative text-[12px] text-[#566B70] tabular-nums">
            {allPaketStats.jam !== null
              ? `${allPaketStats.jam} jam / minggu`
              : 'Jam per minggu belum diisi'}
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Master Mata Kuliah
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {loadingMasters ? '…' : masterStats.total}
          </div>
          <span className="relative text-[12px] text-[#566B70] tabular-nums">
            {masterStats.aktif} Aktif · {masterStats.nonaktif} Nonaktif
          </span>
        </div>
      </div>

      <UnderlineTabs
        ariaLabel="Tampilan Mata Kuliah"
        value={tab}
        onChange={setTab}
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

      {tab === 'paket' ? (
        <>
          {selectedCurriculum && !isDraft && (
            <div className="rounded-[10px] bg-white border border-[#E4DFD4] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#334B51]">
              <span>
                Kurikulum <strong>{selectedCurriculum.nama}</strong> berstatus{' '}
                <strong>{selectedCurriculum.status}</strong> (read-only). Salin
                menjadi versi Draft untuk mengubah paket MK.
              </span>
              <Link
                to="/admin/kurikulum"
                className="text-[12.5px] font-semibold text-[#15333A] hover:underline shrink-0"
              >
                Buka Versi Kurikulum →
              </Link>
            </div>
          )}

          {loadingPakets || loadingMasters ? (
            <LoadingSkeleton variant="table" />
          ) : (
            <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[17px] font-semibold text-[#15333A]">
                  Daftar Paket MK
                </h2>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    aria-label="Filter semester"
                    value={semesterFilter}
                    onChange={(e) => setSemesterFilter(e.target.value)}
                    className="loka-field h-[36px] px-3 text-[12.5px] font-medium text-[#15333A]"
                  >
                    <option value="">Semua semester (1–8)</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>

                  <SearchInput
                    value={paketSearch}
                    onChange={setPaketSearch}
                    placeholder="Cari kode atau nama MK..."
                    ariaLabel="Cari mata kuliah dalam paket"
                    className="w-[230px]"
                  />
                </div>
              </div>

              {curricula.length === 0 ? (
                <p className="py-6 text-[13px] text-[#566B70]">
                  Belum ada versi kurikulum. Buat versi kurikulum terlebih
                  dahulu di menu{' '}
                  <Link
                    to="/admin/kurikulum"
                    className="font-semibold text-[#15333A] underline"
                  >
                    Versi Kurikulum
                  </Link>
                  .
                </p>
              ) : filteredPakets.length === 0 ? (
                <p className="py-6 text-[13px] text-[#566B70]">
                  {semesterFilter || paketSearch
                    ? 'Tidak ada mata kuliah yang cocok dengan filter.'
                    : 'Belum ada mata kuliah dalam paket kurikulum ini.'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E4DFD4] text-[11.5px] font-semibold text-[#566B70]">
                        <th className="py-3 pr-3 w-12">No</th>
                        <th className="py-3 pr-4 whitespace-nowrap w-32">
                          Kode MK
                        </th>
                        <th className="py-3 pr-4">Mata Kuliah</th>
                        <th className="py-3 px-3 text-center w-20">SKS</th>
                        <th className="py-3 px-3 text-center w-20">Jam</th>
                        {isDraft && (
                          <th className="py-3 pl-3 text-right w-28">Aksi</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE4] text-[13px]">
                      {filteredPakets.map((item, idx) => {
                        const master = masterById[item.mk_id];
                        const isConfirming =
                          confirmDelete?.type === 'paket' &&
                          confirmDelete.id === item.id;
                        return (
                          <Fragment key={item.id}>
                            <tr className="hover:bg-[#FAF8F3]/70">
                              <td className="py-3 pr-3 text-[#566B70] tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="py-3 pr-4 font-mono text-[12px] font-semibold text-[#334B51] whitespace-nowrap">
                                {master?.kode_mk || '—'}
                              </td>
                              <td className="py-3 pr-4">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-medium text-[#15333A]">
                                    {item.nama_mk}
                                  </span>
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#FAF8F3] border border-[#E4DFD4] text-[11px] text-[#566B70]">
                                    Smt {item.semester}
                                  </span>
                                </div>
                                {item.deskripsi && (
                                  <p className="text-[12px] text-[#566B70] mt-0.5 line-clamp-1">
                                    {item.deskripsi}
                                  </p>
                                )}
                              </td>
                              <td className="py-3 px-3 text-center font-medium text-[#15333A] tabular-nums">
                                {item.sks}
                              </td>
                              <td className="py-3 px-3 text-center text-[#334B51] tabular-nums">
                                {item.jam_per_minggu ?? '—'}
                              </td>
                              {isDraft && (
                                <td className="py-3 pl-3 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      title={`Edit ${item.nama_mk}`}
                                      aria-label={`Edit ${item.nama_mk}`}
                                      disabled={busyId === item.id}
                                      onClick={() => openPaketEditModal(item)}
                                      className="w-[32px] h-[32px] rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[#566B70] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                                    >
                                      <PencilIcon />
                                    </button>
                                    <button
                                      type="button"
                                      title={`Hapus ${item.nama_mk}`}
                                      aria-label={`Hapus ${item.nama_mk}`}
                                      disabled={busyId === item.id}
                                      onClick={() =>
                                        setConfirmDelete(
                                          isConfirming
                                            ? null
                                            : { type: 'paket', id: item.id },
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
                                </td>
                              )}
                            </tr>
                            {isDraft && isConfirming && (
                              <tr className="bg-[#FEF3F2]/80">
                                <td colSpan={6} className="py-2.5 px-4">
                                  <div className="flex flex-wrap items-center justify-between gap-3">
                                    <span className="text-[12.5px] text-[#912018]">
                                      Hapus <strong>{item.nama_mk}</strong> dari
                                      paket kurikulum Draft ini?
                                    </span>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        type="button"
                                        disabled={busyId === item.id}
                                        onClick={() => setConfirmDelete(null)}
                                        className="h-[30px] px-3 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] font-medium text-[#334B51] cursor-pointer"
                                      >
                                        Batal
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busyId === item.id}
                                        onClick={() => handlePaketDelete(item)}
                                        className="h-[30px] px-3 rounded-[7px] bg-[#B42318] hover:bg-[#912018] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-60"
                                      >
                                        {busyId === item.id
                                          ? 'Menghapus...'
                                          : 'Ya, Hapus'}
                                      </button>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-[#E4DFD4] bg-[#FAF8F3]/70 text-[12.5px] font-semibold text-[#15333A]">
                        <td colSpan={3} className="py-3 pr-4">
                          Total ({filteredPakets.length} mata kuliah)
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          {filteredTotals.sks}
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          {filteredTotals.jam ?? '—'}
                        </td>
                        {isDraft && <td />}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      ) : loadingMasters ? (
        <LoadingSkeleton variant="table" />
      ) : (
        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[17px] font-semibold text-[#15333A]">
              Daftar Master Mata Kuliah
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <SegmentedControl
                ariaLabel="Filter status Master MK"
                variant="light"
                size="sm"
                value={masterStatusFilter}
                onChange={setMasterStatusFilter}
                options={MASTER_STATUS_FILTER_OPTIONS}
              />
              <SearchInput
                value={masterSearch}
                onChange={setMasterSearch}
                placeholder="Cari kode atau nama MK..."
                ariaLabel="Cari Master Mata Kuliah"
                className="w-[230px]"
              />
            </div>
          </div>

          {filteredMasters.length === 0 ? (
            <p className="py-6 text-[13px] text-[#566B70]">
              {masterSearch || masterStatusFilter !== 'ALL'
                ? 'Tidak ada Master Mata Kuliah yang cocok dengan filter.'
                : 'Belum ada Master Mata Kuliah terdaftar.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4DFD4] text-[11.5px] font-semibold text-[#566B70]">
                    <th className="py-3 pr-3 w-12">No</th>
                    <th className="py-3 pr-4 w-32">Kode MK</th>
                    <th className="py-3 pr-4">Mata Kuliah</th>
                    <th className="py-3 pr-4 w-28">Status</th>
                    <th className="py-3 pl-3 text-right w-28">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4] text-[13px]">
                  {filteredMasters.map((mk, idx) => {
                    const isConfirming =
                      confirmDelete?.type === 'master' &&
                      confirmDelete.id === mk.id;
                    return (
                      <Fragment key={mk.id}>
                        <tr className="hover:bg-[#FAF8F3]/70">
                          <td className="py-3 pr-3 text-[#566B70] tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-3 pr-4 font-mono text-[12px] font-semibold text-[#334B51] whitespace-nowrap">
                            {mk.kode_mk}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="font-medium text-[#15333A]">
                              {mk.nama_mk}
                            </div>
                            {mk.deskripsi && (
                              <p className="text-[12px] text-[#566B70] mt-0.5 line-clamp-1">
                                {mk.deskripsi}
                              </p>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={[
                                'inline-flex items-center h-6 px-2.5 rounded-full text-[11px] font-semibold',
                                mk.aktif
                                  ? 'bg-[#E6F2EE] border border-[#C6DFD7] text-[#1A5C4D]'
                                  : 'bg-[#F7EAE1] border border-[#E8B899] text-[#B55824]',
                              ].join(' ')}
                            >
                              {mk.aktif ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                title={`Edit ${mk.kode_mk}`}
                                aria-label={`Edit ${mk.kode_mk}`}
                                disabled={busyId === mk.id}
                                onClick={() => openMasterEditModal(mk)}
                                className="w-[32px] h-[32px] rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[#566B70] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                              >
                                <PencilIcon />
                              </button>
                              <button
                                type="button"
                                title={`Hapus ${mk.kode_mk}`}
                                aria-label={`Hapus ${mk.kode_mk}`}
                                disabled={busyId === mk.id}
                                onClick={() =>
                                  setConfirmDelete(
                                    isConfirming
                                      ? null
                                      : { type: 'master', id: mk.id },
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
                          </td>
                        </tr>
                        {isConfirming && (
                          <tr className="bg-[#FEF3F2]/80">
                            <td colSpan={5} className="py-2.5 px-4">
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <span className="text-[12.5px] text-[#912018]">
                                  Hapus Master MK{' '}
                                  <strong>
                                    {mk.kode_mk} · {mk.nama_mk}
                                  </strong>
                                  ? MK yang sudah dipakai pada kurikulum tidak
                                  dapat dihapus.
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    disabled={busyId === mk.id}
                                    onClick={() => setConfirmDelete(null)}
                                    className="h-[30px] px-3 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] font-medium text-[#334B51] cursor-pointer"
                                  >
                                    Batal
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === mk.id}
                                    onClick={() => handleMasterDelete(mk)}
                                    className="h-[30px] px-3 rounded-[7px] bg-[#B42318] hover:bg-[#912018] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-60"
                                  >
                                    {busyId === mk.id
                                      ? 'Menghapus...'
                                      : 'Ya, Hapus'}
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Modal Tambah / Edit MK pada Paket Kurikulum */}
      {paketModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-paket-title"
          onClick={closePaketModal}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[90vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-paket-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  {paketModalMode === 'create'
                    ? 'Tambah MK ke Paket Kurikulum'
                    : 'Edit Paket Mata Kuliah'}
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-1">
                  {paketModalMode === 'create'
                    ? 'Pilih Master MK untuk dimasukkan ke kurikulum Draft '
                    : `Perbarui snapshot MK ${editingPaketMaster?.kode_mk || ''} pada kurikulum Draft `}
                  <strong>{selectedCurriculum?.kode_kurikulum}</strong>.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup"
                disabled={busyId === 'paket-submit'}
                onClick={closePaketModal}
                className="w-7 h-7 rounded-[7px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            {paketModalError && (
              <div
                role="alert"
                className="rounded-[9px] bg-[#F7EAE1] border border-[#E8B899] px-3.5 py-2.5 text-[12.5px] text-[#9A4213]"
              >
                {paketModalError}
              </div>
            )}

            <form onSubmit={handlePaketSubmit} className="flex flex-col gap-4">
              {paketModalMode === 'create' ? (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="paket-master-mk"
                    className="text-[12.5px] font-medium text-[#15333A]"
                  >
                    Master MK
                  </label>
                  <select
                    id="paket-master-mk"
                    required
                    value={paketForm.mk_id}
                    onChange={(e) => handlePickMaster(e.target.value)}
                    disabled={availableMastersForPaket.length === 0}
                    className="loka-field h-[40px] px-3 text-[13.5px] text-[#15333A] placeholder:text-[#7A8C90] disabled:opacity-60"
                  >
                    {availableMastersForPaket.length === 0 ? (
                      <option value="">
                        Semua Master MK aktif sudah masuk paket
                      </option>
                    ) : (
                      <>
                        <option value="">
                          Pilih Master MK ({availableMastersForPaket.length}{' '}
                          tersedia)
                        </option>
                        {availableMastersForPaket.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.kode_mk} · {m.nama_mk}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>
              ) : (
                <div className="rounded-[9px] bg-[#FAF8F3] border border-[#E4DFD4] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12.5px]">
                  <span className="text-[#566B70]">Kode Master MK</span>
                  <span className="font-mono font-semibold text-[#15333A]">
                    {editingPaketMaster?.kode_mk || '—'}
                  </span>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="paket-nama-mk"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Nama MK pada versi kurikulum
                </label>
                <input
                  id="paket-nama-mk"
                  type="text"
                  required
                  maxLength={100}
                  value={paketForm.nama_mk}
                  onChange={(e) =>
                    setPaketForm((prev) => ({
                      ...prev,
                      nama_mk: e.target.value,
                    }))
                  }
                  placeholder="Nama mata kuliah"
                  className="loka-field h-[40px] px-3 text-[13.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="paket-sks"
                    className="text-[12.5px] font-medium text-[#15333A]"
                  >
                    SKS
                  </label>
                  <input
                    id="paket-sks"
                    type="number"
                    required
                    min={1}
                    max={20}
                    value={paketForm.sks}
                    onChange={(e) =>
                      setPaketForm((prev) => ({ ...prev, sks: e.target.value }))
                    }
                    className="loka-field h-[40px] px-3 text-[13.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="paket-jam"
                    className="text-[12.5px] font-medium text-[#15333A]"
                  >
                    Jam / minggu (opsional)
                  </label>
                  <input
                    id="paket-jam"
                    type="number"
                    min={1}
                    max={40}
                    placeholder="—"
                    value={paketForm.jam_per_minggu}
                    onChange={(e) =>
                      setPaketForm((prev) => ({
                        ...prev,
                        jam_per_minggu: e.target.value,
                      }))
                    }
                    className="loka-field h-[40px] px-3 text-[13.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="paket-semester"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Semester
                </label>
                <select
                  id="paket-semester"
                  value={paketForm.semester}
                  onChange={(e) =>
                    setPaketForm((prev) => ({
                      ...prev,
                      semester: Number(e.target.value),
                    }))
                  }
                  className="loka-field h-[40px] px-3 text-[13.5px] text-[#15333A]"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="paket-deskripsi"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Deskripsi (opsional)
                </label>
                <textarea
                  id="paket-deskripsi"
                  rows={2}
                  value={paketForm.deskripsi}
                  onChange={(e) =>
                    setPaketForm((prev) => ({
                      ...prev,
                      deskripsi: e.target.value,
                    }))
                  }
                  placeholder="Ringkasan singkat ruang lingkup MK..."
                  className="loka-field px-3 py-2 text-[13.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={busyId === 'paket-submit'}
                  onClick={closePaketModal}
                  className="h-[38px] px-4 rounded-[8px] border border-[#E4DFD4] bg-white text-[13px] font-medium text-[#334B51] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    busyId === 'paket-submit' ||
                    (paketModalMode === 'create' &&
                      availableMastersForPaket.length === 0)
                  }
                  className="loka-glass-btn-green h-[38px] px-4 rounded-[9px] text-[13px] font-semibold cursor-pointer"
                >
                  {busyId === 'paket-submit'
                    ? 'Menyimpan...'
                    : paketModalMode === 'create'
                      ? 'Tambah ke Paket'
                      : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Master Mata Kuliah */}
      {masterModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-master-mk-title"
          onClick={closeMasterModal}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[90vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-master-mk-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  {masterModalMode === 'create'
                    ? 'Tambah Master Mata Kuliah'
                    : 'Edit Master Mata Kuliah'}
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-1">
                  {masterModalMode === 'create'
                    ? 'Daftarkan identitas induk mata kuliah program studi sebelum dimasukkan ke paket kurikulum.'
                    : 'Perbarui identitas induk Master Mata Kuliah. Snapshot kurikulum yang sudah aktif tidak berubah.'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup"
                disabled={busyId === 'master-submit'}
                onClick={closeMasterModal}
                className="w-7 h-7 rounded-[7px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            {masterModalError && (
              <div
                role="alert"
                className="rounded-[9px] bg-[#F7EAE1] border border-[#E8B899] px-3.5 py-2.5 text-[12.5px] text-[#9A4213]"
              >
                {masterModalError}
              </div>
            )}

            <form onSubmit={handleMasterSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="master-mk-kode"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Kode MK
                </label>
                <input
                  id="master-mk-kode"
                  type="text"
                  required
                  maxLength={20}
                  value={masterForm.kode_mk}
                  onChange={(e) =>
                    setMasterForm((prev) => ({
                      ...prev,
                      kode_mk: e.target.value,
                    }))
                  }
                  placeholder="Contoh: TIK501"
                  className="loka-field h-[40px] px-3 text-[13.5px] font-mono text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="master-mk-nama"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Nama Mata Kuliah
                </label>
                <input
                  id="master-mk-nama"
                  type="text"
                  required
                  maxLength={100}
                  value={masterForm.nama_mk}
                  onChange={(e) =>
                    setMasterForm((prev) => ({
                      ...prev,
                      nama_mk: e.target.value,
                    }))
                  }
                  placeholder="Contoh: Basis Data"
                  className="loka-field h-[40px] px-3 text-[13.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="master-mk-deskripsi"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Deskripsi (opsional)
                </label>
                <textarea
                  id="master-mk-deskripsi"
                  rows={2}
                  value={masterForm.deskripsi}
                  onChange={(e) =>
                    setMasterForm((prev) => ({
                      ...prev,
                      deskripsi: e.target.value,
                    }))
                  }
                  placeholder="Ringkasan singkat mata kuliah..."
                  className="loka-field px-3 py-2 text-[13.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              {masterModalMode === 'edit' && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12.5px] font-medium text-[#15333A]">
                    Status
                  </span>
                  <SegmentedControl
                    ariaLabel="Status Master MK"
                    variant="light"
                    fullWidth
                    disabled={busyId === 'master-submit'}
                    value={masterForm.aktif ? 'aktif' : 'nonaktif'}
                    onChange={(val) =>
                      setMasterForm((prev) => ({
                        ...prev,
                        aktif: val === 'aktif',
                      }))
                    }
                    options={MASTER_ACTIVE_SEGMENT_OPTIONS}
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={busyId === 'master-submit'}
                  onClick={closeMasterModal}
                  className="h-[38px] px-4 rounded-[8px] border border-[#E4DFD4] bg-white text-[13px] font-medium text-[#334B51] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyId === 'master-submit'}
                  className="loka-glass-btn-green h-[38px] px-4 rounded-[9px] text-[13px] font-semibold cursor-pointer"
                >
                  {busyId === 'master-submit'
                    ? 'Menyimpan...'
                    : masterModalMode === 'create'
                      ? 'Tambah Master MK'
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
