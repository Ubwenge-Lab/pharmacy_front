/** Quiet success mark: a wash circle and a brass check that draws in. Static (fully drawn) under reduced motion. */
export default function SuccessCheck({ size = 44 }: { size?: number }) {
  return (
    <svg className="ev-check" width={size} height={size} viewBox="0 0 44 44" fill="none" aria-hidden>
      <circle cx="22" cy="22" r="21" fill="var(--color-wash)" stroke="var(--color-brass)" strokeWidth="1.5" />
      <path d="M13 22.5l6.2 6.2L31 16.5" stroke="var(--color-brass)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
