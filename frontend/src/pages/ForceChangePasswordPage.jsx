import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { getHomeRouteForRole } from '../components/auth/ProtectedRoute.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function utf8ByteLength(value) {
  return new TextEncoder().encode(value).length;
}

export default function ForceChangePasswordPage() {
  const { user, status, changePassword, logout } = useAuth();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-[#FAF8F3] text-[#15333A] flex items-center justify-center px-6">
        <div className="bg-white border border-[#E4DFD4] rounded-[12px] px-6 py-4 shadow-[0_8px_24px_rgba(21,51,58,0.06)] text-[13px] font-medium text-[#566B70]">
          Memverifikasi sesi pengguna...
        </div>
      </div>
    );
  }

  if (status !== 'authenticated' || !user) {
    return <Navigate to="/login" replace />;
  }

  if (!user.wajib_ganti_password) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    if (!currentPassword) {
      setErrorMessage('Masukkan kata sandi saat ini (NIM/NIDN atau sandi sementara).');
      return;
    }
    const newBytes = utf8ByteLength(newPassword);
    if (newBytes < 8 || newBytes > 72) {
      setErrorMessage('Kata sandi baru harus terdiri dari 8–72 byte UTF-8.');
      return;
    }
    if (newPassword.trim().toLowerCase() === user.nim_nidn.trim().toLowerCase()) {
      setErrorMessage('Kata sandi baru tidak boleh sama dengan NIM/NIDN.');
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMessage('Kata sandi baru harus berbeda dari kata sandi saat ini.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await changePassword(currentPassword, newPassword);
      navigate(getHomeRouteForRole(updated.role), { replace: true });
    } catch (err) {
      setErrorMessage(err.message || 'Gagal menyimpan kata sandi baru.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FAF8F3] text-[#15333A] flex flex-col justify-between px-[72px] py-12">
      <header className="max-w-[1296px] w-full mx-auto flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-[8px] bg-[#15333A] flex items-center justify-center text-[#FAF8F3] font-bold text-[16px] leading-none">
            O
          </span>
          <span className="text-[18px] font-bold tracking-[-0.01em] text-[#15333A]">
            PNL OBE
          </span>
          <span className="w-px h-[18px] bg-[#B9C5C3]" aria-hidden="true" />
          <span className="text-[13px] font-medium text-[#486065]">
            Aktivasi Keamanan Akun
          </span>
        </Link>

        <button
          type="button"
          onClick={logout}
          disabled={submitting}
          className="h-9 px-3.5 rounded-[8px] border border-[#DDD8CC] bg-white text-[13px] font-medium text-[#15333A] hover:bg-[#EFECE4] cursor-pointer disabled:opacity-50"
        >
          Keluar
        </button>
      </header>

      <section className="max-w-[520px] w-full mx-auto bg-white border border-[#E4DFD4] rounded-[16px] p-9 shadow-[0_8px_24px_rgba(21,51,58,0.06)] flex flex-col gap-5">
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-[10px]">
            <span
              className="w-6 h-[2px] rounded-[1px] bg-[#CC6E38] shrink-0"
              aria-hidden="true"
            />
            <span className="text-[12px] font-bold tracking-[0.08em] text-[#4A6065]">
              GANTI KATA SANDI AWAL WAJIB
            </span>
          </div>

          <h1 className="font-serif font-normal text-[32px] leading-[40px] text-[#132F36]">
            Atur kata sandi pribadi Anda.
          </h1>

          <p className="text-[14px] leading-[21px] text-[#486065]">
            Masuk sebagai <strong className="text-[#15333A]">{user.nama}</strong>{' '}
            (<span className="font-mono">{user.nim_nidn}</span> · {user.role}).
          </p>
        </div>

        <div className="rounded-[10px] bg-[#FDF6EB] border border-[#ECCD9F] px-3.5 py-3 text-[12.5px] leading-[19px] text-[#7A4A0B]">
          Demi keamanan, akun yang masih memakai kata sandi bawaan NIM/NIDN atau
          hasil reset Admin wajib mengganti kata sandi (minimal 8 karakter)
          sebelum mengakses portal.
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-[9px] bg-[#FEF3F2] border border-[#FECDCA] px-3.5 py-2.5 text-[13px] leading-[19px] text-[#B42318]"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="fcp-current"
              className="text-[13px] font-medium text-[#15333A]"
            >
              Kata sandi saat ini (NIM / NIDN)
            </label>
            <input
              id="fcp-current"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              disabled={submitting}
              placeholder="Masukkan kata sandi saat ini"
              className="h-11 px-3.5 rounded-[9px] bg-[#FAF8F3] border border-[#DDD8CC] text-[14px] text-[#15333A]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="fcp-new"
              className="text-[13px] font-medium text-[#15333A]"
            >
              Kata sandi baru (minimal 8 karakter, bukan NIM/NIDN)
            </label>
            <input
              id="fcp-new"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={submitting}
              placeholder="Minimal 8 karakter"
              className="h-11 px-3.5 rounded-[9px] bg-[#FAF8F3] border border-[#DDD8CC] text-[14px] text-[#15333A]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="fcp-confirm"
              className="text-[13px] font-medium text-[#15333A]"
            >
              Konfirmasi kata sandi baru
            </label>
            <input
              id="fcp-confirm"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={submitting}
              placeholder="Ulangi kata sandi baru"
              className="h-11 px-3.5 rounded-[9px] bg-[#FAF8F3] border border-[#DDD8CC] text-[14px] text-[#15333A]"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-[12.5px] text-[#566B70] cursor-pointer w-fit">
            <input
              type="checkbox"
              checked={showPasswords}
              onChange={(e) => setShowPasswords(e.target.checked)}
              className="accent-[#15333A]"
            />
            <span>Tampilkan kata sandi</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 h-12 rounded-[10px] bg-[#15333A] hover:bg-[#1D434B] disabled:opacity-60 transition-colors px-5 inline-flex items-center justify-center gap-2 text-[15px] font-semibold text-white cursor-pointer"
          >
            {submitting ? 'Menyimpan...' : 'Simpan & Masuk ke Portal'}
          </button>
        </form>
      </section>

      <footer className="max-w-[1296px] w-full mx-auto border-t border-[#E3DDD1] pt-5 flex items-center justify-between text-[13.5px] text-[#5A6F73]">
        <span>PNL OBE · Pengukuran Capaian Pembelajaran Lulusan</span>
        <span>Program Studi Teknik Informatika · Politeknik Negeri Lhokseumawe</span>
      </footer>
    </main>
  );
}
