import { useState } from 'react';
import LokaBrandMark from '../icons/LokaBrandMark.jsx';
import { DownloadIcon } from '../ui/ActionIcons.jsx';
import {
  RPS_STATUS_META,
  formatRpsDate,
  formatRpsWeight,
} from '../../lib/rpsApi.js';

/**
 * Tampilan dokumen RPS resmi PNL (BAB 8 Kurikulum TI 2024, hal. 99-104).
 * Siap dipakai sebagai pratinjau read-only dan dicetak A4 Landscape (@media print).
 */
export default function RpsDocumentView({
  rps,
  onDownloadPdf,
  downloadingPdf = false,
  headerActions = null,
}) {
  const [printing, setPrinting] = useState(false);

  if (!rps) return null;

  const statusMeta = RPS_STATUS_META[rps.status_rps] || RPS_STATUS_META.Draft;
  const cplCount = Math.max(rps.cpl_dibebankan?.length || 0, 1);
  const cpmkCount = Math.max(rps.cpmk?.length || 0, 1);
  const subCount = Math.max(rps.sub_cpmk_tersedia?.length || 0, 1);
  // 3 subheader rows + item rows for the merged left "Capaian Pembelajaran (CP)" cell
  const cpRowSpan = 3 + cplCount + cpmkCount + subCount;

  const handlePrint = () => {
    setPrinting(true);
    document.body.classList.add('loka-printing-rps');
    const cleanup = () => {
      document.body.classList.remove('loka-printing-rps');
      setPrinting(false);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    requestAnimationFrame(() => {
      window.print();
      // Fallback cleanup in case afterprint does not fire
      setTimeout(cleanup, 1200);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar Preview & Print (tersembunyi saat print) */}
      <div className="rps-no-print flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F3] border border-[#E4DFD4] rounded-[10px] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={[
              'inline-flex items-center h-6 px-2.5 rounded-full border text-[11.5px] font-semibold',
              statusMeta.badgeClass,
            ].join(' ')}
          >
            {statusMeta.label}
          </span>
          <span className="text-[12.5px] text-[#566B70]">
            {rps.kode_mk} · {rps.nama_mk} · {rps.tahun_akademik}{' '}
            {rps.semester_periode}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {headerActions}
          <button
            type="button"
            disabled={printing}
            onClick={handlePrint}
            className="h-[34px] px-3.5 rounded-[8px] border border-[#E4DFD4] bg-white hover:border-[#15333A] text-[12.5px] font-semibold text-[#15333A] inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
          >
            <span>Print / Simpan PDF (A4 Landscape)</span>
          </button>
          {onDownloadPdf && (
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={onDownloadPdf}
              className="h-[34px] px-3.5 rounded-[8px] bg-[#15333A] hover:bg-[#193A40] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
            >
              <DownloadIcon className="w-[14px] h-[14px]" />
              <span>{downloadingPdf ? 'Mengunduh...' : 'Unduh PDF'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Lembar Dokumen RPS Resmi PNL */}
      <div
        style={{ fontFamily: "'Times New Roman', Times, serif" }}
        className="rps-print-sheet bg-white border border-[#E4DFD4] rounded-[12px] p-5 overflow-x-auto text-[#15333A]"
      >
        <div className="min-w-[920px] flex flex-col gap-4 text-[12px] leading-[17px]">
          {/* Bagian 1: Kop, Identitas, Otorisasi, CP, Deskripsi, Bahan Kajian, Pustaka */}
          <table className="w-full border-collapse border border-[#2D3A3E]">
            <tbody>
              {/* Kop Institusi */}
              <tr className="bg-[#DAD5E6]">
                <td
                  colSpan={5}
                  className="border border-[#2D3A3E] px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-[8px] bg-white/90 border border-[#2D3A3E]/20 flex items-center justify-center shrink-0 p-1">
                      <LokaBrandMark className="w-8 h-8" />
                    </div>
                    <div className="font-bold text-[12.5px] leading-[17px] tracking-[0.01em] text-[#15333A]">
                      <div>POLITEKNIK NEGERI LHOKSEUMAWE</div>
                      <div>JURUSAN TEKNOLOGI INFORMASI DAN KOMPUTER</div>
                      <div>
                        PROGRAM STUDI {rps.prodi_jenjang.toUpperCase()}{' '}
                        {rps.prodi_nama.toUpperCase()}
                      </div>
                    </div>
                  </div>
                </td>
                <td
                  colSpan={2}
                  className="border border-[#2D3A3E] px-3 py-2.5 text-center align-middle"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#334B51]">
                    Kode Dokumen
                  </div>
                  <div className="font-bold text-[12.5px] mt-1">
                    {rps.kode_dokumen || '—'}
                  </div>
                </td>
              </tr>

              {/* Judul RPS */}
              <tr className="bg-[#F5F0E0]">
                <td
                  colSpan={7}
                  className="border border-[#2D3A3E] px-3 py-1.5 text-center font-bold text-[12.5px] tracking-wide"
                >
                  RENCANA PEMBELAJARAN SEMESTER (RPS) · MATA KULIAH{' '}
                  {rps.jenis_mk.toUpperCase()}
                </td>
              </tr>

              {/* Identitas MK Header */}
              <tr className="bg-[#F9F8F4] text-center font-bold text-[11px]">
                <td className="border border-[#2D3A3E] px-2.5 py-1.5 w-[20%]">
                  MATA KULIAH (MK)
                </td>
                <td className="border border-[#2D3A3E] px-2.5 py-1.5 w-[11%]">
                  KODE MK
                </td>
                <td
                  colSpan={2}
                  className="border border-[#2D3A3E] px-2.5 py-1.5 w-[22%]"
                >
                  RUMPUN MATA KULIAH (RMK)
                </td>
                <td className="border border-[#2D3A3E] px-2.5 py-1.5 w-[14%]">
                  BOBOT (SKS)
                </td>
                <td className="border border-[#2D3A3E] px-2.5 py-1.5 w-[13%]">
                  SEMESTER
                </td>
                <td className="border border-[#2D3A3E] px-2.5 py-1.5 w-[20%]">
                  TANGGAL PENYUSUNAN
                </td>
              </tr>

              {/* Identitas MK Values */}
              <tr className="text-center">
                <td className="border border-[#2D3A3E] px-2.5 py-2 font-semibold">
                  {rps.nama_mk}
                </td>
                <td className="border border-[#2D3A3E] px-2.5 py-2 font-semibold">
                  {rps.kode_mk}
                </td>
                <td colSpan={2} className="border border-[#2D3A3E] px-2.5 py-2">
                  {rps.rumpun_mk || '—'}
                </td>
                <td className="border border-[#2D3A3E] px-2.5 py-2">
                  {rps.sks} SKS
                  {rps.jam_per_minggu ? ` (${rps.jam_per_minggu} jam/mg)` : ''}
                </td>
                <td className="border border-[#2D3A3E] px-2.5 py-2">
                  Semester {rps.semester_mk}
                </td>
                <td className="border border-[#2D3A3E] px-2.5 py-2">
                  {formatRpsDate(rps.tanggal_penyusunan)}
                </td>
              </tr>

              {/* Otorisasi */}
              <tr className="bg-[#F9F8F4] text-center font-bold text-[11px]">
                <td
                  rowSpan={2}
                  className="border border-[#2D3A3E] px-2.5 py-2 align-middle"
                >
                  <div>OTORISASI</div>
                  <div className="font-normal text-[10.5px] text-[#566B70] mt-1">
                    {statusMeta.label}
                  </div>
                </td>
                <td colSpan={2} className="border border-[#2D3A3E] px-2.5 py-1.5">
                  Dosen Pengembang RPS
                </td>
                <td colSpan={2} className="border border-[#2D3A3E] px-2.5 py-1.5">
                  Ketua RMK
                </td>
                <td colSpan={2} className="border border-[#2D3A3E] px-2.5 py-1.5">
                  Ketua Prodi
                </td>
              </tr>
              <tr className="text-center">
                <td colSpan={2} className="border border-[#2D3A3E] px-2.5 py-2">
                  {rps.dosen_nama}
                </td>
                <td colSpan={2} className="border border-[#2D3A3E] px-2.5 py-2">
                  {rps.ketua_rmk_nama || '—'}
                </td>
                <td colSpan={2} className="border border-[#2D3A3E] px-2.5 py-2">
                  <div>{rps.ketua_prodi_nama || '—'}</div>
                  {rps.status_rps === 'Disahkan' && rps.disahkan_pada && (
                    <div className="text-[10.5px] text-[#1A5C4D] font-medium mt-0.5">
                      Disahkan {formatRpsDate(rps.disahkan_pada)}
                    </div>
                  )}
                </td>
              </tr>

              {/* Capaian Pembelajaran — CPL */}
              <tr className="bg-[#F5F0E0]">
                <td
                  rowSpan={cpRowSpan}
                  className="border border-[#2D3A3E] px-2.5 py-2 bg-[#F9F8F4] font-bold text-center align-top"
                >
                  Capaian Pembelajaran (CP)
                </td>
                <td
                  colSpan={6}
                  className="border border-[#2D3A3E] px-2.5 py-1.5 font-bold text-center"
                >
                  CPL-Prodi yang dibebankan kepada MK
                </td>
              </tr>
              {(rps.cpl_dibebankan || []).length > 0 ? (
                rps.cpl_dibebankan.map((cpl) => (
                  <tr key={cpl.id}>
                    <td className="border border-[#2D3A3E] px-2.5 py-1.5 font-semibold text-center whitespace-nowrap">
                      {cpl.kode_cpl} ({cpl.kategori})
                    </td>
                    <td colSpan={5} className="border border-[#2D3A3E] px-2.5 py-1.5">
                      {cpl.deskripsi}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="border border-[#2D3A3E] px-2.5 py-1.5 text-[#566B70] italic"
                  >
                    Belum ada CPL yang dibebankan pada mata kuliah ini.
                  </td>
                </tr>
              )}

              {/* Capaian Pembelajaran — CPMK */}
              <tr className="bg-[#F5F0E0]">
                <td
                  colSpan={6}
                  className="border border-[#2D3A3E] px-2.5 py-1.5 font-bold text-center"
                >
                  Capaian Pembelajaran Mata Kuliah (CPMK)
                </td>
              </tr>
              {(rps.cpmk || []).length > 0 ? (
                rps.cpmk.map((cpmk) => (
                  <tr key={cpmk.id}>
                    <td className="border border-[#2D3A3E] px-2.5 py-1.5 font-semibold text-center whitespace-nowrap">
                      {cpmk.kode_cpmk}
                    </td>
                    <td colSpan={5} className="border border-[#2D3A3E] px-2.5 py-1.5">
                      <span>{cpmk.deskripsi}</span>
                      {cpmk.kode_cpl_list?.length > 0 && (
                        <span className="ml-2 text-[11px] text-[#566B70]">
                          [{cpmk.kode_cpl_list.join(', ')}]
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="border border-[#2D3A3E] px-2.5 py-1.5 text-[#566B70] italic"
                  >
                    Belum ada CPMK pada rancangan penilaian.
                  </td>
                </tr>
              )}

              {/* Capaian Pembelajaran — Sub-CPMK */}
              <tr className="bg-[#F5F0E0]">
                <td
                  colSpan={6}
                  className="border border-[#2D3A3E] px-2.5 py-1.5 font-bold text-center"
                >
                  Kemampuan akhir tiap tahapan belajar (Sub-CPMK)
                </td>
              </tr>
              {(rps.sub_cpmk_tersedia || []).length > 0 ? (
                rps.sub_cpmk_tersedia.map((sub) => (
                  <tr key={sub.id}>
                    <td className="border border-[#2D3A3E] px-2.5 py-1.5 font-semibold text-center whitespace-nowrap">
                      {sub.kode_sub}
                    </td>
                    <td colSpan={5} className="border border-[#2D3A3E] px-2.5 py-1.5">
                      <span>{sub.deskripsi}</span>
                      <span className="ml-2 text-[11px] text-[#566B70]">
                        ({sub.kode_cpmk})
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="border border-[#2D3A3E] px-2.5 py-1.5 text-[#566B70] italic"
                  >
                    Belum ada Sub-CPMK pada rancangan penilaian.
                  </td>
                </tr>
              )}

              {/* Deskripsi Singkat */}
              <tr>
                <td className="border border-[#2D3A3E] px-2.5 py-2 bg-[#F9F8F4] font-bold">
                  Deskripsi Singkat Mata Kuliah
                </td>
                <td colSpan={6} className="border border-[#2D3A3E] px-2.5 py-2 whitespace-pre-line">
                  {rps.deskripsi_singkat || '—'}
                </td>
              </tr>

              {/* Bahan Kajian */}
              <tr>
                <td className="border border-[#2D3A3E] px-2.5 py-2 bg-[#F9F8F4] font-bold">
                  Bahan Kajian: Materi Pembelajaran
                </td>
                <td colSpan={6} className="border border-[#2D3A3E] px-2.5 py-2">
                  {(rps.bahan_kajian || []).length > 0 ? (
                    <ol className="list-decimal list-inside space-y-0.5">
                      {rps.bahan_kajian.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ol>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>

              {/* Pustaka Utama */}
              <tr>
                <td
                  rowSpan={2}
                  className="border border-[#2D3A3E] px-2.5 py-2 bg-[#F9F8F4] font-bold align-middle"
                >
                  Pustaka
                </td>
                <td colSpan={6} className="border border-[#2D3A3E] px-2.5 py-1.5">
                  <div className="font-bold text-[11px] mb-1">Utama:</div>
                  {(rps.pustaka_utama || []).length > 0 ? (
                    <ol className="list-decimal list-inside space-y-0.5">
                      {rps.pustaka_utama.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ol>
                  ) : (
                    <span className="text-[#566B70]">—</span>
                  )}
                </td>
              </tr>
              <tr>
                <td colSpan={6} className="border border-[#2D3A3E] px-2.5 py-1.5">
                  <div className="font-bold text-[11px] mb-1">Pendukung:</div>
                  {(rps.pustaka_pendukung || []).length > 0 ? (
                    <ol className="list-decimal list-inside space-y-0.5">
                      {rps.pustaka_pendukung.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ol>
                  ) : (
                    <span className="text-[#566B70]">—</span>
                  )}
                </td>
              </tr>

              {/* Dosen Pengampu */}
              <tr>
                <td className="border border-[#2D3A3E] px-2.5 py-2 bg-[#F9F8F4] font-bold">
                  Dosen Pengampu
                </td>
                <td colSpan={6} className="border border-[#2D3A3E] px-2.5 py-2">
                  <span>{rps.dosen_nama}</span>
                  {rps.kelas_pengguna?.length > 0 && (
                    <span className="ml-2 text-[11px] text-[#566B70]">
                      (Kelas: {rps.kelas_pengguna.map((k) => k.label).join(', ')})
                    </span>
                  )}
                </td>
              </tr>

              {/* Mata Kuliah Syarat */}
              <tr>
                <td className="border border-[#2D3A3E] px-2.5 py-2 bg-[#F9F8F4] font-bold">
                  Mata Kuliah Syarat
                </td>
                <td colSpan={6} className="border border-[#2D3A3E] px-2.5 py-2">
                  {rps.mata_kuliah_syarat || '—'}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Bagian 2: Matriks Rencana Pembelajaran Mingguan (8 Kolom sesuai hal. 100-104 PDF) */}
          <table className="w-full border-collapse border border-[#2D3A3E]">
            <thead>
              <tr className="bg-[#DAD5E6] text-center font-bold text-[11px]">
                <th
                  rowSpan={2}
                  className="border border-[#2D3A3E] px-2 py-2 w-[5%]"
                >
                  Mg Ke-
                </th>
                <th
                  rowSpan={2}
                  className="border border-[#2D3A3E] px-2 py-2 w-[16%]"
                >
                  Kemampuan Akhir Tiap Tahapan Belajar (Sub-CPMK)
                </th>
                <th
                  colSpan={2}
                  className="border border-[#2D3A3E] px-2 py-1.5 w-[29%]"
                >
                  Penilaian
                </th>
                <th
                  colSpan={2}
                  className="border border-[#2D3A3E] px-2 py-1.5 w-[27%]"
                >
                  Bentuk Pembelajaran, Metode Pembelajaran, Penugasan Mahasiswa
                  <span className="block font-semibold text-[10.5px] text-[#1E4D6B]">
                    [ Estimasi Waktu ]
                  </span>
                </th>
                <th
                  rowSpan={2}
                  className="border border-[#2D3A3E] px-2 py-2 w-[16%]"
                >
                  Materi Pembelajaran
                  <span className="block font-semibold text-[10.5px] text-[#1E4D6B]">
                    [ Pustaka ]
                  </span>
                </th>
                <th
                  rowSpan={2}
                  className="border border-[#2D3A3E] px-2 py-2 w-[7%]"
                >
                  Bobot Penilaian (%)
                </th>
              </tr>
              <tr className="bg-[#DAD5E6] text-center font-bold text-[10.5px]">
                <th className="border border-[#2D3A3E] px-2 py-1.5 w-[18%]">
                  Indikator
                </th>
                <th className="border border-[#2D3A3E] px-2 py-1.5 w-[11%]">
                  Kriteria &amp; Bentuk
                </th>
                <th className="border border-[#2D3A3E] px-2 py-1.5 w-[15%]">
                  Pengalaman Belajar (Luring / offline)
                </th>
                <th className="border border-[#2D3A3E] px-2 py-1.5 w-[12%]">
                  Media Pembelajaran / Daring (online)
                </th>
              </tr>
              <tr className="bg-[#F5F0E0] text-center font-bold text-[10.5px]">
                <th className="border border-[#2D3A3E] py-1">(1)</th>
                <th className="border border-[#2D3A3E] py-1">(2)</th>
                <th className="border border-[#2D3A3E] py-1">(3)</th>
                <th className="border border-[#2D3A3E] py-1">(4)</th>
                <th className="border border-[#2D3A3E] py-1">(5)</th>
                <th className="border border-[#2D3A3E] py-1">(6)</th>
                <th className="border border-[#2D3A3E] py-1">(7)</th>
                <th className="border border-[#2D3A3E] py-1">(8)</th>
              </tr>
            </thead>
            <tbody>
              {(rps.pertemuan || []).length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="border border-[#2D3A3E] px-3 py-4 text-center text-[#566B70] italic"
                  >
                    Belum ada jadwal pertemuan mingguan yang tersimpan.
                  </td>
                </tr>
              ) : (
                rps.pertemuan.map((row, idx) => {
                  if (row.tipe_pertemuan === 'UTS' || row.tipe_pertemuan === 'UAS') {
                    return (
                      <tr key={row.id || `exam-${idx}`} className="bg-[#E9E6F1] font-bold">
                        <td className="border border-[#2D3A3E] px-2 py-2 text-center">
                          {row.minggu_label}
                        </td>
                        <td
                          colSpan={6}
                          className="border border-[#2D3A3E] px-3 py-2 text-center"
                        >
                          {row.kemampuan_akhir_tampil}
                        </td>
                        <td className="border border-[#2D3A3E] px-2 py-2 text-center tabular-nums">
                          {formatRpsWeight(row.bobot_penilaian)}
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={row.id || `row-${idx}`} className="align-top">
                      <td className="border border-[#2D3A3E] px-2 py-2 text-center font-semibold">
                        {row.minggu_label}
                      </td>
                      <td className="border border-[#2D3A3E] px-2.5 py-2">
                        {row.kode_sub && (
                          <span className="text-[11px] font-bold text-[#1E4D6B] block mb-0.5">
                            {row.kode_sub}
                          </span>
                        )}
                        <span>{row.kemampuan_akhir_tampil || '—'}</span>
                      </td>
                      <td className="border border-[#2D3A3E] px-2.5 py-2">
                        {row.indikator?.length > 0 ? (
                          <ul className="space-y-1">
                            {row.indikator.map((ind, i) => (
                              <li key={i}>{ind}</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-[#566B70]">—</span>
                        )}
                      </td>
                      <td className="border border-[#2D3A3E] px-2.5 py-2 whitespace-pre-line">
                        {row.kriteria_bentuk || '—'}
                      </td>
                      <td className="border border-[#2D3A3E] px-2.5 py-2">
                        {row.metode_scl?.length > 0 && (
                          <div className="font-semibold text-[11px] mb-1">
                            Metode: {row.metode_scl.join(', ')}
                          </div>
                        )}
                        {row.pengalaman_belajar_luring && (
                          <div className="whitespace-pre-line">
                            {row.pengalaman_belajar_luring}
                          </div>
                        )}
                        {row.estimasi_waktu && (
                          <div className="text-[11px] text-[#1E4D6B] mt-1 font-medium">
                            [{row.estimasi_waktu}]
                          </div>
                        )}
                        {!row.metode_scl?.length &&
                          !row.pengalaman_belajar_luring &&
                          !row.estimasi_waktu && (
                            <span className="text-[#566B70]">—</span>
                          )}
                      </td>
                      <td className="border border-[#2D3A3E] px-2.5 py-2 whitespace-pre-line">
                        {row.media_daring || '—'}
                      </td>
                      <td className="border border-[#2D3A3E] px-2.5 py-2 whitespace-pre-line">
                        {row.materi_pembelajaran || '—'}
                      </td>
                      <td className="border border-[#2D3A3E] px-2 py-2 text-center font-semibold tabular-nums">
                        {formatRpsWeight(row.bobot_penilaian)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="bg-[#F5F0E0] font-bold">
                <td
                  colSpan={7}
                  className="border border-[#2D3A3E] px-3 py-2 text-right"
                >
                  Total Bobot Penilaian RPS (Sinkron Otomatis OBE)
                </td>
                <td className="border border-[#2D3A3E] px-2 py-2 text-center tabular-nums">
                  {formatRpsWeight(rps.total_bobot_pertemuan)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
