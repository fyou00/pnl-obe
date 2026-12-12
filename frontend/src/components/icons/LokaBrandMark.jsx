export default function LokaBrandMark({ size = 32, className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      width={size}
      height={size}
      aria-hidden="true"
      className={`shrink-0 ${className}`.trim()}
    >
      {/* Bintang-pemandu */}
      <path
        d="M64 5 C66 21 69.33 31.33 74 36 C78.67 40.67 87 44 99 46 C86.33 48 78 51.33 74 56 C70 59.33 66.67 66.67 64 78 C61.33 66.67 58 59.33 54 56 C49.33 51.33 41 48 29 46 C41.67 43.33 50 40 54 36 C58.67 30.67 62 20.33 64 5 Z"
        fill="#AE532C"
      />
      {/* Halaman-kiri */}
      <path
        d="M9 52 C27 52.67 43.67 61.67 59 79 L60 102 C47.33 88.67 31.33 80.67 12 78 L9 52 Z"
        fill="#15333A"
      />
      {/* Halaman-kanan */}
      <path
        d="M119 52 C101 52.67 84.33 61.67 69 79 L68 102 C80.67 88.67 96.67 80.67 116 78 L119 52 Z"
        fill="#3F756F"
      />
      {/* Punggung-buku */}
      <path
        d="M7 83 C27.67 84.33 46.67 93 64 109 C81.33 93 100.33 84.33 121 83 L119 93 C99 95.67 80.67 104.67 64 120 C47.33 104.67 29 95.67 9 93 L7 83 Z"
        fill="#15333A"
      />
    </svg>
  );
}
