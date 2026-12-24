export default function DashboardLoading() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="space-y-2">
        <div className="h-7 w-48 rounded-lg bg-slate-200 dark:bg-zinc-800" />
        <div className="h-4 w-72 max-w-full rounded-md bg-slate-100 dark:bg-zinc-800/70" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-24 rounded-xl border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="h-3.5 w-24 rounded bg-slate-200 dark:bg-zinc-800" />
            <div className="mt-3 h-7 w-16 rounded bg-slate-200 dark:bg-zinc-800" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="space-y-3">
          <div className="h-5 w-40 rounded bg-slate-200 dark:bg-zinc-800" />
          <div className="h-12 w-full rounded-lg bg-slate-100 dark:bg-zinc-800/70" />
          <div className="h-12 w-full rounded-lg bg-slate-100 dark:bg-zinc-800/70" />
          <div className="h-12 w-full rounded-lg bg-slate-100 dark:bg-zinc-800/70" />
        </div>
      </div>
    </div>
  );
}
