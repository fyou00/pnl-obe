import { useCallback, useEffect, useMemo, useState } from 'react';
import { LoadingSkeleton } from '../../components/states/SystemStates.jsx';
import {
  KeyIcon,
  PencilIcon,
  UploadIcon,
} from '../../components/ui/ActionIcons.jsx';
import NeuActionButton from '../../components/ui/NeuActionButton.jsx';
import SearchInput from '../../components/ui/SearchInput.jsx';
import SegmentedControl from '../../components/ui/SegmentedControl.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  commitImportPengguna,
  createPengguna,
  downloadPenggunaImportTemplate,
  fetchAllPages,
  listAngkatan,
  listPengguna,
  previewImportPengguna,
  resetPenggunaPassword,
  updatePengguna,
} from '../../lib/adminApi.js';

const ROLE_FILTER_OPTIONS = [
  { value: '', label: 'Semua' },
  { value: 'Dosen', label: 'Dosen' },
  { value: 'Mahasiswa', label: 'Mahasiswa' },
  { value: 'Admin', label: 'Admin' },
];

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Semua' },
  { value: 'aktif', label: 'Aktif' },
  { value: 'nonaktif', label: 'Nonaktif' },
];

const CREATE_ROLE_OPTIONS = [
  { value: 'Dosen', label: 'Dosen' },
  { value: 'Mahasiswa', label: 'Mahasiswa' },
];

const IMPORT_ROLE_OPTIONS = [
  { value: 'Mahasiswa', label: 'Mahasiswa (NIM)' },
  { value: 'Dosen', label: 'Dosen (NIDN)' },
];

function utf8ByteLength(value) {
  return new TextEncoder().encode(value).length;
}

function RoleBadge({ role }) {
  if (role === 'Admin') {
    return (
      <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#15333A] text-white text-[11.5px] font-semibold">
        Admin
      </span>
    );
  }
  if (role === 'Dosen') {
    return (
      <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#E6F0EE] border border-[#D4E3E0] text-[#15333A] text-[11.5px] font-semibold">
        Dosen
      </span>
    );
  }
  return (
    <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#FAF8F3] border border-[#E4DFD4] text-[#334B51] text-[11.5px] font-semibold">
      Mahasiswa
    </span>
  );
}

export default function AdminPenggunaPage() {
  const { user: currentAdmin } = useAuth();

  const [allUsers, setAllUsers] = useState([]);
  const [users, setUsers] = useState([]);
  const [cohorts, setCohorts] = useState([]);

  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [modalError, setModalError] = useState('');

  const [importRole, setImportRole] = useState('Mahasiswa');
  const [importDefaultAngkatanId, setImportDefaultAngkatanId] = useState('');
  const [importFile, setImportFile] = useState(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [importPreview, setImportPreview] = useState(null);
  const [ignoreImportErrors, setIgnoreImportErrors] = useState(false);

  const [createForm, setCreateForm] = useState({
    role: 'Dosen',
    nim_nidn: '',
    nama: '',
    email: '',
    password: '',
    angkatan_id: '',
  });
  const [showCreatePassword, setShowCreatePassword] = useState(false);

  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({
    nim_nidn: '',
    nama: '',
    email: '',
    angkatan_id: '',
  });

  const [resetTarget, setResetTarget] = useState(null);
  const [resetForm, setResetForm] = useState({
    reset_ke_nim_nidn: false,
    wajib_ganti_password: true,
    password_baru: '',
    alasan: '',
  });
  const [showResetPassword, setShowResetPassword] = useState(false);

  const loadMetadata = useCallback(async () => {
    try {
      const [allData, cohortData] = await Promise.all([
        fetchAllPages(listPengguna),
        fetchAllPages(listAngkatan),
      ]);
      setAllUsers(allData);
      setCohorts(cohortData);
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar pengguna prodi.');
    }
  }, []);

  const loadFilteredUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAllPages(listPengguna, {
        role: roleFilter || undefined,
        aktif:
          statusFilter === 'aktif'
            ? true
            : statusFilter === 'nonaktif'
              ? false
              : undefined,
        q: searchQuery.trim() || undefined,
      });
      setUsers(data);
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar pengguna.');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, searchQuery, statusFilter]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadFilteredUsers();
  }, [loadFilteredUsers]);

  useEffect(() => {
    if (!importModalOpen && !createModalOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (createModalOpen && busyKey !== 'create') {
        setCreateModalOpen(false);
        setModalError('');
      }
      if (
        importModalOpen &&
        busyKey !== 'import-preview' &&
        busyKey !== 'import-commit'
      ) {
        setImportModalOpen(false);
        setModalError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busyKey, createModalOpen, importModalOpen]);

  const openCreateModal = () => {
    setError('');
    setFeedback('');
    setModalError('');
    setCreateForm({
      role: 'Dosen',
      nim_nidn: '',
      nama: '',
      email: '',
      password: '',
      angkatan_id: '',
    });
    setShowCreatePassword(false);
    setCreateModalOpen(true);
  };

  const openImportModal = () => {
    setError('');
    setFeedback('');
    setModalError('');
    setImportFile(null);
    setImportPreview(null);
    setIgnoreImportErrors(false);
    setFileInputKey((k) => k + 1);
    setImportModalOpen(true);
  };

  const stats = useMemo(() => {
    let dosenCount = 0;
    let mahasiswaCount = 0;
    let inactiveCount = 0;
    for (const item of allUsers) {
      if (item.role === 'Dosen') dosenCount += 1;
      if (item.role === 'Mahasiswa') mahasiswaCount += 1;
      if (!item.aktif) inactiveCount += 1;
    }
    return {
      total: allUsers.length,
      dosenCount,
      mahasiswaCount,
      inactiveCount,
    };
  }, [allUsers]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setModalError('');
    setFeedback('');

    const pwBytes = utf8ByteLength(createForm.password);
    if (pwBytes < 8 || pwBytes > 72) {
      setModalError('Password awal harus terdiri dari 8–72 byte UTF-8.');
      return;
    }

    setBusyKey('create');
    try {
      const payload = {
        role: createForm.role,
        nim_nidn: createForm.nim_nidn.trim(),
        nama: createForm.nama.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
        aktif: true,
        ...(createForm.role === 'Mahasiswa' && createForm.angkatan_id
          ? { angkatan_id: createForm.angkatan_id }
          : {}),
      };
      const created = await createPengguna(payload);
      setCreateModalOpen(false);
      setModalError('');
      setCreateForm({
        role: createForm.role,
        nim_nidn: '',
        nama: '',
        email: '',
        password: '',
        angkatan_id: '',
      });
      setShowCreatePassword(false);
      setFeedback(`Akun ${created.role} (${created.email}) berhasil dibuat.`);
      await Promise.all([loadMetadata(), loadFilteredUsers()]);
    } catch (err) {
      setModalError(err.message || 'Gagal membuat akun pengguna baru.');
    } finally {
      setBusyKey('');
    }
  };

  const openEdit = (target) => {
    setError('');
    setFeedback('');
    setEditingUser(target);
    setEditForm({
      nim_nidn: target.nim_nidn,
      nama: target.nama,
      email: target.email,
      angkatan_id: '',
    });
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setError('');
    setFeedback('');
    setBusyKey(`edit-${editingUser.id}`);
    try {
      const payload = {
        nim_nidn: editForm.nim_nidn.trim(),
        nama: editForm.nama.trim(),
        email: editForm.email.trim(),
      };
      if (
        editingUser.role === 'Mahasiswa' &&
        !editingUser.angkatan_id &&
        editForm.angkatan_id
      ) {
        payload.angkatan_id = editForm.angkatan_id;
      }
      const updated = await updatePengguna(editingUser.id, payload);
      setEditingUser(null);
      setFeedback(`Data pengguna ${updated.nama} berhasil diperbarui.`);
      await Promise.all([loadMetadata(), loadFilteredUsers()]);
    } catch (err) {
      setError(err.message || 'Gagal memperbarui data pengguna.');
    } finally {
      setBusyKey('');
    }
  };

  const handleToggleActive = async (target) => {
    setError('');
    setFeedback('');
    setBusyKey(`toggle-${target.id}`);
    try {
      const updated = await updatePengguna(target.id, { aktif: !target.aktif });
      setFeedback(
        updated.aktif
          ? `Akun ${updated.nama} diaktifkan kembali.`
          : `Akun ${updated.nama} dinonaktifkan dan sesi aktifnya dicabut.`,
      );
      await Promise.all([loadMetadata(), loadFilteredUsers()]);
    } catch (err) {
      setError(err.message || 'Gagal mengubah status aktif pengguna.');
    } finally {
      setBusyKey('');
    }
  };

  const handleDownloadTemplate = async (fmt) => {
    setModalError('');
    setBusyKey(`tpl-${fmt}`);
    try {
      await downloadPenggunaImportTemplate({ role: importRole, format: fmt });
    } catch (err) {
      setModalError(err.message || 'Gagal mengunduh template import pengguna.');
    } finally {
      setBusyKey('');
    }
  };

  const handlePreviewImport = async (e) => {
    e.preventDefault();
    setModalError('');
    setFeedback('');
    if (!importFile) {
      setModalError('Pilih file Excel (.xlsx) atau CSV (.csv) terlebih dahulu.');
      return;
    }

    setBusyKey('import-preview');
    try {
      const preview = await previewImportPengguna({
        file: importFile,
        role: importRole,
        defaultAngkatanId:
          importRole === 'Mahasiswa' ? importDefaultAngkatanId : undefined,
      });
      setImportPreview(preview);
      setIgnoreImportErrors(false);
    } catch (err) {
      setImportPreview(null);
      setModalError(err.message || 'Gagal membaca file import.');
    } finally {
      setBusyKey('');
    }
  };

  const handleCommitImport = async () => {
    if (!importFile || !importPreview) return;
    setModalError('');
    setFeedback('');
    setBusyKey('import-commit');
    try {
      const result = await commitImportPengguna({
        file: importFile,
        role: importRole,
        defaultAngkatanId:
          importRole === 'Mahasiswa' ? importDefaultAngkatanId : undefined,
        abaikanBarisError: ignoreImportErrors,
      });
      setImportModalOpen(false);
      setModalError('');
      setImportFile(null);
      setImportPreview(null);
      setIgnoreImportErrors(false);
      setFileInputKey((k) => k + 1);
      setFeedback(
        `Import ${result.role} selesai: ${result.dibuat} akun dibuat (username & password awal = NIM/NIDN), ${result.dilewati} dilewati, ${result.gagal} gagal.`,
      );
      await Promise.all([loadMetadata(), loadFilteredUsers()]);
    } catch (err) {
      setModalError(err.message || 'Gagal menyimpan hasil import pengguna.');
    } finally {
      setBusyKey('');
    }
  };

  const openResetModal = (target) => {
    setError('');
    setFeedback('');
    setResetTarget(target);
    setResetForm({
      reset_ke_nim_nidn: false,
      wajib_ganti_password: true,
      password_baru: '',
      alasan: '',
    });
    setShowResetPassword(false);
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    setError('');
    setFeedback('');

    if (!resetForm.reset_ke_nim_nidn) {
      const pwBytes = utf8ByteLength(resetForm.password_baru);
      if (pwBytes < 8 || pwBytes > 72) {
        setError('Password baru harus terdiri dari 8–72 byte UTF-8.');
        return;
      }
    }

    setBusyKey(`reset-${resetTarget.id}`);
    try {
      await resetPenggunaPassword(resetTarget.id, {
        reset_ke_nim_nidn: resetForm.reset_ke_nim_nidn,
        wajib_ganti_password: resetForm.reset_ke_nim_nidn
          ? true
          : resetForm.wajib_ganti_password,
        ...(resetForm.reset_ke_nim_nidn
          ? {}
          : { password_baru: resetForm.password_baru }),
        alasan: resetForm.alasan.trim() || null,
      });
      const targetName = resetTarget.nama;
      const targetNim = resetTarget.nim_nidn;
      const usedDefault = resetForm.reset_ke_nim_nidn;
      setResetTarget(null);
      setResetForm({
        reset_ke_nim_nidn: false,
        wajib_ganti_password: true,
        password_baru: '',
        alasan: '',
      });
      setFeedback(
        usedDefault
          ? `Password ${targetName} direset ke NIM/NIDN (${targetNim}) dan wajib diganti pada login berikutnya.`
          : `Password ${targetName} berhasil direset dan seluruh sesi lamanya dicabut.`,
      );
      await Promise.all([loadMetadata(), loadFilteredUsers()]);
    } catch (err) {
      setError(err.message || 'Gagal mereset password pengguna.');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
            Manajemen Pengguna
          </h1>
          <p className="text-[14px] text-[#566B70] mt-2">
            Kelola akun Dosen dan Mahasiswa pada program studi Anda: pembuatan
            akun, pembaruan profil, penonaktifan akses, dan reset password.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={openImportModal}
            className="h-[40px] px-4 rounded-[10px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[13px] font-semibold text-[#15333A] inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <UploadIcon />
            <span>Import Excel / CSV</span>
          </button>
          <NeuActionButton onClick={openCreateModal}>
            Tambah Manual
          </NeuActionButton>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[10px] bg-[#FEF3F2] border border-[#FECDCA] px-4 py-3 text-[13px] text-[#B42318]"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-[10px] bg-[#E6F2EE] border border-[#C6DFD7] px-4 py-3 text-[13px] text-[#1A5C4D]"
        >
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Total Pengguna
          </span>
          <span className="relative text-[28px] font-bold leading-[32px] text-[#15333A] tabular-nums">
            {stats.total}
          </span>
          <span className="relative text-[12px] text-[#566B70]">
            Terdaftar pada program studi
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Dosen
          </span>
          <span className="relative text-[28px] font-bold leading-[32px] text-[#15333A] tabular-nums">
            {stats.dosenCount}
          </span>
          <span className="relative text-[12px] text-[#566B70]">
            Pengampu mata kuliah
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Mahasiswa
          </span>
          <span className="relative text-[28px] font-bold leading-[32px] text-[#15333A] tabular-nums">
            {stats.mahasiswaCount}
          </span>
          <span className="relative text-[12px] text-[#566B70]">
            Peserta pembelajaran OBE
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Akun Nonaktif
          </span>
          <span className="relative text-[28px] font-bold leading-[32px] text-[#B55824] tabular-nums">
            {stats.inactiveCount}
          </span>
          <span className="relative text-[12px] text-[#566B70]">
            Akses login dibekukan
          </span>
        </div>
      </div>

      <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SegmentedControl
            ariaLabel="Filter peran pengguna"
            variant="light"
            size="sm"
            value={roleFilter}
            onChange={setRoleFilter}
            options={ROLE_FILTER_OPTIONS}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <SegmentedControl
              ariaLabel="Filter status akun"
              variant="light"
              size="sm"
              value={statusFilter}
              onChange={setStatusFilter}
              options={STATUS_FILTER_OPTIONS}
            />

            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Cari nama, email, atau NIM/NIDN..."
              ariaLabel="Cari pengguna"
              className="w-[250px]"
            />
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton variant="table" />
        ) : users.length === 0 ? (
          <p className="py-6 text-[13px] text-[#566B70]">
            Tidak ada pengguna yang sesuai dengan filter saat ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4DFD4] text-[11.5px] font-semibold text-[#566B70]">
                  <th className="py-3 pr-4">Pengguna</th>
                  <th className="py-3 pr-4 whitespace-nowrap">NIM / NIDN</th>
                  <th className="py-3 pr-4">Peran</th>
                  <th className="py-3 pr-4">Angkatan</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4] text-[13px]">
                {users.map((item) => {
                  const isSelf = item.id === currentAdmin?.id;
                  const isAdminAccount = item.role === 'Admin';
                  const rowBusy =
                    busyKey === `toggle-${item.id}` ||
                    busyKey === `edit-${item.id}` ||
                    busyKey === `reset-${item.id}`;

                  return (
                    <tr key={item.id} className="hover:bg-[#FAF8F3]/70">
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-[#15333A]">
                          {item.nama}
                        </div>
                        <div className="text-[12px] text-[#566B70]">
                          {item.email}
                        </div>
                      </td>
                      <td className="py-3 pr-4 font-mono text-[12px] text-[#334B51] whitespace-nowrap">
                        {item.nim_nidn}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <RoleBadge role={item.role} />
                      </td>
                      <td className="py-3 pr-4 text-[#334B51] whitespace-nowrap">
                        {item.role === 'Mahasiswa'
                          ? item.tahun_masuk
                            ? `Angkatan ${item.tahun_masuk}`
                            : 'Belum ditetapkan'
                          : '—'}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <div className="inline-flex flex-wrap items-center gap-1.5">
                          <span
                            className={[
                              'inline-flex items-center h-6 px-2.5 rounded-full text-[11.5px] font-semibold',
                              item.aktif
                                ? 'bg-[#E6F2EE] border border-[#C6DFD7] text-[#1A5C4D]'
                                : 'bg-[#F7EAE1] border border-[#E8B899] text-[#B55824]',
                            ].join(' ')}
                          >
                            {item.aktif ? 'Aktif' : 'Nonaktif'}
                          </span>
                          {item.wajib_ganti_password && (
                            <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#FDF6EB] border border-[#ECCD9F] text-[#7A4A0B] text-[11px] font-semibold">
                              Belum Ganti Password
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        {isAdminAccount ? (
                          <span className="inline-flex items-center h-7 px-2.5 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[11.5px] font-medium text-[#566B70]">
                            {isSelf ? 'Akun Anda' : 'Terlindungi'}
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => handleToggleActive(item)}
                              className={[
                                'h-[32px] px-3 rounded-[7px] border text-[12px] font-semibold cursor-pointer transition-colors disabled:opacity-50',
                                item.aktif
                                  ? 'border-[#E8B899]/60 bg-[#F7EAE1] hover:bg-[#F0D5C2] text-[#9A4213]'
                                  : 'border-[#B8DCD0] bg-[#E6F2EE]/70 hover:bg-[#E6F2EE] text-[#1A5C4D]',
                              ].join(' ')}
                            >
                              {item.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                            <button
                              type="button"
                              title={`Reset password ${item.nama}`}
                              aria-label={`Reset password ${item.nama}`}
                              disabled={rowBusy}
                              onClick={() => openResetModal(item)}
                              className="w-[32px] h-[32px] rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[#566B70] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                            >
                              <KeyIcon />
                            </button>
                            <button
                              type="button"
                              title={`Edit ${item.nama}`}
                              aria-label={`Edit ${item.nama}`}
                              disabled={rowBusy}
                              onClick={() => openEdit(item)}
                              className="w-[32px] h-[32px] rounded-[7px] border border-[#E4DFD4] bg-white hover:border-[#15333A] hover:bg-[#FAF8F3] text-[#566B70] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                            >
                              <PencilIcon />
                            </button>
                          </div>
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

      {editingUser && (
        <div
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
          onClick={() => setEditingUser(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-user-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-4"
          >
            <h2
              id="edit-user-title"
              className="text-[19px] font-semibold text-[#15333A]"
            >
              Edit Pengguna · {editingUser.role}
            </h2>

            <form onSubmit={handleUpdate} className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="edit-user-nim"
                  className="text-[12px] font-medium text-[#334B51]"
                >
                  NIM / NIDN
                </label>
                <input
                  id="edit-user-nim"
                  type="text"
                  required
                  maxLength={20}
                  value={editForm.nim_nidn}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      nim_nidn: e.target.value,
                    }))
                  }
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="edit-user-nama"
                  className="text-[12px] font-medium text-[#334B51]"
                >
                  Nama Lengkap
                </label>
                <input
                  id="edit-user-nama"
                  type="text"
                  required
                  maxLength={100}
                  value={editForm.nama}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, nama: e.target.value }))
                  }
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="edit-user-email"
                  className="text-[12px] font-medium text-[#334B51]"
                >
                  Email Institusi
                </label>
                <input
                  id="edit-user-email"
                  type="email"
                  required
                  maxLength={100}
                  value={editForm.email}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              {editingUser.role === 'Mahasiswa' && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="edit-user-angkatan"
                    className="text-[12px] font-medium text-[#334B51]"
                  >
                    Angkatan
                  </label>
                  {editingUser.angkatan_id ? (
                    <input
                      id="edit-user-angkatan"
                      type="text"
                      disabled
                      value={`Angkatan ${editingUser.tahun_masuk} (terkunci)`}
                      className="loka-field h-[40px] px-3 text-[13px] text-[#566B70]"
                    />
                  ) : (
                    <select
                      id="edit-user-angkatan"
                      value={editForm.angkatan_id}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          angkatan_id: e.target.value,
                        }))
                      }
                      className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                    >
                      <option value="">— Belum ditetapkan —</option>
                      {cohorts.map((cohort) => (
                        <option key={cohort.id} value={cohort.id}>
                          Angkatan {cohort.tahun_masuk}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="h-[36px] px-3.5 rounded-[8px] border border-[#E4DFD4] text-[12.5px] font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyKey === `edit-${editingUser.id}`}
                  className="loka-glass-btn-green h-[36px] px-4 rounded-[9px] text-[12.5px] font-semibold cursor-pointer"
                >
                  {busyKey === `edit-${editingUser.id}`
                    ? 'Menyimpan...'
                    : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resetTarget && (
        <div
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
          onClick={() => setResetTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-pw-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-4"
          >
            <div>
              <h2
                id="reset-pw-title"
                className="text-[19px] font-semibold text-[#15333A]"
              >
                Reset Password
              </h2>
              <p className="text-[13px] text-[#566B70] mt-1">
                Target: <strong className="text-[#15333A]">{resetTarget.nama}</strong>{' '}
                ({resetTarget.email}). Seluruh sesi aktif pengguna ini akan
                dicabut.
              </p>
            </div>

            <form
              onSubmit={handleResetPassword}
              className="flex flex-col gap-3.5"
            >
              <label className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#15333A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={resetForm.reset_ke_nim_nidn}
                  onChange={(e) =>
                    setResetForm((prev) => ({
                      ...prev,
                      reset_ke_nim_nidn: e.target.checked,
                      password_baru: e.target.checked ? '' : prev.password_baru,
                      wajib_ganti_password: e.target.checked
                        ? true
                        : prev.wajib_ganti_password,
                    }))
                  }
                  className="accent-[#15333A]"
                />
                <span>
                  Reset ke NIM/NIDN ({resetTarget.nim_nidn}) &amp; wajibkan ganti
                  password
                </span>
              </label>

              {!resetForm.reset_ke_nim_nidn && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="reset-pw-input"
                      className="text-[12px] font-medium text-[#334B51]"
                    >
                      Password baru (minimal 8 karakter)
                    </label>
                    <input
                      id="reset-pw-input"
                      type={showResetPassword ? 'text' : 'password'}
                      required
                      value={resetForm.password_baru}
                      onChange={(e) =>
                        setResetForm((prev) => ({
                          ...prev,
                          password_baru: e.target.value,
                        }))
                      }
                      placeholder="Minimal 8 karakter"
                      className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                    />
                  </div>

                  <label className="inline-flex items-center gap-2 text-[12.5px] text-[#566B70] cursor-pointer w-fit">
                    <input
                      type="checkbox"
                      checked={showResetPassword}
                      onChange={(e) => setShowResetPassword(e.target.checked)}
                      className="accent-[#15333A]"
                    />
                    <span>Tampilkan password</span>
                  </label>

                  <label className="inline-flex items-center gap-2 text-[12.5px] text-[#334B51] cursor-pointer w-fit">
                    <input
                      type="checkbox"
                      checked={resetForm.wajib_ganti_password}
                      onChange={(e) =>
                        setResetForm((prev) => ({
                          ...prev,
                          wajib_ganti_password: e.target.checked,
                        }))
                      }
                      className="accent-[#15333A]"
                    />
                    <span>Wajibkan ganti password pada login berikutnya</span>
                  </label>
                </>
              )}

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="reset-pw-alasan"
                  className="text-[12px] font-medium text-[#334B51]"
                >
                  Alasan reset (opsional, tercatat di audit log)
                </label>
                <input
                  id="reset-pw-alasan"
                  type="text"
                  maxLength={500}
                  value={resetForm.alasan}
                  onChange={(e) =>
                    setResetForm((prev) => ({
                      ...prev,
                      alasan: e.target.value,
                    }))
                  }
                  placeholder="Misalnya: Pengguna lupa password / akun diambil alih"
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="h-[36px] px-3.5 rounded-[8px] border border-[#E4DFD4] text-[12.5px] font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyKey === `reset-${resetTarget.id}`}
                  className="loka-glass-btn-green h-[36px] px-4 rounded-[9px] text-[12.5px] font-semibold cursor-pointer"
                >
                  {busyKey === `reset-${resetTarget.id}`
                    ? 'Memproses...'
                    : 'Simpan Reset Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
          onClick={() => {
            if (busyKey !== 'create') {
              setCreateModalOpen(false);
              setModalError('');
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-user-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[90vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="create-user-modal-title"
                  className="text-[20px] font-semibold text-[#15333A]"
                >
                  Tambah Akun Manual
                </h2>
                <p className="text-[13px] text-[#566B70] mt-1">
                  Buat satu akun Dosen atau Mahasiswa secara manual dengan
                  password awal.
                </p>
              </div>
              <button
                type="button"
                disabled={busyKey === 'create'}
                onClick={() => {
                  setCreateModalOpen(false);
                  setModalError('');
                }}
                className="h-8 px-2.5 rounded-[7px] border border-[#E4DFD4] text-[12px] font-medium text-[#566B70] hover:text-[#15333A] cursor-pointer disabled:opacity-50"
              >
                Tutup
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="rounded-[9px] bg-[#FEF3F2] border border-[#FECDCA] px-3.5 py-2.5 text-[13px] text-[#B42318]"
              >
                {modalError}
              </div>
            )}

            <form
              onSubmit={handleCreate}
              className="flex flex-col gap-3.5"
              noValidate
            >
              <div className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-medium text-[#334B51]">
                  Peran
                </span>
                <SegmentedControl
                  ariaLabel="Pilih peran akun"
                  variant="light"
                  fullWidth
                  disabled={busyKey === 'create'}
                  value={createForm.role}
                  onChange={(nextRole) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      role: nextRole,
                      angkatan_id:
                        nextRole === 'Mahasiswa' ? prev.angkatan_id : '',
                    }))
                  }
                  options={CREATE_ROLE_OPTIONS}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="user-create-nim"
                  className="text-[12.5px] font-medium text-[#334B51]"
                >
                  NIM / NIDN
                </label>
                <input
                  id="user-create-nim"
                  type="text"
                  required
                  maxLength={20}
                  disabled={busyKey === 'create'}
                  value={createForm.nim_nidn}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      nim_nidn: e.target.value,
                    }))
                  }
                  placeholder="198901012018011001"
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="user-create-nama"
                  className="text-[12.5px] font-medium text-[#334B51]"
                >
                  Nama Lengkap
                </label>
                <input
                  id="user-create-nama"
                  type="text"
                  required
                  maxLength={100}
                  disabled={busyKey === 'create'}
                  value={createForm.nama}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, nama: e.target.value }))
                  }
                  placeholder="Nama lengkap & gelar"
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="user-create-email"
                  className="text-[12.5px] font-medium text-[#334B51]"
                >
                  Email Institusi
                </label>
                <input
                  id="user-create-email"
                  type="email"
                  required
                  maxLength={100}
                  disabled={busyKey === 'create'}
                  value={createForm.email}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      email: e.target.value,
                    }))
                  }
                  placeholder="nama@pnl.ac.id"
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="user-create-password"
                  className="text-[12.5px] font-medium text-[#334B51]"
                >
                  Password Awal (minimal 8 karakter)
                </label>
                <input
                  id="user-create-password"
                  type={showCreatePassword ? 'text' : 'password'}
                  required
                  disabled={busyKey === 'create'}
                  value={createForm.password}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      password: e.target.value,
                    }))
                  }
                  placeholder="Minimal 8 karakter"
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-[12.5px] text-[#566B70] cursor-pointer w-fit">
                <input
                  type="checkbox"
                  checked={showCreatePassword}
                  onChange={(e) => setShowCreatePassword(e.target.checked)}
                  className="accent-[#15333A]"
                />
                <span>Tampilkan password</span>
              </label>

              {createForm.role === 'Mahasiswa' && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="user-create-angkatan"
                    className="text-[12.5px] font-medium text-[#334B51]"
                  >
                    Angkatan (Opsional)
                  </label>
                  <select
                    id="user-create-angkatan"
                    disabled={busyKey === 'create'}
                    value={createForm.angkatan_id}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        angkatan_id: e.target.value,
                      }))
                    }
                    className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                  >
                    <option value="">— Belum ditetapkan —</option>
                    {cohorts.map((cohort) => (
                      <option key={cohort.id} value={cohort.id}>
                        Angkatan {cohort.tahun_masuk}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={busyKey === 'create'}
                  onClick={() => {
                    setCreateModalOpen(false);
                    setModalError('');
                  }}
                  className="h-[38px] px-4 rounded-[8px] border border-[#E4DFD4] text-[13px] font-medium text-[#334B51] hover:bg-[#FAF8F3] cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyKey === 'create'}
                  className="h-[38px] px-4 rounded-[8px] bg-[#15333A] hover:bg-[#193A40] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {busyKey === 'create' ? 'Menyimpan...' : '+ Buat Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {importModalOpen && (
        <div
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
          onClick={() => {
            if (busyKey !== 'import-preview' && busyKey !== 'import-commit') {
              setImportModalOpen(false);
              setModalError('');
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-users-modal-title"
            onClick={(e) => e.stopPropagation()}
            className={[
              'w-full max-h-[90vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-5',
              importPreview ? 'max-w-[820px]' : 'max-w-[520px]',
            ].join(' ')}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="import-users-modal-title"
                  className="text-[20px] font-semibold text-[#15333A]"
                >
                  Import Akun dari Excel / CSV
                </h2>
                <p className="text-[13px] text-[#566B70] mt-1">
                  Upload daftar Dosen (NIDN &amp; Nama) atau Mahasiswa (NIM
                  &amp; Nama). Username &amp; password awal otomatis memakai
                  NIM/NIDN.
                </p>
              </div>
              <button
                type="button"
                disabled={
                  busyKey === 'import-preview' || busyKey === 'import-commit'
                }
                onClick={() => {
                  setImportModalOpen(false);
                  setModalError('');
                }}
                className="h-8 px-2.5 rounded-[7px] border border-[#E4DFD4] text-[12px] font-medium text-[#566B70] hover:text-[#15333A] cursor-pointer disabled:opacity-50"
              >
                Tutup
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="rounded-[9px] bg-[#FEF3F2] border border-[#FECDCA] px-3.5 py-2.5 text-[13px] text-[#B42318]"
              >
                {modalError}
              </div>
            )}

            <div className="rounded-[9px] bg-[#FAF8F3] border border-[#E4DFD4] px-4 py-3 text-[12.5px] leading-[19px] text-[#334B51]">
              <strong className="text-[#15333A]">Kebijakan keamanan import:</strong>{' '}
              Akun baru dapat login dengan <strong>NIM/NIDN</strong> sebagai
              username &amp; password awal, lalu <strong>wajib</strong>{' '}
              mengganti password minimal 8 karakter saat login pertama. Kolom{' '}
              <code>email</code> bersifat opsional (otomatis dibuat bila kosong)
              dan NIM/NIDN yang sudah terdaftar dilewati tanpa mengubah password-nya.
            </div>

            <form
              onSubmit={handlePreviewImport}
              className="flex flex-col gap-3.5"
            >
              <div className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-medium text-[#334B51]">
                  Peran Akun
                </span>
                <SegmentedControl
                  ariaLabel="Pilih peran import"
                  variant="light"
                  fullWidth
                  disabled={
                    busyKey === 'import-preview' || busyKey === 'import-commit'
                  }
                  value={importRole}
                  onChange={(nextRole) => {
                    setImportRole(nextRole);
                    setImportPreview(null);
                    setModalError('');
                    if (nextRole !== 'Mahasiswa') {
                      setImportDefaultAngkatanId('');
                    }
                  }}
                  options={IMPORT_ROLE_OPTIONS}
                />
              </div>

              {importRole === 'Mahasiswa' && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="import-default-angkatan"
                    className="text-[12.5px] font-medium text-[#334B51]"
                  >
                    Angkatan Default (Opsional)
                  </label>
                  <select
                    id="import-default-angkatan"
                    disabled={
                      busyKey === 'import-preview' ||
                      busyKey === 'import-commit'
                    }
                    value={importDefaultAngkatanId}
                    onChange={(e) => {
                      setImportDefaultAngkatanId(e.target.value);
                      setImportPreview(null);
                    }}
                    className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                  >
                    <option value="">— Ikuti kolom Excel / Kosong —</option>
                    {cohorts.map((cohort) => (
                      <option key={cohort.id} value={cohort.id}>
                        Angkatan {cohort.tahun_masuk}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="import-file-input"
                  className="text-[12.5px] font-medium text-[#334B51]"
                >
                  File Excel / CSV (.xlsx atau .csv, maks. 300 baris)
                </label>
                <input
                  key={fileInputKey}
                  id="import-file-input"
                  type="file"
                  accept=".xlsx,.csv"
                  disabled={
                    busyKey === 'import-preview' || busyKey === 'import-commit'
                  }
                  onChange={(e) => {
                    setImportFile(e.target.files?.[0] || null);
                    setImportPreview(null);
                    setIgnoreImportErrors(false);
                    setModalError('');
                  }}
                  className="loka-field h-[40px] px-2.5 py-1.5 text-[12.5px] text-[#15333A] file:mr-2.5 file:px-2.5 file:py-1 file:rounded-[6px] file:border-0 file:bg-[#15333A] file:text-white file:text-[11.5px] file:font-semibold cursor-pointer"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#566B70]">
                <span>Butuh contoh format?</span>
                <button
                  type="button"
                  disabled={busyKey === 'tpl-xlsx'}
                  onClick={() => handleDownloadTemplate('xlsx')}
                  className="h-[30px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] font-medium text-[#15333A] hover:bg-[#FAF8F3] cursor-pointer disabled:opacity-50"
                >
                  {busyKey === 'tpl-xlsx'
                    ? 'Mengunduh...'
                    : `Unduh Template .xlsx (${importRole})`}
                </button>
                <button
                  type="button"
                  disabled={busyKey === 'tpl-csv'}
                  onClick={() => handleDownloadTemplate('csv')}
                  className="h-[30px] px-2.5 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] font-medium text-[#15333A] hover:bg-[#FAF8F3] cursor-pointer disabled:opacity-50"
                >
                  {busyKey === 'tpl-csv'
                    ? 'Mengunduh...'
                    : `Unduh Template .csv (${importRole})`}
                </button>
              </div>

              {importPreview && (
                <div className="border border-[#E4DFD4] rounded-[10px] p-4 bg-[#FAF8F3]/60 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold">
                      <span className="px-2.5 py-1 rounded-full bg-white border border-[#E4DFD4] text-[#15333A]">
                        Total: {importPreview.total_baris}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#E6F2EE] border border-[#C6DFD7] text-[#1A5C4D]">
                        Siap Diimpor: {importPreview.siap_impor}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#EFECE4] border border-[#DDD8CC] text-[#486065]">
                        Dilewati: {importPreview.dilewati}
                      </span>
                      {importPreview.gagal > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-[#FEF3F2] border border-[#FECDCA] text-[#B42318]">
                          Gagal: {importPreview.gagal}
                        </span>
                      )}
                    </div>

                    {importPreview.gagal > 0 &&
                      importPreview.siap_impor > 0 && (
                        <label className="inline-flex items-center gap-2 text-[12px] text-[#334B51] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={ignoreImportErrors}
                            onChange={(e) =>
                              setIgnoreImportErrors(e.target.checked)
                            }
                            className="accent-[#15333A]"
                          />
                          <span>Abaikan baris gagal &amp; import baris valid</span>
                        </label>
                      )}
                  </div>

                  <div className="max-h-[260px] overflow-auto rounded-[8px] border border-[#E4DFD4] bg-white">
                    <table className="w-full text-left border-collapse text-[12.5px]">
                      <thead className="sticky top-0 bg-[#FAF8F3] border-b border-[#E4DFD4] text-[11.5px] font-semibold text-[#566B70]">
                        <tr>
                          <th className="py-2.5 px-3">Baris</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">
                            NIM / NIDN
                          </th>
                          <th className="py-2.5 px-3">Nama</th>
                          <th className="py-2.5 px-3">Email</th>
                          {importPreview.role === 'Mahasiswa' && (
                            <th className="py-2.5 px-3">Angkatan</th>
                          )}
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Catatan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE4]">
                        {importPreview.baris.map((row) => (
                          <tr key={`${row.nomor_baris}-${row.nim_nidn}`}>
                            <td className="py-2 px-3 tabular-nums text-[#566B70]">
                              {row.nomor_baris}
                            </td>
                            <td className="py-2 px-3 font-mono text-[12px] text-[#15333A] whitespace-nowrap">
                              {row.nim_nidn || '—'}
                            </td>
                            <td className="py-2 px-3 text-[#15333A] font-medium">
                              {row.nama || '—'}
                            </td>
                            <td className="py-2 px-3 text-[#334B51]">
                              <span>{row.email || '—'}</span>
                              {row.email_otomatis && row.email && (
                                <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-[#FAF8F3] border border-[#E4DFD4] text-[10.5px] font-medium text-[#566B70]">
                                  Otomatis
                                </span>
                              )}
                            </td>
                            {importPreview.role === 'Mahasiswa' && (
                              <td className="py-2 px-3 text-[#334B51] whitespace-nowrap">
                                {row.tahun_masuk
                                  ? `Angkatan ${row.tahun_masuk}`
                                  : '—'}
                              </td>
                            )}
                            <td className="py-2 px-3 whitespace-nowrap">
                              <span
                                className={[
                                  'inline-flex items-center h-5 px-2 rounded-full text-[11px] font-semibold',
                                  row.status === 'siap'
                                    ? 'bg-[#E6F2EE] border border-[#C6DFD7] text-[#1A5C4D]'
                                    : row.status === 'lewati'
                                      ? 'bg-[#EFECE4] border border-[#DDD8CC] text-[#486065]'
                                      : 'bg-[#FEF3F2] border border-[#FECDCA] text-[#B42318]',
                                ].join(' ')}
                              >
                                {row.status === 'siap'
                                  ? 'Siap'
                                  : row.status === 'lewati'
                                    ? 'Dilewati'
                                    : 'Error'}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-[12px] text-[#566B70]">
                              <div>{row.pesan || '—'}</div>
                              {row.peringatan && (
                                <div className="text-[#9A4213] mt-0.5">
                                  {row.peringatan}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={
                    busyKey === 'import-preview' || busyKey === 'import-commit'
                  }
                  onClick={() => {
                    setImportModalOpen(false);
                    setModalError('');
                  }}
                  className="h-[38px] px-4 rounded-[8px] border border-[#E4DFD4] text-[13px] font-medium text-[#334B51] hover:bg-[#FAF8F3] cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    busyKey === 'import-preview' ||
                    busyKey === 'import-commit' ||
                    !importFile
                  }
                  className="h-[38px] px-4 rounded-[8px] border border-[#15333A] bg-white hover:bg-[#FAF8F3] text-[#15333A] text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busyKey === 'import-preview'
                    ? 'Memeriksa...'
                    : 'Preview Import'}
                </button>
                {importPreview && (
                  <button
                    type="button"
                    disabled={
                      busyKey === 'import-commit' ||
                      (importPreview.siap_impor === 0 &&
                        importPreview.dilewati === 0) ||
                      (importPreview.gagal > 0 && !ignoreImportErrors)
                    }
                    onClick={handleCommitImport}
                    className="h-[38px] px-4 rounded-[8px] bg-[#15333A] hover:bg-[#193A40] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    {busyKey === 'import-commit'
                      ? 'Mengimpor...'
                      : `Konfirmasi Import (${importPreview.siap_impor} Akun)`}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
