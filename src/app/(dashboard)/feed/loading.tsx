export default function FeedLoading() {
  return (
    <div className="w-full max-w-2xl mx-auto px-2 sm:px-4 py-3 sm:py-5 space-y-4 animate-in fade-in duration-150">
      <div className="rounded-2xl bg-slate-900/85 border border-white/5 p-4 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-slate-800 animate-pulse shrink-0" />
          <div className="h-11 flex-1 rounded-xl bg-slate-800/80 animate-pulse" />
        </div>
        <div className="flex items-center gap-2 pt-2 border-t border-white/5">
          <div className="h-8 w-20 rounded-xl bg-slate-800/70 animate-pulse" />
          <div className="h-8 w-20 rounded-xl bg-slate-800/70 animate-pulse" />
          <div className="h-8 w-20 rounded-xl bg-slate-800/70 animate-pulse" />
        </div>
      </div>

      {[1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="rounded-2xl bg-slate-900/85 border border-white/5 p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-slate-800 animate-pulse" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-32 rounded bg-slate-800 animate-pulse" />
                <div className="h-2.5 w-20 rounded bg-slate-800/70 animate-pulse" />
              </div>
            </div>
            <div className="w-6 h-6 rounded-lg bg-slate-800/60 animate-pulse" />
          </div>
          <div className="space-y-2">
            <div className="h-3.5 w-full rounded bg-slate-800/90 animate-pulse" />
            <div className="h-3.5 w-5/6 rounded bg-slate-800/80 animate-pulse" />
          </div>
          <div className="h-52 w-full rounded-xl bg-slate-800/60 animate-pulse" />
          <div className="flex items-center justify-between pt-2 border-t border-white/5">
            <div className="flex gap-5">
              <div className="h-4 w-12 rounded bg-slate-800 animate-pulse" />
              <div className="h-4 w-12 rounded bg-slate-800 animate-pulse" />
              <div className="h-4 w-10 rounded bg-slate-800 animate-pulse" />
            </div>
            <div className="h-4 w-6 rounded bg-slate-800 animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}
