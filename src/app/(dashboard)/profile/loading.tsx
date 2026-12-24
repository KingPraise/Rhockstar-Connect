export default function ProfileLoading() {
  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 space-y-4 animate-in fade-in duration-150">
      <div className="rounded-3xl bg-slate-900/85 border border-white/5 overflow-hidden">
        <div className="h-36 sm:h-48 w-full bg-slate-800/80 animate-pulse" />
        <div className="px-5 pb-6 -mt-12 space-y-4">
          <div className="flex items-end justify-between">
            <div className="w-24 h-24 rounded-full bg-slate-800 border-4 border-slate-900 animate-pulse" />
            <div className="flex gap-2">
              <div className="h-9 w-24 rounded-xl bg-slate-800 animate-pulse" />
              <div className="h-9 w-28 rounded-xl bg-slate-800 animate-pulse" />
            </div>
          </div>
          <div className="space-y-2 pt-1">
            <div className="h-6 w-48 rounded-lg bg-slate-800 animate-pulse" />
            <div className="h-3.5 w-28 rounded bg-slate-800/70 animate-pulse" />
            <div className="h-4 w-72 rounded bg-slate-800/80 animate-pulse" />
          </div>
          <div className="grid grid-cols-4 gap-3 pt-4 border-t border-white/5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-slate-800/60 animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
