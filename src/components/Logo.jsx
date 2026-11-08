// The app mark: a dot reaching out with two signal arcs.
export default function Logo({ size = 22, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <circle cx="6.5" cy="17.5" r="2.7" fill="currentColor" />
      <path d="M6.5 10.5a7 7 0 0 1 7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M6.5 4a13.5 13.5 0 0 1 13.5 13.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity=".55" />
    </svg>
  );
}
