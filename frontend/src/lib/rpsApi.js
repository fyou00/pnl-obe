import { apiDownload, apiRequest } from './apiClient.js';

export const SCL_METHODS = [
  'Small Group Discussion',
  'Role-Play & Simulation',
  'Discovery Learning',
  'Self-Directed Learning',
  'Cooperative Learning',
  'Collaborative Learning',
  'Contextual Instruction',
  'Project Based Learning',
  'Problem Based Learning',
  'Inquiry Based Learning',
];

export const RPS_JENIS_OPTIONS = [
  { value: 'Teori', label: 'Teori' },
  { value: 'Praktek', label: 'Praktek' },
  { value: 'Teori & Praktek', label: 'Teori & Praktek' },
];

export const RPS_STATUS_META = {
  Draft: {
    label: 'Draft',
    badgeClass: 'bg-[#F3EFE6] border-[#DDD6C7] text-[#566B70]',
  },
  Diajukan: {
    label: 'Menunggu Pengesahan',
    badgeClass: 'bg-[#EBF3F7] border-[#C7DCE8] text-[#1E4D6B]',
  },
  'Perlu Revisi': {
    label: 'Perlu Revisi',
    badgeClass: 'bg-[#F7EAE1] border-[#E8B899] text-[#9A4213]',
  },
  Disahkan: {
    label: 'Disahkan',
    badgeClass: 'bg-[#E6F2EE] border-[#C6DFD7] text-[#1A5C4D]',
  },
};

export function formatRpsWeight(value) {
  const num = Number(value ?? 0);
  if (Number.isInteger(num)) return `${num}%`;
  return `${num.toFixed(2).replace('.', ',')}%`;
}

export function formatRpsDate(isoDate) {
  if (!isoDate) return '—';
  const dateObj = new Date(
    isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate,
  );
  if (Number.isNaN(dateObj.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dateObj);
}

export function getRancanganRps(rancanganId) {
  return apiRequest(`/api/v1/rancangan/${rancanganId}/rps`);
}

export function upsertRancanganRps(rancanganId, payload) {
  return apiRequest(`/api/v1/rancangan/${rancanganId}/rps`, {
    method: 'PUT',
    body: payload,
  });
}

export function submitRancanganRps(rancanganId) {
  return apiRequest(`/api/v1/rancangan/${rancanganId}/rps/ajukan`, {
    method: 'POST',
  });
}

export function reviewRancanganRps(rancanganId, payload) {
  return apiRequest(`/api/v1/rancangan/${rancanganId}/rps/tinjau`, {
    method: 'POST',
    body: payload,
  });
}

export function downloadRancanganRpsPdf(rancanganId, kodeMk = 'MK') {
  return apiDownload(`/api/v1/rancangan/${rancanganId}/rps/pdf`, {
    fallbackFilename: `RPS_${kodeMk}.pdf`,
  });
}

export function listPeriodeRps(periodeId, { status_rps } = {}) {
  return apiRequest(`/api/v1/periode-akademik/${periodeId}/rps`, {
    params: { status_rps: status_rps || undefined },
  });
}

export function getKelasMkRps(kelasMkId) {
  return apiRequest(`/api/v1/kelas-mk/${kelasMkId}/rps`);
}

export function downloadKelasMkRpsPdf(kelasMkId, kodeMk = 'MK') {
  return apiDownload(`/api/v1/kelas-mk/${kelasMkId}/rps/pdf`, {
    fallbackFilename: `RPS_${kodeMk}.pdf`,
  });
}
