import { useCallback, useLayoutEffect, useRef, useState } from 'react';

/**
 * Segmented control dengan indikator pill bergeser mulus (spring-like easing)
 * dan reservasi lebar teks bold agar 0px layout shift saat berpindah tab.
 *
 * variant:
 * - 'light': rel cekung halus (.loka-seg-track) + pill specular (.loka-seg-pill) — default Subtle Tactile
 * - 'dark':  pill aktif teal bawaan LOKA (#15333A) dengan teks putih
 */
export default function SegmentedControl({
  options = [],
  value,
  onChange,
  variant = 'light',
  size = 'md',
  fullWidth = false,
  disabled = false,
  ariaLabel = 'Pilihan tampilan',
  className = '',
}) {
  const trackRef = useRef(null);
  const buttonRefs = useRef([]);
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });
  const [animate, setAnimate] = useState(false);

  const activeIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value),
  );

  const measure = useCallback(() => {
    const track = trackRef.current;
    const btn = buttonRefs.current[activeIndex];
    if (!track || !btn) return;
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
    // Enable sliding transition only after initial position has painted
    const raf = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(raf);
  }, [measure, options]);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => measure());
    ro.observe(track);
    for (const btn of buttonRefs.current) {
      if (btn) ro.observe(btn);
    }
    return () => ro.disconnect();
  }, [measure, options.length]);

  const isDark = variant === 'dark';
  const heightClass =
    size === 'xs'
      ? 'h-[26px] px-2.5 text-[11.5px]'
      : size === 'sm'
        ? 'h-[28px] px-3 text-[12px]'
        : 'h-[32px] px-4 text-[13px]';

  return (
    <div
      ref={trackRef}
      role="tablist"
      aria-label={ariaLabel}
      className={[
        'relative p-[3px] rounded-[10px] select-none',
        isDark ? 'bg-[#ECE8DF]' : 'loka-seg-track',
        fullWidth ? 'grid w-full' : 'inline-flex items-center',
        disabled ? 'opacity-60 pointer-events-none' : '',
        className,
      ].join(' ')}
      style={
        fullWidth
          ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }
          : undefined
      }
    >
      {indicator.ready && (
        <span
          aria-hidden="true"
          className={[
            'pointer-events-none absolute top-[3px] bottom-[3px] left-0 rounded-[8px]',
            animate
              ? 'transition-[transform,width] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
              : '',
            isDark
              ? 'bg-[#15333A] shadow-[0_1px_3px_rgba(21,51,58,0.22)]'
              : 'loka-seg-pill',
          ].join(' ')}
          style={{
            width: `${indicator.width}px`,
            transform: `translate3d(${indicator.left}px, 0, 0)`,
          }}
        />
      )}

      {options.map((option, idx) => {
        const isActive = option.value === value;
        const isOptionDisabled = Boolean(disabled || option.disabled);
        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            title={option.title}
            aria-selected={isActive}
            disabled={isOptionDisabled}
            onClick={() => !isOptionDisabled && onChange?.(option.value)}
            className={[
              'relative z-10 rounded-[8px] inline-grid place-items-center transition-colors duration-200 whitespace-nowrap',
              isOptionDisabled ? 'cursor-not-allowed' : 'cursor-pointer',
              option.disabled && !disabled ? 'opacity-40' : '',
              heightClass,
              isActive
                ? isDark
                  ? 'text-white'
                  : 'text-[#15333A]'
                : isOptionDisabled
                  ? 'text-[#7A8C90]'
                  : 'text-[#687C80] hover:text-[#15333A]',
            ].join(' ')}
          >
            {/* Reserve exact semibold width so toggling active state never shifts width */}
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
          </button>
        );
      })}
    </div>
  );
}
