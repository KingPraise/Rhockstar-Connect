export default function DashboardLoading() {
  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 animate-in fade-in duration-150">
      <div className="rounded-2xl bg-slate-900/80 border border-white/5 p-4 sm:p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <div className="w-11 h-11 rounded-full bg-slate-800 animate-pulse shrink-0" />
          <div className="space-y-2 flex-1 max-w-xs">
            <div className="h-4 w-3/4 rounded-lg bg-slate-800 animate-pulse" />
            <div className="h-3 w-1/2 rounded-lg bg-slate-800/70 animate-pulse" />
          </div>
        </div>
        <div className="h-9 w-24 rounded-xl bg-slate-800 animate-pulse shrink-0" />
      </div>

      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="rounded-2xl bg-slate-900/80 border border-white/5 p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-800 animate-pulse shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-3.5 w-36 rounded-md bg-slate-800 animate-pulse" />
              <div className="h-2.5 w-24 rounded-md bg-slate-800/70 animate-pulse" />
            </div>
          </div>
          <div className="space-y-2.5">
            <div className="h-3.5 w-full rounded-md bg-slate-800/90 animate-pulse" />
            <div className="h-3.5 w-11/12 rounded-md bg-slate-800/80 animate-pulse" />
            <div className="h-3.5 w-2/3 rounded-md bg-slate-800/70 animate-pulse" />
          </div>
          <div className="h-44 sm:h-52 w-full rounded-xl bg-slate-800/60 animate-pulse" />
          <div className="flex items-center gap-6 pt-2 border-t border-white/5">
            <div className="h-4 w-14 rounded-md bg-slate-800 animate-pulse" />
            <div className="h-4 w-14 rounded-md bg-slate-800 animate-pulse" />
            <div className="h-4 w-14 rounded-md bg-slate-800 animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}
