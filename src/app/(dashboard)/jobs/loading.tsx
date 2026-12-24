export default function JobsLoading() {
  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 animate-in fade-in duration-150">
      <div className="rounded-2xl bg-slate-900/85 border border-white/5 p-5 space-y-4">
        <div className="h-6 w-48 rounded-lg bg-slate-800 animate-pulse" />
        <div className="h-11 w-full rounded-xl bg-slate-800/80 animate-pulse" />
        <div className="flex gap-2 overflow-hidden">
          {[1, 2, 3, 4].map((t) => (
            <div key={t} className="h-9 w-24 rounded-xl bg-slate-800/70 animate-pulse shrink-0" />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
        {[1, 2, 3, 4, 5, 6].map((idx) => (
          <div
            key={idx}
            className="rounded-2xl bg-slate-900/85 border border-white/5 p-5 space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-slate-800 animate-pulse shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="h-4 w-3/4 rounded bg-slate-800 animate-pulse" />
                <div className="h-3 w-1/2 rounded bg-slate-800/70 animate-pulse" />
              </div>
            </div>
            <div className="flex gap-2">
              <div className="h-7 w-20 rounded-lg bg-slate-800/70 animate-pulse" />
              <div className="h-7 w-24 rounded-lg bg-slate-800/70 animate-pulse" />
            </div>
            <div className="space-y-2">
              <div className="h-3 w-full rounded bg-slate-800/80 animate-pulse" />
              <div className="h-3 w-4/5 rounded bg-slate-800/70 animate-pulse" />
            </div>
            <div className="h-10 w-full rounded-xl bg-slate-800 animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
