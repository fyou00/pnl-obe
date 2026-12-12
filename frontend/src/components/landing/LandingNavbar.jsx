import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { navLinks } from '../../data/landingContent.js';
import LokaBrandMark from '../icons/LokaBrandMark.jsx';

export default function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleAnchorClick = (event, href) => {
    event.preventDefault();
    setMobileOpen(false);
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
    <header
      className={[
        'fixed top-0 inset-x-0 z-40 transition-all duration-200',
        scrolled || mobileOpen
          ? 'bg-[#FAF8F3]/90 backdrop-blur-md border-b border-[#E4DFD4] shadow-[0_2px_12px_rgba(21,51,58,0.04)]'
          : 'bg-transparent border-b border-transparent',
      ].join(' ')}
    >
      <nav
        aria-label="Navigasi utama"
        className="mx-auto max-w-[1200px] h-16 px-5 sm:px-8 flex items-center justify-between gap-4"
      >
        <a
          href="#top"
          onClick={(e) => handleAnchorClick(e, '#top')}
          className="flex items-center gap-2.5 shrink-0 group"
        >
          <LokaBrandMark size={30} />
          <span className="text-[17px] font-bold tracking-[-0.02em] text-[#15333A]">
            LOKA
          </span>
          <span
            className="hidden sm:inline-block w-px h-4 bg-[#C9C3B6]"
            aria-hidden="true"
          />
          <span className="hidden sm:inline-block text-[12.5px] font-medium text-[#566B70]">
            Teknik Informatika
          </span>
        </a>

        <div className="hidden md:flex items-center gap-7">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => handleAnchorClick(e, item.href)}
              className="text-[13.5px] font-medium text-[#486065] hover:text-[#15333A] transition-colors"
            >
              {item.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/login"
            className="loka-glass-btn-green h-9 px-4 rounded-full inline-flex items-center gap-1.5 text-[13px] font-semibold"
          >
            <span>Masuk ke LOKA</span>
            <span aria-hidden="true" className="text-white/80 text-[12px]">
              ↗
            </span>
          </Link>

          <button
            type="button"
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden w-9 h-9 rounded-full border border-[#E4DFD4] bg-white/80 text-[#15333A] inline-flex items-center justify-center cursor-pointer"
          >
            {mobileOpen ? (
              <svg
                viewBox="0 0 20 20"
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M5 5l10 10M15 5L5 15" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 20 20"
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M3.5 6h13M3.5 10h13M3.5 14h13" />
              </svg>
            )}
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#E4DFD4] bg-[#FAF8F3]/98 px-5 py-4 flex flex-col gap-2">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => handleAnchorClick(e, item.href)}
              className="py-2 px-3 rounded-[9px] text-[14px] font-medium text-[#15333A] hover:bg-[#EFECE4]/70 transition-colors"
            >
              {item.label}
            </a>
          ))}
        </div>
      )}
    </header>
  );
}
