import { apiRequest } from './apiClient.js';

export function listClassFollowups(kelasMkId, { mahasiswa_id } = {}) {
  return apiRequest(`/api/v1/kelas-mk/${kelasMkId}/tindak-lanjut`, {
    params: { mahasiswa_id },
  });
}

export function createClassFollowup(kelasMkId, payload) {
  return apiRequest(`/api/v1/kelas-mk/${kelasMkId}/tindak-lanjut`, {
    method: 'POST',
    body: payload,
  });
}

export function reviewClassFollowup(followupId, payload) {
  return apiRequest(`/api/v1/tindak-lanjut/${followupId}/review`, {
    method: 'PATCH',
    body: payload,
  });
}

export function cancelClassFollowup(followupId) {
  return apiRequest(`/api/v1/tindak-lanjut/${followupId}`, {
    method: 'DELETE',
  });
}

export function listStudentFollowups({ periode_id } = {}) {
  return apiRequest('/api/v1/mahasiswa/tindak-lanjut', {
    params: { periode_id },
  });
}

export function submitStudentFollowup(followupId, payload) {
  return apiRequest(`/api/v1/mahasiswa/tindak-lanjut/${followupId}/serahkan`, {
    method: 'POST',
    body: payload,
  });
}

export function listNotifications({ limit = 30 } = {}) {
  return apiRequest('/api/v1/notifikasi', {
    params: { limit },
  });
}

export function markNotificationRead(notificationId) {
  return apiRequest(`/api/v1/notifikasi/${notificationId}/baca`, {
    method: 'PATCH',
  });
}

export function markAllNotificationsRead() {
  return apiRequest('/api/v1/notifikasi/baca-semua', {
    method: 'POST',
  });
}
