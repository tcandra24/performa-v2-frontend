export function LoadingSkeleton() {
  return (
    <section aria-label="Memuat catatan audit" className="bg-surface border border-border rounded-xl card-shadow overflow-hidden">
      <div className="divide-y divide-border">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="p-4 flex items-center gap-4 animate-pulse">
            <div className="h-3.5 w-28 rounded bg-surface-muted" />
            <div className="w-7 h-7 rounded-full bg-surface-muted shrink-0" />
            <div className="h-3.5 w-28 rounded bg-surface-muted" />
            <div className="hidden sm:block h-5 w-16 rounded-full bg-surface-muted" />
            <div className="hidden md:block h-3.5 w-36 rounded bg-surface-muted" />
            <div className="h-7 w-16 rounded-lg bg-surface-muted ml-auto" />
          </div>
        ))}
      </div>
    </section>
  );
}
