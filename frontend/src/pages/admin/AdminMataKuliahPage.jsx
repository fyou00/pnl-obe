import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAdminWorkspace } from '../../context/AdminWorkspaceContext.jsx';
import {
  createMataKuliah,
  createPaketMk,
  deleteMataKuliah,
  deletePaketMk,
  listMataKuliah,
  listPaketMk,
  updateMataKuliah,
  updatePaketMk,
} from '../../lib/adminApi.js';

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
  const [semesterFilter, setSemesterFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busyId, setBusyId] = useState('');

  const [masterForm, setMasterForm] = useState({
    kode_mk: '',
    nama_mk: '',
    deskripsi: '',
    aktif: true,
  });
  const [editingMasterId, setEditingMasterId] = useState('');
  const [editMasterForm, setEditMasterForm] = useState({
    kode_mk: '',
    nama_mk: '',
    deskripsi: '',
    aktif: true,
  });

  const [paketForm, setPaketForm] = useState({
    mk_id: '',
    nama_mk: '',
    sks: 3,
    jam_per_minggu: '',
    semester: 1,
    deskripsi: '',
  });
  const [editingPaketId, setEditingPaketId] = useState('');
  const [editPaketForm, setEditPaketForm] = useState({
    nama_mk: '',
    sks: 3,
    jam_per_minggu: '',
    semester: 1,
    deskripsi: '',
  });

  const isDraft = selectedCurriculum?.status === 'Draft';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [masters, pakets] = await Promise.all([
        listMataKuliah({ limit: 100 }),
        selectedCurriculumId
          ? listPaketMk(selectedCurriculumId, {
              limit: 100,
              semester: semesterFilter ? Number(semesterFilter) : undefined,
            })
          : Promise.resolve([]),
      ]);
      setMasterList(masters);
      setPaketList(pakets);
    } catch (err) {
      setError(err.message || 'Gagal memuat data mata kuliah.');
    } finally {
      setLoading(false);
    }
  }, [selectedCurriculumId, semesterFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totals = useMemo(() => {
    let sks = 0;
    let jam = 0;
    let hasJam = false;
    for (const item of paketList) {
      sks += Number(item.sks || 0);
      if (item.jam_per_minggu !== null && item.jam_per_minggu !== undefined) {
        jam += Number(item.jam_per_minggu);
        hasJam = true;
      }
    }
    return { sks, jam: hasJam ? jam : null };
  }, [paketList]);

  const handleMasterCreate = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setBusyId('master-create');
    try {
      await createMataKuliah({
        ...masterForm,
        deskripsi: masterForm.deskripsi.trim() || null,
      });
      setMasterForm({ kode_mk: '', nama_mk: '', deskripsi: '', aktif: true });
      setFeedback('Master mata kuliah berhasil ditambahkan.');
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal membuat master mata kuliah.');
    } finally {
      setBusyId('');
    }
  };

  const handleMasterUpdate = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setBusyId(editingMasterId);
    try {
      await updateMataKuliah(editingMasterId, {
        ...editMasterForm,
        deskripsi: editMasterForm.deskripsi.trim() || null,
      });
      setEditingMasterId('');
      setFeedback('Master mata kuliah diperbarui.');
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal memperbarui master mata kuliah.');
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
      setFeedback(`Master MK ${mk.kode_mk} dihapus.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal menghapus master mata kuliah.');
    } finally {
      setBusyId('');
    }
  };

  const handlePickMaster = (mkId) => {
    const found = masterList.find((m) => m.id === mkId);
    setPaketForm((prev) => ({
      ...prev,
      mk_id: mkId,
      nama_mk: found ? found.nama_mk : prev.nama_mk,
      deskripsi: found?.deskripsi || '',
    }));
  };

  const handlePaketCreate = async (e) => {
    e.preventDefault();
    if (!selectedCurriculumId) return;
    setError('');
    setFeedback('');
    setBusyId('paket-create');
    try {
      await createPaketMk(selectedCurriculumId, {
        mk_id: paketForm.mk_id,
        nama_mk: paketForm.nama_mk,
        sks: Number(paketForm.sks),
        jam_per_minggu:
          paketForm.jam_per_minggu === ''
            ? null
            : Number(paketForm.jam_per_minggu),
        semester: Number(paketForm.semester),
        deskripsi: paketForm.deskripsi.trim() || null,
      });
      setPaketForm({
        mk_id: '',
        nama_mk: '',
        sks: 3,
        jam_per_minggu: '',
        semester: 1,
        deskripsi: '',
      });
      setFeedback('Mata kuliah ditambahkan ke paket kurikulum Draft.');
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal menambahkan MK ke kurikulum.');
    } finally {
      setBusyId('');
    }
  };

  const handlePaketUpdate = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setBusyId(editingPaketId);
    try {
      await updatePaketMk(selectedCurriculumId, editingPaketId, {
        nama_mk: editPaketForm.nama_mk,
        sks: Number(editPaketForm.sks),
        jam_per_minggu:
          editPaketForm.jam_per_minggu === ''
            ? null
            : Number(editPaketForm.jam_per_minggu),
        semester: Number(editPaketForm.semester),
        deskripsi: editPaketForm.deskripsi.trim() || null,
      });
      setEditingPaketId('');
      setFeedback('Paket mata kuliah kurikulum diperbarui.');
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal memperbarui paket MK.');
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
      setFeedback(`${item.nama_mk} dihapus dari paket kurikulum.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal menghapus MK dari paket kurikulum.');
    } finally {
      setBusyId('');
    }
  };

  const masterById = Object.fromEntries(masterList.map((m) => [m.id, m]));

  return (
    <div className="max-w-[1136px] flex flex-col gap-6">
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
            Mata Kuliah Paket
          </h1>
          <p className="text-[14px] text-[#566B70] mt-2">
            Kelola identitas Master Mata Kuliah dan snapshot paket MK per
            semester pada versi kurikulum.
          </p>
        </div>

        <select
          aria-label="Pilih versi kurikulum"
          value={selectedCurriculumId}
          onChange={(e) => setSelectedCurriculumId(e.target.value)}
          disabled={curricula.length === 0}
          className="min-w-[218px] h-[38px] px-3 rounded-[7px] bg-white border border-[#E4DFD4] text-[12px] font-medium"
        >
          {curricula.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nama} ({item.status})
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('paket')}
          className={[
            'h-[36px] px-4 rounded-[7px] text-[12.5px] font-medium cursor-pointer',
            tab === 'paket'
              ? 'bg-[#15333A] hover:bg-[#193A40] text-white transition-colors'
              : 'bg-white border border-[#E4DFD4] text-[#334B51]',
          ].join(' ')}
        >
          Paket MK Kurikulum
        </button>
        <button
          type="button"
          onClick={() => setTab('master')}
          className={[
            'h-[36px] px-4 rounded-[7px] text-[12.5px] font-medium cursor-pointer',
            tab === 'master'
              ? 'bg-[#15333A] hover:bg-[#193A40] text-white transition-colors'
              : 'bg-white border border-[#E4DFD4] text-[#334B51]',
          ].join(' ')}
        >
          Master Mata Kuliah ({masterList.length})
        </button>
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

      {tab === 'paket' ? (
        <>
          {selectedCurriculum && !isDraft && (
            <div className="rounded-[10px] bg-white border border-[#E4DFD4] px-4 py-3 text-[13px] text-[#334B51]">
              Kurikulum <strong>{selectedCurriculum.nama}</strong> berstatus{' '}
              <strong>{selectedCurriculum.status}</strong> (read-only).
            </div>
          )}

          {isDraft && (
            <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6">
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                Tambah MK ke Paket Kurikulum
              </h2>
              <form
                onSubmit={handlePaketCreate}
                className="mt-4 grid grid-cols-1 md:grid-cols-[240px_1fr_80px_80px_115px_auto] gap-3 items-end"
              >
                <div className="flex flex-col gap-1.5">
                  <label className="text-[12px] font-medium text-[#334B51]">
                    Master MK
                  </label>
                  <select
                    required
                    value={paketForm.mk_id}
                    onChange={(e) => handlePickMaster(e.target.value)}
                    className="h-[38px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px]"
                  >
                    <option value="">Pilih Master MK</option>
                    {masterList
                      .filter((m) => m.aktif)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.kode_mk} · {m.nama_mk}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[12px] font-medium text-[#334B51]">
                    Nama MK pada versi kurikulum
                  </label>
                  <input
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
                    className="h-[38px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px]"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[12px] font-medium text-[#334B51]">
                    SKS
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={20}
                    value={paketForm.sks}
                    onChange={(e) =>
                      setPaketForm((prev) => ({ ...prev, sks: e.target.value }))
                    }
                    className="h-[38px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px]"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[12px] font-medium text-[#334B51]">
                    Jam
                  </label>
                  <input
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
                    className="h-[38px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px]"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[12px] font-medium text-[#334B51]">
                    Semester
                  </label>
                  <select
                    value={paketForm.semester}
                    onChange={(e) =>
                      setPaketForm((prev) => ({
                        ...prev,
                        semester: Number(e.target.value),
                      }))
                    }
                    className="h-[38px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px]"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={busyId === 'paket-create'}
                  className="h-[38px] px-4 rounded-[7px] bg-[#15333A] hover:bg-[#193A40] text-white transition-colors text-[12px] font-medium cursor-pointer"
                >
                  + Tambah
                </button>
              </form>
            </section>
          )}

          <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                Daftar Paket MK ({paketList.length})
              </h2>

              <select
                aria-label="Filter semester"
                value={semesterFilter}
                onChange={(e) => setSemesterFilter(e.target.value)}
                className="h-[36px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[12px]"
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
              <p className="py-6 text-[13px] text-[#566B70]">
                Memuat paket mata kuliah...
              </p>
            ) : paketList.length === 0 ? (
              <p className="py-6 text-[13px] text-[#566B70]">
                Belum ada mata kuliah dalam paket kurikulum ini.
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
                        <th className="py-3 pl-3 text-right w-32">Aksi</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4] text-[13px]">
                    {paketList.map((item, idx) => {
                      const master = masterById[item.mk_id];
                      const isEditing = editingPaketId === item.id;
                      return isEditing ? (
                        <tr key={item.id} className="bg-[#FAF8F3]">
                          <td colSpan={isDraft ? 6 : 5} className="py-3 px-2">
                            <form
                              onSubmit={handlePaketUpdate}
                              className="grid grid-cols-1 md:grid-cols-[110px_1fr_80px_80px_100px_auto_auto] gap-2.5 items-center"
                            >
                              <span className="font-mono text-[12px] font-semibold text-[#334B51]">
                                {master?.kode_mk || '—'}
                              </span>
                              <input
                                type="text"
                                required
                                maxLength={100}
                                value={editPaketForm.nama_mk}
                                onChange={(e) =>
                                  setEditPaketForm((prev) => ({
                                    ...prev,
                                    nama_mk: e.target.value,
                                  }))
                                }
                                className="h-[34px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white text-[13px]"
                              />
                              <input
                                type="number"
                                required
                                min={1}
                                max={20}
                                aria-label="Edit SKS"
                                value={editPaketForm.sks}
                                onChange={(e) =>
                                  setEditPaketForm((prev) => ({
                                    ...prev,
                                    sks: e.target.value,
                                  }))
                                }
                                className="h-[34px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white text-[13px]"
                              />
                              <input
                                type="number"
                                min={1}
                                max={40}
                                placeholder="Jam"
                                aria-label="Edit Jam"
                                value={editPaketForm.jam_per_minggu}
                                onChange={(e) =>
                                  setEditPaketForm((prev) => ({
                                    ...prev,
                                    jam_per_minggu: e.target.value,
                                  }))
                                }
                                className="h-[34px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white text-[13px]"
                              />
                              <select
                                value={editPaketForm.semester}
                                onChange={(e) =>
                                  setEditPaketForm((prev) => ({
                                    ...prev,
                                    semester: Number(e.target.value),
                                  }))
                                }
                                className="h-[34px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white text-[13px]"
                              >
                                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                                  <option key={s} value={s}>
                                    Smt {s}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="submit"
                                disabled={busyId === item.id}
                                className="h-[34px] px-3 rounded-[7px] bg-[#15333A] hover:bg-[#193A40] text-white transition-colors text-[12px] font-medium cursor-pointer"
                              >
                                Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPaketId('')}
                                className="h-[34px] px-3 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] cursor-pointer"
                              >
                                Batal
                              </button>
                            </form>
                          </td>
                        </tr>
                      ) : (
                        <tr key={item.id} className="hover:bg-[#FAF8F3]/70">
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
                          </td>
                          <td className="py-3 px-3 text-center font-medium text-[#15333A] tabular-nums">
                            {item.sks}
                          </td>
                          <td className="py-3 px-3 text-center text-[#334B51] tabular-nums">
                            {item.jam_per_minggu ?? '—'}
                          </td>
                          {isDraft && (
                            <td className="py-3 pl-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPaketId(item.id);
                                    setEditPaketForm({
                                      nama_mk: item.nama_mk,
                                      sks: item.sks,
                                      jam_per_minggu:
                                        item.jam_per_minggu !== null &&
                                        item.jam_per_minggu !== undefined
                                          ? String(item.jam_per_minggu)
                                          : '',
                                      semester: item.semester,
                                      deskripsi: item.deskripsi || '',
                                    });
                                  }}
                                  className="h-[30px] px-2.5 rounded-[7px] border border-[#E4DFD4] text-[12px] hover:bg-[#FAF8F3] cursor-pointer"
                                >
                                  Ubah
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => handlePaketDelete(item)}
                                  className="h-[30px] px-2.5 rounded-[7px] border border-[#E4DFD4] text-[12px] text-[#B55824] hover:bg-[#F7EAE1] cursor-pointer"
                                >
                                  Hapus
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-[#E4DFD4] bg-[#FAF8F3]/70 text-[12.5px] font-semibold text-[#15333A]">
                      <td colSpan={3} className="py-3 pr-4">
                        Total ({paketList.length} mata kuliah)
                      </td>
                      <td className="py-3 px-3 text-center tabular-nums">
                        {totals.sks}
                      </td>
                      <td className="py-3 px-3 text-center tabular-nums">
                        {totals.jam ?? '—'}
                      </td>
                      {isDraft && <td />}
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>
        </>
      ) : (
        <>
          <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6">
            <h2 className="text-[17px] font-semibold text-[#15333A]">
              Tambah Master Mata Kuliah
            </h2>
            <form
              onSubmit={handleMasterCreate}
              className="mt-4 grid grid-cols-[160px_1fr_1fr_auto] gap-3 items-end"
            >
              <div className="flex flex-col gap-1.5">
                <label className="text-[12px] font-medium text-[#334B51]">
                  Kode MK
                </label>
                <input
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
                  placeholder="TIK501"
                  className="h-[38px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px]"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[12px] font-medium text-[#334B51]">
                  Nama Mata Kuliah
                </label>
                <input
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
                  placeholder="Basis Data"
                  className="h-[38px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px]"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[12px] font-medium text-[#334B51]">
                  Deskripsi (opsional)
                </label>
                <input
                  type="text"
                  value={masterForm.deskripsi}
                  onChange={(e) =>
                    setMasterForm((prev) => ({
                      ...prev,
                      deskripsi: e.target.value,
                    }))
                  }
                  className="h-[38px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13px]"
                />
              </div>
              <button
                type="submit"
                disabled={busyId === 'master-create'}
                className="h-[38px] px-4 rounded-[7px] bg-[#15333A] hover:bg-[#193A40] text-white transition-colors text-[12px] font-medium cursor-pointer"
              >
                + Tambah Master MK
              </button>
            </form>
          </section>

          <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6">
            <h2 className="text-[17px] font-semibold text-[#15333A] mb-4">
              Daftar Master Mata Kuliah ({masterList.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4DFD4] text-[11.5px] font-semibold text-[#566B70]">
                    <th className="py-3 pr-3 w-12">No</th>
                    <th className="py-3 pr-4 w-32">Kode MK</th>
                    <th className="py-3 pr-4">Mata Kuliah</th>
                    <th className="py-3 pr-4 w-28">Status</th>
                    <th className="py-3 pl-3 text-right w-32">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4] text-[13px]">
                  {masterList.map((mk, idx) => {
                    const isEditing = editingMasterId === mk.id;
                    return isEditing ? (
                      <tr key={mk.id} className="bg-[#FAF8F3]">
                        <td colSpan={5} className="py-3 px-2">
                          <form
                            onSubmit={handleMasterUpdate}
                            className="grid grid-cols-[140px_1fr_auto_auto_auto] gap-3 items-center"
                          >
                            <input
                              type="text"
                              required
                              maxLength={20}
                              value={editMasterForm.kode_mk}
                              onChange={(e) =>
                                setEditMasterForm((prev) => ({
                                  ...prev,
                                  kode_mk: e.target.value,
                                }))
                              }
                              className="h-[34px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white text-[13px]"
                            />
                            <input
                              type="text"
                              required
                              maxLength={100}
                              value={editMasterForm.nama_mk}
                              onChange={(e) =>
                                setEditMasterForm((prev) => ({
                                  ...prev,
                                  nama_mk: e.target.value,
                                }))
                              }
                              className="h-[34px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white text-[13px]"
                            />
                            <label className="text-[12px] inline-flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={editMasterForm.aktif}
                                onChange={(e) =>
                                  setEditMasterForm((prev) => ({
                                    ...prev,
                                    aktif: e.target.checked,
                                  }))
                                }
                              />
                              <span>Aktif</span>
                            </label>
                            <button
                              type="submit"
                              disabled={busyId === mk.id}
                              className="h-[34px] px-3 rounded-[7px] bg-[#15333A] hover:bg-[#193A40] text-white transition-colors text-[12px] font-medium cursor-pointer"
                            >
                              Simpan
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingMasterId('')}
                              className="h-[34px] px-3 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] cursor-pointer"
                            >
                              Batal
                            </button>
                          </form>
                        </td>
                      </tr>
                    ) : (
                      <tr key={mk.id} className="hover:bg-[#FAF8F3]/70">
                        <td className="py-3 pr-3 text-[#566B70] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 pr-4 font-mono text-[12px] font-semibold text-[#334B51] whitespace-nowrap">
                          {mk.kode_mk}
                        </td>
                        <td className="py-3 pr-4 font-medium text-[#15333A]">
                          {mk.nama_mk}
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
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMasterId(mk.id);
                                setEditMasterForm({
                                  kode_mk: mk.kode_mk,
                                  nama_mk: mk.nama_mk,
                                  deskripsi: mk.deskripsi || '',
                                  aktif: mk.aktif,
                                });
                              }}
                              className="h-[30px] px-2.5 rounded-[7px] border border-[#E4DFD4] text-[12px] hover:bg-[#FAF8F3] cursor-pointer"
                            >
                              Ubah
                            </button>
                            <button
                              type="button"
                              disabled={busyId === mk.id}
                              onClick={() => handleMasterDelete(mk)}
                              className="h-[30px] px-2.5 rounded-[7px] border border-[#E4DFD4] text-[12px] text-[#B55824] hover:bg-[#F7EAE1] cursor-pointer"
                            >
                              Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
