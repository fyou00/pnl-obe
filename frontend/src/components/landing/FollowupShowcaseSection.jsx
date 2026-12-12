import Reveal from './Reveal.jsx';

const ACTIVITY_FEED = [
  {
    id: 'a1',
    actor: 'Dosen · TI-1B',
    action: 'Mengirim tugas tambahan CPMK-02 (< 65%)',
    badge: 'Notif terkirim',
    badgeTone: 'copper',
    time: 'Baru saja',
  },
  {
    id: 'a2',
    actor: 'Mahasiswa · 2026573010017',
    action: 'Menyerahkan tautan GitHub & catatan perbaikan',
    badge: 'Menunggu review',
    badgeTone: 'slate',
    time: '12 mnt lalu',
  },
  {
    id: 'a3',
    actor: 'Dosen · TI-1B',
    action: 'Review selesai · Nilai Tugas 1 diperbarui otomatis',
    badge: '58,0 → 78,0',
    badgeTone: 'green',
    time: '34 mnt lalu',
  },
  {
    id: 'a4',
    actor: 'Sistem OBE · Audit',
    action: 'Capaian CPMK-02 mahasiswa naik menjadi Tuntas',
    badge: '76,4%',
    badgeTone: 'green',
    time: '34 mnt lalu',
  },
];

export default function FollowupShowcaseSection() {
  return (
    <section
      data-landing-section
      className="w-full py-20 sm:py-28 px-5 sm:px-8 border-t border-[#EFECE4]"
    >
      <div className="max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Text */}
        <Reveal variant="left" className="lg:col-span-5 flex flex-col items-start">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#F7EAE1] text-[#9A4213] text-[12px] font-semibold">
            Tindak Lanjut &amp; Notifikasi
          </span>

          <h2 className="mt-4 text-[30px] sm:text-[38px] font-semibold leading-[1.14] tracking-[-0.025em] text-[#15333A]">
            Deteksi nilai kurang sejak dini.
            <br />
            <span className="text-[#687C80]">Tindak lanjuti dalam satu alur.</span>
          </h2>

          <p className="mt-4 text-[15px] leading-[1.65] text-[#486065]">
            Tidak perlu menunggu akhir semester untuk mengetahui CPMK mana yang
            tertinggal. Dosen dan mahasiswa terhubung langsung melalui notifikasi
            in-app selama periode akademik masih terbuka.
          </p>

          <div className="mt-7 flex flex-col gap-4 w-full">
            {[
              {
                title: 'Diagnosis CPMK di bawah 65%',
                desc: 'Chip peringatan langsung menyorot mahasiswa dengan capaian di bawah batas nilai B agar dosen tahu tepat CPMK mana yang perlu diperbaiki.',
              },
              {
                title: 'Serah tautan & catatan ringkas',
                desc: 'Mahasiswa menerima notifikasi di lonceng topbar dan mengirim tautan Google Drive atau GitHub tanpa perlu mengunggah berkas berat.',
              },
              {
                title: 'Update nilai atomik + jejak audit',
                desc: 'Saat dosen menyelesaikan review, nilai instrumen target diperbarui otomatis (nilai sebelum → sesudah) dan grafik radar langsung ikut terbarui.',
              },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-[8px] bg-[#F7EAE1] text-[#9A4213] flex items-center justify-center shrink-0 mt-0.5">
                  <svg
                    viewBox="0 0 20 20"
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M15 13.5H5a1 1 0 0 1-.8-1.6l1-1.3V8a4.8 4.8 0 0 1 9.6 0v2.6l1 1.3a1 1 0 0 1-.8 1.6Z" />
                    <path d="M8.3 15.8a1.9 1.9 0 0 0 3.4 0" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-[14.5px] font-semibold text-[#15333A]">
                    {item.title}
                  </h3>
                  <p className="text-[13.5px] leading-[1.55] text-[#566B70] mt-0.5">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Reveal>

        {/* Right Live Activity Visual */}
        <Reveal variant="right" delay={90} className="lg:col-span-7">
          <div className="rounded-[18px] bg-[#F5F2EB] border border-[#E4DFD4] p-4 sm:p-6">
            <div className="rounded-[13px] bg-white border border-[#E4DFD4] p-4 sm:p-5 shadow-[0_10px_28px_rgba(21,51,58,0.06)] flex flex-col gap-4">
              {/* Top live pill + CPMK diagnostic bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFECE4]">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E6F2EE] text-[#1A5C4D] text-[12px] font-semibold">
                  <span className="loka-beacon w-2 h-2 rounded-full bg-[#1A5C4D]" />
                  <span>Alur Aktif · Periode Dibuka</span>
                </span>
                <div className="flex items-center gap-1.5 text-[11.5px]">
                  <span className="px-2 py-0.5 rounded-full bg-[#E6F2EE] text-[#1A5C4D] font-semibold">
                    CPMK-01 · 82%
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#F7EAE1] text-[#9A4213] font-semibold">
                    CPMK-02 · 58%
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#E6F2EE] text-[#1A5C4D] font-semibold">
                    CPMK-03 · 77%
                  </span>
                </div>
              </div>

              {/* Activity Feed List */}
              <div className="flex flex-col gap-2.5">
                {ACTIVITY_FEED.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-[10px] bg-[#FAF8F3] border border-[#EFECE4] px-3.5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] font-semibold text-[#15333A]">
                          {ev.actor}
                        </span>
                        <span className="text-[11px] text-[#7A8C90]">
                          · {ev.time}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-[#486065] mt-0.5">
                        {ev.action}
                      </p>
                    </div>
                    <span
                      className={[
                        'px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 tabular-nums',
                        ev.badgeTone === 'green'
                          ? 'bg-[#E6F2EE] text-[#1A5C4D]'
                          : ev.badgeTone === 'copper'
                            ? 'bg-[#F7EAE1] text-[#9A4213]'
                            : 'bg-[#EDF2F1] text-[#2B4C54]',
                      ].join(' ')}
                    >
                      {ev.badge}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
