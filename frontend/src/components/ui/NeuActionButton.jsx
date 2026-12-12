import { ChevronRightIcon, PlusIcon } from './ActionIcons.jsx';

export default function NeuActionButton({
  children,
  onClick,
  disabled = false,
  icon = <PlusIcon />,
  showChevron = true,
  type = 'button',
  className = '',
  title,
}) {
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`group loka-neu-btn h-[40px] px-4 rounded-[10px] inline-flex items-center gap-2.5 text-[13px] font-semibold cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15333A] focus-visible:ring-offset-2 ${className}`.trim()}
    >
      {icon && (
        <span className="text-[#7A8C90] group-hover:text-[#15333A] transition-colors inline-flex items-center">
          {icon}
        </span>
      )}
      <span>{children}</span>
      {showChevron && (
        <ChevronRightIcon className="w-[14px] h-[14px] text-[#566B70] transition-transform duration-200 group-hover:translate-x-0.5" />
      )}
    </button>
  );
}
