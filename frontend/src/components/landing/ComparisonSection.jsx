import { comparisonRows } from '../../data/landingContent.js';
import Reveal from './Reveal.jsx';

function StatusIcon({ tone }) {
  if (tone === 'check') {
    return (
      <span className="w-5 h-5 rounded-full bg-[#E6F2EE] text-[#1A5C4D] inline-flex items-center justify-center shrink-0 mt-0.5">
        <svg
          viewBox="0 0 16 16"
          className="w-3 h-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3.5 8.5l2.8 2.8L12.5 5" />
        </svg>
      </span>
    );
  }
  if (tone === 'warn') {
    return (
      <span
        className="w-2.5 h-2.5 rounded-full bg-[#D99B72] inline-block shrink-0 mt-1.5"
        aria-hidden="true"
      />
    );
  }
  return (
    <span
      className="w-3.5 h-0.5 rounded-full bg-[#BDB3A1] inline-block shrink-0 mt-2.5"
      aria-hidden="true"
    />
  );
}

export default function ComparisonSection() {
  return (
    <section
      data-landing-section
      className="w-full py-20 sm:py-28 px-5 sm:px-8 border-t border-[#EFECE4]"
    >
      <div className="max-w-[1060px] mx-auto">
        <Reveal className="max-w-[640px] mx-auto text-center">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#EDF2F1] text-[#2B4C54] text-[12px] font-semibold">
            Perbandingan Alur
          </span>
          <h2 className="mt-4 text-[30px] sm:text-[40px] font-semibold leading-[1.12] tracking-[-0.025em] text-[#15333A]">
            Mengapa beralih ke LOKA.
            <br />
            <span className="text-[#687C80]">
              Dibandingkan rekap spreadsheet manual.
            </span>
          </h2>
          <p className="mt-4 text-[15px] leading-[1.6] text-[#486065]">
            Ringkasan perbedaan nyata saat pengukuran CPMK dan CPL dikelola
            dalam satu sistem tervalidasi dibandingkan berkas terpisah.
          </p>
        </Reveal>

        <Reveal variant="scale" delay={80} className="mt-12 rounded-[18px] bg-white border border-[#E4DFD4] shadow-[0_10px_28px_rgba(21,51,58,0.05)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E4DFD4] text-[12.5px]">
                  <th className="py-4 px-5 sm:px-6 font-semibold text-[#687C80] w-[26%]">
                    Aspek Pengukuran
                  </th>
                  <th className="py-4 px-5 sm:px-6 font-semibold text-[#15333A] bg-[#E6F2EE]/45 w-[39%]">
                    <div className="inline-flex items-center gap-2">
                      <span>LOKA OBE</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#1A5C4D] text-white text-[10.5px] font-semibold">
                        Terintegrasi
                      </span>
                    </div>
                  </th>
                  <th className="py-4 px-5 sm:px-6 font-semibold text-[#687C80] w-[35%]">
                    Rekap Manual (Spreadsheet)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4] text-[13.5px]">
                {comparisonRows.map((row) => (
                  <tr key={row.criterion}>
                    <td className="py-4 px-5 sm:px-6 font-semibold text-[#15333A] align-top">
                      {row.criterion}
                    </td>
                    <td className="py-4 px-5 sm:px-6 bg-[#E6F2EE]/25 align-top">
                      <div className="flex items-start gap-2.5 text-[#15333A] leading-[1.55]">
                        <StatusIcon tone={row.lokaStatus} />
                        <span>{row.loka}</span>
                      </div>
                    </td>
                    <td className="py-4 px-5 sm:px-6 align-top">
                      <div className="flex items-start gap-2.5 text-[#566B70] leading-[1.55]">
                        <StatusIcon tone={row.manualStatus} />
                        <span>{row.manual}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
