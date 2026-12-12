import { useCallback, useLayoutEffect, useRef, useState } from 'react';

/**
 * Page-level Underline Tabs dengan garis bawah 2px meluncur mulus
 * dan width reservation agar 0px layout shift saat berpindah tab.
 *
 * accent:
 * - 'teal':       garis aktif #15333A (tenang & formal, default)
 * - 'terracotta': garis aktif #CC6E38 (selaras dengan indikator kiri sidebar)
 */
export default function UnderlineTabs({
  options = [],
  value,
  onChange,
  accent = 'teal',
  ariaLabel = 'Navigasi tab halaman',
  className = '',
}) {
  const containerRef = useRef(null);
  const buttonRefs = useRef([]);
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });
  const [animate, setAnimate] = useState(false);

  const activeIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value),
  );

  const measure = useCallback(() => {
    const container = containerRef.current;
    const btn = buttonRefs.current[activeIndex];
    if (!container || !btn) return;
    const left = btn.offsetLeft;
    const width = btn.offsetWidth;
    setIndicator((prev) => {
      if (prev.ready && prev.left === left && prev.width === width) {
        return prev;
      }
      return { left, width, ready: true };
    });
  }, [activeIndex]);

  useLayoutEffect(() => {
    measure();
    const raf = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(raf);
  }, [measure, options]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    for (const btn of buttonRefs.current) {
      if (btn) ro.observe(btn);
    }
    return () => ro.disconnect();
  }, [measure, options.length]);

  const barColorClass =
    accent === 'terracotta' ? 'bg-[#CC6E38]' : 'bg-[#15333A]';

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={[
        'relative flex items-center gap-6 border-b border-[#E4DFD4] select-none overflow-x-auto',
        className,
      ].join(' ')}
    >
      {options.map((option, idx) => {
        const isActive = option.value === value;
        const hasCount =
          option.count !== undefined && option.count !== null;

        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange?.(option.value)}
            className={[
              'relative pb-3 pt-1 inline-flex items-center gap-2 text-[13.5px] cursor-pointer transition-colors duration-200 whitespace-nowrap',
              isActive
                ? 'text-[#15333A]'
                : 'text-[#566B70] hover:text-[#15333A]',
            ].join(' ')}
          >
            <span className="inline-grid place-items-center">
              <span
                aria-hidden="true"
                className="col-start-1 row-start-1 invisible font-semibold select-none pointer-events-none"
              >
                {option.label}
              </span>
              <span
                className={[
                  'col-start-1 row-start-1',
                  isActive ? 'font-semibold' : 'font-medium',
                ].join(' ')}
              >
                {option.label}
              </span>
            </span>

            {hasCount && (
              <span
                className={[
                  'inline-flex items-center justify-center min-w-[22px] h-[20px] px-1.5 rounded-full text-[11px] font-semibold tabular-nums transition-colors duration-200',
                  isActive
                    ? 'bg-[#E6F0EE] text-[#15333A]'
                    : 'bg-[#EFECE4] text-[#566B70]',
                ].join(' ')}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}

      {indicator.ready && (
        <span
          aria-hidden="true"
          className={[
            'pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full',
            barColorClass,
            animate
              ? 'transition-[transform,width] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
              : '',
          ].join(' ')}
          style={{
            width: `${indicator.width}px`,
            transform: `translate3d(${indicator.left}px, 0, 0)`,
          }}
        />
      )}
    </div>
  );
}
