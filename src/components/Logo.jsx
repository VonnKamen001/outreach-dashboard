// The app mark: two slashes and a dot.
export default function Logo({ size = 22, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M8.5 19 12 6.5M13.5 19 17 6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="20" cy="5.5" r="1.9" fill="currentColor" />
    </svg>
  );
}
