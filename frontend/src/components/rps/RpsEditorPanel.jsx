import { useCallback, useEffect, useMemo, useState } from 'react';
import { LoadingSkeleton } from '../states/SystemStates.jsx';
import {
  CheckCircleIcon,
  DownloadIcon,
  PlusIcon,
  RequiredStar,
  TrashIcon,
} from '../ui/ActionIcons.jsx';
import NeuActionButton from '../ui/NeuActionButton.jsx';
import SegmentedControl from '../ui/SegmentedControl.jsx';
import {
  RPS_JENIS_OPTIONS,
  RPS_STATUS_META,
  SCL_METHODS,
  downloadRancanganRpsPdf,
  formatRpsDate,
  formatRpsWeight,
  getRancanganRps,
  submitRancanganRps,
  upsertRancanganRps,
} from '../../lib/rpsApi.js';
import RpsDocumentView from './RpsDocumentView.jsx';

function StringListEditor({
  label,
  required = false,
  placeholder,
  items,
  onChange,
  disabled,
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
              key={`${idx}-${item.slice(0, 12)}`}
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

export default function RpsEditorPanel({ rancanganId, refreshToken = 0 }) {
  const [rps, setRps] = useState(null);
  const [form, setForm] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadRps = useCallback(async () => {
    if (!rancanganId) {
      setRps(null);
      setForm(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await getRancanganRps(rancanganId);
      setRps(data);
      setForm(rpsToFormState(data));
      setDirty(false);
    } catch (err) {
      setError(err.message || 'Gagal memuat dokumen RPS.');
    } finally {
      setLoading(false);
    }
  }, [rancanganId]);

  useEffect(() => {
    loadRps();
  }, [loadRps, refreshToken]);

  useEffect(() => {
    if (!previewOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setPreviewOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewOpen]);

  const updateForm = (updater) => {
    setForm((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    setDirty(true);
    setFeedback('');
  };

  const updateMeeting = (index, patch) => {
    updateForm((prev) => ({
      ...prev,
      pertemuan: prev.pertemuan.map((row, i) =>
        i === index ? { ...row, ...patch } : row,
      ),
    }));
  };

  const subById = useMemo(
    () =>
      Object.fromEntries((rps?.sub_cpmk_tersedia || []).map((s) => [s.id, s])),
    [rps?.sub_cpmk_tersedia],
  );

  // Live week coverage & overlap detection for instant feedback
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

  const addRegularMeeting = () => {
    const rows = form?.pertemuan || [];
    const used = new Set();
    for (const r of rows) {
      for (let w = Number(r.minggu_mulai); w <= Number(r.minggu_selesai); w += 1) {
        used.add(w);
      }
    }
    let nextWeek = 1;
    while (nextWeek <= 16 && used.has(nextWeek)) nextWeek += 1;
    if (nextWeek > 16) nextWeek = 15;

    updateForm((prev) => ({
      ...prev,
      pertemuan: [
        ...prev.pertemuan,
        {
          _key: `new-${Date.now()}-${Math.random()}`,
          minggu_mulai: nextWeek,
          minggu_selesai: nextWeek,
          tipe_pertemuan: 'Reguler',
          sub_cpmk_id: rps?.sub_cpmk_tersedia?.[0]?.id || '',
          kemampuan_akhir: '',
          indikator: [],
          kriteria_bentuk: '',
          metode_scl: [],
          pengalaman_belajar_luring: '',
          estimasi_waktu: '',
          media_daring: '',
          materi_pembelajaran: '',
        },
      ],
    }));
  };

  const addExamRow = (type) => {
    const week = type === 'UTS' ? 8 : 16;
    const defaultTitle =
      type === 'UTS'
        ? 'Evaluasi Tengah Semester / Ujian Tengah Semester'
        : 'Evaluasi Akhir Semester / Ujian Akhir Semester';
    updateForm((prev) => ({
      ...prev,
      pertemuan: [
        ...prev.pertemuan,
        {
          _key: `exam-${type}-${Date.now()}`,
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

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    if (!rps?.dapat_diedit) return;
    if (scheduleMeta.overlaps.length > 0) {
      setError(
        `Terdapat minggu yang tumpang tindih: Minggu ke-${scheduleMeta.overlaps.join(', ')}. Perbaiki rentang minggu sebelum menyimpan.`,
      );
      return;
    }
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      const saved = await upsertRancanganRps(rancanganId, buildPayload());
      setRps(saved);
      setForm(rpsToFormState(saved));
      setDirty(false);
      setFeedback('Dokumen RPS berhasil disimpan.');
    } catch (err) {
      setError(err.message || 'Gagal menyimpan dokumen RPS.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitForApproval = async () => {
    setError('');
    setFeedback('');
    setSubmitting(true);
    try {
      // Save unsaved edits first so Kaprodi reviews the latest version
      if (dirty && rps?.dapat_diedit) {
        const saved = await upsertRancanganRps(rancanganId, buildPayload());
        setRps(saved);
        setForm(rpsToFormState(saved));
        setDirty(false);
      }
      const submitted = await submitRancanganRps(rancanganId);
      setRps(submitted);
      setForm(rpsToFormState(submitted));
      setFeedback('RPS berhasil diajukan ke Ketua Prodi untuk pengesahan.');
    } catch (err) {
      setError(err.message || 'Gagal mengajukan RPS.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!rps) return;
    setError('');
    setDownloadingPdf(true);
    try {
      await downloadRancanganRpsPdf(rancanganId, rps.kode_mk);
    } catch (err) {
      setError(err.message || 'Gagal mengunduh PDF RPS.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) {
    return <LoadingSkeleton variant="table" />;
  }

  if (!rps || !form) {
    return (
      <div className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 text-[13px] text-[#566B70]">
        {error || 'Dokumen RPS belum tersedia untuk rancangan ini.'}
      </div>
    );
  }

  const readOnly = !rps.dapat_diedit;
  const statusMeta = RPS_STATUS_META[rps.status_rps] || RPS_STATUS_META.Draft;

  return (
    <div className="flex flex-col gap-6">
      {/* 3 Kartu KPI Ringkas RPS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Status Dokumen RPS
          </span>
          <div className="relative flex items-center gap-2">
            <span
              className={[
                'inline-flex items-center h-7 px-3 rounded-full border text-[12px] font-semibold',
                statusMeta.badgeClass,
              ].join(' ')}
            >
              {statusMeta.label}
            </span>
          </div>
          <span className="relative text-[12px] text-[#566B70] truncate">
            {rps.status_rps === 'Disahkan' && rps.disahkan_pada
              ? `Disahkan ${formatRpsDate(rps.disahkan_pada)}`
              : rps.tersimpan
                ? `Terakhir disimpan ${formatRpsDate(rps.diperbarui_pada)}`
                : 'Belum disimpan (preview bawaan)'}
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Cakupan Pertemuan
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {scheduleMeta.coveredWeeks} / 16{' '}
            <span className="text-[14px] font-medium text-[#566B70]">
              minggu
            </span>
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            {form.pertemuan.length} baris ·{' '}
            {scheduleMeta.hasUts ? 'UTS ✓' : 'Belum ada UTS'} ·{' '}
            {scheduleMeta.hasUas ? 'UAS ✓' : 'Belum ada UAS'}
          </span>
        </div>

        <div className="loka-glass-kpi min-h-[112px] p-5 flex flex-col justify-between gap-2">
          <span className="relative text-[12.5px] font-medium text-[#566B70]">
            Bobot Penilaian RPS (Kolom 8)
          </span>
          <div className="relative text-[28px] font-bold leading-[32px] tabular-nums text-[#15333A]">
            {formatRpsWeight(rps.total_bobot_pertemuan)}
          </div>
          <span className="relative text-[12px] text-[#566B70]">
            Sinkron otomatis OBE · Total rancangan{' '}
            {formatRpsWeight(rps.total_bobot_rancangan)}
          </span>
        </div>
      </div>

      {/* Banner catatan revisi dari Kaprodi */}
      {rps.status_rps === 'Perlu Revisi' && rps.catatan_revisi && (
        <div
          role="alert"
          className="rounded-[10px] bg-[#F7EAE1] border border-[#E8B899] px-4 py-3 text-[13px] text-[#9A4213]"
        >
          <div className="font-semibold">Catatan Revisi Ketua Prodi:</div>
          <p className="mt-0.5">{rps.catatan_revisi}</p>
        </div>
      )}

      {/* Banner info pembekuan nilai (Q2 Opsi A) */}
      {rps.ada_nilai && rps.dapat_diedit && (
        <div className="rounded-[10px] bg-[#EBF3F7] border border-[#C7DCE8] px-4 py-3 text-[12.5px] text-[#1E4D6B]">
          Struktur penilaian (CPMK, Sub-CPMK, dan instrumen) sudah dibekukan
          karena nilai mulai diinput. Narasi dan jadwal RPS tetap dapat
          disempurnakan selama periode dibuka dan belum disahkan Kaprodi.
        </div>
      )}

      {rps.status_rps === 'Disahkan' && (
        <div className="rounded-[10px] bg-[#E6F2EE] border border-[#B8DCD0] px-4 py-3 text-[12.5px] text-[#1A5C4D]">
          Dokumen RPS ini telah <strong>Disahkan</strong> oleh Ketua Prodi dan
          bersifat read-only. Hubungi Kaprodi untuk membuka revisi bila ada
          perbaikan yang diperlukan.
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
        <div className="rounded-[10px] bg-[#E6F2EE] border border-[#B8DCD0] px-4 py-3 text-[13px] text-[#1A5C4D]">
          {feedback}
        </div>
      )}

      {/* Toolbar Aksi RPS */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E4DFD4] rounded-[12px] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#566B70]">
          <span className="font-semibold text-[#15333A]">
            {rps.kode_mk} · {rps.nama_mk}
          </span>
          <span>·</span>
          <span>
            {rps.cpl_dibebankan.length} CPL · {rps.cpmk.length} CPMK ·{' '}
            {rps.sub_cpmk_tersedia.length} Sub-CPMK
          </span>
          {dirty && (
            <span className="px-2 py-0.5 rounded-full bg-[#F7EAE1] text-[#9A4213] text-[11px] font-semibold">
              Belum disimpan
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="h-[38px] px-3.5 rounded-[9px] border border-[#E4DFD4] bg-white hover:border-[#15333A] text-[12.5px] font-semibold text-[#15333A] cursor-pointer transition-colors"
          >
            Preview &amp; Print Resmi
          </button>

          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleDownloadPdf}
            className="h-[38px] px-3.5 rounded-[9px] border border-[#E4DFD4] bg-white hover:border-[#15333A] text-[12.5px] font-semibold text-[#15333A] inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
          >
            <DownloadIcon className="w-[14px] h-[14px]" />
            <span>{downloadingPdf ? 'Mengunduh...' : 'Unduh PDF'}</span>
          </button>

          {rps.dapat_diedit &&
            rps.status_rps !== 'Diajukan' &&
            form.pertemuan.length > 0 && (
              <button
                type="button"
                disabled={submitting || saving || scheduleMeta.overlaps.length > 0}
                onClick={handleSubmitForApproval}
                className="loka-glass-btn-green h-[38px] px-4 rounded-[9px] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircleIcon />
                <span>
                  {submitting ? 'Mengajukan...' : 'Ajukan Pengesahan'}
                </span>
              </button>
            )}

          {rps.dapat_diedit && (
            <NeuActionButton
              onClick={handleSave}
              disabled={saving || scheduleMeta.overlaps.length > 0}
            >
              {saving ? 'Menyimpan...' : 'Simpan RPS'}
            </NeuActionButton>
          )}
        </div>
      </div>

      <form onSubmit={handleSave} className="flex flex-col gap-6">
        {/* Bagian A: Identitas & Otorisasi */}
        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                A. Identitas Dokumen &amp; Otorisasi RPS
              </h2>
              <p className="text-[12.5px] text-[#566B70] mt-0.5">
                Nama MK, Kode MK, SKS, Semester, CPL, CPMK, dan Sub-CPMK ditarik
                otomatis dari Kurikulum dan Rancangan Penilaian.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF3F2] border border-[#FECDCA] text-[11.5px] font-medium text-[#B42318]">
              <RequiredStar className="ml-0 text-[13px]" />
              <span>Wajib diisi</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="rps-kode-dokumen"
                className="text-[12.5px] font-medium text-[#15333A] inline-flex items-center"
              >
                <span>Kode Dokumen RPS</span>
                <RequiredStar />
              </label>
              <input
                id="rps-kode-dokumen"
                type="text"
                maxLength={50}
                disabled={readOnly}
                value={form.kode_dokumen}
                onChange={(e) =>
                  updateForm((p) => ({ ...p, kode_dokumen: e.target.value }))
                }
                placeholder={`Contoh: RPS-${rps.kode_mk}`}
                className="loka-field h-[40px] px-3 text-[13px] font-mono text-[#15333A]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="rps-rumpun-mk"
                className="text-[12.5px] font-medium text-[#15333A]"
              >
                Rumpun Mata Kuliah (RMK)
              </label>
              <input
                id="rps-rumpun-mk"
                type="text"
                maxLength={100}
                disabled={readOnly}
                value={form.rumpun_mk}
                onChange={(e) =>
                  updateForm((p) => ({ ...p, rumpun_mk: e.target.value }))
                }
                placeholder="Contoh: Rekayasa Perangkat Lunak"
                className="loka-field h-[40px] px-3 text-[13px] text-[#15333A]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="rps-tanggal"
                className="text-[12.5px] font-medium text-[#15333A] inline-flex items-center"
              >
                <span>Tanggal Penyusunan</span>
                <RequiredStar />
              </label>
              <input
                id="rps-tanggal"
                type="date"
                disabled={readOnly}
                value={form.tanggal_penyusunan}
                onChange={(e) =>
                  updateForm((p) => ({
                    ...p,
                    tanggal_penyusunan: e.target.value,
                  }))
                }
                className="loka-field h-[40px] px-3 text-[13px] text-[#15333A]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-medium text-[#15333A] inline-flex items-center">
                <span>Jenis Mata Kuliah</span>
                <RequiredStar />
              </span>
              <SegmentedControl
                ariaLabel="Jenis Mata Kuliah RPS"
                variant="light"
                fullWidth
                disabled={readOnly}
                value={form.jenis_mk}
                onChange={(val) =>
                  updateForm((p) => ({ ...p, jenis_mk: val }))
                }
                options={RPS_JENIS_OPTIONS}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="rps-ketua-rmk"
                className="text-[12.5px] font-medium text-[#15333A]"
              >
                Ketua / Koordinator RMK
              </label>
              <input
                id="rps-ketua-rmk"
                type="text"
                maxLength={120}
                disabled={readOnly}
                value={form.ketua_rmk_nama}
                onChange={(e) =>
                  updateForm((p) => ({ ...p, ketua_rmk_nama: e.target.value }))
                }
                placeholder="Nama & gelar Ketua RMK"
                className="loka-field h-[40px] px-3 text-[13px] text-[#15333A]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="rps-ketua-prodi"
                className="text-[12.5px] font-medium text-[#15333A] inline-flex items-center"
              >
                <span>Ketua Program Studi</span>
                <RequiredStar />
              </label>
              <input
                id="rps-ketua-prodi"
                type="text"
                maxLength={120}
                disabled={readOnly}
                value={form.ketua_prodi_nama}
                onChange={(e) =>
                  updateForm((p) => ({
                    ...p,
                    ketua_prodi_nama: e.target.value,
                  }))
                }
                placeholder="Nama & gelar Ketua Prodi"
                className="loka-field h-[40px] px-3 text-[13px] text-[#15333A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
                rows={3}
                disabled={readOnly}
                value={form.deskripsi_singkat}
                onChange={(e) =>
                  updateForm((p) => ({
                    ...p,
                    deskripsi_singkat: e.target.value,
                  }))
                }
                placeholder="Pada mata kuliah ini mahasiswa mempelajari..."
                className="loka-field px-3 py-2.5 text-[13px] leading-[19px] text-[#15333A]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="rps-prasyarat"
                className="text-[12.5px] font-medium text-[#15333A]"
              >
                Mata Kuliah Syarat (Prasyarat)
              </label>
              <textarea
                id="rps-prasyarat"
                rows={3}
                disabled={readOnly}
                value={form.mata_kuliah_syarat}
                onChange={(e) =>
                  updateForm((p) => ({
                    ...p,
                    mata_kuliah_syarat: e.target.value,
                  }))
                }
                placeholder="Kosongkan bila tidak ada prasyarat, atau tuliskan kode/nama MK syarat..."
                className="loka-field px-3 py-2.5 text-[13px] leading-[19px] text-[#15333A]"
              />
            </div>
          </div>
        </section>

        {/* Bagian B: Bahan Kajian & Pustaka */}
        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-5">
          <div>
            <h2 className="text-[17px] font-semibold text-[#15333A]">
              B. Bahan Kajian &amp; Pustaka
            </h2>
            <p className="text-[12.5px] text-[#566B70] mt-0.5">
              Tambahkan pokok bahasan materi pembelajaran serta daftar pustaka
              utama dan pendukung (tekan Enter untuk menambah item cepat).
            </p>
          </div>

          <StringListEditor
            label="Bahan Kajian: Materi Pembelajaran"
            required
            placeholder="Contoh: Konsep dan struktur pemrograman berorientasi objek"
            items={form.bahan_kajian}
            onChange={(next) => updateForm((p) => ({ ...p, bahan_kajian: next }))}
            disabled={readOnly}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-1">
            <StringListEditor
              label="Pustaka Utama"
              required
              placeholder="Contoh: Deitel & Deitel, Java How to Program, 11th Ed."
              items={form.pustaka_utama}
              onChange={(next) =>
                updateForm((p) => ({ ...p, pustaka_utama: next }))
              }
              disabled={readOnly}
            />
            <StringListEditor
              label="Pustaka Pendukung"
              placeholder="Contoh: Modul JENI Pemrograman Berorientasi Objek"
              items={form.pustaka_pendukung}
              onChange={(next) =>
                updateForm((p) => ({ ...p, pustaka_pendukung: next }))
              }
              disabled={readOnly}
            />
          </div>
        </section>

        {/* Bagian C: Matriks Rencana Pembelajaran Mingguan (Mg 1–16) */}
        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-[17px] font-semibold text-[#15333A]">
                C. Rencana Pembelajaran Mingguan (Minggu 1–16)
              </h2>
              <p className="text-[12.5px] text-[#566B70] mt-0.5">
                Susun 8 kolom matriks RPS sesuai format resmi PNL. Bobot kolom
                (8) dihitung otomatis dari instrumen Tugas/Kuis pada Sub-CPMK
                serta UTS (35%) &amp; UAS (40%).
              </p>
            </div>

            {!readOnly && (
              <div className="flex flex-wrap items-center gap-2">
                {!scheduleMeta.hasUts && (
                  <button
                    type="button"
                    onClick={() => addExamRow('UTS')}
                    className="h-[34px] px-3 rounded-[8px] border border-[#E4DFD4] bg-[#FAF8F3] hover:border-[#15333A] text-[12px] font-semibold text-[#15333A] cursor-pointer"
                  >
                    + Sisipkan UTS (Mg 8)
                  </button>
                )}
                {!scheduleMeta.hasUas && (
                  <button
                    type="button"
                    onClick={() => addExamRow('UAS')}
                    className="h-[34px] px-3 rounded-[8px] border border-[#E4DFD4] bg-[#FAF8F3] hover:border-[#15333A] text-[12px] font-semibold text-[#15333A] cursor-pointer"
                  >
                    + Sisipkan UAS (Mg 16)
                  </button>
                )}
                <button
                  type="button"
                  onClick={addRegularMeeting}
                  className="h-[34px] px-3.5 rounded-[8px] bg-[#15333A] hover:bg-[#193A40] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PlusIcon className="w-[13px] h-[13px]" />
                  <span>Tambah Blok Minggu</span>
                </button>
              </div>
            )}
          </div>

          {scheduleMeta.overlaps.length > 0 && (
            <div
              role="alert"
              className="rounded-[9px] bg-[#F7EAE1] border border-[#E8B899] px-3.5 py-2.5 text-[12.5px] text-[#9A4213]"
            >
              Rentang minggu tumpang tindih pada{' '}
              <strong>Minggu ke-{scheduleMeta.overlaps.join(', ')}</strong>.
              Sesuaikan minggu mulai/selesai agar tidak bentrok.
            </div>
          )}

          {form.pertemuan.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-[#566B70]">
              Belum ada baris pertemuan mingguan. Klik{' '}
              <strong>Tambah Blok Minggu</strong> untuk memulai.
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              {form.pertemuan.map((row, idx) => {
                const isExam =
                  row.tipe_pertemuan === 'UTS' || row.tipe_pertemuan === 'UAS';
                const linkedSub = row.sub_cpmk_id
                  ? subById[row.sub_cpmk_id]
                  : null;
                const serverRow = rps.pertemuan?.[idx];
                const displayWeight =
                  !dirty && serverRow
                    ? formatRpsWeight(serverRow.bobot_penilaian)
                    : row.tipe_pertemuan === 'UTS'
                      ? '35% (auto)'
                      : row.tipe_pertemuan === 'UAS'
                        ? '40% (auto)'
                        : linkedSub
                          ? `${formatRpsWeight(linkedSub.bobot_reguler)} (sub)`
                          : '0%';

                return (
                  <div
                    key={row._key}
                    className={[
                      'rounded-[11px] border p-4 flex flex-col gap-4',
                      isExam
                        ? 'bg-[#F4F1F8] border-[#D4CCE3]'
                        : 'bg-[#FAF8F3]/60 border-[#E4DFD4]',
                    ].join(' ')}
                  >
                    {/* Row Header: Week Range + Type + Auto Weight + Delete */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E4DFD4]/80">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={[
                            'inline-flex items-center h-6 px-2.5 rounded-full text-[11px] font-semibold',
                            isExam
                              ? 'bg-[#DAD5E6] text-[#15333A]'
                              : 'bg-[#15333A] text-white',
                          ].join(' ')}
                        >
                          {row.tipe_pertemuan}
                        </span>

                        <div className="inline-flex items-center gap-1.5 text-[12px] text-[#334B51]">
                          <span className="font-medium inline-flex items-center">
                            <span>Minggu</span>
                            <RequiredStar />
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={16}
                            disabled={readOnly}
                            aria-label={`Minggu mulai baris ${idx + 1}`}
                            value={row.minggu_mulai}
                            onChange={(e) => {
                              const val = Math.max(
                                1,
                                Math.min(16, Number(e.target.value) || 1),
                              );
                              updateMeeting(idx, {
                                minggu_mulai: val,
                                minggu_selesai: Math.max(
                                  val,
                                  Number(row.minggu_selesai),
                                ),
                              });
                            }}
                            className="loka-field w-[56px] h-[30px] px-2 text-center text-[12.5px] font-semibold text-[#15333A]"
                          />
                          <span>s.d.</span>
                          <input
                            type="number"
                            min={row.minggu_mulai}
                            max={16}
                            disabled={readOnly}
                            aria-label={`Minggu selesai baris ${idx + 1}`}
                            value={row.minggu_selesai}
                            onChange={(e) => {
                              const val = Math.max(
                                Number(row.minggu_mulai),
                                Math.min(16, Number(e.target.value) || 1),
                              );
                              updateMeeting(idx, { minggu_selesai: val });
                            }}
                            className="loka-field w-[56px] h-[30px] px-2 text-center text-[12.5px] font-semibold text-[#15333A]"
                          />
                        </div>

                        <span className="px-2.5 py-0.5 rounded-full bg-[#E6F2EE] border border-[#C6DFD7] text-[11px] font-semibold text-[#1A5C4D] tabular-nums">
                          Bobot: {displayWeight}
                        </span>
                      </div>

                      {!readOnly && (
                        <button
                          type="button"
                          title="Hapus baris pertemuan"
                          aria-label={`Hapus baris pertemuan ${idx + 1}`}
                          onClick={() =>
                            updateForm((p) => ({
                              ...p,
                              pertemuan: p.pertemuan.filter((_, i) => i !== idx),
                            }))
                          }
                          className="w-[30px] h-[30px] rounded-[7px] border border-transparent hover:border-[#FECDCA] hover:bg-[#FEF3F2] text-[#7A8C90] hover:text-[#B42318] inline-flex items-center justify-center cursor-pointer"
                        >
                          <TrashIcon />
                        </button>
                      )}
                    </div>

                    {isExam ? (
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[12px] font-medium text-[#334B51] inline-flex items-center">
                          <span>Keterangan Evaluasi (Kolom 2–7)</span>
                          <RequiredStar />
                        </label>
                        <input
                          type="text"
                          disabled={readOnly}
                          value={row.kemampuan_akhir}
                          onChange={(e) =>
                            updateMeeting(idx, {
                              kemampuan_akhir: e.target.value,
                            })
                          }
                          className="loka-field h-[38px] px-3 text-[13px] text-[#15333A]"
                        />
                      </div>
                    ) : (
                      <div className="flex flex-col gap-4">
                        {/* Kolom 2: Sub-CPMK & Override Kemampuan Akhir */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[12px] font-medium text-[#334B51] inline-flex items-center">
                              <span>
                                (2) Sub-CPMK Terkait (Sumber Bobot Otomatis)
                              </span>
                              <RequiredStar />
                            </label>
                            <select
                              disabled={readOnly}
                              value={row.sub_cpmk_id}
                              onChange={(e) =>
                                updateMeeting(idx, {
                                  sub_cpmk_id: e.target.value,
                                })
                              }
                              className="loka-field h-[38px] px-3 text-[12.5px] text-[#15333A]"
                            >
                              <option value="">
                                — Belum ditautkan ke Sub-CPMK —
                              </option>
                              {(rps.sub_cpmk_tersedia || []).map((sub) => (
                                <option key={sub.id} value={sub.id}>
                                  {sub.kode_sub} ({sub.kode_cpmk}) ·{' '}
                                  {sub.deskripsi.slice(0, 56)}
                                  {sub.deskripsi.length > 56 ? '…' : ''} [
                                  {formatRpsWeight(sub.bobot_reguler)}]
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <label className="text-[12px] font-medium text-[#334B51]">
                              Rumusan Kemampuan Akhir Khusus (opsional)
                            </label>
                            <input
                              type="text"
                              disabled={readOnly}
                              value={row.kemampuan_akhir}
                              onChange={(e) =>
                                updateMeeting(idx, {
                                  kemampuan_akhir: e.target.value,
                                })
                              }
                              placeholder={
                                linkedSub
                                  ? `Default: ${linkedSub.deskripsi}`
                                  : 'Tuliskan kemampuan akhir tahap belajar...'
                              }
                              className="loka-field h-[38px] px-3 text-[12.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                            />
                          </div>
                        </div>

                        {/* Kolom 3 & 4: Penilaian */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                          <StringListEditor
                            label="(3) Indikator Penilaian"
                            required
                            placeholder="Contoh: 1.1 Ketepatan menjelaskan pengertian PBO"
                            items={row.indikator}
                            onChange={(next) =>
                              updateMeeting(idx, { indikator: next })
                            }
                            disabled={readOnly}
                            numbered={false}
                          />

                          <div className="flex flex-col gap-1.5">
                            <label className="text-[12px] font-medium text-[#334B51] inline-flex items-center">
                              <span>(4) Kriteria &amp; Bentuk Penilaian</span>
                              <RequiredStar />
                            </label>
                            <textarea
                              rows={3}
                              disabled={readOnly}
                              value={row.kriteria_bentuk}
                              onChange={(e) =>
                                updateMeeting(idx, {
                                  kriteria_bentuk: e.target.value,
                                })
                              }
                              placeholder="Contoh: Rubrik holistik, ringkasan materi, unjuk kerja praktikum..."
                              className="loka-field px-3 py-2 text-[12.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                            />
                          </div>
                        </div>

                        {/* Metode SCL (Tabel 8.1 PDF) */}
                        <div className="flex flex-col gap-1.5">
                          <span className="text-[12px] font-medium text-[#334B51]">
                            Model Pembelajaran SCL (Tabel 8.1 Kurikulum PNL)
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {SCL_METHODS.map((method) => {
                              const active = row.metode_scl.includes(method);
                              return (
                                <button
                                  key={method}
                                  type="button"
                                  disabled={readOnly}
                                  onClick={() => {
                                    const next = active
                                      ? row.metode_scl.filter((m) => m !== method)
                                      : [...row.metode_scl, method];
                                    updateMeeting(idx, { metode_scl: next });
                                  }}
                                  className={[
                                    'h-[28px] px-2.5 rounded-full text-[11.5px] font-medium border transition-colors',
                                    readOnly
                                      ? 'cursor-default'
                                      : 'cursor-pointer',
                                    active
                                      ? 'bg-[#E6F2EE] border-[#1A5C4D]/50 text-[#1A5C4D]'
                                      : 'bg-white border-[#E4DFD4] text-[#566B70] hover:border-[#15333A]/40',
                                  ].join(' ')}
                                >
                                  {active ? '✓ ' : ''}
                                  {method}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Kolom 5, 6, 7 */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[12px] font-medium text-[#334B51] inline-flex items-center">
                              <span>
                                (5) Pengalaman Belajar (Luring) &amp; Penugasan
                              </span>
                              <RequiredStar />
                            </label>
                            <textarea
                              rows={2}
                              disabled={readOnly}
                              value={row.pengalaman_belajar_luring}
                              onChange={(e) =>
                                updateMeeting(idx, {
                                  pengalaman_belajar_luring: e.target.value,
                                })
                              }
                              placeholder="Contoh: Tugas I: Menyusun ringkasan..."
                              className="loka-field px-3 py-2 text-[12.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                            />
                            <input
                              type="text"
                              maxLength={80}
                              disabled={readOnly}
                              value={row.estimasi_waktu}
                              onChange={(e) =>
                                updateMeeting(idx, {
                                  estimasi_waktu: e.target.value,
                                })
                              }
                              placeholder='Estimasi waktu: TM 2x50", BT 2x60"'
                              className="loka-field h-[34px] px-3 text-[12px] text-[#15333A] placeholder:text-[#7A8C90]"
                            />
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <label className="text-[12px] font-medium text-[#334B51]">
                              (6) Media Pembelajaran / Daring (Online)
                            </label>
                            <textarea
                              rows={4}
                              disabled={readOnly}
                              value={row.media_daring}
                              onChange={(e) =>
                                updateMeeting(idx, {
                                  media_daring: e.target.value,
                                })
                              }
                              placeholder="Contoh: Google Classroom, Modul JENI PBO, IDE Java"
                              className="loka-field px-3 py-2 text-[12.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                            />
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <label className="text-[12px] font-medium text-[#334B51] inline-flex items-center">
                              <span>(7) Materi Pembelajaran [Pustaka]</span>
                              <RequiredStar />
                            </label>
                            <textarea
                              rows={4}
                              disabled={readOnly}
                              value={row.materi_pembelajaran}
                              onChange={(e) =>
                                updateMeeting(idx, {
                                  materi_pembelajaran: e.target.value,
                                })
                              }
                              placeholder="Contoh: Pengertian PBO, konsep dan struktur PBO [Pustaka 1]"
                              className="loka-field px-3 py-2 text-[12.5px] text-[#15333A] placeholder:text-[#7A8C90]"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </form>

      {/* Modal Preview & Print Resmi RPS (A4 Landscape) */}
      {previewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-rps-preview-title"
          onClick={() => setPreviewOpen(false)}
          className="fixed inset-0 z-50 loka-modal-backdrop flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[1160px] max-h-[92vh] overflow-y-auto bg-white border border-[#E4DFD4] rounded-[14px] p-6 shadow-[0_20px_50px_rgba(28,25,23,0.18)] flex flex-col gap-4"
          >
            <div className="rps-no-print flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-rps-preview-title"
                  className="text-[18px] font-semibold text-[#15333A]"
                >
                  Preview Dokumen Resmi RPS · {rps.kode_mk}
                </h2>
                <p className="text-[12.5px] text-[#566B70] mt-0.5">
                  {dirty
                    ? 'Menampilkan versi terakhir yang tersimpan. Simpan perubahan Anda untuk memperbarui preview.'
                    : 'Format resmi A4 Landscape mengacu BAB 8 Kurikulum TI 2024 PNL.'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup preview RPS"
                onClick={() => setPreviewOpen(false)}
                className="w-8 h-8 rounded-[8px] text-[#566B70] hover:bg-[#FAF8F3] hover:text-[#15333A] inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            <RpsDocumentView
              rps={rps}
              onDownloadPdf={handleDownloadPdf}
              downloadingPdf={downloadingPdf}
            />
          </div>
        </div>
      )}
    </div>
  );
}
