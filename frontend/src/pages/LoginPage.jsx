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
      setErrorMessage('Masukkan email institusi atau NIM / NIDN dan password.');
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
        err.message || 'Login gagal. Periksa kembali email/username dan password Anda.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FAF8F3] text-[#15333A] flex flex-col justify-between px-6 sm:px-[72px] pt-10 pb-12">
      <header className="max-w-[1296px] w-full mx-auto min-h-[40px] flex flex-wrap items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3">
          <LokaBrandMark size={32} />
          <span className="text-[18px] font-bold leading-[22px] text-[#15333A]">
            LOKA
          </span>
          <span className="w-px h-[18px] bg-[#B9C5C3]" aria-hidden="true" />
          <span className="text-[13px] font-medium leading-[16px] text-[#566B70]">
            Teknik Informatika
          </span>
        </Link>

        <div className="flex flex-wrap items-center gap-4">
          <Link
            to="/"
            className="text-[13px] font-medium leading-[16px] text-[#334B51] hover:text-[#CC6E38] transition-colors"
          >
            ← Kembali ke Halaman Utama
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F2EE] px-3 py-1.5 text-[12px] font-semibold leading-[15px] text-[#1A5C4D] whitespace-nowrap">
            <span aria-hidden="true">●</span>
            <span>Periode 2026/2027 Ganjil · Dibuka</span>
          </span>
        </div>
      </header>

      <section className="max-w-[480px] w-full mx-auto my-8 bg-white border border-[#E4DFD4] rounded-[16px] p-9 flex flex-col gap-[22px]">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <LokaBrandMark size={44} />
            <div className="min-w-0 flex flex-col gap-[3px]">
              <p className="text-[11px] font-bold leading-[13px] tracking-[1px] text-[#CC6E38]">
                AKSES AKUN PNL
              </p>
              <p className="text-[12px] font-medium leading-[15px] text-[#566B70] truncate">
                LOKA · Ruang Capaian OBE
              </p>
            </div>
          </div>

          <h1 className="font-serif font-normal text-[30px] leading-[38px] text-[#132F36]">
            Login ke ruang kerja LOKA.
          </h1>
          <p className="text-[13.5px] leading-[21px] text-[#566B70]">
            Gunakan email institusi dan password yang terdaftar sesuai peran
            Admin / Kaprodi, Dosen, atau Mahasiswa.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {sessionExpired && (
            <SessionExpiredBanner onDismiss={clearSessionExpired} />
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-email"
              className="text-[13px] font-medium leading-[16px] text-[#15333A]"
            >
              Email institusi
            </label>
            <input
              id="login-email"
              type="text"
              autoComplete="username"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="kaprodi.ti@pnl.ac.id"
              className="h-[44px] px-[14px] rounded-[9px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13.5px] text-[#15333A] placeholder:text-[#8B9D9B] focus:outline-none focus:bg-white focus:border-[#15333A] focus:ring-1 focus:ring-[#15333A] transition-colors"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-password"
              className="text-[13px] font-medium leading-[16px] text-[#15333A]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full h-[44px] pl-[14px] pr-11 rounded-[9px] bg-[#FAF8F3] border border-[#E4DFD4] text-[13.5px] text-[#15333A] placeholder:text-[#8B9D9B] focus:outline-none focus:bg-white focus:border-[#15333A] focus:ring-1 focus:ring-[#15333A] transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword
                    ? 'Sembunyikan password'
                    : 'Tampilkan password'
                }
                aria-pressed={showPassword}
                title={
                  showPassword
                    ? 'Sembunyikan password'
                    : 'Tampilkan password'
                }
                className="absolute right-[8px] top-1/2 -translate-y-1/2 w-8 h-8 rounded-[7px] inline-flex items-center justify-center text-[#566B70] hover:text-[#15333A] hover:bg-[#EFECE4]/70 transition-colors cursor-pointer"
              >
                {showPassword ? (
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[18px] h-[18px]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-6 0-10-8-10-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c6 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                    <path d="M2 2l20 20" />
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[18px] h-[18px]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M2 12s4-8 10-8 10 8 10 8-4 8-10 8-10-8-10-8Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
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
            className="h-[48px] rounded-[10px] bg-[#15333A] hover:bg-[#1D434B] disabled:opacity-60 transition-colors px-5 inline-flex items-center justify-center gap-2 text-[15px] font-semibold text-white cursor-pointer"
          >
            <span>{submitting ? 'Memverifikasi...' : 'Login ke LOKA'}</span>
            {!submitting && (
              <span
                className="text-[15px] font-medium text-[#F0C3A4]"
                aria-hidden="true"
              >
                ↗
              </span>
            )}
          </button>
        </form>

        <div className="h-px w-full bg-[#EFECE4]" aria-hidden="true" />
      </section>

      <footer className="max-w-[1296px] w-full mx-auto flex flex-col gap-4">
        <div className="h-px w-full bg-[#E3DDD1]" aria-hidden="true" />
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] leading-[15px] text-[#566B70]">
          <span>LOKA · Ruang Capaian Pembelajaran OBE</span>
          <span>
            Program Studi Teknik Informatika · Politeknik Negeri Lhokseumawe
          </span>
        </div>
      </footer>
    </main>
  );
}
