export const STANDARD_INSTRUMENT_KINDS = [
  { value: 'Tugas', label: 'Tugas', fullLabel: 'Tugas', defaultWeight: 10 },
  { value: 'Kuis', label: 'Quiz', fullLabel: 'Quiz', defaultWeight: 15 },
  {
    value: 'UTS',
    label: 'UTS',
    fullLabel: 'Ujian Tengah Semester',
    defaultWeight: 35,
  },
  {
    value: 'UAS',
    label: 'UAS',
    fullLabel: 'Ujian Akhir Semester',
    defaultWeight: 40,
  },
];

export const GRADE_SCALE_LEGEND =
  'A = 4 (≥85) · AB = 3,5 (75–84) · B = 3 (65–74) · C = 2,5 (55–64) · D = 2–1 (40–54) · E = 0 (<40)';

export function getInstrumentKindMeta(jenis) {
  return (
    STANDARD_INSTRUMENT_KINDS.find((item) => item.value === jenis) || {
      value: jenis || 'Tugas',
      label: jenis === 'Kuis' ? 'Quiz' : jenis || 'Tugas',
      fullLabel: jenis || 'Penilaian',
      defaultWeight: 10,
    }
  );
}

export function getGradeLetter(rawScore) {
  const trimmed = String(rawScore ?? '').trim();
  if (!trimmed) return null;
  const num = Number(trimmed.replace(',', '.'));
  if (Number.isNaN(num) || num < 0 || num > 100) return null;

  if (num >= 85) return { huruf: 'A', bobot: '4', tone: 'high' };
  if (num >= 75) return { huruf: 'AB', bobot: '3,5', tone: 'high' };
  if (num >= 65) return { huruf: 'B', bobot: '3', tone: 'good' };
  if (num >= 55) return { huruf: 'C', bobot: '2,5', tone: 'mid' };
  if (num >= 40) {
    return { huruf: 'D', bobot: num >= 48 ? '2' : '1', tone: 'low' };
  }
  return { huruf: 'E', bobot: '0', tone: 'fail' };
}

export function getGradeBadgeClass(tone) {
  if (tone === 'high') {
    return 'bg-[#E6F2EE] border border-[#B8DCD0] text-[#1A5C4D]';
  }
  if (tone === 'good') {
    return 'bg-[#E6F0EE] border border-[#D4E3E0] text-[#15333A]';
  }
  if (tone === 'mid') {
    return 'bg-[#FDF6EB] border border-[#ECCD9F] text-[#9A4213]';
  }
  if (tone === 'low') {
    return 'bg-[#F7EAE1] border border-[#E8B899] text-[#B55824]';
  }
  return 'bg-[#FEF3F2] border border-[#FECDCA] text-[#B42318]';
}
