import { useEffect, useRef, useState } from 'react';

/**
 * Scroll-reveal wrapper ringan berbasis IntersectionObserver.
 * Memicu animasi masuk satu kali saat elemen memasuki viewport,
 * dan menghormati prefers-reduced-motion secara otomatis.
 */
export default function Reveal({
  children,
  variant = 'up',
  delay = 0,
  className = '',
  as: Tag = 'div',
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });

  useEffect(() => {
    if (visible) return undefined;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -36px 0px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  const variantClass =
    variant === 'scale'
      ? 'loka-reveal-scale'
      : variant === 'left'
        ? 'loka-reveal-left'
        : variant === 'right'
          ? 'loka-reveal-right'
          : 'loka-reveal-up';

  return (
    <Tag
      ref={ref}
      className={[
        'loka-reveal',
        variantClass,
        visible ? 'loka-reveal-visible' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  );
}
