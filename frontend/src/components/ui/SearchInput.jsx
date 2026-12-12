function SearchIcon({ className = 'w-[14px] h-[14px]' }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="9" r="5.75" />
      <path d="m13.5 13.5 3.25 3.25" />
    </svg>
  );
}

function ClearIcon({ className = 'w-[12px] h-[12px]' }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="m4.5 4.5 7 7M11.5 4.5l-7 7" />
    </svg>
  );
}

/**
 * Input pencarian bergaya recessed tactile yang serasi tinggi (36px) &
 * sudut (10px) dengan SegmentedControl (size="sm").
 */
export default function SearchInput({
  value = '',
  onChange,
  placeholder = 'Cari...',
  ariaLabel,
  className = 'w-[240px]',
  size = 'sm',
}) {
  const heightClass = size === 'md' ? 'h-[40px]' : 'h-[36px]';

  return (
    <div
      className={[
        'group loka-search-field relative inline-flex items-center rounded-[10px] px-3 gap-2',
        heightClass,
        className,
      ].join(' ')}
    >
      <SearchIcon className="w-[14px] h-[14px] shrink-0 text-[#7A8C90] group-focus-within:text-[#15333A] transition-colors" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className="w-full min-w-0 bg-transparent text-[12.5px] text-[#15333A] placeholder:text-[#7A8C90] focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange?.('')}
          aria-label="Hapus pencarian"
          className="w-5 h-5 -mr-1 rounded-full inline-flex items-center justify-center text-[#7A8C90] hover:text-[#15333A] hover:bg-[#15333A]/8 transition-colors cursor-pointer shrink-0"
        >
          <ClearIcon />
        </button>
      )}
    </div>
  );
}
