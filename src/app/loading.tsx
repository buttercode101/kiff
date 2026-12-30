export default function Loading() {
  return (
    <div className="space-y-4" aria-label="Loading Kiff" role="status">
      <div className="space-y-2">
        <div className="skeleton h-3 w-28" />
        <div className="skeleton h-9 w-56" />
        <div className="skeleton h-4 w-72 max-w-full" />
      </div>
      <div className="skeleton h-52 w-full" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="skeleton h-44 w-full" />
        <div className="skeleton h-44 w-full" />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
