import { Outlet } from 'react-router-dom';
import { useDosenWorkspace } from '../../context/DosenWorkspaceContext.jsx';
import WorkspaceShell from './WorkspaceShell.jsx';

export const DOSEN_NAV_GROUPS = [
  {
    label: 'RUANG DOSEN',
    items: [
      { to: '/dosen', label: 'Dashboard', end: true, icon: 'dashboard' },
      { to: '/dosen/rancangan', label: 'Rancangan Penilaian', icon: 'rancangan' },
      { to: '/dosen/rps', label: 'RPS', icon: 'rps' },
      { to: '/dosen/nilai', label: 'Input Nilai', icon: 'nilai' },
      { to: '/dosen/mahasiswa', label: 'Capaian Mahasiswa', icon: 'roster' },
      { to: '/dosen/capaian', label: 'Rekap & Laporan', icon: 'laporan' },
      { to: '/dosen/profil-lulusan', label: 'Profil Lulusan', icon: 'profil-lulusan' },
    ],
  },
];

export default function DosenLayout() {
  const {
    periods,
    selectedPeriodId,
    setSelectedPeriodId,
    selectedPeriod,
  } = useDosenWorkspace();

  return (
    <WorkspaceShell
      navGroups={DOSEN_NAV_GROUPS}
      showPeriodSelector
      periods={periods}
      selectedPeriodId={selectedPeriodId}
      onSelectPeriod={setSelectedPeriodId}
      selectedPeriod={selectedPeriod}
    >
      <Outlet />
    </WorkspaceShell>
  );
}
