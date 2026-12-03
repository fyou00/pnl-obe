import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { getHomeRouteForRole } from '../components/auth/ProtectedRoute.jsx';
import LokaBrandMark from '../components/icons/LokaBrandMark.jsx';
import { SessionExpiredBanner } from '../components/states/SystemStates.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { user, status, sessionExpired, clearSessionExpired, login } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (status === 'authenticated' && user) {
    return (
      <Navigate
        to={
          user.wajib_ganti_password
            ? '/ganti-sandi-awal'
            : getHomeRouteForRole(user.role)
        }
        replace
      />
    );
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    if (!identifier.trim() || !password) {
      setErrorMessage('Masukkan NIM / NIDN atau email dan kata sandi.');
      return;
    }

    setSubmitting(true);
    try {
      const profile = await login(identifier, password);
      navigate(
        profile.wajib_ganti_password
          ? '/ganti-sandi-awal'
          : getHomeRouteForRole(profile.role),
        { replace: true },
      );
    } catch (err) {
      setErrorMessage(
        err.message || 'Autentikasi gagal. Periksa kembali kredensial Anda.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FAF8F3] text-[#15333A] flex flex-col justify-between px-6 sm:px-[72px] py-9">
      <header className="max-w-[1296px] w-full mx-auto flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3">
          <LokaBrandMark size={32} />
          <span className="text-[18px] font-bold tracking-[-0.01em] text-[#15333A]">
            LOKA
          </span>
          <span className="w-px h-[18px] bg-[#B9C5C3]" aria-hidden="true" />
          <span className="text-[13px] font-medium text-[#486065]">
            Teknik Informatika
          </span>
        </Link>

        <Link
          to="/"
          className="text-[13.5px] font-medium text-[#1D373E] hover:text-[#CC6E38] transition-colors"
        >
          ← Kembali ke Beranda
        </Link>
      </header>

      <section className="max-w-[460px] w-full mx-auto my-8 bg-white border border-[#E4DFD4] rounded-[16px] p-8 sm:p-9 shadow-[0_8px_24px_rgba(21,51,58,0.06)] flex flex-col gap-6">
        <div className="flex items-center gap-3.5">
          <LokaBrandMark size={44} />
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.08em] text-[#CC6E38]">
              AKSES AKUN PNL
            </p>
            <p className="text-[13.5px] font-semibold text-[#15333A] mt-0.5 truncate">
              LOKA · Ruang Capaian OBE
            </p>
          </div>
        </div>

        <div>
          <h1 className="font-serif font-normal text-[30px] leading-[36px] text-[#132F36]">
            Masuk ke ruang kerja LOKA.
          </h1>
          <p className="text-[13.5px] leading-[20px] text-[#566B70] mt-2">
            Gunakan NIM / NIDN atau email resmi untuk masuk sebagai Admin /
            Kaprodi, Dosen, atau Mahasiswa.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {sessionExpired && (
            <SessionExpiredBanner onDismiss={clearSessionExpired} />
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-email"
              className="text-[13px] font-medium text-[#15333A]"
            >
              NIM / NIDN atau Email
            </label>
            <input
              id="login-email"
              type="text"
              autoComplete="username"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="NIM / NIDN atau email institusi"
              className="h-11 px-3.5 rounded-[9px] bg-[#FAF8F3] border border-[#DDD8CC] text-[14px] text-[#15333A] placeholder:text-[#8B9D9B] focus:outline-none focus:border-[#15333A] focus:bg-white transition-colors"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-password"
              className="text-[13px] font-medium text-[#15333A]"
            >
              Kata sandi
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full h-11 pl-3.5 pr-24 rounded-[9px] bg-[#FAF8F3] border border-[#DDD8CC] text-[14px] text-[#15333A] placeholder:text-[#8B9D9B] focus:outline-none focus:border-[#15333A] focus:bg-white transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-1 text-[12px] font-medium text-[#486065] hover:text-[#15333A] cursor-pointer"
              >
                {showPassword ? 'Sembunyikan' : 'Tampilkan'}
              </button>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-[9px] bg-[#F7EAE1] border border-[#E8B899] px-3.5 py-2.5 text-[13px] leading-[19px] text-[#9A4213]"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || status === 'loading'}
            className="mt-1 h-11 rounded-[10px] bg-[#15333A] hover:bg-[#1D434B] disabled:opacity-60 transition-colors px-5 inline-flex items-center justify-center gap-2 text-[14.5px] font-semibold text-white cursor-pointer"
          >
            <span>{submitting ? 'Memverifikasi...' : 'Masuk ke LOKA'}</span>
            {!submitting && (
              <span className="text-[#F0C3A4]" aria-hidden="true">
                ↗
              </span>
            )}
          </button>
        </form>

        <div className="pt-4 border-t border-[#EFECE4]">
          <p className="text-[12px] leading-[18px] text-[#6E8286]">
            Tidak tersedia pendaftaran akun publik. Akses data dan pencatatan
            sesi JWT dibatasi otomatis sesuai peran akun (RBAC).
          </p>
        </div>
      </section>

      <footer className="max-w-[1296px] w-full mx-auto flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#6E8286]">
        <span>LOKA · Ruang Capaian Pembelajaran OBE</span>
        <span>
          Program Studi Teknik Informatika · Politeknik Negeri Lhokseumawe
        </span>
      </footer>
    </main>
  );
}
