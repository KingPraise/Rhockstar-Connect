export default function DatingLoading() {
  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 animate-in fade-in duration-150">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-6 w-44 rounded-lg bg-slate-800 animate-pulse" />
          <div className="h-3.5 w-64 rounded-lg bg-slate-800/70 animate-pulse" />
        </div>
        <div className="h-10 w-28 rounded-xl bg-slate-800 animate-pulse" />
      </div>

      <div className="flex gap-2 overflow-hidden">
        <div className="h-10 w-28 rounded-full bg-slate-800 animate-pulse" />
        <div className="h-10 w-32 rounded-full bg-slate-800/70 animate-pulse" />
        <div className="h-10 w-28 rounded-full bg-slate-800/70 animate-pulse" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {[1, 2, 3, 4, 5, 6].map((idx) => (
          <div
            key={idx}
            className="rounded-3xl bg-slate-900/85 border border-white/5 overflow-hidden"
          >
            <div className="h-72 w-full bg-slate-800/70 animate-pulse" />
            <div className="p-4 space-y-3">
              <div className="h-5 w-40 rounded bg-slate-800 animate-pulse" />
              <div className="h-3.5 w-28 rounded bg-slate-800/70 animate-pulse" />
              <div className="flex gap-2 pt-2">
                <div className="h-10 flex-1 rounded-xl bg-slate-800 animate-pulse" />
                <div className="h-10 flex-1 rounded-xl bg-slate-800 animate-pulse" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
