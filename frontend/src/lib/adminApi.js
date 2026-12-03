import { apiDownload, apiRequest } from './apiClient.js';

export function loginToken(email, password) {
  const formBody = new URLSearchParams();
  formBody.set('username', email.trim());
  formBody.set('password', password);
  return apiRequest('/api/v1/auth/token', {
    method: 'POST',
    formBody,
    skipAuth: true,
  });
}

export function getMe() {
  return apiRequest('/api/v1/auth/me');
}

export function logoutSession() {
  return apiRequest('/api/v1/auth/logout', { method: 'POST' });
}

export function changeMyPassword(password_lama, password_baru) {
  return apiRequest('/api/v1/auth/ganti-password', {
    method: 'POST',
    body: { password_lama, password_baru },
  });
}

// --- Manajemen Pengguna (Admin) ---
export async function fetchAllPages(fetchFn, baseArgs = {}) {
  const limit = 100;
  const rows = [];
  let offset = 0;
  while (true) {
    const batch = await fetchFn({ ...baseArgs, offset, limit });
    if (!Array.isArray(batch) || batch.length === 0) break;
    rows.push(...batch);
    if (batch.length < limit) break;
    offset += limit;
  }
  return rows;
}

export function listPengguna({
  offset = 0,
  limit = 100,
  role,
  aktif,
  angkatan_id,
  q,
} = {}) {
  return apiRequest('/api/v1/pengguna', {
    params: { offset, limit, role, aktif, angkatan_id, q },
  });
}

export function createPengguna(payload) {
  return apiRequest('/api/v1/pengguna', {
    method: 'POST',
    body: payload,
  });
}

export function updatePengguna(userId, payload) {
  return apiRequest(`/api/v1/pengguna/${userId}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function resetPenggunaPassword(userId, payload) {
  return apiRequest(`/api/v1/pengguna/${userId}/reset-password`, {
    method: 'POST',
    body: payload,
  });
}

export function downloadPenggunaImportTemplate({ role = 'Mahasiswa', format = 'xlsx' } = {}) {
  return apiDownload('/api/v1/pengguna/impor/template', {
    params: { role, format },
    fallbackFilename: `template_impor_${role.toLowerCase()}.${format}`,
  });
}

export function previewImportPengguna({ file, role, defaultAngkatanId } = {}) {
  const form = new FormData();
  form.append('file', file);
  form.append('role', role);
  if (defaultAngkatanId) {
    form.append('default_angkatan_id', defaultAngkatanId);
  }
  return apiRequest('/api/v1/pengguna/impor/pratinjau', {
    method: 'POST',
    multipartBody: form,
  });
}

export function commitImportPengguna({
  file,
  role,
  defaultAngkatanId,
  abaikanBarisError = false,
} = {}) {
  const form = new FormData();
  form.append('file', file);
  form.append('role', role);
  if (defaultAngkatanId) {
    form.append('default_angkatan_id', defaultAngkatanId);
  }
  form.append('abaikan_baris_error', abaikanBarisError ? 'true' : 'false');
  return apiRequest('/api/v1/pengguna/impor', {
    method: 'POST',
    multipartBody: form,
  });
}

// --- Master Mata Kuliah ---
export function listMataKuliah({ offset = 0, limit = 100, q } = {}) {
  return apiRequest('/api/v1/mata-kuliah', {
    params: { offset, limit, q },
  });
}

export function createMataKuliah(payload) {
  return apiRequest('/api/v1/mata-kuliah', {
    method: 'POST',
    body: payload,
  });
}

export function updateMataKuliah(mkId, payload) {
  return apiRequest(`/api/v1/mata-kuliah/${mkId}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteMataKuliah(mkId) {
  return apiRequest(`/api/v1/mata-kuliah/${mkId}`, {
    method: 'DELETE',
  });
}

// --- Kurikulum ---
export function listKurikulum({ offset = 0, limit = 100, q, status } = {}) {
  return apiRequest('/api/v1/kurikulum', {
    params: { offset, limit, q, status },
  });
}

export function createKurikulum(payload) {
  return apiRequest('/api/v1/kurikulum', {
    method: 'POST',
    body: payload,
  });
}

export function updateKurikulum(kurikulumId, payload) {
  return apiRequest(`/api/v1/kurikulum/${kurikulumId}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteKurikulum(kurikulumId) {
  return apiRequest(`/api/v1/kurikulum/${kurikulumId}`, {
    method: 'DELETE',
  });
}

export function activateKurikulum(kurikulumId) {
  return apiRequest(`/api/v1/kurikulum/${kurikulumId}/aktifkan`, {
    method: 'POST',
  });
}

export function archiveKurikulum(kurikulumId) {
  return apiRequest(`/api/v1/kurikulum/${kurikulumId}/arsipkan`, {
    method: 'POST',
  });
}

export function cloneKurikulum(kurikulumId, payload) {
  return apiRequest(`/api/v1/kurikulum/${kurikulumId}/salin`, {
    method: 'POST',
    body: payload,
  });
}

// --- Paket MK per Kurikulum ---
export function listPaketMk(
  kurikulumId,
  { offset = 0, limit = 100, q, semester } = {},
) {
  return apiRequest(`/api/v1/kurikulum/${kurikulumId}/mata-kuliah`, {
    params: { offset, limit, q, semester },
  });
}

export function createPaketMk(kurikulumId, payload) {
  return apiRequest(`/api/v1/kurikulum/${kurikulumId}/mata-kuliah`, {
    method: 'POST',
    body: {
      ...payload,
      sks: Number(payload.sks),
      semester: Number(payload.semester),
    },
  });
}

export function updatePaketMk(kurikulumId, kurikulumMkId, payload) {
  const normalized = { ...payload };
  if (normalized.sks !== undefined) normalized.sks = Number(normalized.sks);
  if (normalized.semester !== undefined) {
    normalized.semester = Number(normalized.semester);
  }
  return apiRequest(
    `/api/v1/kurikulum/${kurikulumId}/mata-kuliah/${kurikulumMkId}`,
    {
      method: 'PATCH',
      body: normalized,
    },
  );
}

export function deletePaketMk(kurikulumId, kurikulumMkId) {
  return apiRequest(
    `/api/v1/kurikulum/${kurikulumId}/mata-kuliah/${kurikulumMkId}`,
    {
      method: 'DELETE',
    },
  );
}

// --- Master CPL ---
export function listCpl(kurikulumId, { offset = 0, limit = 100, q } = {}) {
  return apiRequest(`/api/v1/kurikulum/${kurikulumId}/cpl`, {
    params: { offset, limit, q },
  });
}

export function createCpl(kurikulumId, payload) {
  return apiRequest(`/api/v1/kurikulum/${kurikulumId}/cpl`, {
    method: 'POST',
    body: payload,
  });
}

export function updateCpl(kurikulumId, cplId, payload) {
  return apiRequest(`/api/v1/kurikulum/${kurikulumId}/cpl/${cplId}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteCpl(kurikulumId, cplId) {
  return apiRequest(`/api/v1/kurikulum/${kurikulumId}/cpl/${cplId}`, {
    method: 'DELETE',
  });
}

// --- Matriks Pembebanan MK-CPL ---
export function getMatriksMk(kurikulumId, kurikulumMkId) {
  return apiRequest(
    `/api/v1/kurikulum/${kurikulumId}/mata-kuliah/${kurikulumMkId}/cpl`,
  );
}

export function replaceMatriksMk(kurikulumId, kurikulumMkId, items) {
  return apiRequest(
    `/api/v1/kurikulum/${kurikulumId}/mata-kuliah/${kurikulumMkId}/cpl`,
    {
      method: 'PUT',
      body: {
        items: items.map((item) => ({
          cpl_id: item.cpl_id,
          urutan_rps:
            item.urutan_rps === null ||
            item.urutan_rps === undefined ||
            item.urutan_rps === ''
              ? null
              : Number(item.urutan_rps),
        })),
      },
    },
  );
}

// --- Profil Lulusan & Matriks PL-CPL ---
export function listProfilLulusan(
  kurikulumId,
  { offset = 0, limit = 100, q } = {},
) {
  return apiRequest(`/api/v1/kurikulum/${kurikulumId}/profil-lulusan`, {
    params: { offset, limit, q },
  });
}

export function createProfilLulusan(kurikulumId, payload) {
  return apiRequest(`/api/v1/kurikulum/${kurikulumId}/profil-lulusan`, {
    method: 'POST',
    body: payload,
  });
}

export function updateProfilLulusan(kurikulumId, plId, payload) {
  return apiRequest(
    `/api/v1/kurikulum/${kurikulumId}/profil-lulusan/${plId}`,
    {
      method: 'PATCH',
      body: payload,
    },
  );
}

export function deleteProfilLulusan(kurikulumId, plId) {
  return apiRequest(
    `/api/v1/kurikulum/${kurikulumId}/profil-lulusan/${plId}`,
    {
      method: 'DELETE',
    },
  );
}

export function getPlMatrix(kurikulumId, plId) {
  return apiRequest(
    `/api/v1/kurikulum/${kurikulumId}/profil-lulusan/${plId}/cpl`,
  );
}

export function replacePlMatrix(kurikulumId, plId, cplIds) {
  return apiRequest(
    `/api/v1/kurikulum/${kurikulumId}/profil-lulusan/${plId}/cpl`,
    {
      method: 'PUT',
      body: { cpl_ids: cplIds },
    },
  );
}

export function getProfilLulusanRingkasan({ kurikulum_id } = {}) {
  return apiRequest('/api/v1/profil-lulusan/ringkasan', {
    params: kurikulum_id ? { kurikulum_id } : undefined,
  });
}

// --- Angkatan & Mahasiswa ---
export function listAngkatan({ offset = 0, limit = 100, tahun_masuk } = {}) {
  return apiRequest('/api/v1/angkatan', {
    params: { offset, limit, tahun_masuk },
  });
}

export function createAngkatan(payload) {
  return apiRequest('/api/v1/angkatan', {
    method: 'POST',
    body: {
      ...payload,
      tahun_masuk: Number(payload.tahun_masuk),
    },
  });
}

export function updateAngkatan(angkatanId, payload) {
  const normalized = { ...payload };
  if (normalized.tahun_masuk !== undefined) {
    normalized.tahun_masuk = Number(normalized.tahun_masuk);
  }
  return apiRequest(`/api/v1/angkatan/${angkatanId}`, {
    method: 'PATCH',
    body: normalized,
  });
}

export function deleteAngkatan(angkatanId) {
  return apiRequest(`/api/v1/angkatan/${angkatanId}`, {
    method: 'DELETE',
  });
}

export function listAngkatanMahasiswa(
  angkatanId,
  { offset = 0, limit = 100 } = {},
) {
  return apiRequest(`/api/v1/angkatan/${angkatanId}/mahasiswa`, {
    params: { offset, limit },
  });
}

export function linkAngkatanMahasiswa(angkatanId, userId) {
  return apiRequest(`/api/v1/angkatan/${angkatanId}/mahasiswa`, {
    method: 'POST',
    body: { user_id: userId },
  });
}

// --- Periode Akademik ---
export function listPeriode({
  offset = 0,
  limit = 100,
  tahun_mulai,
  semester,
} = {}) {
  return apiRequest('/api/v1/periode-akademik', {
    params: { offset, limit, tahun_mulai, semester },
  });
}

export function createPeriode(payload) {
  return apiRequest('/api/v1/periode-akademik', {
    method: 'POST',
    body: {
      ...payload,
      tahun_mulai: Number(payload.tahun_mulai),
    },
  });
}

export function updatePeriode(periodeId, payload) {
  const normalized = { ...payload };
  if (normalized.tahun_mulai !== undefined) {
    normalized.tahun_mulai = Number(normalized.tahun_mulai);
  }
  return apiRequest(`/api/v1/periode-akademik/${periodeId}`, {
    method: 'PATCH',
    body: normalized,
  });
}

export function deletePeriode(periodeId) {
  return apiRequest(`/api/v1/periode-akademik/${periodeId}`, {
    method: 'DELETE',
  });
}

// --- Kelas Periode ---
export function listKelasPeriode(
  periodeId,
  { offset = 0, limit = 100, angkatan_id } = {},
) {
  return apiRequest(`/api/v1/periode-akademik/${periodeId}/kelas`, {
    params: { offset, limit, angkatan_id },
  });
}

export function createKelasPeriode(periodeId, payload) {
  return apiRequest(`/api/v1/periode-akademik/${periodeId}/kelas`, {
    method: 'POST',
    body: {
      ...payload,
      semester_studi: Number(payload.semester_studi),
    },
  });
}

export function updateKelasPeriode(periodeId, kelasId, payload) {
  const normalized = { ...payload };
  if (
    normalized.semester_studi !== undefined &&
    normalized.semester_studi !== null
  ) {
    normalized.semester_studi = Number(normalized.semester_studi);
  }
  return apiRequest(`/api/v1/periode-akademik/${periodeId}/kelas/${kelasId}`, {
    method: 'PATCH',
    body: normalized,
  });
}

export function deleteKelasPeriode(periodeId, kelasId) {
  return apiRequest(`/api/v1/periode-akademik/${periodeId}/kelas/${kelasId}`, {
    method: 'DELETE',
  });
}

// --- Roster Mahasiswa per Periode ---
export function listRoster(
  periodeId,
  { offset = 0, limit = 100, kelas_periode_id, status } = {},
) {
  return apiRequest(`/api/v1/periode-akademik/${periodeId}/mahasiswa`, {
    params: { offset, limit, kelas_periode_id, status },
  });
}

export function createRoster(periodeId, payload) {
  return apiRequest(`/api/v1/periode-akademik/${periodeId}/mahasiswa`, {
    method: 'POST',
    body: payload,
  });
}

export function bulkUpsertRoster(periodeId, penempatan) {
  return apiRequest(`/api/v1/periode-akademik/${periodeId}/mahasiswa/massal`, {
    method: 'POST',
    body: { penempatan },
  });
}

export function updateRoster(periodeId, mahasiswaId, payload) {
  return apiRequest(
    `/api/v1/periode-akademik/${periodeId}/mahasiswa/${mahasiswaId}`,
    {
      method: 'PATCH',
      body: payload,
    },
  );
}

export function deleteRoster(periodeId, mahasiswaId) {
  return apiRequest(
    `/api/v1/periode-akademik/${periodeId}/mahasiswa/${mahasiswaId}`,
    {
      method: 'DELETE',
    },
  );
}

// --- Paket & Pengampu ---
export function listDosen({ offset = 0, limit = 100, q, aktif = true } = {}) {
  return apiRequest('/api/v1/dosen', {
    params: { offset, limit, q, aktif },
  });
}

export function getPaketPreview(periodeId, angkatanId) {
  return apiRequest(
    `/api/v1/periode-akademik/${periodeId}/angkatan/${angkatanId}/paket`,
  );
}

export function applyPaket(periodeId, angkatanId, penugasan) {
  return apiRequest(
    `/api/v1/periode-akademik/${periodeId}/angkatan/${angkatanId}/paket/terapkan`,
    {
      method: 'POST',
      body: { penugasan },
    },
  );
}

export function changePengampu(kelasMkId, dosenId) {
  return apiRequest(`/api/v1/kelas-mk/${kelasMkId}/pengampu`, {
    method: 'PATCH',
    body: { dosen_id: dosenId },
  });
}

// --- Penguncian Periode (Admin) ---
export function closePeriode(periodeId) {
  return apiRequest(`/api/v1/periode-akademik/${periodeId}/tutup`, {
    method: 'POST',
  });
}

export function reopenPeriode(periodeId, alasan) {
  return apiRequest(`/api/v1/periode-akademik/${periodeId}/buka-kembali`, {
    method: 'POST',
    body: { alasan },
  });
}

// --- Kelas MK, Nilai, & Capaian ---
export function listKelasMk(periodeId, { offset = 0, limit = 100 } = {}) {
  return apiRequest('/api/v1/kelas-mk', {
    params: { periode_id: periodeId, offset, limit },
  });
}

export function getKelasMkDetail(kelasMkId) {
  return apiRequest(`/api/v1/kelas-mk/${kelasMkId}`);
}

export function getKelasMkPeserta(kelasMkId) {
  return apiRequest(`/api/v1/kelas-mk/${kelasMkId}/peserta`);
}

export function getKelasMkNilai(kelasMkId) {
  return apiRequest(`/api/v1/kelas-mk/${kelasMkId}/nilai`);
}

export function getKelasMkCapaian(kelasMkId) {
  return apiRequest(`/api/v1/kelas-mk/${kelasMkId}/capaian`);
}

// --- Tahap 6: Audit Log, Laporan Prodi, Lintas Kelas & Ekspor CSV/PDF ---
export function listAuditLogs({
  periode_id,
  aksi,
  entitas,
  q,
  offset = 0,
  limit = 100,
} = {}) {
  return apiRequest('/api/v1/audit-log', {
    params: { periode_id, aksi, entitas, q, offset, limit },
  });
}

export function getProdiReport({ periode_id, kurikulum_id, semester } = {}) {
  return apiRequest('/api/v1/laporan/prodi', {
    params: { periode_id, kurikulum_id, semester },
  });
}

export function exportProdiReport({
  periode_id,
  kurikulum_id,
  semester,
  format = 'pdf',
} = {}) {
  return apiDownload('/api/v1/laporan/prodi/ekspor', {
    params: { periode_id, kurikulum_id, semester, format },
    fallbackFilename: `laporan-prodi.${format}`,
  });
}

export function getCrossClassReport({ periode_id, kelas_mk_ids } = {}) {
  return apiRequest('/api/v1/laporan/lintas-kelas', {
    params: { periode_id, kelas_mk_ids },
  });
}

export function exportCrossClassReport({
  periode_id,
  kelas_mk_ids,
  format = 'pdf',
} = {}) {
  return apiDownload('/api/v1/laporan/lintas-kelas/ekspor', {
    params: { periode_id, kelas_mk_ids, format },
    fallbackFilename: `laporan-lintas-kelas.${format}`,
  });
}

export function exportKelasMkReport(kelasMkId, format = 'csv') {
  return apiDownload(`/api/v1/kelas-mk/${kelasMkId}/ekspor`, {
    params: { format },
    fallbackFilename: `laporan-kelas.${format}`,
  });
}
