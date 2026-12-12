import { useState } from 'react';
import { faqItems } from '../../data/landingContent.js';
import Reveal from './Reveal.jsx';

export default function FaqSection() {
  const [openId, setOpenId] = useState(faqItems[0]?.id || '');

  const toggleItem = (id) => {
    setOpenId((prev) => (prev === id ? '' : id));
  };

  return (
    <section
      id="faq"
      data-landing-section
      className="w-full py-20 sm:py-28 px-5 sm:px-8 border-t border-[#EFECE4]"
    >
      <div className="max-w-[820px] mx-auto">
        <Reveal className="text-center">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#FDF6EB] text-[#8A5316] text-[12px] font-semibold">
            FAQ
          </span>
          <h2 className="mt-4 text-[30px] sm:text-[40px] font-semibold leading-[1.12] tracking-[-0.025em] text-[#15333A]">
            Pertanyaan yang sering diajukan.
            <br />
            <span className="text-[#687C80]">
              Jawaban ringkas seputar penggunaan LOKA.
            </span>
          </h2>
        </Reveal>

        <Reveal variant="scale" delay={80} className="mt-11 rounded-[18px] bg-white border border-[#E4DFD4] divide-y divide-[#EFECE4] shadow-[0_8px_24px_rgba(21,51,58,0.04)] overflow-hidden">
          {faqItems.map((item) => {
            const isOpen = openId === item.id;
            const panelId = `${item.id}-panel`;
            return (
              <div key={item.id} className="transition-colors">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleItem(item.id)}
                  className="w-full px-5 sm:px-7 py-5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF8F3]/70 transition-colors cursor-pointer"
                >
                  <span className="text-[15px] sm:text-[15.5px] font-semibold text-[#15333A] leading-[1.45]">
                    {item.question}
                  </span>
                  <span
                    className={[
                      'w-7 h-7 rounded-full border border-[#E4DFD4] bg-[#FAF8F3] text-[#15333A] inline-flex items-center justify-center shrink-0 transition-transform duration-200',
                      isOpen ? 'rotate-45 bg-[#E6F2EE] border-[#B4D8CA] text-[#1A5C4D]' : '',
                    ].join(' ')}
                    aria-hidden="true"
                  >
                    <svg
                      viewBox="0 0 16 16"
                      className="w-3.5 h-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                    >
                      <path d="M8 3.2v9.6M3.2 8h9.6" />
                    </svg>
                  </span>
                </button>

                <div
                  id={panelId}
                  role="region"
                  className={[
                    'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
                    isOpen
                      ? 'grid-rows-[1fr] opacity-100'
                      : 'grid-rows-[0fr] opacity-0',
                  ].join(' ')}
                >
                  <div className="overflow-hidden">
                    <p className="px-5 sm:px-7 pb-5 text-[14px] leading-[1.7] text-[#486065]">
                      {item.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}
