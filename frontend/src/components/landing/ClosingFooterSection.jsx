import { Link } from 'react-router-dom';
import ctaScenicImg from '../../assets/cta-scenic-meadow.jpg';
import { navLinks } from '../../data/landingContent.js';
import LokaBrandMark from '../icons/LokaBrandMark.jsx';
import Reveal from './Reveal.jsx';

export default function ClosingFooterSection() {
  const handleAnchorClick = (event, href) => {
    event.preventDefault();
    const id = href.replace(/^#/, '');
    if (!id || id === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <footer className="w-full pt-8 sm:pt-12 bg-[#FAF8F3] overflow-hidden">
      {/* Final Scenic CTA Banner (Highseat bookend) */}
      <Reveal variant="scale" className="max-w-[1160px] mx-auto px-5 sm:px-8">
        <div className="relative rounded-[24px] overflow-hidden border border-[#E4DFD4] shadow-[0_18px_48px_rgba(21,51,58,0.08)]">
          <img
            src={ctaScenicImg}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            aria-hidden="true"
            style={{
              background:
                'linear-gradient(180deg, rgba(250,248,243,0.46) 0%, rgba(250,248,243,0.28) 55%, rgba(21,51,58,0.16) 100%)',
            }}
          />

          <div className="relative z-10 px-5 sm:px-10 py-14 sm:py-20 flex justify-center">
            <div className="w-full max-w-[600px] rounded-[18px] bg-white/92 backdrop-blur-md border border-white/95 shadow-[0_20px_50px_rgba(21,51,58,0.14)] px-6 sm:px-10 py-9 sm:py-11 text-center flex flex-col items-center">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#E6F2EE] text-[#1A5C4D] text-[12px] font-semibold">
                Portal Akademik PNL
              </span>

              <h2 className="mt-4 text-[28px] sm:text-[36px] font-semibold leading-[1.15] tracking-[-0.025em] text-[#15333A]">
                Kelola capaian OBE lebih tenang.
                <br />
                <span className="text-[#687C80]">
                  Mulai dari satu ruang kerja terpadu.
                </span>
              </h2>

              <p className="mt-3.5 text-[14.5px] leading-[1.6] text-[#486065] max-w-[460px]">
                Masuk dengan akun institusi Program Studi Teknik Informatika
                Politeknik Negeri Lhokseumawe sebagai Admin/Kaprodi, Dosen, atau
                Mahasiswa.
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/login"
                  className="loka-glass-btn-green h-11 px-6 rounded-full inline-flex items-center gap-2 text-[14px] font-semibold"
                >
                  <span>Masuk ke LOKA</span>
                  <span aria-hidden="true" className="text-white/80">
                    ↗
                  </span>
                </Link>

                <a
                  href="#top"
                  onClick={(e) => handleAnchorClick(e, '#top')}
                  className="h-11 px-5 rounded-full bg-white hover:bg-[#FAF8F3] border border-[#DCD6C8] text-[13.5px] font-medium text-[#15333A] inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Kembali ke atas</span>
                  <span aria-hidden="true" className="text-[#687C80]">
                    ↑
                  </span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </Reveal>

      {/* Clean Footer Navigation + Institutional Info */}
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8 pt-16 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#E4DFD4]">
          <div className="md:col-span-5 flex flex-col gap-3">
            <a
              href="#top"
              onClick={(e) => handleAnchorClick(e, '#top')}
              className="inline-flex items-center gap-2.5 w-fit"
            >
              <LokaBrandMark size={30} />
              <span className="text-[18px] font-bold tracking-[-0.02em] text-[#15333A]">
                LOKA
              </span>
            </a>
            <p className="text-[13.5px] leading-[1.65] text-[#566B70] max-w-[360px]">
              Aplikasi Pengukuran Capaian Pembelajaran (CPMK &amp; CPL OBE)
              berbasis KRS Paket untuk Program Studi Teknik Informatika,
              Politeknik Negeri Lhokseumawe.
            </p>
          </div>

          <div className="md:col-span-3 flex flex-col gap-2.5">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#7A8C90]">
              Navigasi Halaman
            </h3>
            <ul className="flex flex-col gap-2 text-[13.5px]">
              {navLinks.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={(e) => handleAnchorClick(e, item.href)}
                    className="text-[#486065] hover:text-[#15333A] transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4 flex flex-col gap-2.5">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#7A8C90]">
              Akses Portal
            </h3>
            <ul className="flex flex-col gap-2 text-[13.5px] text-[#486065]">
              <li>
                <Link
                  to="/login"
                  className="hover:text-[#15333A] transition-colors font-medium text-[#15333A]"
                >
                  Masuk Portal Admin / Dosen / Mahasiswa ↗
                </Link>
              </li>
              <li>Program Studi Teknik Informatika</li>
              <li>Jurusan Teknologi Informasi &amp; Komputer · PNL</li>
              <li>Kurikulum TI-2024 · Periode Ganjil &amp; Genap</li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[#687C80]">
          <span>
            © 2026 LOKA · Program Studi Teknik Informatika, Politeknik Negeri
            Lhokseumawe.
          </span>
          <span>Ruang Capaian Pembelajaran OBE</span>
        </div>
      </div>

      {/* Oversized Low-Contrast Cropped Wordmark (Highseat Footer Signature) */}
      <div
        aria-hidden="true"
        className="w-full flex justify-center overflow-hidden select-none pointer-events-none leading-none -mb-6 sm:-mb-12"
      >
        <span className="text-[120px] sm:text-[210px] lg:text-[260px] font-bold tracking-[-0.05em] text-[#15333A]/[0.045] whitespace-nowrap">
          LOKA
        </span>
      </div>
    </footer>
  );
}
