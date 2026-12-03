export default function LokaBrandMark({ size = 32, className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      className={`shrink-0 ${className}`.trim()}
    >
      <rect width="32" height="32" rx="8" fill="#15333A" />
      {size > 16 && (
        <circle
          cx="16"
          cy="16"
          r="9.5"
          fill="none"
          stroke="#FAF8F3"
          strokeWidth="1.2"
          strokeOpacity="0.35"
        />
      )}
      <path
        d="M16 5.5L18.8 13.2L26.5 16L18.8 18.8L16 26.5L13.2 18.8L5.5 16L13.2 13.2Z"
        fill="#FAF8F3"
      />
      <path d="M16 13.2L18.8 16L16 18.8L13.2 16Z" fill="#CC6E38" />
    </svg>
  );
}
