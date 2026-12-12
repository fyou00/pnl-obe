import { useEffect, useMemo, useState } from 'react';
import {
  PlusIcon,
  RequiredStar,
  TrashIcon,
} from '../ui/ActionIcons.jsx';
import SegmentedControl from '../ui/SegmentedControl.jsx';
import UnderlineTabs from '../ui/UnderlineTabs.jsx';
import {
  RPS_JENIS_OPTIONS,
  SCL_METHODS,
  formatRpsWeight,
  upsertRancanganRps,
} from '../../lib/rpsApi.js';

const MODAL_TABS = [
  { value: 'identitas', label: 'Identitas & Pengesahan' },
  { value: 'deskripsi', label: 'Deskripsi & Pustaka' },
  { value: 'jadwal', label: 'Jadwal 16 Minggu' },
];

const WEEK_NUMBERS = Array.from({ length: 16 }, (_, idx) => idx + 1);

function StringListEditor({
  label,
  required = false,
  placeholder,
  items,
  onChange,
  disabled = false,
  numbered = true,
}) {
  const [draft, setDraft] = useState('');

  const handleAdd = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onChange([...items, trimmed]);
    setDraft('');
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[12.5px] font-medium text-[#15333A] inline-flex items-center">
        <span>{label}</span>
        {required && <RequiredStar />}
      </span>
      {items.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {items.map((item, idx) => (
            <div
              key={`${idx}-${item.slice(0, 14)}`}
              className="flex items-start gap-2 rounded-[8px] bg-[#FAF8F3] border border-[#E4DFD4] px-3 py-2 text-[12.5px] text-[#15333A]"
            >
              {numbered && (
                <span className="font-mono text-[11.5px] text-[#566B70] pt-0.5 shrink-0">
                  {idx + 1}.
                </span>
              )}
              <span className="flex-1 min-w-0 leading-[18px]">{item}</span>
              {!disabled && (
                <button
                  type="button"
                  title="Hapus item"
                  aria-label={`Hapus item ${idx + 1}`}
                  onClick={() => onChange(items.filter((_, i) => i !== idx))}
                  className="w-6 h-6 rounded-[6px] text-[#7A8C90] hover:text-[#B42318] hover:bg-[#FEF3F2] inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  <TrashIcon className="w-[13px] h-[13px]" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {!disabled && (
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder={placeholder}
            className="loka-field flex-1 h-[36px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
          />
          <button
            type="button"
            disabled={!draft.trim()}
            onClick={handleAdd}
            className="h-[36px] px-3 rounded-[9px] border border-[#E4DFD4] bg-white hover:border-[#15333A] text-[12px] font-semibold text-[#15333A] inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0"
          >
            <PlusIcon className="w-[13px] h-[13px]" />
            <span>Tambah</span>
          </button>
        </div>
      )}
    </div>
  );
}

function rpsToFormState(data) {
  return {
    kode_dokumen: data.kode_dokumen || '',
    rumpun_mk: data.rumpun_mk || '',
    jenis_mk: data.jenis_mk || 'Teori',
    tanggal_penyusunan: data.tanggal_penyusunan || '',
    ketua_rmk_nama: data.ketua_rmk_nama || '',
    ketua_prodi_nama: data.ketua_prodi_nama || '',
    deskripsi_singkat: data.deskripsi_singkat || '',
    bahan_kajian: [...(data.bahan_kajian || [])],
    pustaka_utama: [...(data.pustaka_utama || [])],
    pustaka_pendukung: [...(data.pustaka_pendukung || [])],
    mata_kuliah_syarat: data.mata_kuliah_syarat || '',
    pertemuan: (data.pertemuan || []).map((row, idx) => ({
      _key: row.id || `init-${idx}-${row.minggu_mulai}`,
      minggu_mulai: row.minggu_mulai,
      minggu_selesai: row.minggu_selesai,
      tipe_pertemuan: row.tipe_pertemuan,
      sub_cpmk_id: row.sub_cpmk_id || '',
      kemampuan_akhir: row.kemampuan_akhir || '',
      indikator: [...(row.indikator || [])],
      kriteria_bentuk: row.kriteria_bentuk || '',
      metode_scl: [...(row.metode_scl || [])],
      pengalaman_belajar_luring: row.pengalaman_belajar_luring || '',
      estimasi_waktu: row.estimasi_waktu || '',
      media_daring: row.media_daring || '',
      materi_pembelajaran: row.materi_pembelajaran || '',
    })),
  };
}

export default function RpsEditModal({
  open,
  rps,
  initialTab = 'identitas',
  onClose,
  onSaved,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [form, setForm] = useState(null);
  const [expandedKey, setExpandedKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !rps) return;
    const nextForm = rpsToFormState(rps);
    setForm(nextForm);
    setActiveTab(initialTab || 'identitas');
    setExpandedKey(nextForm.pertemuan[0]?._key || '');
    setError('');
  }, [initialTab, open, rps]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open, saving]);

  const scheduleMeta = useMemo(() => {
    const rows = form?.pertemuan || [];
    const seen = new Set();
    const overlaps = new Set();
    let hasUts = false;
    let hasUas = false;
    for (const row of rows) {
      if (row.tipe_pertemuan === 'UTS') hasUts = true;
      if (row.tipe_pertemuan === 'UAS') hasUas = true;
      const start = Number(row.minggu_mulai);
      const end = Number(row.minggu_selesai);
      if (end < start) continue;
      for (let w = start; w <= end; w += 1) {
        if (seen.has(w)) overlaps.add(w);
        seen.add(w);
      }
    }
    return {
      coveredWeeks: seen.size,
      overlaps: [...overlaps].sort((a, b) => a - b),
      hasUts,
      hasUas,
    };
  }, [form?.pertemuan]);

  const subById = useMemo(
    () =>
      Object.fromEntries((rps?.sub_cpmk_tersedia || []).map((s) => [s.id, s])),
    [rps?.sub_cpmk_tersedia],
  );

  if (!open || !rps || !form) return null;

  const updateForm = (updater) => {
    setForm((prev) =>
      typeof updater === 'function' ? updater(prev) : updater,
    );
  };

  const updateMeeting = (index, patch) => {
    updateForm((prev) => ({
      ...prev,
      pertemuan: prev.pertemuan.map((row, i) =>
        i === index ? { ...row, ...patch } : row,
      ),
    }));
  };

  const removeMeeting = (index) => {
    updateForm((prev) => ({
      ...prev,
      pertemuan: prev.pertemuan.filter((_, i) => i !== index),
    }));
  };

  const addRegularMeeting = () => {
    const used = new Set();
    for (const r of form.pertemuan) {
      for (
        let w = Number(r.minggu_mulai);
        w <= Number(r.minggu_selesai);
        w += 1
      ) {
        used.add(w);
      }
    }
    let nextWeek = 1;
    while (nextWeek <= 16 && used.has(nextWeek)) nextWeek += 1;
    if (nextWeek > 16) nextWeek = 15;

    const newKey = `new-${Date.now()}-${Math.random()}`;
    updateForm((prev) => ({
      ...prev,
      pertemuan: [
        ...prev.pertemuan,
        {
          _key: newKey,
          minggu_mulai: nextWeek,
          minggu_selesai: nextWeek,
          tipe_pertemuan: 'Reguler',
          sub_cpmk_id: rps.sub_cpmk_tersedia?.[0]?.id || '',
          kemampuan_akhir: '',
          indikator: [],
          kriteria_bentuk: '',
          metode_scl: [],
          pengalaman_belajar_luring: '',
          estimasi_waktu: '',
          media_daring: '',
          materi_pembelajaran: '',
        },
      ].sort((a, b) => Number(a.minggu_mulai) - Number(b.minggu_mulai)),
    }));
    setExpandedKey(newKey);
  };

  const addExamRow = (type) => {
    const week = type === 'UTS' ? 8 : 16;
    const defaultTitle =
      type === 'UTS'
        ? 'Evaluasi Tengah Semester / Ujian Tengah Semester'
        : 'Evaluasi Akhir Semester / Ujian Akhir Semester';
    const newKey = `exam-${type}-${Date.now()}`;
    updateForm((prev) => ({
      ...prev,
      pertemuan: [
        ...prev.pertemuan,
        {
          _key: newKey,
          minggu_mulai: week,
          minggu_selesai: week,
          tipe_pertemuan: type,
          sub_cpmk_id: '',
          kemampuan_akhir: defaultTitle,
          indikator: [],
          kriteria_bentuk: '',
          metode_scl: [],
          pengalaman_belajar_luring: '',
          estimasi_waktu: '',
          media_daring: '',
          materi_pembelajaran: '',
        },
      ].sort((a, b) => Number(a.minggu_mulai) - Number(b.minggu_mulai)),
    }));
    setExpandedKey(newKey);
  };

  const buildPayload = () => ({
    kode_dokumen: form.kode_dokumen || null,
    rumpun_mk: form.rumpun_mk || null,
    jenis_mk: form.jenis_mk,
    tanggal_penyusunan: form.tanggal_penyusunan || null,
    ketua_rmk_nama: form.ketua_rmk_nama || null,
    ketua_prodi_nama: form.ketua_prodi_nama || null,
    deskripsi_singkat: form.deskripsi_singkat || null,
    bahan_kajian: form.bahan_kajian,
    pustaka_utama: form.pustaka_utama,
    pustaka_pendukung: form.pustaka_pendukung,
    mata_kuliah_syarat: form.mata_kuliah_syarat || null,
    pertemuan: form.pertemuan.map((row) => ({
      minggu_mulai: Number(row.minggu_mulai),
      minggu_selesai: Number(row.minggu_selesai),
      tipe_pertemuan: row.tipe_pertemuan,
      sub_cpmk_id:
        row.tipe_pertemuan === 'Reguler' && row.sub_cpmk_id
          ? row.sub_cpmk_id
          : null,
      kemampuan_akhir: row.kemampuan_akhir || null,
      indikator: row.indikator,
      kriteria_bentuk: row.kriteria_bentuk || null,
      metode_scl: row.metode_scl,
      pengalaman_belajar_luring: row.pengalaman_belajar_luring || null,
      estimasi_waktu: row.estimasi_waktu || null,
      media_daring: row.media_daring || null,
      materi_pembelajaran: row.materi_pembelajaran || null,
    })),
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rps.dapat_diedit) return;
    if (scheduleMeta.overlaps.length > 0) {
      setActiveTab('jadwal');
      setError(
        `Terdapat minggu yang tumpang tindih: Minggu ke-${scheduleMeta.overlaps.join(', ')}. Perbaiki rentang minggu sebelum menyimpan.`,
      );
      return;
    }
    setError('');
    setSaving(true);
    try {
      const saved = await upsertRancanganRps(rps.rancangan_id, buildPayload());
      onSaved?.(saved);
      onClose?.();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan dokumen RPS.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-rps-edit-title"
      onClick={() => {
        if (!saving) onClose?.();
      }}
      className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[960px] max-h-[90vh] bg-white border border-[#E4DFD4] rounded-[16px] shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col overflow-hidden"
      >
        {/* Header + Tabs */}
        <div className="px-6 pt-5 pb-0 border-b border-[#EFECE4] flex flex-col gap-4 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2
                id="modal-rps-edit-title"
                className="text-[19px] font-semibold text-[#15333A]"
              >
                {rps.tersimpan ? 'Edit Dokumen RPS' : 'Buat Dokumen RPS'}
              </h2>
              <p className="text-[12.5px] text-[#566B70] mt-0.5 truncate">
                {rps.kode_mk} · {rps.nama_mk} · {rps.tahun_akademik}{' '}
                {rps.semester_periode}
              </p>
            </div>
            <button
              type="button"
              aria-label="Tutup popup"
              disabled={saving}
              onClick={onClose}
              className="w-8 h-8 rounded-[8px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              ✕
            </button>
          </div>

          <UnderlineTabs
            ariaLabel="Bagian editor RPS"
            value={activeTab}
            onChange={setActiveTab}
            options={MODAL_TABS}
          />
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5">
          {error && (
            <div
              role="alert"
              className="rounded-[9px] bg-[#FEF3F2] border border-[#FECDCA] px-3.5 py-2.5 text-[12.5px] text-[#B42318]"
            >
              {error}
            </div>
          )}

          {activeTab === 'identitas' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="rps-kode-dok"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Kode Dokumen RPS
                </label>
                <input
                  id="rps-kode-dok"
                  type="text"
                  maxLength={50}
                  value={form.kode_dokumen}
                  onChange={(e) =>
                    updateForm((prev) => ({
                      ...prev,
                      kode_dokumen: e.target.value,
                    }))
                  }
                  placeholder={`Contoh: RPS-${rps.kode_mk}`}
                  className="loka-field h-[40px] px-3 text-[13px] font-mono text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="rps-tgl"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Tanggal Penyusunan
                </label>
                <input
                  id="rps-tgl"
                  type="date"
                  value={form.tanggal_penyusunan}
                  onChange={(e) =>
                    updateForm((prev) => ({
                      ...prev,
                      tanggal_penyusunan: e.target.value,
                    }))
                  }
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A]"
                />
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="text-[12.5px] font-medium text-[#15333A]">
                  Jenis Mata Kuliah
                </span>
                <SegmentedControl
                  ariaLabel="Jenis mata kuliah"
                  variant="light"
                  fullWidth
                  value={form.jenis_mk}
                  onChange={(val) =>
                    updateForm((prev) => ({ ...prev, jenis_mk: val }))
                  }
                  options={RPS_JENIS_OPTIONS}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="rps-rumpun"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Rumpun Mata Kuliah (RMK)
                </label>
                <input
                  id="rps-rumpun"
                  type="text"
                  maxLength={100}
                  value={form.rumpun_mk}
                  onChange={(e) =>
                    updateForm((prev) => ({
                      ...prev,
                      rumpun_mk: e.target.value,
                    }))
                  }
                  placeholder="Contoh: Rekayasa Perangkat Lunak"
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="rps-syarat"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Mata Kuliah Prasyarat
                </label>
                <input
                  id="rps-syarat"
                  type="text"
                  value={form.mata_kuliah_syarat}
                  onChange={(e) =>
                    updateForm((prev) => ({
                      ...prev,
                      mata_kuliah_syarat: e.target.value,
                    }))
                  }
                  placeholder="Contoh: Tidak ada / Algoritma dan Pemrograman"
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="rps-ketua-rmk"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Koordinator / Ketua RMK
                </label>
                <input
                  id="rps-ketua-rmk"
                  type="text"
                  maxLength={120}
                  value={form.ketua_rmk_nama}
                  onChange={(e) =>
                    updateForm((prev) => ({
                      ...prev,
                      ketua_rmk_nama: e.target.value,
                    }))
                  }
                  placeholder="Nama Koordinator RMK"
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="rps-ketua-prodi"
                  className="text-[12.5px] font-medium text-[#15333A]"
                >
                  Ketua Program Studi
                </label>
                <input
                  id="rps-ketua-prodi"
                  type="text"
                  maxLength={120}
                  value={form.ketua_prodi_nama}
                  onChange={(e) =>
                    updateForm((prev) => ({
                      ...prev,
                      ketua_prodi_nama: e.target.value,
                    }))
                  }
                  placeholder="Nama Ketua Prodi"
                  className="loka-field h-[40px] px-3 text-[13px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>
            </div>
          )}

          {activeTab === 'deskripsi' && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="rps-deskripsi"
                  className="text-[12.5px] font-medium text-[#15333A] inline-flex items-center"
                >
                  <span>Deskripsi Singkat Mata Kuliah</span>
                  <RequiredStar />
                </label>
                <textarea
                  id="rps-deskripsi"
                  rows={4}
                  value={form.deskripsi_singkat}
                  onChange={(e) =>
                    updateForm((prev) => ({
                      ...prev,
                      deskripsi_singkat: e.target.value,
                    }))
                  }
                  placeholder="Jelaskan ruang lingkup, pendekatan pembelajaran, dan kompetensi utama yang dicapai mahasiswa pada mata kuliah ini..."
                  className="loka-field px-3 py-2.5 text-[13px] leading-[20px] text-[#15333A] placeholder:text-[#7A8C90]"
                />
              </div>

              <StringListEditor
                label="Bahan Kajian / Materi Pembelajaran"
                placeholder="Tambah topik bahan kajian lalu tekan Enter..."
                items={form.bahan_kajian}
                onChange={(next) =>
                  updateForm((prev) => ({ ...prev, bahan_kajian: next }))
                }
              />

              <StringListEditor
                label="Pustaka Utama"
                required
                placeholder="Contoh: Sommerville, I. (2016). Software Engineering (10th ed.). Pearson."
                items={form.pustaka_utama}
                onChange={(next) =>
                  updateForm((prev) => ({ ...prev, pustaka_utama: next }))
                }
              />

              <StringListEditor
                label="Pustaka Pendukung"
                placeholder="Tambah referensi pendukung (opsional)..."
                items={form.pustaka_pendukung}
                onChange={(next) =>
                  updateForm((prev) => ({ ...prev, pustaka_pendukung: next }))
                }
              />
            </div>
          )}

          {activeTab === 'jadwal' && (
            <div className="flex flex-col gap-4">
              {!rps.tersimpan && form.pertemuan.length > 0 && (
                <div className="rounded-[9px] bg-[#EBF3F7] border border-[#C7DCE8] px-3.5 py-2.5 text-[12.5px] text-[#1E4D6B]">
                  Kerangka awal 16 minggu sudah disiapkan otomatis dari
                  Sub-CPMK rancangan Anda. Silakan sesuaikan rentang minggu,
                  materi, metode SCL, dan indikatornya sebelum menyimpan.
                </div>
              )}

              {/* Toolbar jadwal */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-[#FAF8F3] border border-[#E4DFD4] px-4 py-3">
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  <span
                    className={[
                      'px-2.5 py-0.5 rounded-full font-semibold tabular-nums',
                      scheduleMeta.coveredWeeks === 16
                        ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                        : 'bg-[#F7EAE1] text-[#9A4213]',
                    ].join(' ')}
                  >
                    {scheduleMeta.coveredWeeks} / 16 Minggu
                  </span>
                  <span
                    className={[
                      'px-2.5 py-0.5 rounded-full font-semibold',
                      scheduleMeta.hasUts
                        ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                        : 'bg-[#EFECE4] text-[#566B70]',
                    ].join(' ')}
                  >
                    {scheduleMeta.hasUts ? '✓ UTS' : 'Belum ada UTS'}
                  </span>
                  <span
                    className={[
                      'px-2.5 py-0.5 rounded-full font-semibold',
                      scheduleMeta.hasUas
                        ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                        : 'bg-[#EFECE4] text-[#566B70]',
                    ].join(' ')}
                  >
                    {scheduleMeta.hasUas ? '✓ UAS' : 'Belum ada UAS'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={addRegularMeeting}
                    className="h-[32px] px-3 rounded-[8px] border border-[#E4DFD4] bg-white hover:border-[#15333A] text-[12px] font-semibold text-[#15333A] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <PlusIcon className="w-[13px] h-[13px]" />
                    <span>Pertemuan</span>
                  </button>
                  {!scheduleMeta.hasUts && (
                    <button
                      type="button"
                      onClick={() => addExamRow('UTS')}
                      className="h-[32px] px-3 rounded-[8px] border border-[#C7DCE8] bg-[#EBF3F7] text-[12px] font-semibold text-[#1E4D6B] cursor-pointer"
                    >
                      + UTS (Mgg 8)
                    </button>
                  )}
                  {!scheduleMeta.hasUas && (
                    <button
                      type="button"
                      onClick={() => addExamRow('UAS')}
                      className="h-[32px] px-3 rounded-[8px] border border-[#E8B899] bg-[#F7EAE1] text-[12px] font-semibold text-[#9A4213] cursor-pointer"
                    >
                      + UAS (Mgg 16)
                    </button>
                  )}
                </div>
              </div>

              {scheduleMeta.overlaps.length > 0 && (
                <div
                  role="alert"
                  className="rounded-[9px] bg-[#FEF3F2] border border-[#FECDCA] px-3.5 py-2.5 text-[12.5px] text-[#B42318]"
                >
                  Minggu tumpang tindih terdeteksi pada:{' '}
                  <strong>Minggu {scheduleMeta.overlaps.join(', ')}</strong>.
                </div>
              )}

              {form.pertemuan.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-[#566B70]">
                  Belum ada baris pertemuan. Klik <strong>+ Pertemuan</strong>{' '}
                  untuk mulai menyusun jadwal 16 minggu.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {form.pertemuan.map((row, index) => {
                    const isExpanded = expandedKey === row._key;
                    const weekLabel =
                      Number(row.minggu_mulai) === Number(row.minggu_selesai)
                        ? `Minggu ${row.minggu_mulai}`
                        : `Minggu ${row.minggu_mulai}–${row.minggu_selesai}`;
                    const linkedSub = row.sub_cpmk_id
                      ? subById[row.sub_cpmk_id]
                      : null;
                    const summaryTitle =
                      row.tipe_pertemuan === 'UTS'
                        ? row.kemampuan_akhir || 'Ujian Tengah Semester (UTS)'
                        : row.tipe_pertemuan === 'UAS'
                          ? row.kemampuan_akhir || 'Ujian Akhir Semester (UAS)'
                          : linkedSub
                            ? `${linkedSub.kode_sub} · ${row.materi_pembelajaran || linkedSub.deskripsi}`
                            : row.materi_pembelajaran ||
                              row.kemampuan_akhir ||
                              'Belum terhubung Sub-CPMK';

                    return (
                      <div
                        key={row._key}
                        className="rounded-[10px] border border-[#E4DFD4] bg-white overflow-hidden"
                      >
                        <div className="px-4 py-3 bg-[#FAF8F3]/70 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedKey(isExpanded ? '' : row._key)
                            }
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <span
                              className={[
                                'px-2.5 py-0.5 rounded-[6px] text-[11.5px] font-semibold shrink-0 tabular-nums',
                                row.tipe_pertemuan === 'UTS'
                                  ? 'bg-[#EBF3F7] text-[#1E4D6B]'
                                  : row.tipe_pertemuan === 'UAS'
                                    ? 'bg-[#F7EAE1] text-[#9A4213]'
                                    : 'bg-[#E6F2EE] text-[#1A5C4D]',
                              ].join(' ')}
                            >
                              {weekLabel}
                            </span>
                            <span className="text-[13px] font-medium text-[#15333A] truncate">
                              {summaryTitle}
                            </span>
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedKey(isExpanded ? '' : row._key)
                              }
                              className="text-[12px] font-medium text-[#566B70] hover:text-[#15333A] cursor-pointer px-1.5"
                            >
                              {isExpanded ? 'Tutup' : 'Detail'}
                            </button>
                            <button
                              type="button"
                              title="Hapus baris pertemuan"
                              aria-label={`Hapus ${weekLabel}`}
                              onClick={() => removeMeeting(index)}
                              className="w-7 h-7 rounded-[7px] text-[#7A8C90] hover:text-[#B42318] hover:bg-[#FEF3F2] inline-flex items-center justify-center cursor-pointer"
                            >
                              <TrashIcon className="w-[14px] h-[14px]" />
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="p-4 border-t border-[#EFECE4] flex flex-col gap-4">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                              <div className="flex flex-col gap-1">
                                <label className="text-[11.5px] font-medium text-[#334B51]">
                                  Minggu Mulai
                                </label>
                                <select
                                  value={row.minggu_mulai}
                                  onChange={(e) => {
                                    const start = Number(e.target.value);
                                    updateMeeting(index, {
                                      minggu_mulai: start,
                                      minggu_selesai: Math.max(
                                        start,
                                        Number(row.minggu_selesai),
                                      ),
                                    });
                                  }}
                                  className="loka-field h-[36px] px-2.5 text-[12.5px] text-[#15333A]"
                                >
                                  {WEEK_NUMBERS.map((w) => (
                                    <option key={w} value={w}>
                                      Minggu {w}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="flex flex-col gap-1">
                                <label className="text-[11.5px] font-medium text-[#334B51]">
                                  Minggu Selesai
                                </label>
                                <select
                                  value={row.minggu_selesai}
                                  onChange={(e) =>
                                    updateMeeting(index, {
                                      minggu_selesai: Number(e.target.value),
                                    })
                                  }
                                  className="loka-field h-[36px] px-2.5 text-[12.5px] text-[#15333A]"
                                >
                                  {WEEK_NUMBERS.filter(
                                    (w) => w >= Number(row.minggu_mulai),
                                  ).map((w) => (
                                    <option key={w} value={w}>
                                      Minggu {w}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="flex flex-col gap-1 col-span-2">
                                <label className="text-[11.5px] font-medium text-[#334B51]">
                                  {row.tipe_pertemuan === 'Reguler'
                                    ? 'Sub-CPMK Terkait (bobot otomatis)'
                                    : 'Tipe Evaluasi'}
                                </label>
                                {row.tipe_pertemuan === 'Reguler' ? (
                                  <select
                                    value={row.sub_cpmk_id}
                                    onChange={(e) =>
                                      updateMeeting(index, {
                                        sub_cpmk_id: e.target.value,
                                      })
                                    }
                                    className="loka-field h-[36px] px-2.5 text-[12.5px] text-[#15333A]"
                                  >
                                    <option value="">
                                      — Tanpa tautan Sub-CPMK —
                                    </option>
                                    {(rps.sub_cpmk_tersedia || []).map((sub) => (
                                      <option key={sub.id} value={sub.id}>
                                        {sub.kode_sub} ({sub.kode_cpmk}) ·{' '}
                                        {formatRpsWeight(sub.bobot_reguler)} —{' '}
                                        {sub.deskripsi.slice(0, 48)}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <div className="h-[36px] px-3 rounded-[10px] bg-[#FAF8F3] border border-[#E4DFD4] text-[12.5px] font-semibold text-[#15333A] inline-flex items-center">
                                    {row.tipe_pertemuan === 'UTS'
                                      ? 'Evaluasi Tengah Semester (UTS)'
                                      : 'Evaluasi Akhir Semester (UAS)'}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="flex flex-col gap-1">
                                <label className="text-[11.5px] font-medium text-[#334B51]">
                                  {row.tipe_pertemuan === 'Reguler'
                                    ? 'Kemampuan Akhir (opsional jika ingin kustom)'
                                    : 'Uraian Evaluasi'}
                                </label>
                                <textarea
                                  rows={2}
                                  value={row.kemampuan_akhir}
                                  onChange={(e) =>
                                    updateMeeting(index, {
                                      kemampuan_akhir: e.target.value,
                                    })
                                  }
                                  placeholder={
                                    linkedSub?.deskripsi ||
                                    'Mengikuti deskripsi Sub-CPMK bila dikosongkan...'
                                  }
                                  className="loka-field px-3 py-2 text-[12.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <label className="text-[11.5px] font-medium text-[#334B51]">
                                  Materi Pembelajaran
                                </label>
                                <textarea
                                  rows={2}
                                  value={row.materi_pembelajaran}
                                  onChange={(e) =>
                                    updateMeeting(index, {
                                      materi_pembelajaran: e.target.value,
                                    })
                                  }
                                  placeholder="Pokok bahasan & sub-pokok bahasan..."
                                  className="loka-field px-3 py-2 text-[12.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                                />
                              </div>
                            </div>

                            {row.tipe_pertemuan === 'Reguler' && (
                              <>
                                <div className="flex flex-col gap-1.5">
                                  <span className="text-[11.5px] font-medium text-[#334B51]">
                                    Metode Pembelajaran (SCL)
                                  </span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {SCL_METHODS.map((method) => {
                                      const active =
                                        row.metode_scl.includes(method);
                                      return (
                                        <button
                                          key={method}
                                          type="button"
                                          onClick={() =>
                                            updateMeeting(index, {
                                              metode_scl: active
                                                ? row.metode_scl.filter(
                                                    (m) => m !== method,
                                                  )
                                                : [...row.metode_scl, method],
                                            })
                                          }
                                          className={[
                                            'h-[28px] px-2.5 rounded-[7px] text-[11.5px] font-medium border cursor-pointer transition-colors',
                                            active
                                              ? 'bg-[#15333A] border-[#15333A] text-white'
                                              : 'bg-[#FAF8F3] border-[#E4DFD4] text-[#334B51] hover:border-[#15333A]',
                                          ].join(' ')}
                                        >
                                          {active ? '✓ ' : ''}
                                          {method}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <StringListEditor
                                  label="Indikator Penilaian"
                                  placeholder="Tambah indikator capaian pertemuan..."
                                  items={row.indikator}
                                  onChange={(next) =>
                                    updateMeeting(index, { indikator: next })
                                  }
                                  numbered={false}
                                />
                              </>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div className="flex flex-col gap-1">
                                <label className="text-[11.5px] font-medium text-[#334B51]">
                                  Kriteria &amp; Bentuk Penilaian
                                </label>
                                <input
                                  type="text"
                                  value={row.kriteria_bentuk}
                                  onChange={(e) =>
                                    updateMeeting(index, {
                                      kriteria_bentuk: e.target.value,
                                    })
                                  }
                                  placeholder="Contoh: Rubrik ketepatan, Tugas 1"
                                  className="loka-field h-[36px] px-3 text-[12.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <label className="text-[11.5px] font-medium text-[#334B51]">
                                  Estimasi Waktu
                                </label>
                                <input
                                  type="text"
                                  maxLength={80}
                                  value={row.estimasi_waktu}
                                  onChange={(e) =>
                                    updateMeeting(index, {
                                      estimasi_waktu: e.target.value,
                                    })
                                  }
                                  placeholder="Contoh: TM: 2x50 menit"
                                  className="loka-field h-[36px] px-3 text-[12.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <label className="text-[11.5px] font-medium text-[#334B51]">
                                  Media / Pembelajaran Daring
                                </label>
                                <input
                                  type="text"
                                  value={row.media_daring}
                                  onChange={(e) =>
                                    updateMeeting(index, {
                                      media_daring: e.target.value,
                                    })
                                  }
                                  placeholder="Contoh: LMS / GitHub / Modul Lab"
                                  className="loka-field h-[36px] px-3 text-[12.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                                />
                              </div>
                            </div>

                            {row.tipe_pertemuan === 'Reguler' && (
                              <div className="flex flex-col gap-1">
                                <label className="text-[11.5px] font-medium text-[#334B51]">
                                  Pengalaman Belajar Mahasiswa (Luring)
                                </label>
                                <input
                                  type="text"
                                  value={row.pengalaman_belajar_luring}
                                  onChange={(e) =>
                                    updateMeeting(index, {
                                      pengalaman_belajar_luring: e.target.value,
                                    })
                                  }
                                  placeholder="Aktivitas belajar & penugasan mahasiswa di kelas/lab..."
                                  className="loka-field h-[36px] px-3 text-[12.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-6 py-4 border-t border-[#E4DFD4] bg-[#FAF8F3]/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-[12px] text-[#566B70] tabular-nums">
            {scheduleMeta.coveredWeeks}/16 minggu · {form.pustaka_utama.length}{' '}
            pustaka utama · {form.bahan_kajian.length} bahan kajian
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="h-[38px] px-4 rounded-[9px] border border-[#E4DFD4] bg-white text-[13px] font-medium text-[#334B51] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || !rps.dapat_diedit}
              className="loka-glass-btn-green h-[38px] px-4 rounded-[9px] text-[13px] font-semibold cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Draft RPS'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
