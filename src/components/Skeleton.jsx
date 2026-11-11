export default function Skeleton({ rows = 4, label = "Loading", className = "", style }) {
  return (
    <div className={`tile rounded-[20px] p-4 ${className}`} style={style} role="status">
      <span className="sr-only">{label}…</span>
      <div className="grid gap-3" aria-hidden="true">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="flex items-center gap-3">
            <span className="shimmer h-8 w-8 shrink-0 rounded-full" />
            <span className="grid flex-1 gap-2">
              <span className={`shimmer h-2.5 rounded-full ${index % 2 ? "w-2/3" : "w-1/2"}`} />
              <span className="shimmer h-2 w-1/3 rounded-full" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
