export const LogoMark = ({ className = "size-7" }) => (
  <svg viewBox="0 0 32 32" className={`group/logo shrink-0 ${className}`} aria-hidden="true">
    <rect width="32" height="32" rx="9" className="fill-stone-900" />
    <path d="M10.5 8v16M21.5 8v16M10.5 16h11" fill="none" strokeWidth="2.6" strokeLinecap="round" className="stroke-canvas" />
    <circle cx="25" cy="7" r="3" className="fill-coral transition-transform duration-500 group-hover/logo:translate-y-[2px]" />
  </svg>
);

export const Logo = ({ compact, light }) => (
  <div className={`flex items-center gap-2.5 ${light ? "text-white" : "text-stone-900"}`}>
    <LogoMark />
    {!compact && <span className="font-display text-[21px] font-extrabold leading-none tracking-[-0.03em]">Hisab<em className="not-italic text-brand-600">flow</em></span>}
  </div>
);
