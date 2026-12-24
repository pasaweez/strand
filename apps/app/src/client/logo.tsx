/** The Strand mark: two crossing strands, in orange and white. */
export function LogoMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M7 4c10 0 14 6 7 10S4 24 21 24" stroke="#F25C2A" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M21 4C11 4 7 10 14 14s10 10-7 10" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** The mark and the wordmark. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className="font-display text-[22px] font-bold">Strand</span>
    </span>
  );
}
