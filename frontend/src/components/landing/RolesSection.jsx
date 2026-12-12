import { useState } from 'react';
import { rolePillars, roleWorkspaceTabs } from '../../data/landingContent.js';
import SegmentedControl from '../ui/SegmentedControl.jsx';
import Reveal from './Reveal.jsx';

const ROLE_SEG_OPTIONS = roleWorkspaceTabs.map((role) => ({
  value: role.id,
  label: role.label,
}));

export default function RolesSection() {
  const [activeId, setActiveId] = useState('admin');
  const activeRole =
    roleWorkspaceTabs.find((role) => role.id === activeId) ||
    roleWorkspaceTabs[0];

  return (
    <section
      id="peran-pengguna"
      data-landing-section
      className="w-full py-20 sm:py-28 px-5 sm:px-8 border-t border-[#EFECE4]"
    >
      <div className="max-w-[1160px] mx-auto">
        {/* Centered Header (Highseat Collection-style) */}
        <Reveal className="max-w-[640px] mx-auto text-center">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#EDF2F1] text-[#2B4C54] text-[12px] font-semibold">
            Ruang Kerja Peran
          </span>
          <h2 className="mt-4 text-[30px] sm:text-[40px] font-semibold leading-[1.12] tracking-[-0.025em] text-[#15333A]">
            Satu portal untuk tiga peran.
            <br />
            <span className="text-[#687C80]">Hak akses terpisah dengan tegas.</span>
          </h2>
          <p className="mt-4 text-[15px] leading-[1.6] text-[#486065]">
            Setiap pengguna masuk melalui portal yang sama dan langsung
            diarahkan ke ruang kerja sesuai perannya — tanpa tumpang tindih
            wewenang.
          </p>
        </Reveal>

        {/* Interactive Split Container Card */}
        <Reveal variant="scale" delay={80} className="mt-12 rounded-[18px] bg-white border border-[#E4DFD4] shadow-[0_12px_32px_rgba(21,51,58,0.05)] overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#EFECE4]">
            {/* Left: Interactive Tab Switcher + Role Summary */}
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col gap-5">
              <div className="w-fit max-w-full overflow-x-auto">
                <SegmentedControl
                  ariaLabel="Pilih peran pengguna LOKA"
                  size="sm"
                  value={activeRole.id}
                  onChange={setActiveId}
                  options={ROLE_SEG_OPTIONS}
                />
              </div>

              <div key={`role-left-${activeRole.id}`} className="loka-tab-fade flex flex-col gap-5">
              <div>
                <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#1A5C4D]">
                  {activeRole.badge}
                </span>
                <h3 className="mt-1.5 text-[22px] sm:text-[24px] font-semibold leading-[1.25] text-[#15333A]">
                  {activeRole.headline}
                </h3>
                <p className="mt-2.5 text-[14px] leading-[1.65] text-[#486065]">
                  {activeRole.description}
                </p>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {activeRole.capabilities.map((cap) => (
                  <li
                    key={cap}
                    className="flex items-start gap-2 rounded-[9px] bg-[#FAF8F3] border border-[#EFECE4] px-3 py-2.5 text-[12.5px] leading-[1.45] text-[#334B51]"
                  >
                    <span
                      className="mt-1 w-1.5 h-1.5 rounded-full bg-[#1A5C4D] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
              </div>
            </div>

            {/* Right: Simulated Workspace Activity / Route Panel */}
            <div className="lg:col-span-5 p-6 sm:p-8 bg-[#FAF8F3]/70 flex flex-col justify-between gap-5">
              <div key={`role-right-${activeRole.id}`} className="loka-tab-fade">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E4DFD4]">
                  <span className="text-[12px] font-semibold text-[#15333A]">
                    Aktivitas Ruang {activeRole.label}
                  </span>
                  <span className="font-mono text-[11px] text-[#687C80] truncate">
                    {activeRole.routePreview}
                  </span>
                </div>

                <div className="mt-4 flex flex-col gap-2.5">
                  {activeRole.sampleLogs.map((log) => (
                    <div
                      key={log.path}
                      className="rounded-[10px] bg-white border border-[#E4DFD4] px-3.5 py-3 flex items-center justify-between gap-3 shadow-[0_1px_2px_rgba(21,51,58,0.03)]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="px-2 py-0.5 rounded-[5px] bg-[#EDF2F1] text-[#15333A] font-mono text-[10px] font-bold shrink-0">
                          {log.method}
                        </span>
                        <span className="text-[12.5px] font-medium text-[#334B51] truncate">
                          {log.path}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[#E6F2EE] text-[#1A5C4D] font-mono text-[10.5px] font-semibold shrink-0">
                        {log.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[10px] bg-white/80 border border-[#E4DFD4] px-4 py-3 text-[12px] text-[#566B70]">
                Autentikasi JWT + pencabutan sesi instan saat logout via{' '}
                <code className="font-mono text-[11.5px] text-[#15333A]">
                  token_version
                </code>
                .
              </div>
            </div>
          </div>
        </Reveal>

        {/* 3-Column Feature Pillars Below */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8 px-1">
          {rolePillars.map((pillar, idx) => (
            <Reveal key={pillar.title} delay={idx * 70}>
              <h3 className="text-[15px] font-semibold text-[#15333A]">
                {pillar.title}
              </h3>
              <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[#566B70]">
                {pillar.description}
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
